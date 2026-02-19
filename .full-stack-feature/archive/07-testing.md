# Review & Improvements: Inbound Media Processing

## Issues Found & Fixed

### Critical (fixed before this session ended)

| ID | Finding | Fix Applied |
|----|---------|-------------|
| C-1 | SSRF via unvalidated Meta CDN download URL | Added `urlparse` hostname allowlist in `download_media` (`.facebook.com`, `.whatsapp.net`, `.fbcdn.net`, `.cdninstagram.com`) + `follow_redirects=False` |
| C-2 | Bearer token forwarded on redirect to attacker server | `follow_redirects=False` on httpx client prevents token leakage |
| C-3 | Webhook signature verification bypassed when `WEBHOOK_SECRET=""` | Pre-existing issue — not introduced by this feature; logged as known debt |

### High (fixed)

| ID | Finding | Fix Applied |
|----|---------|-------------|
| H-1 | No file size limit before loading into memory — OOM risk | `check_file_size()` in `InboundMediaService`; pre-download check in `download_media` using Meta's `file_size` field; post-download check as safety net |
| H-2 | `OPENAI_API_KEY` not guarded — confusing AuthenticationError | Lazy `openai_client` property raises `RuntimeError` with clear message if key absent |
| H-3 | Resolved MIME type not re-validated against allowlist | Re-validate `effective_mime` via `is_supported()` inside task before extraction |
| H-4 | xlrd unbounded row iteration — formula bomb / DoS | `MAX_ROWS_PER_SHEET = 10_000` limit with truncation notice |
| H-5 | Media URL with embedded Meta CDN tokens stored verbatim in DB | Accepted — Meta CDN URLs are time-limited by design; flagged as known behaviour |

### Medium (fixed)

| ID | Finding | Fix Applied |
|----|---------|-------------|
| M-1 | Multiple `asyncio.run()` per task — event loop conflicts with gevent/eventlet | `summarize_inbound_media` made synchronous (Together SDK is sync); task now has exactly one `asyncio.run()` call |
| M-2 | SQLAlchemy JSONB mutation detection fragility | Explicit comment explaining why new-dict-reassign pattern is required |
| M-6 | Unbounded extracted text stored in JSONB column | `MAX_STORED_TEXT = 50_000` chars with truncation before storing |

### Medium (pre-existing, not in scope)

| ID | Finding | Status |
|----|---------|--------|
| M-3 | Webhook verify token not constant-time compared | Pre-existing — out of scope for this feature |
| M-4 | `int(challenge)` cast without validation | Pre-existing — out of scope |
| M-5 | Customer phone numbers logged in plaintext | Pre-existing — out of scope |

### Low (fixed)

| ID | Finding | Fix Applied |
|----|---------|-------------|
| L-1 | OpenAI client created per call — new HTTP pool every time | Lazy singleton via `openai_client` property on `InboundMediaService` |
| L-4 | `summarize_inbound_media` declared `async` but uses sync client | Method is now `def` (synchronous) — no async overhead |

### Performance fixes

| ID | Finding | Fix Applied |
|----|---------|-------------|
| P-1 | Retry policy silently inactive (`task_annotations` ignores `autoretry_for`) | Moved retry config to task decorator: `bind=True, max_retries=3, default_retry_delay=60`; uses `self.retry(exc=e)` |
| P-4 | XLS column alignment destroyed by empty-cell filter | Fixed `extract_text_from_xls` to preserve empty columns (matching XLSX behaviour) |
| P-7 | Scalar 60s download timeout inadequate for large files | Replaced with structured `httpx.Timeout(connect=10, read=180)` |
| P-6 | Image caption discarded — GPT-4o had no customer context | Caption extracted from `raw_payload` and passed to `extract_text_from_image` |

## Files Modified in This Review Pass

| File | Changes |
|------|---------|
| `backend/app/services/inbound_media_service.py` | OpenAI client singleton; file size guard; caption param on image; XLS row limit + column alignment fix; OPENAI_API_KEY check |
| `backend/app/services/whatsapp_service.py` | SSRF domain allowlist; `follow_redirects=False`; pre+post size checks; structured `httpx.Timeout`; `file_bytes` captured inside context manager |
| `backend/app/services/llm_service.py` | `summarize_inbound_media` made synchronous |
| `backend/app/tasks/document_tasks.py` | `bind=True`; `self.retry()`; MIME re-validation; removed second `asyncio.run()`; JSONB truncation; explicit comment on mutation pattern |

## Remaining Known Debt (not fixed — pre-existing or out-of-scope)

1. **C-3 Webhook bypass**: `WEBHOOK_SECRET` defaults to `""` which disables signature verification. Must be set in production.
2. **M-3 Timing attack on verify token**: Use `hmac.compare_digest` instead of `==` in webhook GET handler.
3. **M-4 `int(challenge)`**: Wrap in try/except or validate before cast.
4. **M-5 PII in logs**: Phone numbers logged plaintext — compliance risk.
5. **`task_annotations` retry bug**: The global Celery config uses `task_annotations` for `autoretry_for` which Celery ignores — all other tasks have no actual retry logic.
