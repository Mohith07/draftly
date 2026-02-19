# Testing & Validation: Context-Aware Conversation History

## Test Suite

**File:** `backend/app/tests/test_history_selector.py`
**Test run:** 31 tests — 31 passed, 0 failed

### Test classes and coverage

| Class | Tests | What it covers |
|---|---|---|
| `TestResolveEventAt` | 4 | `_resolve_event_at` COALESCE fallback logic |
| `TestTemporalFilters` | 6 | Same-day primary rule, 24h fallback, boundary conditions |
| `TestTokenBudget` | 4 | Token estimation formula, budget enforcement |
| `TestScoring` | 10 | Recency decay, inbound boost, same-day boost, keyword Jaccard, low-signal penalty, emoji detection, ack phrase list |
| `TestFeatureFlag` | 3 | Config type assertions, empty-pool handling, chronological order invariant |
| `TestOutboundNullReceivedAt` | 4 | NULL `received_at` fallback to `sent_at`, ghost-row exclusion |

### Issues found and fixed during test run

1. **`conftest.py` session fixture clash** — Root-level `conftest.py` auto-creates a PostgreSQL test DB; the pure-logic tests don't need it. Fixed by creating `backend/app/tests/conftest.py` with a no-op override.

2. **`_is_emoji_only` missing `"Sk"` category** — Skin-tone modifier emoji (e.g. `🙏🏽`) use Unicode category `Sk` (Symbol, Modifier), which was not in the allowed category set. Fixed by adding `"Sk"` to the set in `rag_service.py`.

---

## Security Findings

| # | Severity | Finding | Resolution |
|---|---|---|---|
| 1 | **HIGH** | Prompt injection via XML delimiter bypass — customer could embed `</customer_message>` to escape the boundary | **Fixed** — `_sanitize_user_input()` strips delimiter tags from `query` before interpolation; system prompt now explicitly instructs model to treat `<customer_message>` content as untrusted input |
| 2 | MEDIUM | Access token prefix (8 chars) logged in cleartext | **Pre-existing**, noted in docs — not introduced by this feature |
| 3 | MEDIUM | Shadow log materialized `legacy_history` list in scope (PII-adjacent risk) | **Fixed** — added code comment warning not to log; shadow log only emits counts/booleans |
| 4 | LOW | No bounds validation on integer config env vars | **Fixed** — `HISTORY_MAX_CANDIDATES` clamped to [1, 100], `HISTORY_MAX_TOKENS` to [50, 4000], `HISTORY_LOOKBACK_HOURS` to [1, 168] |
| 5 | LOW | `received_at` semantic misuse on outbound messages | **Accepted** — intentional fix; `received_at` documents when the message entered the system regardless of direction; note added in `send_tasks.py` |
| 6 | INFO | SQL injection — no issues found | N/A |
| 7 | LOW | Shadow logging default-on doubles DB load | **Fixed** — default changed to `"false"` |
| 8 | LOW | Exception messages may leak internal details | **Pre-existing**, noted |

---

## Performance Findings

| # | Impact | Finding | Resolution |
|---|---|---|---|
| 1 | **HIGH** | Missing composite index on `whatsapp_messages(conversation_id)` — full table scan on every draft generation | **Fixed** — migration `0012_add_wamsg_conversation_index.py` adds `CREATE INDEX CONCURRENTLY ix_wamsg_conv_tenant_received ON whatsapp_messages (conversation_id, tenant_id, received_at DESC NULLS LAST)` |
| 2 | **HIGH** | Shadow log default-on executes second DB query per draft generation | **Fixed** — default changed from `"true"` to `"false"` |
| 3 | MEDIUM | Shadow log filter parity — legacy query missing `body_text IS NOT NULL` makes divergence metric inaccurate | **Fixed** — added matching body_text filters to legacy shadow query |
| 4 | LOW | `math.log(2)` recomputed on every `_score_message` call | **Fixed** — hoisted to module-level `_LN2` constant |
| 5 | LOW | `_retrieve_fuzzy` N+1 source lookup was inside chunk loop | **Fixed** — moved outside loop in Step 5 implementation |
| 6 | LOW | In-memory scoring loop overhead (≤12 items) | No action — negligible at current candidate ceiling |

---

## Action Items Resolved

All Critical and High findings from both security and performance reviews have been addressed:

1. ✅ Prompt injection sanitization (`_sanitize_user_input` + system prompt instruction)
2. ✅ `HISTORY_SHADOW_LOG_ENABLED` default changed to `"false"`
3. ✅ Composite index migration created (`0012_add_wamsg_conversation_index.py`)
4. ✅ Integer config bounds validation added
5. ✅ Shadow log filter parity fixed
6. ✅ `_LN2` constant hoisted
7. ✅ `_is_emoji_only` `"Sk"` category fix applied
