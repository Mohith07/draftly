# Requirements: Inbound Media Message Processing (WhatsApp Webhook)

## Problem Statement
When customers send images, PDFs, or Excel sheets via WhatsApp, the webhook handler previously saved the message but dropped it — no AI draft was generated. This left support agents without AI assistance for media-heavy conversations (e.g., product photos, invoices, order sheets).

## Acceptance Criteria
- [ ] Images (JPEG, PNG, WebP) trigger AI draft generation via GPT-4o vision extraction
- [ ] PDF documents trigger draft generation via text extraction + LLM summarization
- [ ] XLSX and XLS spreadsheets trigger draft generation via text extraction + LLM summarization
- [ ] Extracted full text is preserved in `raw_payload["media_extracted_text"]` for audit
- [ ] `message.body_text` is set to a concise summary (used as RAG query)
- [ ] `message.media_url` is populated with the Meta CDN download URL
- [ ] Unsupported media types (audio, video, stickers) are silently skipped
- [ ] Failures in media processing are logged and do not crash the Celery worker
- [ ] The existing RAG → Draft → Auto-send pipeline runs unchanged after media text extraction

## Scope

### In Scope
- Image processing (JPEG/PNG/WebP) via OpenAI GPT-4o vision
- Document processing: PDF (pypdf), XLSX (openpyxl), XLS (xlrd)
- LLM summarization of extracted document text for focused RAG querying
- Celery async task for non-blocking media processing
- Storing full extracted text in JSONB raw_payload field

### Out of Scope
- Audio/video transcription (Whisper)
- Location messages
- Frontend UI changes for displaying media in inbox
- Storing/serving the actual media files (only extract text)

## Technical Constraints
- No DB migration required (`media_url` already exists, `raw_payload` is JSONB)
- Must follow existing Celery task patterns (sync task + `asyncio.run()` for async calls)
- Access tokens must never be passed as Celery task arguments — fetch from DB in task
- Must handle Together AI being the primary LLM (sync client), OpenAI for vision only

## Technology Stack
- Backend: FastAPI + Python 3.8+
- Task queue: Celery + Redis
- Database: PostgreSQL + SQLAlchemy 2.0
- LLM: Together AI (Llama 3.1 70B) for summarization, OpenAI GPT-4o for vision
- File parsing: pypdf, openpyxl, xlrd

## Dependencies
- Existing `generate_rag_draft_task` (unchanged — consumes `message.body_text`)
- Meta Graph API for media URL resolution and download
- `OPENAI_API_KEY` must be configured for image processing
- `TOGETHER_API_KEY` must be configured for document summarization
