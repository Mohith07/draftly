# Backend Implementation

## Files created / modified

### New files
- `backend/app/services/meta_oauth_service.py`
  - `MetaAPIError` exception class (carries `meta_code` for precise error mapping)
  - `MetaOAuthService` with three async methods:
    - `exchange_code_for_token(code)` → User Access Token via `/oauth/access_token`
    - `get_waba_and_business(token)` → `(waba_id, business_id)` via `/me/businesses`
    - `get_phone_number(token, waba_id)` → `(phone_number_id, display_number)` via `/{waba_id}/phone_numbers`
  - All calls use `httpx.AsyncClient` with 10s timeout
  - Singleton `meta_oauth_service` instance

- `backend/app/alembic/versions/0009_add_oauth_fields_to_whatsapp_accounts.py` (covered in DB step)

### Modified files
- `backend/app/core/config.py` — added `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_API_VERSION`
- `backend/.env.example` — documented new env vars
- `backend/app/db/schemas.py` — `MetaOAuthRequest`, updated `WhatsAppAccountOut`/`WhatsAppAccountUpdate`
- `backend/app/db/models.py` — new columns on `WhatsAppAccount`
- `backend/app/api/api_v1/routers/accounts.py` — new `POST /accounts/meta-oauth` endpoint
- `backend/requirements.txt` — `httpx[asyncio]==0.28.1`

## Endpoint: POST /api/v1/accounts/meta-oauth

Request: `{ "code": "<meta_oauth_code>", "account_id": 42 }`
Response: `WhatsAppAccountOut` (no access_token)

Error mapping:
- Meta error code 100/190 → 400 `oauth_failed`
- Other Meta errors → 502 `meta_api_error`
- Config missing → 500 `internal_error`
- Account not found → 404
