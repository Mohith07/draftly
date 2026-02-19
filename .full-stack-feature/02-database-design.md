# Database Schema Design: Daily Operations Summary

## Overview

This document covers the complete schema design for the Daily Operations Summary feature. It targets the existing FastAPI + PostgreSQL + SQLAlchemy codebase at `backend/app/db/models.py` with migrations following the established convention in `backend/app/alembic/versions/`.

---

## 1. Schema Changes to Existing Tables

### `users` table — add `timezone`

| Column | Type | Nullable | Default | Constraint |
|---|---|---|---|---|
| `timezone` | `String(64)` | NO | `'UTC'` | Must be a valid IANA TZ string; validated in application layer |

**Rationale.** The daily summary is scoped to a local calendar date. Without a per-user timezone the UTC-to-local boundary cannot be computed server-side. Nullable with server default `'UTC'` so existing rows require no backfill before the NOT NULL constraint is applied.

---

## 2. New Tables

### 2a. `daily_summaries`

One row per (tenant, account, local calendar date). Stores the pre-computed JSONB payload plus metadata.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `Integer` | NO | sequence | Primary key |
| `tenant_id` | `Integer` FK → `tenants.id` | NO | — | Partitioning key |
| `account_id` | `Integer` FK → `whatsapp_accounts.id` | NO | — | Which WA account this covers |
| `date_local` | `Date` | NO | — | Calendar date in operator's local timezone |
| `timezone` | `String(64)` | NO | — | Snapshot of user timezone at compute time (preserved even if user changes tz later) |
| `payload_json` | `JSONB` | NO | `'{}'` | Full KPI + highlights blob |
| `window_start_utc` | `DateTime` | NO | — | UTC midnight of date_local in timezone |
| `window_end_utc` | `DateTime` | NO | — | window_start_utc + 24h |
| `computed_at` | `DateTime` | NO | `now()` | When last computed; used to detect staleness |
| `created_at` | `DateTime` | NO | `now()` | First insert timestamp |

**Unique constraint:** `(tenant_id, account_id, date_local)` — at most one stored summary per account per day per tenant. Uses `INSERT ... ON CONFLICT DO UPDATE` (upsert).

---

### 2b. `daily_summary_items`

One row per highlight within a summary. Decouples review state from the immutable payload blob.

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `Integer` | NO | sequence | Primary key |
| `summary_id` | `Integer` FK → `daily_summaries.id` ON DELETE CASCADE | NO | — | Parent summary |
| `tenant_id` | `Integer` FK → `tenants.id` | NO | — | Denormalised for fast tenant-scoped queries without join |
| `item_type` | `String(64)` | NO | — | `'repeated_contact'` or `'failed_send_cluster'` |
| `item_key` | `String(255)` | NO | — | Unique key within summary for idempotent upsert: e.g. `'repeated_contact:+919876543210'` |
| `detail_json` | `JSONB` | NO | `'{}'` | Item-specific detail (phone, count, conversation_ids, etc.) |
| `is_reviewed` | `Boolean` | NO | `false` | Operator has acknowledged this highlight |
| `reviewed_at` | `DateTime` | YES | `NULL` | Set when is_reviewed flips to true |
| `reviewed_by` | `Integer` FK → `users.id` | YES | `NULL` | Reserved; not surfaced in UI yet |
| `created_at` | `DateTime` | NO | `now()` | Row creation timestamp |

**Unique constraint:** `(summary_id, item_key)` — allows idempotent upsert when summary is recomputed mid-day, preserving existing `is_reviewed` state.

---

## 3. Indexing Strategy

### `daily_summaries`

```sql
-- Primary lookup (doubles as uniqueness guard for upsert)
CREATE UNIQUE INDEX uq_daily_summaries_tenant_account_date
    ON daily_summaries (tenant_id, account_id, date_local);

-- Secondary: list summaries for a tenant newest-first
CREATE INDEX ix_daily_summaries_tenant_date
    ON daily_summaries (tenant_id, date_local DESC);
```

### `daily_summary_items`

```sql
-- Primary lookup: all items for a summary
CREATE INDEX ix_daily_summary_items_summary_id
    ON daily_summary_items (summary_id);

-- Unreviewed items per tenant (badge count, bulk review)
CREATE INDEX ix_daily_summary_items_tenant_unreviewed
    ON daily_summary_items (tenant_id, is_reviewed)
    WHERE is_reviewed = false;

-- Unique constraint for idempotent upsert
CREATE UNIQUE INDEX uq_daily_summary_items_summary_key
    ON daily_summary_items (summary_id, item_key);
```

The partial index `WHERE is_reviewed = false` stays small indefinitely — reviewed rows drop out of the index automatically.

---

## 4. Migration Strategy

### Migration 0013 — `add_timezone_to_users`

1. `ADD COLUMN timezone VARCHAR(64) NULL` (metadata-only on PG11+, no table rewrite)
2. `UPDATE users SET timezone = 'UTC' WHERE timezone IS NULL` (single-pass backfill)
3. `ALTER COLUMN timezone SET NOT NULL, SET DEFAULT 'UTC'` (metadata-only after backfill)

**Downgrade:** `DROP COLUMN timezone`

### Migration 0014 — `add_daily_summaries_tables`

1. Create `daily_summaries` with all columns, FK constraints, server defaults
2. Create `daily_summary_items` with all columns, `ON DELETE CASCADE` on summary_id FK
3. Create all indexes and unique constraints

`CASCADE` delete on summary_id: deleting a stale summary automatically cleans up child items — correct operational behaviour for recomputation.

**Downgrade:** Drop indexes → drop `daily_summary_items` → drop indexes → drop `daily_summaries`

---

## 5. Query Patterns

### 5a. KPI Queries

```python
# All queries use window_start_utc / window_end_utc as filter bounds

# Inbound count
SELECT COUNT(*) FROM whatsapp_messages
WHERE tenant_id = :tenant_id AND account_id = :account_id  -- join via conversation
  AND direction = 'inbound'
  AND received_at >= :window_start_utc AND received_at < :window_end_utc;

# Outbound count
SELECT COUNT(*) FROM whatsapp_messages
WHERE tenant_id = :tenant_id
  AND direction = 'outbound'
  AND sent_at >= :window_start_utc AND sent_at < :window_end_utc;

# Unresolved conversations: last message in window is inbound
SELECT COUNT(*) FROM conversations c
WHERE c.tenant_id = :tenant_id AND c.account_id = :account_id
  AND c.last_message_at >= :window_start_utc AND c.last_message_at < :window_end_utc
  AND (SELECT direction FROM whatsapp_messages m
       WHERE m.conversation_id = c.id
       ORDER BY COALESCE(m.received_at, m.sent_at) DESC NULLS LAST
       LIMIT 1) = 'inbound';

# Auto-sent (send_requests where draft.status = 'auto_sent')
SELECT COUNT(*) FROM send_requests sr
JOIN drafts d ON sr.draft_id = d.id
WHERE sr.tenant_id = :tenant_id AND sr.account_id = :account_id
  AND sr.status = 'sent' AND d.status = 'auto_sent'
  AND sr.queued_at >= :window_start_utc AND sr.queued_at < :window_end_utc;

# Manual-sent
SELECT COUNT(*) FROM send_requests sr
JOIN drafts d ON sr.draft_id = d.id
WHERE sr.tenant_id = :tenant_id AND sr.account_id = :account_id
  AND sr.status = 'sent' AND d.status != 'auto_sent'
  AND sr.queued_at >= :window_start_utc AND sr.queued_at < :window_end_utc;

# Failed sends
SELECT COUNT(*) FROM send_requests
WHERE tenant_id = :tenant_id AND account_id = :account_id
  AND status = 'failed'
  AND queued_at >= :window_start_utc AND queued_at < :window_end_utc;
```

### 5b. Highlight Computation Queries

```sql
-- Repeated customer contacts (same phone in >3 conversations this window)
SELECT c.customer_phone,
       COUNT(DISTINCT c.id) AS conversation_count,
       ARRAY_AGG(DISTINCT c.id ORDER BY c.id) AS conversation_ids
FROM conversations c
WHERE c.tenant_id = :tenant_id AND c.account_id = :account_id
  AND c.last_message_at >= :window_start_utc AND c.last_message_at < :window_end_utc
GROUP BY c.customer_phone
HAVING COUNT(DISTINCT c.id) > 3
ORDER BY conversation_count DESC;

-- Failed send clusters (>2 failures in window)
SELECT sr.account_id,
       COUNT(*) AS failure_count,
       ARRAY_AGG(sr.id ORDER BY sr.queued_at) AS send_request_ids,
       ARRAY_AGG(DISTINCT sr.error_message) FILTER (WHERE sr.error_message IS NOT NULL) AS error_messages
FROM send_requests sr
WHERE sr.tenant_id = :tenant_id AND sr.account_id = :account_id
  AND sr.status = 'failed'
  AND sr.queued_at >= :window_start_utc AND sr.queued_at < :window_end_utc
GROUP BY sr.account_id
HAVING COUNT(*) > 2;
```

### 5c. Fetch Stored Summary

```python
stmt = select(DailySummary).where(
    DailySummary.tenant_id  == tenant_id,
    DailySummary.account_id == account_id,
    DailySummary.date_local == date_local,
)
summary = session.execute(stmt).scalar_one_or_none()
```

### 5d. Update `is_reviewed`

```python
stmt = (
    update(DailySummaryItem)
    .where(
        DailySummaryItem.id        == item_id,
        DailySummaryItem.tenant_id == tenant_id,  # tenant guard
    )
    .values(is_reviewed=True, reviewed_at=datetime.utcnow(), reviewed_by=user_id)
    .returning(DailySummaryItem.id, DailySummaryItem.is_reviewed)
)
updated = session.execute(stmt).first()
# If updated is None → item not found or wrong tenant → 404
```

---

## 6. Payload JSON Structure

```json
{
  "schema_version": 1,
  "date_local": "2026-02-19",
  "timezone": "Asia/Kolkata",
  "account_id": 7,
  "window_start_utc": "2026-02-18T18:30:00Z",
  "window_end_utc":   "2026-02-19T18:30:00Z",
  "kpis": {
    "inbound_count":     42,
    "outbound_count":    38,
    "unresolved_count":   5,
    "auto_sent_count":   21,
    "manual_sent_count": 17,
    "failed_send_count":  3
  },
  "highlights": [
    {
      "type":               "repeated_contact",
      "item_key":           "repeated_contact:+919876543210",
      "customer_phone":     "+919876543210",
      "conversation_count": 5,
      "conversation_ids":   [101, 203, 307, 412, 519]
    },
    {
      "type":             "failed_send_cluster",
      "item_key":         "failed_send_cluster:account:7",
      "account_id":       7,
      "failure_count":    3,
      "send_request_ids": [88, 91, 95],
      "error_messages":   ["timeout", "invalid_phone"]
    }
  ],
  "computed_at": "2026-02-19T07:45:12Z"
}
```

`item_key` inside each highlight mirrors `daily_summary_items.item_key` so the frontend can link payload highlights to their review-state rows without a second API call.

---

## 7. SQLAlchemy Model Definitions

```python
# backend/app/db/models.py — additions

import datetime
from sqlalchemy import (
    Boolean, Column, Date, DateTime, ForeignKey,
    Integer, String, UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from .session import Base


# ── Add to existing User class ──────────────────────────────────────────────
# timezone = Column(String(64), nullable=False, server_default="UTC")


# ── New models ───────────────────────────────────────────────────────────────

class DailySummary(Base):
    __tablename__ = "daily_summaries"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id", "account_id", "date_local",
            name="uq_daily_summaries_tenant_account_date",
        ),
    )

    id               = Column(Integer, primary_key=True, index=True)
    tenant_id        = Column(Integer, ForeignKey("tenants.id"),            nullable=False, index=True)
    account_id       = Column(Integer, ForeignKey("whatsapp_accounts.id"),  nullable=False, index=True)
    date_local       = Column(Date,     nullable=False)
    timezone         = Column(String(64), nullable=False)
    window_start_utc = Column(DateTime, nullable=False)
    window_end_utc   = Column(DateTime, nullable=False)
    payload_json     = Column(JSONB,    nullable=False, server_default="{}")
    computed_at      = Column(DateTime, nullable=False, default=datetime.datetime.utcnow)
    created_at       = Column(DateTime, nullable=False, default=datetime.datetime.utcnow)

    tenant   = relationship("Tenant")
    account  = relationship("WhatsAppAccount")
    items    = relationship(
        "DailySummaryItem",
        back_populates="summary",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class DailySummaryItem(Base):
    __tablename__ = "daily_summary_items"
    __table_args__ = (
        UniqueConstraint(
            "summary_id", "item_key",
            name="uq_daily_summary_items_summary_key",
        ),
    )

    id          = Column(Integer, primary_key=True, index=True)
    summary_id  = Column(Integer, ForeignKey("daily_summaries.id", ondelete="CASCADE"), nullable=False, index=True)
    tenant_id   = Column(Integer, ForeignKey("tenants.id"),   nullable=False, index=True)
    item_type   = Column(String(64),  nullable=False)
    item_key    = Column(String(255), nullable=False)
    detail_json = Column(JSONB,       nullable=False, server_default="{}")
    is_reviewed = Column(Boolean,     nullable=False, server_default="false", default=False)
    reviewed_at = Column(DateTime,    nullable=True)
    reviewed_by = Column(Integer,     ForeignKey("users.id"), nullable=True)
    created_at  = Column(DateTime,    nullable=False, default=datetime.datetime.utcnow)

    summary  = relationship("DailySummary", back_populates="items")
    tenant   = relationship("Tenant")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
```

---

## 8. Complete Migration Files

### `0013_add_timezone_to_users.py`

```python
"""add timezone column to users

Revision ID: 0013_add_timezone_to_users
Revises: 0012_add_wamsg_conversation_index
Create Date: 2026-02-19
"""
from alembic import op
import sqlalchemy as sa

revision      = "0013_add_timezone_to_users"
down_revision = "0012_add_wamsg_conversation_index"
branch_labels = None
depends_on    = None

def upgrade():
    op.add_column("users", sa.Column("timezone", sa.String(64), nullable=True))
    op.execute(sa.text("UPDATE users SET timezone = 'UTC' WHERE timezone IS NULL"))
    op.alter_column("users", "timezone", nullable=False, server_default="UTC")

def downgrade():
    op.drop_column("users", "timezone")
```

### `0014_add_daily_summaries_tables.py`

```python
"""add daily_summaries and daily_summary_items tables

Revision ID: 0014_add_daily_summaries_tables
Revises: 0013_add_timezone_to_users
Create Date: 2026-02-19
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision      = "0014_add_daily_summaries_tables"
down_revision = "0013_add_timezone_to_users"
branch_labels = None
depends_on    = None

def upgrade():
    op.create_table(
        "daily_summaries",
        sa.Column("id",               sa.Integer(),  primary_key=True),
        sa.Column("tenant_id",        sa.Integer(),  sa.ForeignKey("tenants.id"),           nullable=False),
        sa.Column("account_id",       sa.Integer(),  sa.ForeignKey("whatsapp_accounts.id"), nullable=False),
        sa.Column("date_local",       sa.Date(),     nullable=False),
        sa.Column("timezone",         sa.String(64), nullable=False),
        sa.Column("window_start_utc", sa.DateTime(), nullable=False),
        sa.Column("window_end_utc",   sa.DateTime(), nullable=False),
        sa.Column("payload_json",     JSONB,         nullable=False, server_default="{}"),
        sa.Column("computed_at",      sa.DateTime(), nullable=False, server_default=sa.func.now()),
        sa.Column("created_at",       sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("uq_daily_summaries_tenant_account_date", "daily_summaries",
                    ["tenant_id", "account_id", "date_local"], unique=True)
    op.create_index("ix_daily_summaries_tenant_date", "daily_summaries",
                    ["tenant_id", sa.text("date_local DESC")])

    op.create_table(
        "daily_summary_items",
        sa.Column("id",          sa.Integer(),   primary_key=True),
        sa.Column("summary_id",  sa.Integer(),
                  sa.ForeignKey("daily_summaries.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tenant_id",   sa.Integer(),   sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("item_type",   sa.String(64),  nullable=False),
        sa.Column("item_key",    sa.String(255), nullable=False),
        sa.Column("detail_json", JSONB,          nullable=False, server_default="{}"),
        sa.Column("is_reviewed", sa.Boolean(),   nullable=False, server_default=sa.text("false")),
        sa.Column("reviewed_at", sa.DateTime(),  nullable=True),
        sa.Column("reviewed_by", sa.Integer(),   sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at",  sa.DateTime(),  nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_daily_summary_items_summary_id", "daily_summary_items", ["summary_id"])
    op.create_index("uq_daily_summary_items_summary_key", "daily_summary_items",
                    ["summary_id", "item_key"], unique=True)
    op.execute(
        "CREATE INDEX ix_daily_summary_items_tenant_unreviewed "
        "ON daily_summary_items (tenant_id, is_reviewed) WHERE is_reviewed = false"
    )

def downgrade():
    op.execute("DROP INDEX IF EXISTS ix_daily_summary_items_tenant_unreviewed")
    op.drop_index("uq_daily_summary_items_summary_key", table_name="daily_summary_items")
    op.drop_index("ix_daily_summary_items_summary_id",  table_name="daily_summary_items")
    op.drop_table("daily_summary_items")
    op.drop_index("ix_daily_summaries_tenant_date",         table_name="daily_summaries")
    op.drop_index("uq_daily_summaries_tenant_account_date", table_name="daily_summaries")
    op.drop_table("daily_summaries")
```

---

## Design Decision Summary

| Decision | Rationale |
|---|---|
| `timezone` on `users` not `tenants` | Different operators in same tenant may be in different timezones |
| Snapshot `timezone` on `daily_summaries` | Historical summaries must not be re-interpreted if user changes tz |
| `date_local` as `Date` not `DateTime` | Natural key for a daily summary; avoids time-of-day ambiguity |
| Separate `daily_summary_items` table | JSONB mutation for review state is awkward; separate row is clean relational pattern |
| `ON DELETE CASCADE` on summary_id FK | Recomputing a summary deletes and re-creates items automatically |
| `item_key` as stable string | Enables upsert that preserves `reviewed_at`/`reviewed_by` for already-acknowledged items |
| `tenant_id` denormalised on items | Allows unreviewed-badge-count query without joining back to summaries |
| Partial index `WHERE is_reviewed = false` | Reviewed items are historical noise; partial index stays small indefinitely |
| `schema_version` in payload_json | Allows backward-compatible JSONB evolution without ALTER TABLE |
