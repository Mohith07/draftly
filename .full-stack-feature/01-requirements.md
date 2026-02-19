# Requirements: Daily Operations Summary for WhatsApp Business Operators

## Problem Statement

Operators currently have no consolidated view of the day's WhatsApp activity. They must manually scan individual conversations to identify which threads need attention, leading to missed follow-ups and dropped conversations. There is no single place to review daily workload, risk, or required actions.

## Acceptance Criteria (v1 Done = Shippable)

- [ ] Operator can view today's KPI strip: inbound count, outbound count, unresolved conversations, auto-sent, manual-sent, failed sends
- [ ] Operator can view highlight cards: SLA-at-risk conversations, failed send clusters, repeated customer intents
- [ ] Each highlight links to the source conversation
- [ ] Operator can mark a highlight as reviewed / unreviewed
- [ ] Timezone defaults to logged-in user's timezone; user can change it in Settings
- [ ] Summary uses a configurable date filter (default: today)
- [ ] Summary can be scoped to a specific WhatsApp account or all accounts
- [ ] Summary is pre-computed on a schedule (Celery beat) and available instantly on page load
- [ ] Snapshot metadata (window_start_utc, window_end_utc, timezone, source IDs) is stored for reproducibility
- [ ] New "Daily Summary" menu item appears in the admin sidebar

## Scope

### In Scope

- Timezone field added to User profile (IANA TZ string)
- Timezone selector in Settings page (searchable autocomplete)
- Daily summary Celery beat task (runs hourly, computes/caches summary for each tenant)
- `daily_summaries` table (stores computed payload + metadata)
- `daily_summary_items` table (per-highlight review state + assignment)
- Backend endpoints:
  - `GET /api/v1/users/me` — already exists, extend to include `timezone`
  - `PATCH /api/v1/users/me` — update timezone
  - `GET /api/v1/ops/daily-summary` — fetch computed summary
  - `PATCH /api/v1/ops/daily-summary/items/{item_id}` — mark reviewed / assign owner
- Frontend:
  - Settings page: timezone selector
  - New `DailySummaryPage` with KPI strip, highlights, action queue
  - Sidebar menu item under new "Operations" group

### Out of Scope (v1)

- Email digest, push notifications, Slack/Teams alerts
- ML-based urgency scoring (use rule-based heuristics only)
- Urgency/SLA scoring (deferred — no SLA concept configured yet)
- Assign follow-up owner (deferred — `assigned_user_id` column reserved but UI not built)
- Real-time websocket updates
- Export to PDF/CSV

## Technical Constraints

- Python 3.9 — use `backports.zoneinfo` for timezone handling (already available via `zoneinfo` in 3.9+)
- SQLAlchemy 2.0 ORM patterns + Alembic for migrations (follow existing migration numbering: next is `0013_`)
- Multi-tenant: all queries must filter by `tenant_id`
- Celery beat scheduler must be added to existing Celery infrastructure (no new worker process)
- React-Admin 4 conventions for new pages (use `useDataProvider` or direct fetch pattern as existing pages do)
- No new npm packages if existing ones suffice (MUI, Recharts already in project)
- IANA timezone validation on backend

## Technology Stack

- **Backend**: FastAPI, Python 3.9, SQLAlchemy 2.0, Alembic, Celery 5, Redis
- **Database**: PostgreSQL (with existing pgvector extension — not needed for this feature)
- **Frontend**: React 18, TypeScript, React-Admin 4, MUI 5, Recharts (for KPI charts)
- **Auth**: JWT (HS256) via existing `get_current_active_user` dependency
- **Task scheduler**: Celery beat (add beat schedule to existing `celery_app.py`)

## Data Sources

Summary computation reads exclusively from:
- `whatsapp_messages` — inbound/outbound counts, failed sends, message timestamps
- `conversations` — unresolved conversation list
- `whatsapp_accounts` — account scope filtering
- `send_requests` — sent status (queued/sent/failed), to distinguish auto-sent vs manual-sent

No dependency on: `knowledge_sources`, `drafts`, `auto_send_rules`

## Dependencies

- Depends on: existing multi-tenant message/conversation data pipeline
- No new external services required
- `zoneinfo` (stdlib in Python 3.9+) for timezone conversion — no extra pip package needed

## Configuration

- Stack: FastAPI + PostgreSQL + SQLAlchemy + Celery/Redis + React + TypeScript + React-Admin + MUI
- API Style: REST
- Complexity: Medium
- Generation strategy: Scheduled Celery beat (hourly) with on-demand fallback if no cached summary exists
