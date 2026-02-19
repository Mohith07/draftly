# Backend Implementation: Daily Operations Summary

## Files Created / Modified

### Created: `backend/app/services/summary_service.py`
- `day_utc_window(date_local, tz)` — converts local date to naive UTC (start, end) using `zoneinfo.ZoneInfo`
- `_compute_kpis(db, tenant_id, window_start, window_end, account_id)` — 6 aggregation queries returning dict
- `_detect_highlights(db, ...)` — 3 rule-based highlight detectors (sla_at_risk, failed_send_cluster, repeated_contact)
- `compute_daily_summary(db, tenant_id, date_local, timezone_str, account_id)` — idempotent upsert orchestrator; preserves `is_reviewed` state via `item_key` map before replacing child items

### Created: `backend/app/api/api_v1/routers/ops.py`
- `GET /api/v1/ops/daily-summary` — timezone resolution → date validation → account ownership check → cache-first serve → on-demand compute fallback
- `PATCH /api/v1/ops/daily-summary/items/{item_id}` — tenant-verified review toggle (204 No Content)

### Modified: `backend/app/api/api_v1/routers/users.py`
- Added import of `UserTimezoneUpdate`
- Added `PATCH /users/me` endpoint that updates `current_user.timezone` and returns updated `UserOut`

### Created: `backend/app/tasks/summary_tasks.py`
- `generate_daily_summaries_task()` — iterates all tenants, determines tenant timezone from first active user with tz set (else UTC), computes tenant-level + per-account summaries for today

### Modified: `backend/app/core/celery_app.py`
- Added `from celery.schedules import crontab` import
- Added `beat_schedule` with `generate-daily-summaries-hourly` task at `crontab(minute="5")`

### Modified: `backend/app/api/api_v1/routers/__init__.py`
- Added `from .ops import ops_router` and exported in `__all__`

### Modified: `backend/app/tasks/__init__.py`
- Added `from app.tasks.summary_tasks import generate_daily_summaries_task` and exported in `__all__`

### Modified: `backend/app/main.py`
- Added `ops_router` to imports
- Added `{"name": "ops", ...}` to `openapi_tags`
- Registered `ops_router` with prefix `/api/v1` and `get_current_active_user` dependency

## API Contract

```
GET  /api/v1/ops/daily-summary
  ?date=YYYY-MM-DD  (optional, default: today in resolved tz)
  ?account_id=N     (optional)
  ?timezone=IANA    (optional, overrides user.timezone)
  → 200 DailySummaryOut

PATCH /api/v1/ops/daily-summary/items/{item_id}
  { "is_reviewed": bool }
  → 204 No Content

PATCH /api/v1/users/me
  { "timezone": "IANA/Timezone" }
  → 200 UserOut
```

## Highlight Rules (v1)

| Rule | Trigger | item_key pattern |
|---|---|---|
| `sla_at_risk` | Inbound in window with no outbound reply, arrived before `window_end - 4h` | `sla_at_risk:conv:{id}` |
| `failed_send_cluster` | ≥3 failed send_requests per account in window | `failed_send_cluster:account:{id}` |
| `repeated_contact` | ≥3 inbound messages from same from_number in window | `repeated_contact:{phone}:conv:{id}` |
