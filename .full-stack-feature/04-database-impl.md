# Database Implementation

## Files created / modified

- `backend/app/alembic/versions/0009_add_oauth_fields_to_whatsapp_accounts.py` (new)
  - Adds `waba_id VARCHAR(64)`, `business_id VARCHAR(64)`, `access_token TEXT`,
    `connection_method VARCHAR(16)` — all nullable, safe for existing rows

- `backend/app/db/models.py` (modified)
  - Added `waba_id`, `business_id`, `access_token`, `connection_method` columns to `WhatsAppAccount`

- `backend/app/db/schemas.py` (modified)
  - `WhatsAppAccountOut` now exposes `waba_id`, `business_id`, `connection_method`
  - `access_token` is deliberately excluded from all output schemas
  - `WhatsAppAccountUpdate` updated to allow patching `waba_id`, `business_id`, `connection_method`
  - New `MetaOAuthRequest` schema: `{ code: str, account_id: Optional[int] }`
