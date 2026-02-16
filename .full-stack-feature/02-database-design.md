# Database Design: WhatsApp Embedded Signup

## Entity Changes

Only the existing `whatsapp_accounts` table requires changes. No new tables are needed.

### New columns on `whatsapp_accounts`

| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `waba_id` | VARCHAR(64) | YES | NULL | WhatsApp Business Account ID from Meta |
| `business_id` | VARCHAR(64) | YES | NULL | Meta Business Manager ID |
| `access_token` | TEXT | YES | NULL | Per-account permanent user access token |
| `connection_method` | VARCHAR(16) | YES | NULL | `'oauth'` or `'manual'` — informational |

### Why no new table?
All four columns logically belong to the `WhatsAppAccount` entity. There's no separate
"OAuth credential" entity needed — each account has exactly one set of credentials.

### Schema after migration

```sql
ALTER TABLE whatsapp_accounts
  ADD COLUMN waba_id         VARCHAR(64)  NULL,
  ADD COLUMN business_id     VARCHAR(64)  NULL,
  ADD COLUMN access_token    TEXT         NULL,
  ADD COLUMN connection_method VARCHAR(16) NULL;
```

## Migration Strategy

**Migration file:** `backend/app/alembic/versions/0009_add_oauth_fields_to_whatsapp_accounts.py`

- All four columns are `nullable=True` with no default — safe for existing rows
- Existing accounts with credentials stored in env vars continue to work unchanged;
  the new columns will be NULL for them
- No data migration needed — existing accounts are unaffected

## Indexing Strategy

No additional indexes needed:
- Accounts are always looked up by `id`, `tenant_id`, or `user_id` — existing indexes cover this
- `waba_id` is not queried directly in any hot path

## Query Patterns

### After OAuth exchange (write)
```python
db.query(WhatsAppAccount).filter(WhatsAppAccount.id == account_id).update({
    "waba_id": waba_id,
    "business_id": business_id,
    "access_token": access_token,
    "phone_number_id": phone_number_id,
    "phone_number": display_number,
    "status": "connected",
    "connection_method": "oauth",
})
```

### Send message (read) — picks up per-account token
```python
account = db.query(WhatsAppAccount).filter(
    WhatsAppAccount.id == account_id,
    WhatsAppAccount.tenant_id == tenant_id,
).first()
token = account.access_token or config.WHATSAPP_ACCESS_TOKEN  # fallback to env var
```

### API response — access_token MUST NOT be returned
`WhatsAppAccountOut` schema must not include `access_token`. The field is write-only.

## Data Access Notes

- `access_token` is sensitive. It should not appear in any `Out` Pydantic schema.
- For a hardened production deployment, `access_token` should be encrypted at the
  database layer (e.g., pgcrypto). That is out of scope here but the column design
  supports it (TEXT type, no length constraint).
