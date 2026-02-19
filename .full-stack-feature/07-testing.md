# Step 7: Testing — Daily Operations Summary

## Test Files Created

### `backend/app/tests/test_summary_service.py` — 24 tests

**TestDayUtcWindow** (5 tests)
- `test_day_utc_window_ist` — IST (UTC+5:30) local midnight converts to UTC correctly
- `test_day_utc_window_est` — EST (UTC-5) local midnight converts correctly
- `test_day_utc_window_utc` — UTC passthrough is a no-op
- `test_day_utc_window_returns_naive_datetimes` — assert no tzinfo on output
- `test_day_utc_window_window_span_is_24h` — `window_end - window_start == timedelta(hours=24)`

**TestComputeKpis** (3 tests)
- `test_compute_kpis_returns_correct_counts` — mock `db.query().scalar()` chain, verify all 6 KPI keys
- `test_compute_kpis_zero_fallback_when_scalar_returns_none` — scalar returns None → 0
- `test_compute_kpis_keys_always_present` — assert `{"inbound_count", "outbound_count", "unresolved_count", "auto_sent_count", "manual_sent_count", "failed_send_count"} == set(result.keys())`

**TestDetectHighlightsSlaAtRisk** (3 tests)
- `test_detect_highlights_sla_at_risk` — one at-risk conversation generates one `sla_at_risk` item with masked phone in description
- `test_detect_highlights_sla_not_triggered` — message inside SLA window generates no items
- `test_detect_highlights_sla_multiple_conversations` — two at-risk convs → two items

**TestDetectHighlightsFailedCluster** (3 tests)
- `test_detect_highlights_failed_cluster_threshold_met` — exactly 3 failures → one item
- `test_detect_highlights_failed_cluster_threshold_not_met` — 2 failures → no item
- `test_detect_highlights_failed_cluster_above_threshold` — 5 failures → one item with correct `fail_count`

**TestDetectHighlightsRepeatedContact** (3 tests)
- `test_detect_highlights_repeated_contact` — 3 inbound from same number → one item with masked phone in description
- `test_detect_highlights_repeated_contact_below_threshold` — 2 messages → no item
- `test_detect_highlights_repeated_contact_above_threshold` — 4 messages → one item with correct `message_count`

**TestDetectHighlightsCombined** (2 tests)
- `test_detect_highlights_empty_window_returns_no_items` — all queries return empty → `[]`
- `test_detect_highlights_all_rules_fire_simultaneously` — set up data triggering all 3 rules; assert 3 items covering all `highlight_type` values

**TestComputeDailySummary** (5 tests)
- `test_compute_daily_summary_idempotent_creates_once` — calling twice with identical data does not create a duplicate row
- `test_compute_daily_summary_idempotent_no_duplicate_items` — upsert replaces, not appends, items
- `test_compute_daily_summary_preserves_reviewed_state` — pre-mark item reviewed; recompute; `is_reviewed` remains True
- `test_compute_daily_summary_new_items_default_unreviewed` — new items default to `is_reviewed=False`
- `test_compute_daily_summary_preserves_only_matching_key` — only matching `item_key` restores review state; new keys start unreviewed

### `backend/app/tests/test_ops_router.py` — 27 tests

**GET /ops/daily-summary** (9 tests)
- `test_get_daily_summary_today` — no date param → resolved to today, returns 200
- `test_get_daily_summary_invalid_date` — future date → 422
- `test_get_daily_summary_invalid_date_format_no_dashes` — `"20240315"` → 422
- `test_get_daily_summary_invalid_date_only_year` — `"2024"` → 422
- `test_get_daily_summary_wrong_account` — `account_id` belonging to different tenant → 404
- `test_get_daily_summary_cache_hit` — `DailySummary` row exists → served from cache, `compute_daily_summary` not called
- `test_get_daily_summary_cache_miss_computes` — no row → `compute_daily_summary` called, result returned
- `test_get_daily_summary_explicit_valid_date` — explicit past date within 90 days → 200
- `test_get_daily_summary_with_timezone_param` — explicit `timezone=Asia/Kolkata` → accepted

**PATCH /ops/daily-summary/items/{item_id}** (8 tests)
- `test_patch_item_review` — `is_reviewed=True` → 204
- `test_patch_item_review_stores_reviewer_id` — `reviewed_by` set to current user id
- `test_patch_item_unreviewed` — `is_reviewed=False` → 204
- `test_patch_item_unreviewed_clears_reviewed_at` — `reviewed_at` set to None on unreviewed
- `test_patch_item_wrong_tenant` — item belongs to different tenant → 404
- `test_patch_item_nonexistent_id` — `item_id=9999` → 404
- `test_patch_item_missing_body_returns_422` — empty body → 422
- `test_patch_item_missing_is_reviewed_field_returns_422` — `{}` body → 422

**PATCH /users/me** (3 tests)
- `test_patch_users_me_timezone_valid` — `"Asia/Kolkata"` → 200, stored
- `test_patch_users_me_timezone_utc` — `"UTC"` → accepted
- `test_patch_users_me_timezone_america_new_york` — `"America/New_York"` → accepted

**TestUserTimezoneUpdateSchema** (5 tests)
- `test_schema_timezone_validator_accepts_valid_iana_zone` — `"Europe/London"` → no error
- `test_schema_timezone_validator_rejects_unknown_timezone` — `"Fake/Zone"` → ValidationError
- `test_schema_timezone_validator_rejects_empty_string` — `""` → ValidationError
- `test_schema_timezone_validator_rejects_string_with_spaces` — `"US/Eastern Time"` → ValidationError
- `test_schema_timezone_validator_rejects_abbreviation_ist` — `"IST"` → ValidationError
- `test_schema_timezone_validator_rejects_garbage_abbreviation` — `"PDT"` → ValidationError (note: `"EST"` is a valid POSIX alias on macOS, so `"PDT"` is used instead)

**PATCH /users/me — invalid timezone** (1 test)
- `test_patch_users_me_invalid_timezone_rejected` — `"Not/Real"` → 422 with informative detail

## Final Run Result

```
51 passed in 0.22s
```

## Issues Found and Fixed During Testing

### 1. Phone masking in test assertions
**Root cause**: Tests were asserting `raw_phone in item.description`, but `_detect_highlights` stores masked phones (`_mask_phone()`).
**Fix**: Updated test assertions to check for the masked form, e.g. `"+15***6543"` and `masked_phone in item.description`.

### 2. SLA query projection — tuple unpacking
**Root cause**: Tests expected full Conversation ORM objects, but the performance-fixed query projects `(id, account_id, customer_phone)` tuples.
**Fix**: Tests restructured to work with tuple returns; `_run()` helper in test class calls `_detect_highlights()` directly.

### 3. Test mock for `from_orm_with_items`
**Root cause**: Router tests mocked `from_orm_with_items` to return a plain dict; FastAPI response model validation rejects dicts.
**Fix**: Mock now returns a proper `DailySummaryOut` Pydantic object.

### 4. `raise_server_exceptions` for 422 tests
**Root cause**: Default `TestClient(raise_server_exceptions=True)` re-raises Pydantic validation errors instead of returning 422.
**Fix**: Tests expecting 422 use `TestClient(app, raise_server_exceptions=False)`.

### 5. `"EST"` is valid on macOS
**Root cause**: macOS ships `EST` as a POSIX fixed-offset zone in the system zoneinfo, so `ZoneInfo("EST")` succeeds.
**Fix**: Test renamed to `test_schema_timezone_validator_rejects_garbage_abbreviation`; uses `"PDT"` instead (not a valid IANA zone on any platform).

## Test Coverage Summary

| Area | Tests | Coverage |
|------|-------|----------|
| `day_utc_window` | 5 | DST-safe UTC conversion |
| `_compute_kpis` | 3 | All 6 KPI aggregations |
| SLA-at-risk highlight | 3 | Threshold, boundary, multi-conv |
| Failed cluster highlight | 3 | Threshold boundary |
| Repeated contact highlight | 3 | Threshold boundary |
| Combined highlights | 2 | Empty window, all rules |
| `compute_daily_summary` idempotency | 5 | Create/update/upsert/review-preserve |
| GET /ops/daily-summary | 9 | Date validation, cache, account check |
| PATCH /ops/daily-summary/items | 8 | Review/unreview, tenant isolation |
| PATCH /users/me | 4 | Timezone update |
| UserTimezoneUpdate schema | 6 | Accept valid, reject bad |
