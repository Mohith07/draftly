# Requirements: Context-Aware Conversation History for Draft Generation

## Problem Statement

The LLM draft generator in `rag_service.generate_rag_draft` uses a naive history strategy: it fetches the
last 10 messages ordered by `received_at DESC`, then `llm_service._format_conversation_history` hard-trims
to the last 5 non-empty lines. This causes two concrete pain points for agents using the Draftly UI:

1. **Draft quality degrades with irrelevant context**: The LLM receives stale messages from days-old threads
   or low-signal acknowledgements ("ok", "thanks", "👍") alongside — or instead of — the current conversation,
   producing drafts that miss the customer's actual intent.
2. **Outbound messages are silently dropped**: Outbound messages are written with `sent_at` only; `received_at`
   is `NULL`. The `ORDER BY received_at DESC` sorts these to the bottom and they fall off the `.limit(10)` window,
   making the LLM unaware of what the agent already replied.

The combined effect: poor draft quality and missing context, eroding agent trust in the auto-draft feature.

## Acceptance Criteria

- [ ] **History selector** implements same-day primary rule, 24-hour fallback, 12-message candidate cap, and 500-token budget
- [ ] **Outbound messages** with NULL `received_at` are correctly included via normalised `event_at` (falls back to `sent_at`)
- [ ] **Scoring** down-ranks low-signal messages (pure emoji, "ok", "thanks") and boosts inbound + keyword-overlap
- [ ] **Feature flag** `HISTORY_CONTEXT_ENABLED` toggles between new selector and legacy path at runtime without code deploy
- [ ] **Shadow logging** (when `HISTORY_SHADOW_LOG_ENABLED=true`) emits `legacy_count`, `new_count`, `legacy_est_tokens`, `new_est_tokens`, included message IDs and reasons — **no raw message body text** (PII-safe)
- [ ] **Unit tests** cover all 6 plan scenarios: same-day, 24h fallback, token-cap trimming, low-signal penalty, chronological ordering, outbound-only `sent_at`
- [ ] **No public API contract changes** — behaviour change is internal to draft generation pipeline
- [ ] Research on additional improvements to the RAG/history pipeline is incorporated where practical

## Scope

### In Scope
- New `_select_conversation_history` helper and private sub-helpers in `backend/app/services/rag_service.py`
- Replacing the existing `.order_by(received_at.desc()).limit(10)` fetch in `generate_rag_draft`
- Updating `_format_conversation_history` in `backend/app/services/llm_service.py` to remove hard `[-5:]` trim
- Extending the internal history dict shape: `{ message_id, direction, body_text, msg_type, event_at, included_reason, score }`
- Adding 6 new config variables to `backend/app/core/config.py` (env-var pattern)
- Fixing outbound `received_at=NULL` bug in `backend/app/tasks/send_tasks.py`
- Feature-flag + shadow logging in `generate_rag_draft`
- Unit tests in `backend/app/services/tests/test_history_selection.py`

### Out of Scope
- Tenant timezone schema changes (day boundary stays UTC)
- Frontend changes
- Model / LLM provider changes
- Config admin UI (env vars only)
- Per-tenant config overrides (shared config for all tenants in this iteration)
- Vector similarity search over conversation history
- Public API contract changes

## Technical Constraints

- **Sync SQLAlchemy**: all DB calls in `rag_service` remain synchronous; no async ORM patterns introduced
- **No new heavy dependencies**: token estimation uses simple `len(text.split()) * 1.3` approximation; no tiktoken
- **Lightweight selector**: selection logic runs in the hot path of draft generation; must be a single DB query + in-memory scoring (no extra DB round-trips)
- **Python standard library + existing deps only** for the selector code

## Technology Stack

- **Backend**: FastAPI (Python 3.11+)
- **Database**: PostgreSQL via SQLAlchemy ORM (synchronous sessions)
- **Task queue**: Celery + Redis
- **LLM**: Together AI (`meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo`) — unchanged
- **No frontend changes required**

## Dependencies / Affected Services

The following files must be touched or are affected:

| File | Change |
|------|--------|
| `backend/app/core/config.py` | Add 6 history config vars |
| `backend/app/services/rag_service.py` | Add selector helpers + replace fetch path + shadow logging |
| `backend/app/services/llm_service.py` | Remove `[-5:]` hard trim; consume extended shape |
| `backend/app/tasks/send_tasks.py` | Set `received_at=sent_at` on outbound Message creation |
| `backend/app/tasks/document_tasks.py` | No change required — calls `rag_service.generate_rag_draft` which picks up new selector automatically |
| `backend/app/services/tests/test_history_selection.py` | New unit test file |

## Configuration

- Stack: FastAPI + PostgreSQL + SQLAlchemy + Celery/Redis
- API Style: REST (no new endpoints; internal change only)
- Complexity: medium
