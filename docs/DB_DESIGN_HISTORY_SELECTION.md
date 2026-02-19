# Database Design: Context-Aware Conversation History Selection

**Feature:** `_select_conversation_history` in `rag_service.py`
**Date:** 2026-02-19
**Author:** Database Architect Review
**Status:** Ready for implementation — no migrations required

---

## 1. Why No Schema Migrations Are Needed

The `whatsapp_messages` table already contains every column the new selector needs:

| Column needed by selector | Exists? | Notes |
|---|---|---|
| `id` | Yes | PK, used as stable message identifier |
| `conversation_id` | Yes | Scopes the fetch to one thread |
| `tenant_id` | Yes | Multi-tenant safety filter |
| `direction` | Yes | `inbound` / `outbound` label for LLM prompt prefix |
| `body_text` | Yes | The text passed to the LLM |
| `msg_type` | Yes | Used to skip non-text turns (image, document, reaction) |
| `received_at` | Yes | Set for inbound messages; NULL for outbound — handled via COALESCE |
| `sent_at` | Yes | Fallback timestamp for outbound messages |

The NULL `received_at` problem on outbound rows is a **write-path bug** in
`send_tasks.py`, not a schema gap. The `Message` model already declares both
`received_at` and `sent_at`. Fixing the bug (writing `received_at=datetime.utcnow()`
when creating the outbound `Message` row) requires one line of code — no column
additions, no Alembic revision.

No new tables, columns, or indexes are strictly required to ship v1. The composite
index recommended in section 4 is a production performance add-on that can be applied
online (`CREATE INDEX CONCURRENTLY`) without a downtime migration.

---

## 2. Existing Column Analysis

### 2.1 `whatsapp_messages` — full column audit

```
id              INTEGER        NOT NULL  PK, autoincrement
tenant_id       INTEGER        NOT NULL  FK → tenants.id, indexed
conversation_id INTEGER        NOT NULL  FK → conversations.id, NOT indexed standalone
direction       VARCHAR        NOT NULL  domain: {"inbound", "outbound"}
wa_message_id   VARCHAR        NULLABLE  Meta's opaque message ID; not used by selector
from_number     VARCHAR        NULLABLE  not used by selector
to_number       VARCHAR        NULLABLE  not used by selector
msg_type        VARCHAR        NOT NULL  domain: {"text","image","document","video","reaction"}
body_text       TEXT           NULLABLE  the payload passed to the LLM
media_url       VARCHAR        NULLABLE  not used by selector
received_at     TIMESTAMP      NULLABLE  set for inbound; currently NULL for outbound (bug)
sent_at         TIMESTAMP      NULLABLE  set for outbound by send_tasks.py after API call
raw_payload     JSONB          NULLABLE  not used by selector
```

### 2.2 Nullability risks and mitigations

**`received_at` is NULLABLE on outbound rows.**

Root cause: `dispatch_send_request_task` in `send_tasks.py` creates the outbound
`Message` row without setting `received_at`:

```python
# backend/app/tasks/send_tasks.py  lines 107-118
outbound_msg = models.Message(
    tenant_id=send_req.tenant_id,
    conversation_id=draft.conversation_id,
    direction="outbound",
    wa_message_id=provider_message_id,
    from_number=account.phone_number,
    to_number=send_req.to_number,
    msg_type="text",
    body_text=draft.body,
    sent_at=datetime.utcnow(),
    # received_at is NOT set → falls back to Column default=datetime.utcnow
    # BUT the Column default only fires on INSERT via ORM flush if the value
    # is not supplied at construction time AND the model's __init__ triggers it.
    # In practice this has been observed to produce NULL in the DB.
)
```

The SQLAlchemy `Column(DateTime, default=datetime.utcnow, nullable=True)` default
fires at ORM-insert time only when the attribute is not set at all. Because
`nullable=True`, Postgres accepts NULL. The fix is to explicitly pass
`received_at=datetime.utcnow()` at construction.

Mitigation in the selector query: `COALESCE(received_at, sent_at)` as the sort key.
This is the canonical ordering column — call it `event_at` in application code.

**`body_text` is NULLABLE.**

Legitimate cases: image/document messages before media processing completes,
reaction messages, video captions when absent. The selector must `WHERE body_text IS
NOT NULL AND body_text != ''` before passing rows to the LLM formatter, or filter
in Python after the fetch. Filtering in Python (post-fetch) is preferred because the
candidate window is small (12 rows max) and avoids an extra index scan.

**`msg_type` is NOT NULL** — safe to use as-is for filtering non-text turns.

**`direction` is NOT NULL** — safe; will always be "inbound" or "outbound".

**`sent_at` is NULLABLE on inbound rows** — safe as the fallback: `COALESCE(received_at, sent_at)` will resolve to `received_at` for inbound rows.

---

## 3. Query Pattern

### 3.1 The single canonical SQLAlchemy query

The selector fetches **12 candidate messages** (configurable via `HISTORY_CANDIDATE_LIMIT`
in config, recommended default 12). Scoring and inclusion-reason tagging happen
in-memory in Python; nothing iterative touches the DB after this one query.

```python
# backend/app/services/rag_service.py  — inside _select_conversation_history()

from sqlalchemy import func, case, or_

def _fetch_history_candidates(
    db: Session,
    conversation_id: int,
    tenant_id: int,
    limit: int = 12,
) -> list:
    """
    Single query: fetch the most recent `limit` messages for this conversation,
    ordered by COALESCE(received_at, sent_at) DESC so outbound messages
    (received_at=NULL, sent_at=<timestamp>) sort correctly alongside inbound ones.

    Columns selected are the minimal set needed for scoring + LLM formatting.
    Raw payload and media_url are intentionally excluded to keep the result set lean.
    """
    from app.db.models import Message

    # SQLAlchemy expression for the effective timestamp
    event_at_expr = func.coalesce(Message.received_at, Message.sent_at).label("event_at")

    rows = (
        db.query(
            Message.id.label("message_id"),
            Message.direction,
            Message.body_text,
            Message.msg_type,
            event_at_expr,
        )
        .filter(
            Message.conversation_id == conversation_id,
            Message.tenant_id == tenant_id,
            # Exclude rows with no usable timestamp at all — these cannot be ordered
            or_(Message.received_at.isnot(None), Message.sent_at.isnot(None)),
        )
        .order_by(event_at_expr.desc())
        .limit(limit)
        .all()
    )

    # Reverse to chronological order for the LLM (oldest → newest)
    return list(reversed(rows))
```

### 3.2 Why this query is correct

| Requirement | How the query handles it |
|---|---|
| Outbound messages have `received_at=NULL` | `COALESCE(received_at, sent_at)` produces a non-NULL sort key for every outbound row that was sent successfully |
| Maintain chronological order for the LLM | Fetch DESC (most-recent-first) then `reversed()` in Python — one allocation, no second DB round-trip |
| Tenant isolation | `tenant_id` filter is mandatory; the existing `tenant_id` index on `whatsapp_messages` covers it |
| Avoid rows with no ordering anchor | The `OR(received_at IS NOT NULL, sent_at IS NOT NULL)` filter drops ghost rows that have neither timestamp |
| Minimal projection | Only the 5 columns needed downstream are selected — no `raw_payload` JSONB blobs |

### 3.3 Generated SQL (illustrative)

```sql
SELECT
    wm.id                                    AS message_id,
    wm.direction,
    wm.body_text,
    wm.msg_type,
    COALESCE(wm.received_at, wm.sent_at)     AS event_at
FROM whatsapp_messages wm
WHERE
    wm.conversation_id = :conversation_id
    AND wm.tenant_id   = :tenant_id
    AND (wm.received_at IS NOT NULL OR wm.sent_at IS NOT NULL)
ORDER BY COALESCE(wm.received_at, wm.sent_at) DESC
LIMIT :limit;
```

---

## 4. Index Recommendations

### 4.1 Current index state (from models.py)

```python
# whatsapp_messages — existing indexes
tenant_id       = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
wa_message_id   = Column(String, index=True, nullable=True)
conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
# NOTE: conversation_id has NO standalone index in models.py
```

`conversation_id` is a foreign key but carries no `index=True` in the current
SQLAlchemy model. Postgres does NOT automatically index foreign keys. This means
every history fetch today performs a full sequential scan of `whatsapp_messages`
filtered by tenant and then conversation. For tenants with thousands of messages
this is already a problem independent of this feature.

### 4.2 Recommended composite index

```sql
-- Apply online: no downtime required
CREATE INDEX CONCURRENTLY IF NOT EXISTS
    ix_wm_conversation_event_at
ON whatsapp_messages (
    conversation_id,
    tenant_id,
    COALESCE(received_at, sent_at) DESC
)
WHERE (received_at IS NOT NULL OR sent_at IS NOT NULL);
```

**Why this index design:**

- **Leading column `conversation_id`**: the equality predicate that eliminates the most rows. In a multi-tenant system, conversations are the natural unit of locality for message history.
- **Second column `tenant_id`**: added as a safety belt — the query always filters on both. Including it in the index avoids a heap fetch for the tenant check on partial indexes.
- **Functional expression `COALESCE(received_at, sent_at)`**: satisfies the `ORDER BY` without a sort step. Postgres can use this index for both the `WHERE` and `ORDER BY` in a single index scan.
- **Partial index `WHERE (received_at IS NOT NULL OR sent_at IS NOT NULL)`**: excludes the tiny minority of ghost rows with no timestamps, keeping the index smaller and the stats accurate.
- **`DESC` on the sort key**: aligns with `ORDER BY event_at DESC LIMIT 12`, allowing a backward index scan that stops after 12 entries without reading the full conversation history.

**SQLAlchemy model annotation (add to `Message` class):**

```python
from sqlalchemy import Index, func

# Place inside the class body or in __table_args__
__table_args__ = (
    Index(
        "ix_wm_conversation_event_at",
        "conversation_id",
        "tenant_id",
        func.coalesce(Column("received_at"), Column("sent_at")).desc(),
        postgresql_where=(
            Column("received_at").isnot(None) | Column("sent_at").isnot(None)
        ),
    ),
)
```

Note: this `__table_args__` entry can be added to the model for documentation purposes; the actual index should be created via `CREATE INDEX CONCURRENTLY` in production to avoid table locks.

### 4.3 Index sizing estimate

A busy conversation with 10,000 messages would have an index entry of roughly:
- `conversation_id` (4 bytes) + `tenant_id` (4 bytes) + `COALESCE(...)` (8 bytes) + heap pointer (6 bytes) = ~22 bytes per row
- 10,000 rows × 22 bytes ≈ 220 KB per conversation thread

The partial index condition (`received_at IS NOT NULL OR sent_at IS NOT NULL`) will
exclude effectively 0% of rows once the outbound `received_at` bug is fixed, and
at most the handful of ghost rows that exist in the current data.

---

## 5. Internal Data Shape

### 5.1 Design rationale

The enriched history item flows from `rag_service._select_conversation_history`
into `llm_service._format_conversation_history`. The current dict shape
`{"direction": ..., "body_text": ...}` is too thin — it discards `msg_type`,
`event_at`, and the scoring metadata needed for shadow logging and future
`included_reason` UI features.

The new internal type must:
1. Be cheaply constructible from the SQLAlchemy row tuple (no ORM overhead)
2. Carry enough data for `llm_service` to format the turn without a second DB call
3. Carry audit fields (`included_reason`, `score`) for shadow logging
4. Be compatible with `json.dumps` for Celery task serialization if needed

### 5.2 TypedDict definition

```python
# backend/app/services/rag_service.py  — module-level type definitions

from __future__ import annotations
from typing import Literal, Optional, TypedDict
from datetime import datetime


InclusionReason = Literal[
    "recency",       # selected because it is within the recency window
    "anchor",        # the triggering inbound message (always included)
    "force_include", # manually pinned by operator config (future)
]


class HistoryItem(TypedDict):
    """
    Enriched representation of a single conversation turn.

    Constructed in rag_service._select_conversation_history and passed
    to llm_service._format_conversation_history. All fields are present;
    none are Optional except score (not all selection strategies produce one).
    """
    message_id:      int
    direction:       Literal["inbound", "outbound"]
    body_text:       str          # guaranteed non-empty by the selector
    msg_type:        str          # "text" | "image" | "document" | "reaction" | …
    event_at:        datetime     # COALESCE(received_at, sent_at) — the ordering key
    included_reason: InclusionReason
    score:           Optional[float]  # None when reason is "recency" or "anchor";
                                      # 0.0–1.0 when future semantic scoring is added
```

### 5.3 Construction from a query row

```python
# Inside _select_conversation_history — building HistoryItem from the DB row

def _row_to_history_item(
    row,                    # NamedTuple from SQLAlchemy .all()
    included_reason: InclusionReason,
    score: Optional[float] = None,
) -> HistoryItem:
    return HistoryItem(
        message_id=row.message_id,
        direction=row.direction,
        body_text=row.body_text,       # caller must pre-filter for non-empty
        msg_type=row.msg_type,
        event_at=row.event_at,         # already a Python datetime from SQLAlchemy
        included_reason=included_reason,
        score=score,
    )
```

### 5.4 What `llm_service._format_conversation_history` receives

The updated signature replaces `List[dict]` with `List[HistoryItem]`:

```python
# backend/app/services/llm_service.py

@staticmethod
def _format_conversation_history(history: list[HistoryItem]) -> str:
    """
    Format a pre-selected, pre-ordered list of HistoryItems into a
    prompt-ready string. The hard trim to 5 lines is removed — selection
    of which messages to include is now the responsibility of
    rag_service._select_conversation_history.
    """
    lines = []
    for item in history:
        # Skip non-text turns that have no useful body
        if not item["body_text"] or not item["body_text"].strip():
            continue
        prefix = "Customer" if item["direction"] == "inbound" else "Agent"
        lines.append(f"{prefix}: {item['body_text']}")
    return "\n".join(lines)
```

**What changes vs. the current implementation:**

| Current (`llm_service.py` line 25) | New |
|---|---|
| `for msg in conversation_history[-5:]` | Iterates all items — trimming is done upstream |
| `if msg.get("body_text")` | `if item["body_text"] and item["body_text"].strip()` |
| `msg.get("direction")` | `item["direction"]` — typed, no `.get()` needed |

---

## 6. Data Access Pattern

### 6.1 Architecture: one query, in-memory scoring, no N+1

```
generate_rag_draft()
    │
    ├─ _select_conversation_history(db, conversation_id, tenant_id)
    │       │
    │       ├─ _fetch_history_candidates()          ← ONE DB query (12 rows max)
    │       │       Returns: List[Row]  (NamedTuples from SQLAlchemy)
    │       │
    │       ├─ _filter_usable_turns()               ← in-memory, no DB
    │       │       Drops: body_text empty/None, unscorable msg_types
    │       │       Returns: List[Row]
    │       │
    │       ├─ _score_and_tag()                     ← in-memory, no DB
    │       │       Assigns included_reason + score to each row
    │       │       Returns: List[HistoryItem]
    │       │
    │       └─ Returns: List[HistoryItem]  (chronological, ready for LLM)
    │
    └─ llm_service.generate_rag_draft(
           query=...,
           search_results=...,
           conversation_history=history_items,  # ← List[HistoryItem]
       )
```

**Invariant: `_select_conversation_history` issues exactly one SELECT against
`whatsapp_messages`, regardless of conversation length.**

### 6.2 Full selector implementation sketch

```python
# backend/app/services/rag_service.py

from __future__ import annotations
import logging
from datetime import datetime
from typing import Optional

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.core import config
from app.db.models import Message

logger = logging.getLogger(__name__)

# Config constants (add to backend/app/core/config.py)
# HISTORY_CANDIDATE_LIMIT   = int(os.getenv("HISTORY_CANDIDATE_LIMIT", "12"))
# HISTORY_MAX_TURNS         = int(os.getenv("HISTORY_MAX_TURNS", "6"))
# HISTORY_INBOUND_WEIGHT    = float(os.getenv("HISTORY_INBOUND_WEIGHT", "1.0"))
# HISTORY_OUTBOUND_WEIGHT   = float(os.getenv("HISTORY_OUTBOUND_WEIGHT", "0.8"))
# HISTORY_FEATURE_FLAG      = os.getenv("HISTORY_FEATURE_FLAG", "on")  # "on"|"shadow"|"off"
# HISTORY_SHADOW_LOG        = os.getenv("HISTORY_SHADOW_LOG", "true").lower() == "true"


def _fetch_history_candidates(
    db: Session,
    conversation_id: int,
    tenant_id: int,
    limit: int,
) -> list:
    """
    Single DB query. Returns rows in chronological order (oldest first).
    Each row is a NamedTuple with fields:
        message_id, direction, body_text, msg_type, event_at
    """
    event_at_expr = func.coalesce(Message.received_at, Message.sent_at).label("event_at")

    rows = (
        db.query(
            Message.id.label("message_id"),
            Message.direction,
            Message.body_text,
            Message.msg_type,
            event_at_expr,
        )
        .filter(
            Message.conversation_id == conversation_id,
            Message.tenant_id == tenant_id,
            or_(Message.received_at.isnot(None), Message.sent_at.isnot(None)),
        )
        .order_by(event_at_expr.desc())
        .limit(limit)
        .all()
    )

    return list(reversed(rows))  # chronological for downstream consumers


def _filter_usable_turns(rows: list) -> list:
    """
    Drop rows that carry no text value for the LLM:
      - body_text is None or empty/whitespace
      - msg_type is "reaction" (emoji-only turns have no semantic value)
    """
    skippable_types = {"reaction", "video"}  # extend as needed
    return [
        row for row in rows
        if row.body_text
        and row.body_text.strip()
        and row.msg_type not in skippable_types
    ]


def _score_and_tag(rows: list, max_turns: int) -> list[HistoryItem]:
    """
    Tag each row with an inclusion reason and optional score.
    v1 strategy: pure recency — last max_turns usable rows are included.
    The score field is reserved for future semantic scoring (e.g. BM25 vs. query).
    """
    selected = rows[-max_turns:]  # already chronological; take the tail
    return [
        _row_to_history_item(row, included_reason="recency", score=None)
        for row in selected
    ]


def _select_conversation_history(
    db: Session,
    conversation_id: int,
    tenant_id: int,
    candidate_limit: int = 12,
    max_turns: int = 6,
) -> list[HistoryItem]:
    """
    Public entry point for history selection.

    Issues exactly ONE query, scores in-memory, returns a chronologically
    ordered List[HistoryItem] ready for llm_service._format_conversation_history.
    """
    candidates = _fetch_history_candidates(
        db=db,
        conversation_id=conversation_id,
        tenant_id=tenant_id,
        limit=candidate_limit,
    )
    usable = _filter_usable_turns(candidates)
    history = _score_and_tag(usable, max_turns=max_turns)

    logger.debug(
        "[HISTORY] conversation_id=%d candidates=%d usable=%d selected=%d",
        conversation_id, len(candidates), len(usable), len(history),
    )
    return history
```

### 6.3 Shadow logging (feature flag pattern)

```python
# Inside generate_rag_draft — replacing the existing .order_by(received_at.desc()).limit(10) block

flag = getattr(config, "HISTORY_FEATURE_FLAG", "on")

if flag == "off":
    # Legacy path — kept for emergency rollback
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
else:
    new_history = _select_conversation_history(
        db=db,
        conversation_id=conversation_id,
        tenant_id=tenant_id,
        candidate_limit=getattr(config, "HISTORY_CANDIDATE_LIMIT", 12),
        max_turns=getattr(config, "HISTORY_MAX_TURNS", 6),
    )

    if flag == "shadow":
        # Run legacy path too; log divergence; use legacy result for the LLM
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
        legacy_history = [
            {"direction": msg.direction, "body_text": msg.body_text}
            for msg in reversed(messages)
        ]
        new_ids = {item["message_id"] for item in new_history}
        legacy_texts = {m["body_text"] for m in legacy_history if m.get("body_text")}
        new_texts = {item["body_text"] for item in new_history}
        logger.info(
            "[HISTORY][SHADOW] conversation_id=%d legacy_count=%d new_count=%d "
            "new_only_texts=%d legacy_only_texts=%d",
            conversation_id,
            len(legacy_history),
            len(new_history),
            len(new_texts - legacy_texts),
            len(legacy_texts - new_texts),
        )
        conversation_history = legacy_history  # shadow: serve legacy to the LLM
    else:
        # flag == "on": serve new selector result
        conversation_history = new_history
```

### 6.4 Six new config variables

Add to `backend/app/core/config.py`:

```python
# --- Conversation history selection ---
# Number of raw candidate messages fetched from DB (one query)
HISTORY_CANDIDATE_LIMIT: int = int(os.getenv("HISTORY_CANDIDATE_LIMIT", "12"))

# Maximum turns passed to the LLM after filtering and scoring
HISTORY_MAX_TURNS: int = int(os.getenv("HISTORY_MAX_TURNS", "6"))

# Relative weight for inbound turns in future semantic scoring (reserved, not used in v1)
HISTORY_INBOUND_WEIGHT: float = float(os.getenv("HISTORY_INBOUND_WEIGHT", "1.0"))

# Relative weight for outbound turns in future semantic scoring (reserved, not used in v1)
HISTORY_OUTBOUND_WEIGHT: float = float(os.getenv("HISTORY_OUTBOUND_WEIGHT", "0.8"))

# Feature flag: "on" = new selector; "shadow" = run both, log diff, serve legacy;
# "off" = legacy only
HISTORY_FEATURE_FLAG: str = os.getenv("HISTORY_FEATURE_FLAG", "shadow")

# When True, emit structured shadow log lines for diff analysis
HISTORY_SHADOW_LOG: bool = os.getenv("HISTORY_SHADOW_LOG", "true").lower() == "true"
```

---

## 7. The `received_at` Bug Fix

**File:** `backend/app/tasks/send_tasks.py`
**Lines:** 107-118

The outbound `Message` row is created without `received_at`. The fix is a one-line addition:

```python
# BEFORE
outbound_msg = models.Message(
    tenant_id=send_req.tenant_id,
    conversation_id=draft.conversation_id,
    direction="outbound",
    wa_message_id=provider_message_id,
    from_number=account.phone_number,
    to_number=send_req.to_number,
    msg_type="text",
    body_text=draft.body,
    sent_at=datetime.utcnow(),
)

# AFTER — add received_at so the row is not excluded by ORDER BY on NULL timestamps
outbound_msg = models.Message(
    tenant_id=send_req.tenant_id,
    conversation_id=draft.conversation_id,
    direction="outbound",
    wa_message_id=provider_message_id,
    from_number=account.phone_number,
    to_number=send_req.to_number,
    msg_type="text",
    body_text=draft.body,
    received_at=datetime.utcnow(),   # ← fix: ensures the row sorts with inbound messages
    sent_at=datetime.utcnow(),
)
```

After this fix, `COALESCE(received_at, sent_at)` will resolve to `received_at` for
outbound rows just as it does for inbound rows, making the sort order fully symmetric.
Historical outbound rows with `received_at=NULL` will still be handled correctly by
the COALESCE fallback.

---

## 8. Appendix: Entity Relationship Diagram (text)

```
tenants (id PK)
    |
    |──< whatsapp_accounts (tenant_id FK, user_id FK)
    |──< users (tenant_id FK)
    |──< conversations (tenant_id FK, account_id FK)
              |
              |──< whatsapp_messages (conversation_id FK, tenant_id FK)
              |         id              PK
              |         direction       NOT NULL   "inbound"|"outbound"
              |         msg_type        NOT NULL   "text"|"image"|"document"|...
              |         body_text       NULLABLE
              |         received_at     NULLABLE   set for inbound; fix for outbound
              |         sent_at         NULLABLE   set for outbound after API call
              |         [COALESCE(received_at, sent_at) = event_at — not a column]
              |
              |──< drafts (conversation_id FK, context_message_id FK → whatsapp_messages)
```

The history selector operates entirely within `whatsapp_messages` for a single
`conversation_id`. No joins to other tables are required.

---

## 9. Summary of Decisions

| Decision | Choice | Rationale |
|---|---|---|
| New DB columns | None | All required data already exists in `whatsapp_messages` |
| NULL timestamp handling | `COALESCE(received_at, sent_at)` in SQL | Single expression, no application-level branching per row |
| Fetch strategy | Single query, in-memory scoring | Eliminates N+1; 12-row result set is trivially fast to process in Python |
| Data shape | `HistoryItem` TypedDict | Typed, serializable, zero ORM overhead — constructed directly from NamedTuple rows |
| Primary index | Composite `(conversation_id, tenant_id, COALESCE(received_at, sent_at) DESC)` | Covers equality predicates + ordered limit in one backward index scan |
| Index creation strategy | `CREATE INDEX CONCURRENTLY` | Zero downtime; no Alembic migration required |
| Outbound `received_at` bug | Set `received_at=datetime.utcnow()` in `send_tasks.py` | One-line fix; COALESCE fallback handles pre-fix historical rows |
| Feature flag | `"off"` / `"shadow"` / `"on"` string in config | Allows safe canary rollout with production log diffing before cutting over |
