# Backend Implementation: Context-Aware Conversation History

## Files Modified

### 1. `backend/app/core/config.py`
Added 6 new env-var config constants after `WEBHOOK_SECRET`:
```python
HISTORY_CONTEXT_ENABLED = os.getenv("HISTORY_CONTEXT_ENABLED", "true").lower() == "true"
HISTORY_MAX_CANDIDATES = int(os.getenv("HISTORY_MAX_CANDIDATES", "12"))
HISTORY_MAX_TOKENS = int(os.getenv("HISTORY_MAX_TOKENS", "500"))
HISTORY_LOOKBACK_HOURS = int(os.getenv("HISTORY_LOOKBACK_HOURS", "24"))
HISTORY_SAME_DAY_ENABLED = os.getenv("HISTORY_SAME_DAY_ENABLED", "true").lower() == "true"
HISTORY_SHADOW_LOG_ENABLED = os.getenv("HISTORY_SHADOW_LOG_ENABLED", "true").lower() == "true"
```

### 2. `backend/app/services/rag_service.py`
- Added module-level imports: `math`, `re`, `unicodedata`, `timedelta`
- Added `_EPOCH_MIN` sentinel and `_LOW_SIGNAL_PHRASES` frozenset
- Added 7 new static methods on `RAGService`:
  - `_resolve_event_at` — COALESCE(received_at, sent_at, epoch_min)
  - `_is_same_day` — UTC calendar day comparison
  - `_within_lookback` — hours-based window check
  - `_estimate_tokens` — word_count × 1.3 approximation
  - `_is_emoji_only` — unicode category check
  - `_is_low_signal` — emoji-only or short ack phrase detection
  - `_keyword_overlap` — Jaccard-like token overlap with query
  - `_score_message` — composite score (recency + same-day + inbound + keyword − low-signal)
  - `_select_conversation_history` — full orchestrator (single DB query + in-memory scoring)
- Replaced naive `received_at.desc().limit(10)` history fetch in `generate_rag_draft` with feature-flagged new selector + legacy fallback + shadow logging
- Fixed N+1 bug in `_retrieve_fuzzy`: source lookup moved outside the `for chunk in chunks` loop

### 3. `backend/app/services/llm_service.py`
- Removed `[-5:]` hard-trim from `_format_conversation_history` (selector now owns budget)
- Raised `max_tokens=150 → 200` in both `generate_rag_draft` and `generate_simple_draft`
- Wrapped customer message in `<customer_message>...</customer_message>` XML delimiters in both prompts (prompt injection hardening)

### 4. `backend/app/tasks/send_tasks.py`
- Added `received_at=datetime.utcnow()` to outbound `Message` construction in `dispatch_send_request_task`
- Fixes the NULL `received_at` bug that caused outbound messages to be silently excluded from history

## Files Created

### 5. `backend/app/tests/test_history_selector.py`
New unit test file covering all 6 acceptance criteria:
- `TestResolveEventAt` — `_resolve_event_at` fallback logic
- `TestTemporalFilters` — same-day, 24h fallback, empty-pool cases
- `TestTokenBudget` — token estimation, budget enforcement
- `TestScoring` — all scoring components with numeric assertions
- `TestFeatureFlag` — config types, chronological ordering invariant
- `TestOutboundNullReceivedAt` — outbound NULL received_at included via sent_at fallback

All tests use `unittest.mock.MagicMock` for DB — no real DB required.

## No Frontend Changes

This is a backend-only change. No UI or API contract changes.

## Verification

All 5 files parsed cleanly with Python `ast.parse()`. No syntax errors.
