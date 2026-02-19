# Database Design: Context-Aware Conversation History

## 1. No Schema Migrations Required — Confirmed

Every column the new selector needs already exists on `whatsapp_messages`. The table already declares both `received_at` and `sent_at`. The NULL outbound `received_at` is a **write-path bug** in `send_tasks.py` (line 107-118), not a schema gap. The fix is one added keyword argument at row construction. No Alembic revision, no `ALTER TABLE`.

---

## 2. Existing Column Analysis

### Full nullability audit of `whatsapp_messages`

| Column | Nullable | Selector risk |
|---|---|---|
| `id` | NOT NULL (PK) | Safe |
| `conversation_id` | NOT NULL (FK, no index!) | Safe for filtering; **missing index is a performance problem** — see section 4 |
| `tenant_id` | NOT NULL | Safe |
| `direction` | NOT NULL | Safe; domain is `{"inbound", "outbound"}` |
| `msg_type` | NOT NULL | Safe; use to filter out `"reaction"`, `"video"` turns |
| `body_text` | NULLABLE | Must filter `IS NOT NULL AND != ''` — happens in-memory post-fetch, not in SQL |
| `received_at` | NULLABLE | **Root cause of the outbound bug.** Inbound: always set at webhook ingestion. Outbound: the `Message` constructor in `send_tasks.py` does not pass `received_at`, and `nullable=True` means the SQLAlchemy default is not enforced at the Postgres level |
| `sent_at` | NULLABLE | Reliable for outbound rows. `send_tasks.py` always writes `sent_at=datetime.utcnow()` |
| `raw_payload` | NULLABLE | Not read by the selector |
| `media_url` | NULLABLE | Not read by the selector |

**The COALESCE fix:** `COALESCE(received_at, sent_at)` expressed as a single SQL expression covers both directions. Inbound rows resolve to `received_at`; outbound rows (post-bug-fix) resolve to `received_at`; historical outbound rows with `received_at=NULL` fall back to `sent_at`. All cases produce a valid timestamp that sorts correctly.

---

## 3. Query Pattern

The canonical SQLAlchemy query that replaces the current `.order_by(received_at.desc()).limit(10)`:

```python
from sqlalchemy import func, or_
from app.db.models import Message

def _fetch_history_candidates(
    db: Session,
    conversation_id: int,
    tenant_id: int,
    limit: int = 12,
) -> list:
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

    return list(reversed(rows))  # convert to chronological for the LLM
```

**Generated SQL:**
```sql
SELECT
    wm.id                                 AS message_id,
    wm.direction,
    wm.body_text,
    wm.msg_type,
    COALESCE(wm.received_at, wm.sent_at)  AS event_at
FROM whatsapp_messages wm
WHERE
    wm.conversation_id = :conversation_id
    AND wm.tenant_id   = :tenant_id
    AND (wm.received_at IS NOT NULL OR wm.sent_at IS NOT NULL)
ORDER BY COALESCE(wm.received_at, wm.sent_at) DESC
LIMIT 12;
```

The `or_()` guard drops ghost rows where both timestamps are NULL — these cannot be sorted. The `reversed()` is a single O(n) Python allocation; no second DB round-trip.

---

## 4. Index Recommendations

### Critical gap: `conversation_id` has no index

`backend/app/db/models.py` line 86:
```python
conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
# ^^^ no index=True — Postgres does NOT auto-index foreign keys
```

Every history fetch today is a full sequential scan filtered by conversation. This is already a latency problem.

### Recommended composite index

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS
    ix_wm_conversation_event_at
ON whatsapp_messages (
    conversation_id,
    tenant_id,
    COALESCE(received_at, sent_at) DESC
)
WHERE (received_at IS NOT NULL OR sent_at IS NOT NULL);
```

**Why this design:**
- **`conversation_id` leads**: the equality predicate that eliminates the most rows in one skip
- **`tenant_id` second**: always present in every query; avoids a heap fetch for the tenant check
- **Functional sort key `COALESCE(...) DESC`**: Postgres can satisfy both `ORDER BY` and `LIMIT 12` with a backward index scan that stops after 12 entries — zero sort step, zero full-conversation scan
- **Partial index**: excludes ghost rows, keeping the index tight
- **`CONCURRENTLY`**: zero downtime, no table lock, no Alembic migration required

---

## 5. Internal Data Shape

### `HistoryItem` TypedDict

```python
from __future__ import annotations
from datetime import datetime
from typing import Literal, Optional, TypedDict

InclusionReason = Literal["same_day", "lookback_24h", "legacy"]

class HistoryItem(TypedDict):
    message_id:      int
    direction:       Literal["inbound", "outbound"]
    body_text:       str           # guaranteed non-empty by the selector
    msg_type:        str           # "text" | "image" | "document" | ...
    event_at:        datetime      # COALESCE(received_at, sent_at)
    included_reason: InclusionReason
    score:           float         # 0.0–1.0 signal score used for token-cap trimming
```

**Construction from a query row:**
```python
def _row_to_history_item(row, included_reason: InclusionReason, score: float = 0.0) -> HistoryItem:
    return HistoryItem(
        message_id=row.message_id,
        direction=row.direction,
        body_text=row.body_text,
        msg_type=row.msg_type,
        event_at=row.event_at,
        included_reason=included_reason,
        score=score,
    )
```

**Updated `llm_service._format_conversation_history` — removes `[-5:]` trim:**
```python
@staticmethod
def _format_conversation_history(history: list) -> str:
    lines = []
    for item in history:
        body = item.get("body_text", "") or ""
        if not body.strip():
            continue
        prefix = "Customer" if item.get("direction") == "inbound" else "Agent"
        lines.append(f"{prefix}: {body}")
    return "\n".join(lines)
```

---

## 6. Data Access Pattern

```
generate_rag_draft()
    │
    └─ _select_conversation_history(db, conversation_id, tenant_id, query, now_utc)
            │
            ├─ _fetch_history_candidates()     ← ONE DB query, 12 rows max
            ├─ filter empty body_text          ← in-memory
            ├─ same-day window filter          ← in-memory
            ├─ fallback to 24h if needed       ← in-memory
            ├─ _score_message() each           ← in-memory
            ├─ enforce 500-token budget        ← drop lowest-score first
            └─ returns List[HistoryItem] (chronological order)
```

**Invariant: exactly one `SELECT` against `whatsapp_messages`, regardless of conversation length.** All filtering, scoring, and trimming happen in Python on the ≤12-row result set.

---

## 7. The `received_at` Bug Fix

`send_tasks.py` — add one line:

```python
# BEFORE
outbound_msg = models.Message(
    ...
    sent_at=datetime.utcnow(),
)

# AFTER — one line added
outbound_msg = models.Message(
    ...
    received_at=datetime.utcnow(),  # fix: outbound rows now sort with inbound
    sent_at=datetime.utcnow(),
)
```
