# Documentation & Handoff: Context-Aware Conversation History

## What Was Built

A context-aware conversation history selector for the LLM draft generation pipeline. Replaces the naive "last 10 by `received_at DESC` then hard-trim to 5" approach with a relevance-scored, token-budgeted selector that handles outbound messages correctly and de-prioritises low-signal noise.

---

## Files Changed

| File | Type | Summary |
|---|---|---|
| `backend/app/core/config.py` | Modified | Added 6 env-var config constants (bounds-validated) |
| `backend/app/services/rag_service.py` | Modified | 9 new static helpers + feature-flagged `generate_rag_draft` + N+1 fix in `_retrieve_fuzzy` |
| `backend/app/services/llm_service.py` | Modified | Removed `[-5:]` trim; `max_tokens` 150→200; XML delimiter prompt hardening; `_sanitize_user_input` |
| `backend/app/tasks/send_tasks.py` | Modified | Added `received_at=datetime.utcnow()` to outbound `Message` creation (bug fix) |
| `backend/app/tests/test_history_selector.py` | New | 31-test unit suite for all 6 acceptance criteria |
| `backend/app/tests/conftest.py` | New | No-op session fixture override for pure-logic tests |
| `backend/app/alembic/versions/0012_add_wamsg_conversation_index.py` | New | `CREATE INDEX CONCURRENTLY` on `(conversation_id, tenant_id, received_at DESC NULLS LAST)` |

---

## How It Works

### Selection algorithm (single DB query → in-memory scoring)

```
generate_rag_draft(query, conversation_id, ...)
    │
    └─ _select_conversation_history(db, conversation_id, tenant_id, query, now_utc)
            │
            ├─ 1. DB: SELECT ... FROM whatsapp_messages
            │         WHERE conversation_id=X AND tenant_id=Y
            │           AND body_text IS NOT NULL AND body_text != ''
            │         ORDER BY received_at DESC NULLS LAST,
            │                  sent_at DESC NULLS LAST, id DESC
            │         LIMIT 12
            │
            ├─ 2. Normalise: event_at = COALESCE(received_at, sent_at, epoch_min)
            │
            ├─ 3. Filter: same-day messages (fallback to 24h if empty)
            │
            ├─ 4. Score each message:
            │       recency   (0–0.40, half-life 12h)
            │     + same-day  (+0.15)
            │     + inbound   (+0.20)
            │     + keywords  (0–0.25, Jaccard vs query)
            │     − low-signal (−0.30 for emoji/acks)
            │
            ├─ 5. Greedy admit (highest score first, skip-not-break)
            │      until 500-token budget exhausted
            │
            └─ 6. Re-sort by event_at ASC → chronological for LLM
```

### Feature flag behaviour

| `HISTORY_CONTEXT_ENABLED` | `HISTORY_SHADOW_LOG_ENABLED` | Behaviour |
|---|---|---|
| `true` (default) | `false` (default) | New selector only |
| `true` | `true` | New selector + shadow comparison logged |
| `false` | any | Legacy path (original `limit(10)`) |

### Shadow log format (PII-safe)
```json
{
  "event": "history_selector_shadow",
  "conversation_id": 123,
  "tenant_id": 1,
  "now_utc": "2026-02-19T14:00:00",
  "legacy": {"count": 5, "has_outbound": false},
  "new":    {"count": 4, "has_outbound": true, "total_tokens": 187, "same_day_used": true},
  "diverged": true
}
```
No raw `body_text` values are ever logged.

---

## Configuration Reference

| Env var | Default | Range | Description |
|---|---|---|---|
| `HISTORY_CONTEXT_ENABLED` | `true` | bool | Enable new selector |
| `HISTORY_MAX_CANDIDATES` | `12` | 1–100 | Max messages fetched from DB |
| `HISTORY_MAX_TOKENS` | `500` | 50–4000 | Token budget for history section |
| `HISTORY_LOOKBACK_HOURS` | `24` | 1–168 | Fallback window if no same-day messages |
| `HISTORY_SAME_DAY_ENABLED` | `true` | bool | Enable same-day primary rule |
| `HISTORY_SHADOW_LOG_ENABLED` | `false` | bool | Compare old vs new path in logs |

---

## Bug Fixes Included

### 1. NULL `received_at` on outbound messages
**Root cause:** `send_tasks.py` constructed outbound `Message` rows with only `sent_at` set; `received_at` was NULL. The legacy `ORDER BY received_at DESC` sorted these to the bottom and they fell off `.limit(10)`.

**Fix:** `send_tasks.py` line ~116 — added `received_at=datetime.utcnow()` alongside `sent_at`.

**Effect:** Outbound agent replies are now included in conversation context for future drafts.

### 2. `_retrieve_fuzzy` N+1 query
**Root cause:** `KnowledgeSource` lookup was inside the `for chunk in matches` loop — up to 5 identical queries per fuzzy search.

**Fix:** Moved lookup before the loop.

---

## Testing

Run the unit test suite (no database required):
```bash
cd backend
python -m pytest app/tests/test_history_selector.py -v
# Expected: 31 passed
```

Run the full existing test suite:
```bash
python -m pytest app/tests/ -v
```

---

## Before Going Live

1. **Run the migration** (adds the missing index — zero downtime):
   ```bash
   alembic upgrade head
   ```
   > Note: `CREATE INDEX CONCURRENTLY` cannot run inside an Alembic transaction. If your migration runner uses `--transactional-ddl`, run this SQL manually instead.

2. **(Optional) Enable shadow logging in staging:**
   ```
   HISTORY_SHADOW_LOG_ENABLED=true
   ```
   Check logs for `[HISTORY_SHADOW]` entries. Monitor `diverged=true` rate and `new.total_tokens` to confirm the selector is producing tighter context.

3. **Disable shadow logging after validation:**
   ```
   HISTORY_SHADOW_LOG_ENABLED=false  (or just leave as default)
   ```

4. **Future cleanup:** Once the feature is stable, delete the `HISTORY_CONTEXT_ENABLED=false` legacy branch from `rag_service.generate_rag_draft` and the shadow logging block.

---

## Known Limitations

- **Low-signal phrase list is English-only.** Arabic, Spanish, etc. ack phrases are not penalised. They score normally and may consume a small amount of the token budget.
- **Day boundary is UTC.** Tenants in UTC+5:30 will find that midnight local time does not align with the same-day window. A `HISTORY_SAME_DAY_ENABLED=false` env var lets operators use pure 24h mode instead.
- **Token estimation is approximate** (`words × 1.3`). For CJK text this can undercount. The 500-token budget is conservative relative to the model's context window.
- **`CONCURRENTLY` index migration** requires PostgreSQL; the migration will fail on SQLite (not used in production).

---

## Architecture Decision Record

**Decision:** Use in-process scoring over a small candidate set (≤12 rows) rather than adding a vector similarity search over conversation messages.

**Rationale:** Adding `pgvector` embeddings for each message would require:
- Embedding generation on every incoming message (~100ms per call)
- A new vector column and index migration
- Embedding storage cost

For typical WhatsApp conversations (10–50 messages), the deterministic scoring algorithm (recency × keyword Jaccard) is "good enough" and produces predictable, debuggable results. Vector similarity would be the right upgrade path once conversation volumes grow or embedding costs decrease.

**Decision:** History budget is enforced in Python, not SQL.

**Rationale:** `LIMIT` in SQL cannot account for token length of variable-length text. A single 200-word message counts the same as ten 20-word messages under a row-count limit. The greedy Python admission loop solves this correctly at negligible cost for ≤12 candidates.
