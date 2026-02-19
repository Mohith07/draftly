# Daily Operations Summary — Complete Architecture Design

## Overview and Design Principles

The Daily Operations Summary is a pre-computed, read-mostly dashboard. The core design decision is **materialisation over on-demand aggregation**: a Celery beat task computes summaries hourly and writes them to a `daily_summaries` table, so the HTTP response is a single indexed row lookup, not a multi-table aggregation.

The highlight detection engine is entirely rule-based. Three rules implemented in v1:
- **SLA-at-risk**: Conversations whose last inbound message is older than 4 hours with no subsequent outbound message.
- **Failed send cluster**: 3+ `send_requests` with `status='failed'` for the same `account_id` within the day window.
- **Repeated contact**: A customer phone that sent 3+ inbound messages in the same day (indicates unresolved intent).

**Timezone resolution order (highest priority first):**
1. `timezone` query param (request)
2. `user.timezone` field on the authenticated user
3. Fallback: `"UTC"`

---

## File Change Map

| File | Type | Change |
|---|---|---|
| `backend/app/db/models.py` | Modify | Add `DailySummary`, `DailySummaryItem` models; add `timezone` column to `User` |
| `backend/app/db/schemas.py` | Modify | Add `SummaryItemOut`, `SummaryKPI`, `DailySummaryOut`, `SummaryItemPatch`, `UserTimezoneUpdate`; update `UserOut` |
| `backend/app/alembic/versions/0013_add_daily_summaries.py` | New | Create `daily_summaries` + `daily_summary_items` tables |
| `backend/app/alembic/versions/0014_add_user_timezone.py` | New | Add `timezone` column to `users` |
| `backend/app/services/summary_service.py` | New | `compute_daily_summary()` with KPI queries + highlight detection |
| `backend/app/api/api_v1/routers/ops.py` | New | `GET /ops/daily-summary` + `PATCH /ops/daily-summary/items/{id}` |
| `backend/app/api/api_v1/routers/users.py` | Modify | Add `PATCH /users/me` for timezone update |
| `backend/app/tasks/summary_tasks.py` | New | `generate_daily_summaries_task` Celery beat task |
| `backend/app/core/celery_app.py` | Modify | Add beat schedule (hourly at :05) |
| `backend/app/main.py` | Modify | Register `ops_router` |
| `backend/requirements.txt` | Modify | Add `celery-redbeat` |
| `frontend/src/admin/pages/DailySummaryPage.tsx` | New | Full summary page with KPI strip, highlights, filters |
| `frontend/src/admin/pages/SettingsPage.tsx` | Modify | Add timezone selector section |
| `frontend/src/admin/Menu.tsx` | Modify | Add "Operations" group with Daily Summary menu item |
| `frontend/src/admin/Admin.tsx` | Modify | Add `/daily-summary` route |

---

## Backend Architecture

### API Endpoints

```
GET  /api/v1/ops/daily-summary
  Query: date (YYYY-MM-DD, default: today), account_id (int, optional), timezone (IANA, optional)
  Auth: Bearer JWT
  Response 200: DailySummaryOut (KPIs + highlights array)
  Logic: serve cached row → on-demand compute if cache miss

PATCH /api/v1/ops/daily-summary/items/{item_id}
  Body: { "reviewed": bool }
  Auth: Bearer JWT
  Response: 204 No Content
  Logic: verify tenant ownership via join, update reviewed + reviewed_at

PATCH /api/v1/users/me
  Body: { "timezone": "IANA/Timezone" }
  Auth: Bearer JWT
  Response 200: UserOut (with timezone field)
```

### Pydantic Schemas

```python
class SummaryKPI(BaseModel):
    inbound_count: int
    outbound_count: int
    unresolved_count: int
    auto_sent_count: int
    manual_sent_count: int
    failed_send_count: int

class SummaryItemOut(BaseModel):
    id: int
    highlight_type: str   # 'sla_at_risk' | 'failed_send_cluster' | 'repeated_contact'
    conversation_id: Optional[int] = None
    account_id: Optional[int] = None
    description: str
    meta: Optional[dict] = None
    reviewed: bool
    reviewed_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)

class DailySummaryOut(BaseModel):
    id: int
    tenant_id: int
    account_id: Optional[int] = None
    summary_date: str          # "YYYY-MM-DD"
    timezone: str
    kpi: SummaryKPI
    highlights: List[SummaryItemOut]
    computed_at: datetime
    window_start_utc: datetime
    window_end_utc: datetime

class SummaryItemPatch(BaseModel):
    reviewed: bool

class UserTimezoneUpdate(BaseModel):
    timezone: str
    # validated with ZoneInfo(tz) to confirm IANA validity
```

### Service Layer: `summary_service.py`

Key functions:
- `_day_utc_window(date_local, tz) -> (start, end)` — converts local date to UTC bounds using `zoneinfo.ZoneInfo`
- `_compute_kpis(db, tenant_id, window_start, window_end, account_id) -> dict` — runs 6 aggregation queries
- `_detect_highlights(db, tenant_id, window_start, window_end, account_id) -> List[HighlightItem]` — runs 3 detection rules
- `compute_daily_summary(db, tenant_id, date_local, timezone_str, account_id) -> DailySummary` — upsert orchestrator; idempotent

**Upsert pattern:** Check for existing row by `(tenant_id, account_id, summary_date)`. If exists, preserve `reviewed` state of items before deleting + re-creating them. Single `db.commit()` at end.

### Highlight Detection Rules

| Rule | Threshold | Query Pattern |
|---|---|---|
| `sla_at_risk` | No outbound reply within 4h of last inbound | Subquery: inbound conv_ids in `window_start → window_end - 4h`, minus conv_ids with any outbound in window |
| `failed_send_cluster` | ≥3 failed send_requests per account in window | GROUP BY account_id HAVING COUNT(*) >= 3 on send_requests WHERE status='failed' |
| `repeated_contact` | ≥3 inbound messages from same from_number in window | GROUP BY from_number, conversation_id HAVING COUNT(*) >= 3 |

### Celery Beat Task: `summary_tasks.py`

```python
@celery_app.task(name="app.tasks.generate_daily_summaries_task")
def generate_daily_summaries_task():
    # 1. Iterate all tenants
    # 2. Determine tenant timezone (_tenant_timezone: first active user with tz set, else UTC)
    # 3. Compute tenant-level summary (account_id=None)
    # 4. For each connected WhatsApp account, compute per-account summary
    # 5. Log completion stats
```

Beat schedule: `crontab(minute="5")` — every hour at :05 to avoid top-of-hour congestion.

Beat scheduler: `redbeat.RedBeatScheduler` (stores state in Redis, safe for containerised deployments).

### Authentication / Authorization

- All `/api/v1/*` endpoints use `get_current_active_user` dependency (consistent with existing pattern)
- `PATCH /ops/daily-summary/items/{item_id}` verifies tenant ownership by joining through `DailySummary.tenant_id`
- `GET /ops/daily-summary` verifies `account_id` belongs to `current_user.tenant_id` before aggregating

### Security

- `validate_iana_timezone()`: regex pattern check + `ZoneInfo(tz)` runtime validation
- `date` param validated with `DateType.fromisoformat()` → 422 on malformed input
- Account ownership verified before any aggregation query runs
- PATCH item verified via tenant join, not just item id

---

## Frontend Architecture

### Component Hierarchy

```
DailySummaryPage
  ├── FilterBar (date picker + account selector)
  ├── SummarySkeleton (loading state)
  ├── Alert (error state)
  ├── KPIStrip
  │     └── KPICard × 6 (MUI Card + icon)
  ├── Section: "Needs Attention"
  │     └── HighlightCard × N (pending)
  └── Section: "Reviewed"
        └── HighlightCard × N (reviewed, dimmed)
```

### State Management

Local `useState` + `useEffect` (no React-Admin resource — direct fetch pattern matching `InboxPage.tsx`):

```typescript
const [date, setDate] = useState<string>(todayInBrowserTz);
const [accountId, setAccountId] = useState<number | null>(null);
const [accounts, setAccounts] = useState<WhatsAppAccount[]>([]);
const [summary, setSummary] = useState<DailySummary | null>(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState<string | null>(null);
const [updatingItemId, setUpdatingItemId] = useState<number | null>(null);
```

### Data Fetching

```typescript
// Auth header pattern (matches InboxPage.tsx — uses 'token' key, not 'access_token')
const token = () => localStorage.getItem('token');
headers: { Authorization: `Bearer ${token()}` }

// Summary load (fires on date/accountId change)
GET /api/v1/ops/daily-summary?date=YYYY-MM-DD&timezone=IANA&account_id=N

// Review toggle — optimistic update pattern
PATCH /api/v1/ops/daily-summary/items/{id}  { reviewed: bool }
// On success: mutate local state immediately
// On failure: surface error via setError()
```

### Routing

- Route: `/admin/daily-summary` → `DailySummaryPage`
- Registered in `Admin.tsx` inside `<CustomRoutes>`
- Navigate to conversation: `navigate('/admin/inbox', { state: { conversationId } })`

### Menu Structure

```
Workspace:   Connect, Inbox
Content:     Knowledge, Drafts
Operations:  Daily Summary   ← NEW GROUP
Admin:       Users, Settings
```

### Settings Page Addition

New `Paper` section with `MUI Autocomplete`:
- Options: `Intl.supportedValuesOf('timeZone')` (browser-native IANA list, 600+ zones)
- Pre-populated on mount from `GET /api/v1/users/me` response
- On change: `PATCH /api/v1/users/me` with `{ timezone }` (debounced via fire-and-forget)
- Shows saving/error state inline in helperText

### Timezone UX

- `DailySummaryPage`: derives `browserTz` from `Intl.DateTimeFormat().resolvedOptions().timeZone`, sends as query param
- `SettingsPage`: loads user's saved timezone from `/users/me`, allows override via autocomplete
- `todayInBrowserTz`: `new Date().toLocaleDateString('sv-SE', { timeZone: browserTz })` → `"YYYY-MM-DD"` (sv-SE locale always outputs ISO format)

---

## Cross-Cutting Concerns

### Error States

| State | UI |
|---|---|
| Loading | `SummarySkeleton` (MUI `Skeleton` components matching content dimensions) |
| Network/server error | `Alert severity="error"` with dismiss button |
| 200 but no row | Informational empty state: "summaries generated hourly by background worker" |
| No highlights | "All caught up" empty card in Needs Attention section |

### Performance

- Cache-first: router serves pre-computed row on index lookup; on-demand compute only on cache miss
- Highlight detection: all aggregation in PostgreSQL subqueries, no Python-side filtering
- Beat task idempotency: single upsert per (tenant, account, date) — safe for restarts and overlapping runs
- For large deployments: convert beat task to Celery `group()` of per-tenant sub-tasks

### Dependencies to Add

```
# requirements.txt
celery-redbeat    # Redis-backed beat scheduler (safe for multi-container deployments)
```

No new npm packages needed — MUI Autocomplete, Stack, Grid, Chip, Skeleton, Alert all already available in MUI 5.
