# Database Implementation: Daily Operations Summary

## Files Modified / Created

### Modified: `backend/app/db/models.py`
- Added `Date`, `UniqueConstraint` to SQLAlchemy imports
- Added `timezone = Column(String(64), nullable=True, server_default="UTC")` to `User` model
- Added new `DailySummary` model with KPI columns, audit columns, and relationship to items
- Added new `DailySummaryItem` model with highlight type, item_key, review state columns

### Created: `backend/app/alembic/versions/0013_add_timezone_to_users.py`
- Revision: `0013_add_timezone_to_users`
- Revises: `0012_add_wamsg_conversation_index`
- Adds `timezone VARCHAR(64)` column to `users` with 3-step nullable→backfill→default pattern

### Created: `backend/app/alembic/versions/0014_add_daily_summaries_tables.py`
- Revision: `0014_add_daily_summaries_tables`
- Revises: `0013_add_timezone_to_users`
- Creates `daily_summaries` table with all KPI + audit columns
- Creates `daily_summary_items` table with CASCADE FK on summary_id
- Creates indexes: `ix_daily_summaries_tenant_account_date`, `ix_daily_summary_items_summary_id`, `ix_daily_summary_items_tenant_id`, partial index `ix_daily_summary_items_unreviewed WHERE is_reviewed = false`

### Modified: `backend/app/db/schemas.py`
- Added `timezone: Optional[str] = None` to `UserOut`
- Added `UserTimezoneUpdate` schema with IANA validation via `ZoneInfo`
- Added `SummaryKPI`, `SummaryItemOut`, `DailySummaryOut` (with `from_orm_with_items` classmethod), `SummaryItemPatch` schemas

## Key Design Notes

- `summary_date` stored as `String(10)` ("YYYY-MM-DD") to avoid ambiguity with UTC date columns
- Unique constraint `(tenant_id, account_id, summary_date)` on `daily_summaries` allows per-account and all-accounts (account_id=NULL) rows
- Partial index `WHERE is_reviewed = false` on `daily_summary_items` keeps index size bounded as reviewed rows accumulate
- `item_key` on `DailySummaryItem` enables preserving `is_reviewed` state across recomputations
