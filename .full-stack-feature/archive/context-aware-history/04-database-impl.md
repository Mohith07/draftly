# Database Implementation: Context-Aware Conversation History

## No Schema Migrations Required

All required columns already exist on `whatsapp_messages`:
- `received_at` (DateTime, nullable=True)
- `sent_at` (DateTime, nullable=True)
- `direction` (String, NOT NULL)
- `body_text` (Text, nullable=True)
- `msg_type` (String, NOT NULL)
- `id` (Integer, PK)

The NULL `received_at` on outbound messages is a **write-path bug**, not a schema gap. Fixed in `send_tasks.py`.

## Recommended Index (run manually, no migration file needed)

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

Note: `conversation_id` currently has **no index** — this is a pre-existing performance gap. This CONCURRENTLY index can be applied to production with zero downtime.

## Query Pattern Used in Selector

Single SQLAlchemy query with `.nullslast()` ordering + `LIMIT 12`:
```sql
SELECT id, direction, body_text, msg_type, received_at, sent_at
FROM whatsapp_messages
WHERE conversation_id = :cid AND tenant_id = :tid
  AND body_text IS NOT NULL AND body_text != ''
ORDER BY received_at DESC NULLS LAST,
         sent_at DESC NULLS LAST,
         id DESC
LIMIT 12;
```

All scoring and filtering happens in Python — no additional DB round-trips.
