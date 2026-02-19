# Inbound Media Processing

WhatsApp customers can send images and documents to a support inbox. This feature downloads, extracts, and summarizes that content so the existing RAG draft pipeline can generate a reply — exactly the same as it does for text messages.

---

## Supported Types

| WhatsApp type | MIME types | Extraction method |
|---------------|------------|-------------------|
| `image` | `image/jpeg`, `image/png`, `image/webp` | GPT-4o vision |
| `document` | `application/pdf` | pypdf |
| `document` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | openpyxl |
| `document` | `application/vnd.ms-excel` | xlrd |

Everything else (audio, video, stickers, reactions) is logged and skipped — no task queued.

---

## Data Flow

```
WhatsApp webhook (image or document)
  └─► webhooks.py
        Extract: media_id, mime_type, caption/filename as initial body_text
        Save message to DB
        Queue: process_inbound_media_task
                │
                ├─► whatsapp_service.download_media()
                │     GET /v19.0/{media_id}?phone_number_id=...  → URL + mime_type + file_size
                │     GET {url}  → file bytes
                │
                ├─► image:    inbound_media_service.extract_text_from_image()   [GPT-4o vision]
                │   document: inbound_media_service.extract_text_from_document() [pypdf / openpyxl / xlrd]
                │
                ├─► document only: llm_service.summarize_inbound_media()  [Together AI Llama 3.1 70B]
                │
                ├─► message.body_text  = summary (or GPT-4o description for images)
                │   message.media_url  = CDN download URL
                │   message.raw_payload["media_extracted_text"] = full extracted text (≤ 50,000 chars)
                │
                └─► Queue: generate_rag_draft_task   ← existing pipeline, unchanged
                      rag_service.semantic_search(query=message.body_text)
                      llm_service.generate_draft(context, query)
                      Draft saved → auto-send evaluated
```

### Why summaries, not raw text

`message.body_text` is used directly as the vector embedding query in `rag_service.semantic_search()`. A raw 20-page PDF produces a poor embedding and noisy fuzzy matches. A 2–3 sentence summary produces a semantically precise query. Full extracted text is preserved in `raw_payload["media_extracted_text"]` for audit purposes.

Images skip the summarization step — GPT-4o already returns a concise description.

---

## Files Changed

| File | Change |
|------|--------|
| `backend/requirements.txt` | Added `xlrd>=2.0.1` |
| `backend/app/services/inbound_media_service.py` | **New.** GPT-4o vision extraction, XLS parsing, `is_supported()` helper |
| `backend/app/services/whatsapp_service.py` | Added `download_media()` |
| `backend/app/services/llm_service.py` | Added `summarize_inbound_media()` |
| `backend/app/tasks/document_tasks.py` | Added `process_inbound_media_task` Celery task |
| `backend/app/api/api_v1/routers/webhooks.py` | Capture `media_id` + `mime_type`; route image/document to media task |

No DB migration needed — `media_url` and `raw_payload` columns already existed on `whatsapp_messages`.

---

## Configuration

| Environment variable | Required | Description |
|----------------------|----------|-------------|
| `OPENAI_API_KEY` | Yes (for images) | GPT-4o vision API key. If absent, image messages are skipped with a `RuntimeError` logged. |
| `TOGETHER_API_KEY` | Yes (for documents) | Used by `summarize_inbound_media()`. Existing requirement. |
| `MAX_FILE_SIZE_MB` | No | Ceiling for inbound media (default: 20 MB). Files exceeding this are rejected before and after download. |

---

## Security Hardening

| Issue | Fix |
|-------|-----|
| **SSRF** — unvalidated download URL from Meta API | `urlparse` hostname allowlist: `.facebook.com`, `.whatsapp.net`, `.fbcdn.net`, `.cdninstagram.com` |
| **Token leak on redirect** — `Authorization` header forwarded to attacker | `follow_redirects=False` on the download client |
| **OOM / unbounded download** | Pre-download check using Meta's `file_size` field; post-download byte count; per-extractor `check_file_size()` |
| **Missing API key guard** | Lazy `openai_client` property raises `RuntimeError` with a clear message if `OPENAI_API_KEY` is absent |
| **MIME type bypass** — resolved MIME differs from webhook MIME | `is_supported()` re-validated on `effective_mime` inside the task |
| **xlrd formula bomb** | `MAX_ROWS_PER_SHEET = 10_000` with truncation notice |
| **Credentials in Celery args** | `account.id` passed to task; `access_token` fetched from DB inside the task — never in broker |

---

## Reliability

| Issue | Fix |
|-------|-----|
| **Retry policy inactive** — `task_annotations` + `autoretry_for` silently ignored by Celery | `bind=True, max_retries=3, default_retry_delay=60` on decorator; `self.retry(exc=e)` in handler |
| **Multiple `asyncio.run()` per task** — conflicts with gevent/eventlet pools | `summarize_inbound_media` made synchronous (Together SDK is sync); single `asyncio.run()` per task |
| **OpenAI client per call** — new TLS pool on every image | Lazy singleton via `openai_client` property on `InboundMediaService` |
| **XLS column alignment** — empty cells filtered before tab-join, destroying table structure | Empty cells preserved as `""`, matching the XLSX extractor behaviour |
| **Caption context lost** — customer caption not sent to GPT-4o | Caption extracted from `raw_payload` and forwarded to the vision prompt |
| **Download timeout too tight** — scalar 60s fails large files | `httpx.Timeout(connect=10, read=180)` structured timeout |
| **Unbounded JSONB** | `MAX_STORED_TEXT = 50_000` chars before writing to `raw_payload` |
| **SQLAlchemy JSONB mutation** | New dict reassigned (not mutated in-place) to trigger change detection |

---

## Known Debt

These issues are **pre-existing** and were not introduced by this feature.

| ID | Issue | Location |
|----|-------|----------|
| C-3 | `WEBHOOK_SECRET=""` disables signature verification entirely. **Must be set in production.** | `config.py`, `webhooks.py:23` |
| M-3 | Webhook verify token compared with `==` instead of `hmac.compare_digest` (timing attack) | `webhooks.py:43` |
| M-4 | `int(challenge)` cast without validation — raises 500 on non-numeric input | `webhooks.py:44` |
| M-5 | Customer phone numbers logged in plaintext — GDPR / compliance risk | `webhooks.py:185` |
| — | All other Celery tasks use `task_annotations` + `autoretry_for` which is silently ignored — none of them actually retry | `celery_app.py:14-20` |

---

## Testing Checklist

1. **Image with text** — Send a screenshot of an order confirmation. Verify `message.body_text` contains a GPT-4o description, `media_url` is set, and a draft is created.
2. **Image without text** — Send a product photo. Verify GPT-4o returns a description and a draft is still generated.
3. **Image with caption** — Include a caption ("this order number is wrong"). Verify the caption appears in the vision prompt context.
4. **PDF** — Send an invoice. Verify `raw_payload["media_extracted_text"]` has the full text, `body_text` has the LLM summary, and a draft is generated.
5. **XLSX** — Send a spreadsheet. Verify tab-separated extraction with correct column alignment.
6. **XLS (legacy)** — Same as XLSX via xlrd.
7. **Oversized file** — Send a file > `MAX_FILE_SIZE_MB`. Verify it is rejected before download with a log entry.
8. **Unsupported type** — Send an audio or video message. Verify "Skipping" log, no task queued.
9. **Missing `OPENAI_API_KEY`** — Remove key from env. Verify image messages log a clear `RuntimeError` and do not crash the worker.
10. **Summarization failure** — Mock `summarize_inbound_media` to raise. Verify task falls back to `raw_text[:500]` and still completes.
