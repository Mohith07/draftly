# Step 8: Deployment — Daily Operations Summary

## Migration Sequence

Apply migrations in order:

```bash
# From backend/
alembic upgrade 0013_add_timezone_to_users
alembic upgrade 0014_add_daily_summaries_tables
alembic upgrade 0015_fix_daily_summaries_unique_and_sr_indexes
```

**0013** — Adds `timezone VARCHAR(64)` to `users` table (nullable with `server_default='UTC'`).
**0014** — Creates `daily_summaries` and `daily_summary_items` tables with all indexes and the partial index for unreviewed items.
**0015** — Fixes the `daily_summaries` tenant+account+date index from plain→UNIQUE; adds composite index on `send_requests(tenant_id, queued_at, status)`.

> These migrations are non-destructive and safe to run against production with zero downtime.

## Backend Changes

No new Python dependencies are required. All imports (`zoneinfo`, `dataclasses`) are Python 3.9 stdlib.

### New / Modified Files

| File | Type |
|------|------|
| `app/db/models.py` | Modified — added `DailySummary`, `DailySummaryItem`, `timezone` on `User` |
| `app/db/schemas.py` | Modified — added `DailySummaryOut`, `SummaryItemPatch`, `UserTimezoneUpdate` |
| `app/services/summary_service.py` | New |
| `app/tasks/summary_tasks.py` | New |
| `app/api/api_v1/routers/ops.py` | New |
| `app/api/api_v1/routers/users.py` | Modified — added `PATCH /users/me` |
| `app/core/celery_app.py` | Modified — added beat schedule |
| `app/api/api_v1/routers/__init__.py` | Modified — exports `ops_router` |
| `app/tasks/__init__.py` | Modified — exports `generate_daily_summaries_task` |
| `app/main.py` | Modified — registers `ops_router` |

### Celery Beat Schedule

The beat scheduler runs `generate_daily_summaries_task` every hour at minute 5 (`crontab(minute="5")`). This requires:

1. A Celery beat process running alongside the worker.
2. The beat process has access to the same Redis broker and PostgreSQL DB.

In Docker Compose:
```yaml
celery-beat:
  command: celery -A app.core.celery_app beat --loglevel=info
  # same image / env as celery-worker
```

If the deployment already has a `celery-worker` service, add a `celery-beat` service pointing at the same image.

## Frontend Changes

### New / Modified Files

| File | Type |
|------|------|
| `frontend/src/admin/pages/DailySummaryPage.tsx` | New |
| `frontend/src/admin/pages/SettingsPage.tsx` | Modified — timezone selector added |
| `frontend/src/admin/Menu.tsx` | Modified — "Operations" group |
| `frontend/src/admin/Admin.tsx` | Modified — `/daily-summary` route |

No new npm packages required. Uses existing MUI 5 and React-Admin 4 components.

### Build / Deploy

Standard frontend build:
```bash
npm run build   # from frontend/
```
The new route `/daily-summary` and the sidebar "Operations" group are automatically included.

## Environment Variables

No new environment variables. The feature uses the existing:
- `DATABASE_URL` / `SQLALCHEMY_DATABASE_URI`
- `CELERY_BROKER_URL` / Redis connection

## Rollback Plan

1. Run `alembic downgrade 0012` to drop the three new migrations.
2. Redeploy the previous frontend build.
3. No data loss risk — rollback drops the two new tables entirely.

## Health Checks After Deploy

1. Hit `GET /api/v1/ops/daily-summary` — should return 200 (empty KPIs on first call).
2. Check Celery beat logs at minute 5 of the first hour — should see `[SUMMARY_TASK] Starting hourly daily summary generation`.
3. After beat runs, `GET /api/v1/ops/daily-summary` should return cached KPIs (fast, no on-demand compute).
