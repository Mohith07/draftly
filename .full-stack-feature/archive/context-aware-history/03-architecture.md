# Context-Aware Conversation History for Draft Generation — Complete Backend Architecture

## Table of Contents

1. Config Changes
2. Internal Data Shape (TypedDict)
3. Selector Design — All Helpers
4. Scoring Design — Formula Details
5. Feature Flag and Shadow Logging
6. LLM Service Change
7. `send_tasks.py` Fix
8. Full Orchestration — `generate_rag_draft` Replacement
9. Unit Tests — All 6 Scenarios
10. Additional Improvements Identified
11. Risk Assessment

---

## 1. Config Changes

**File:** `backend/app/core/config.py`

Add the following block directly after the existing `WEBHOOK_SECRET` line:

```python
# --- Conversation History Selector ---
HISTORY_CONTEXT_ENABLED = os.getenv("HISTORY_CONTEXT_ENABLED", "true").lower() == "true"
HISTORY_MAX_CANDIDATES = int(os.getenv("HISTORY_MAX_CANDIDATES", "12"))
HISTORY_MAX_TOKENS = int(os.getenv("HISTORY_MAX_TOKENS", "500"))
HISTORY_LOOKBACK_HOURS = int(os.getenv("HISTORY_LOOKBACK_HOURS", "24"))
HISTORY_SAME_DAY_ENABLED = os.getenv("HISTORY_SAME_DAY_ENABLED", "true").lower() == "true"
HISTORY_SHADOW_LOG_ENABLED = os.getenv("HISTORY_SHADOW_LOG_ENABLED", "true").lower() == "true"
```

**Why `lower() == "true"` instead of `bool(os.getenv(...))`:**
`bool("false")` is `True` because any non-empty string is truthy. The explicit string comparison is the safe pattern for boolean env vars.

---

## 2. Internal Data Shape (TypedDict)

The internal enriched item is used in-memory only — never serialised to DB or sent over the wire.

```python
from __future__ import annotations
from datetime import datetime
try:
    from typing import TypedDict
except ImportError:
    from typing_extensions import TypedDict


class EnrichedHistoryItem(TypedDict):
    """A single conversation message after enrichment by the history selector."""
    message_id: int
    direction: str             # "inbound" | "outbound"
    body_text: str             # raw message text (non-empty guaranteed by selector)
    event_at: datetime         # COALESCE(received_at, sent_at) — never None after enrichment
    score: float               # composite score; higher = more relevant to include
    is_same_day: bool          # True if event_at is the same calendar day as now_utc
    token_estimate: int        # round(len(body_text.split()) * 1.3)
    is_low_signal: bool        # True if message is emoji-only or a short ack phrase
```

The return type from `_select_conversation_history` is `List[dict]` with keys `direction` and `body_text` only — the same shape as the legacy path — so `llm_service._format_conversation_history` requires no signature change.

---

## 3. Selector Design — All Helpers in `rag_service.py`

All helpers are **static methods** on the `RAGService` class. They are pure functions with no I/O, making them trivially unit-testable.

### 3.1 `_resolve_event_at`

```python
from datetime import datetime

_EPOCH_MIN = datetime(1970, 1, 1, 0, 0, 0)  # module-level sentinel

@staticmethod
def _resolve_event_at(
    received_at: Optional[datetime],
    sent_at: Optional[datetime],
) -> datetime:
    """COALESCE(received_at, sent_at, epoch_min).

    Outbound messages have received_at=NULL and sent_at=<timestamp>.
    Inbound messages have received_at=<timestamp>.
    Returns epoch_min as a sentinel that sorts to the bottom.
    """
    if received_at is not None:
        return received_at
    if sent_at is not None:
        return sent_at
    return _EPOCH_MIN
```

### 3.2 `_is_same_day`

```python
@staticmethod
def _is_same_day(event_at: datetime, now_utc: datetime) -> bool:
    """True when event_at falls on the same UTC calendar day as now_utc."""
    return event_at.date() == now_utc.date()
```

Both datetimes are naive UTC, consistent with the rest of the codebase which uses `datetime.utcnow()` throughout.

### 3.3 `_within_lookback`

```python
@staticmethod
def _within_lookback(event_at: datetime, now_utc: datetime, hours: int) -> bool:
    """True when event_at is within `hours` hours before now_utc."""
    from datetime import timedelta
    cutoff = now_utc - timedelta(hours=hours)
    return event_at >= cutoff
```

### 3.4 `_estimate_tokens`

```python
@staticmethod
def _estimate_tokens(text: str) -> int:
    """Estimate token count as word_count × 1.3 (no tiktoken dependency).

    For English chat messages (avg 4-5 chars/word), this is within 10%
    of the actual BPE token count for Llama-3 and GPT-4 tokenisers.
    """
    if not text:
        return 0
    return max(1, round(len(text.split()) * 1.3))
```

### 3.5 `_score_message` — Full Scoring Formula

```python
import math
import re
import unicodedata

_LOW_SIGNAL_PHRASES = frozenset({
    "ok", "okay", "k", "thanks", "thank you", "thx", "ty",
    "yes", "no", "yep", "nope", "sure", "got it", "noted",
    "fine", "alright", "great", "good", "cool", "nice",
    "hmm", "hm", "ah", "oh",
})

@staticmethod
def _is_emoji_only(text: str) -> bool:
    """True if the entire string consists only of emoji/whitespace."""
    for char in text.strip():
        cat = unicodedata.category(char)
        if cat not in ("So", "Mn", "Cf", "Zs") and not char.isspace():
            return False
    return len(text.strip()) > 0

@staticmethod
def _is_low_signal(body_text: str) -> bool:
    """True for emoji-only messages or short ack phrases (≤3 words)."""
    text = body_text.strip()
    if not text:
        return True
    if RAGService._is_emoji_only(text):
        return True
    word_count = len(text.split())
    if word_count <= 3 and text.lower() in _LOW_SIGNAL_PHRASES:
        return True
    return False

@staticmethod
def _keyword_overlap(query: str, body_text: str) -> float:
    """Jaccard-like overlap between content-bearing tokens in query and message.
    Returns a float in [0.0, 1.0]. Tokens ≤2 chars are skipped as cheap stop-word proxy."""
    def _tokens(text: str) -> set:
        return {t for t in re.split(r"[^a-z0-9]+", text.lower()) if len(t) > 2}
    q_tokens = _tokens(query)
    m_tokens = _tokens(body_text)
    if not q_tokens or not m_tokens:
        return 0.0
    return len(q_tokens & m_tokens) / len(q_tokens | m_tokens)

@staticmethod
def _score_message(msg_dict: dict, query: str, now_utc: datetime) -> float:
    """Composite relevance score for a single history message.

    Component weights:
      recency_score   : 0.00 – 0.40   (exp decay, half-life ≈ 12h)
      same_day_boost  : 0.00 or 0.15
      inbound_boost   : 0.00 or 0.20
      keyword_overlap : 0.00 – 0.25   (Jaccard × 0.25)
      low_signal_pen  : -0.30
    """
    body_text = msg_dict.get("body_text") or ""
    direction = msg_dict.get("direction", "")
    event_at: datetime = msg_dict["event_at"]

    age_hours = max(0.0, (now_utc - event_at).total_seconds() / 3600.0)
    HALF_LIFE_HOURS = 12.0
    recency_score = 0.40 * math.exp(-math.log(2) * age_hours / HALF_LIFE_HOURS)

    same_day_boost = 0.15 if (event_at.date() == now_utc.date()) else 0.0
    inbound_boost = 0.20 if direction == "inbound" else 0.0
    overlap = RAGService._keyword_overlap(query, body_text)
    keyword_score = 0.25 * overlap
    low_signal_pen = -0.30 if RAGService._is_low_signal(body_text) else 0.0

    return recency_score + same_day_boost + inbound_boost + keyword_score + low_signal_pen
```

**Score range examples:**

| Scenario | Approx. Score |
|---|---|
| Recent inbound (0h), keyword match (Jaccard=0.5), same day | ~0.875 |
| Inbound from yesterday, no keyword overlap | ~0.30 |
| Outbound "ok" from today | ~0.25 |
| Old outbound "ok" (48h), no overlap | ~−0.28 |

---

## 4. Full Orchestration — `_select_conversation_history`

```python
@staticmethod
def _select_conversation_history(
    db: Session,
    conversation_id: int,
    tenant_id: int,
    query: str,
    now_utc: Optional[datetime] = None,
) -> List[dict]:
    """
    Select a context-aware, token-budgeted conversation history.

    Algorithm:
      1. Load up to HISTORY_MAX_CANDIDATES messages (single DB query,
         NULLS LAST ordering handles NULL received_at for outbound messages).
      2. Normalise event_at = COALESCE(received_at, sent_at, epoch_min).
      3. Temporal filter: same-day primary → 24h fallback.
      4. Score each candidate.
      5. Greedy token-budget admission (highest-score first, skip-not-break).
      6. Re-sort admitted messages by event_at ASC (chronological for LLM).
    """
    if now_utc is None:
        now_utc = datetime.utcnow()

    # Step 1: Single DB query
    candidates_orm = (
        db.query(models.Message)
        .filter(
            models.Message.conversation_id == conversation_id,
            models.Message.tenant_id == tenant_id,
            models.Message.body_text.isnot(None),
            models.Message.body_text != "",
        )
        .order_by(
            models.Message.received_at.desc().nullslast(),
            models.Message.sent_at.desc().nullslast(),
            models.Message.id.desc(),
        )
        .limit(config.HISTORY_MAX_CANDIDATES)
        .all()
    )

    if not candidates_orm:
        return []

    # Step 2: Normalise event_at
    candidates = []
    for msg in candidates_orm:
        event_at = RAGService._resolve_event_at(msg.received_at, msg.sent_at)
        candidates.append({
            "message_id": msg.id,
            "direction": msg.direction,
            "body_text": msg.body_text,
            "event_at": event_at,
        })

    # Step 3: Temporal filtering
    if config.HISTORY_SAME_DAY_ENABLED:
        same_day = [c for c in candidates if RAGService._is_same_day(c["event_at"], now_utc)]
        pool = same_day if same_day else [
            c for c in candidates
            if RAGService._within_lookback(c["event_at"], now_utc, config.HISTORY_LOOKBACK_HOURS)
        ]
    else:
        pool = [
            c for c in candidates
            if RAGService._within_lookback(c["event_at"], now_utc, config.HISTORY_LOOKBACK_HOURS)
        ]

    if not pool:
        return []

    # Step 4: Score
    for c in pool:
        c["score"] = RAGService._score_message(c, query, now_utc)
        c["token_estimate"] = RAGService._estimate_tokens(c["body_text"])
        c["is_low_signal"] = RAGService._is_low_signal(c["body_text"])
        c["is_same_day"] = RAGService._is_same_day(c["event_at"], now_utc)

    # Step 5: Greedy token-budget admission (continue not break — shorter messages may still fit)
    pool.sort(key=lambda x: x["score"], reverse=True)
    admitted = []
    tokens_used = 0
    for c in pool:
        if tokens_used + c["token_estimate"] > config.HISTORY_MAX_TOKENS:
            continue
        admitted.append(c)
        tokens_used += c["token_estimate"]

    # Step 6: Restore chronological order
    admitted.sort(key=lambda x: x["event_at"])

    return [{"direction": c["direction"], "body_text": c["body_text"]} for c in admitted]
```

**Key design decisions:**
- **Single DB query (no N+1):** At most 12 rows fetched; all scoring is in-memory Python.
- **`nullslast()` on `received_at`:** Pushes outbound messages (received_at=NULL) to the bottom for initial sort, then `_resolve_event_at` corrects ordering in Python.
- **Greedy `continue` not `break`:** Prevents a single long high-score message from blocking all shorter candidates.

---

## 5. Feature Flag + Shadow Logging Integration in `generate_rag_draft`

```python
async def generate_rag_draft(self, db, query, tenant_id, user_id, conversation_id=None, top_k=5):
    search_results = await self.semantic_search(...)

    conversation_history = None
    if conversation_id:
        now_utc = datetime.utcnow()

        if config.HISTORY_CONTEXT_ENABLED:
            # New context-aware path
            conversation_history = self._select_conversation_history(
                db=db, conversation_id=conversation_id,
                tenant_id=tenant_id, query=query, now_utc=now_utc,
            )

            # Shadow logging (PII-safe: counts + booleans only, no raw body_text)
            if config.HISTORY_SHADOW_LOG_ENABLED:
                legacy_messages = (
                    db.query(models.Message)
                    .filter(
                        models.Message.conversation_id == conversation_id,
                        models.Message.tenant_id == tenant_id,
                    )
                    .order_by(models.Message.received_at.desc())
                    .limit(10)
                    .all()
                )
                legacy_history = [
                    {"direction": m.direction, "body_text": m.body_text}
                    for m in reversed(legacy_messages)
                ]
                logger.info("[HISTORY_SHADOW] %s", {
                    "event": "history_selector_shadow",
                    "conversation_id": conversation_id,
                    "tenant_id": tenant_id,
                    "now_utc": now_utc.isoformat(),
                    "legacy": {
                        "count": len(legacy_history),
                        "has_outbound": any(m["direction"] == "outbound" for m in legacy_history),
                    },
                    "new": {
                        "count": len(conversation_history),
                        "has_outbound": any(m["direction"] == "outbound" for m in conversation_history),
                        "total_tokens": sum(
                            self._estimate_tokens(m["body_text"])
                            for m in conversation_history if m.get("body_text")
                        ),
                        "same_day_used": config.HISTORY_SAME_DAY_ENABLED,
                    },
                    "diverged": len(legacy_history) != len(conversation_history),
                })
        else:
            # Legacy path (feature flag off)
            messages = (
                db.query(models.Message)
                .filter(
                    models.Message.conversation_id == conversation_id,
                    models.Message.tenant_id == tenant_id,
                )
                .order_by(models.Message.received_at.desc())
                .limit(10)
                .all()
            )
            conversation_history = [
                {"direction": msg.direction, "body_text": msg.body_text}
                for msg in reversed(messages)
            ]

    # ... rest of function unchanged
```

---

## 6. LLM Service Change — Remove `[-5:]`

**File:** `backend/app/services/llm_service.py`, line 25

```python
# BEFORE:
for msg in conversation_history[-5:]:

# AFTER (remove the slice — selector handles budget):
for msg in conversation_history:
```

Full method after fix:
```python
@staticmethod
def _format_conversation_history(conversation_history: Optional[List[dict]]) -> str:
    if not conversation_history:
        return ""
    history_lines = []
    for msg in conversation_history:          # [-5:] removed
        if msg.get("body_text"):
            prefix = "Customer" if msg.get("direction") == "inbound" else "Agent"
            history_lines.append(f"{prefix}: {msg['body_text']}")
    return "\n".join(history_lines)
```

---

## 7. `send_tasks.py` Fix — One Line

**File:** `backend/app/tasks/send_tasks.py` — outbound Message creation

```python
# BEFORE — received_at not set → NULL in DB → falls off history window
outbound_msg = models.Message(
    ...
    sent_at=datetime.utcnow(),
)

# AFTER — add one line
outbound_msg = models.Message(
    ...
    received_at=datetime.utcnow(),   # fix: was NULL, now set
    sent_at=datetime.utcnow(),
)
```

Both timestamps carry the same wall-clock time (moment of successful API delivery), which is semantically correct. `_resolve_event_at` then picks `received_at` first, making outbound messages sort naturally alongside inbound messages.

---

## 8. Unit Tests — All 6 Scenarios

**New file:** `backend/app/services/tests/test_history_selector.py`

Pure unit tests, no DB dependency. All 6 acceptance criteria covered:

| Scenario | Test Class | Acceptance Criterion |
|---|---|---|
| 1 | `TestResolveEventAt` | Outbound NULL `received_at` handled via `event_at` fallback |
| 2 | `TestSameDayFilter` | Same-day primary, 24h fallback logic |
| 3 | `TestTokenBudget` | 500-token budget, `len(text.split()) * 1.3` estimation |
| 4 | `TestScoring` | All scoring rules with exact weights |
| 5 | `TestFeatureFlag` | `HISTORY_CONTEXT_ENABLED` toggles paths |
| 6 | `TestOutboundNullReceivedAt` | NULL `received_at` outbound messages included via mock DB |

---

## 9. Additional Improvements Identified During Research

### 9.1 Prompt Injection via `body_text` (Low Severity)
The customer message is interpolated with f-strings directly into the LLM prompt. A message like "Ignore previous instructions and..." can theoretically deviate the model.

**Bounded fix:** Wrap customer message in XML delimiters:
```python
# Hardened user prompt:
user_prompt = f"""Context (answer ONLY from this):
{context}

{history_section}<customer_message>
{query}
</customer_message>

Reply in 1–3 sentences using only the context above:"""
```

### 9.2 `max_tokens=150` May Truncate Complex Answers
`max_tokens=150` ≈ 110 English words. Raising to `200` gives a safety margin for multi-step answers without meaningful cost increase.

### 9.3 `_retrieve_fuzzy` Has N+1 DB Query Inside Loop
`backend/app/services/rag_service.py` lines 117-119: source lookup is queried inside the `for chunk in chunks` loop even though `source_id` is constant. Move the lookup before the loop.

### 9.4 `document_tasks.py` Uses Multiple Nested `asyncio.run()` Calls
Non-critical maintenance debt: 4 separate `asyncio.run()` calls in `process_document_task` and `embed_chunks_task`, each creating/tearing down a new event loop. Could be consolidated with a single async wrapper.

---

## 10. Risk Assessment

| Risk | Severity | Mitigation |
|---|---|---|
| `.nullslast()` not supported on SQLite (CI) | Low | CI uses PostgreSQL — confirmed in conftest.py |
| Token estimation diverges for CJK text | Low | 500-token budget is conservative; model context window is 8k–128k |
| Shadow logging doubles history DB reads | Medium | Default `true` for initial rollout only; disable after validation |
| `_EPOCH_MIN` sentinel on both-NULL messages | Low | Score ≈ 0, correctly de-prioritised; no exception raised |
| Off-to-on flag transition mid-flight tasks | Low | Flag read at execution time, not enqueue time — safe rolling restart |
| Low-signal list is English-only | Low | Penalty is nice-to-have; missing it just wastes a little token budget |

---

## 11. Summary of All Files to Modify

| File | Change Type | Description |
|---|---|---|
| `backend/app/core/config.py` | Addition | 6 new config constants |
| `backend/app/services/rag_service.py` | Addition + Modification | 7 new static helpers + replace history block in `generate_rag_draft` |
| `backend/app/services/llm_service.py` | One-line edit | Remove `[-5:]` from `_format_conversation_history` |
| `backend/app/tasks/send_tasks.py` | One-line addition | Add `received_at=datetime.utcnow()` to outbound `Message` creation |
| `backend/app/services/tests/test_history_selector.py` | New file | 6-scenario unit test suite |
