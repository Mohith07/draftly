# Draftly — Backend Outline

## Core Data Model
- **users**: id, email, name, role, created_at
- **whatsapp_accounts**: id, user_id, provider, phone_number, status, created_at
- **whatsapp_messages**: id, account_id, direction, wa_message_id, from_number, to_number, type, body_text, media_url, received_at, sent_at, raw_payload
- **knowledge_sources**: id, user_id, type, title, content_text, metadata, status, created_at
- **knowledge_chunks**: id, source_id, chunk_index, content, embedding(vector), token_count
- **drafts**: id, user_id, context_message_id, body, status, created_at, updated_at
- **send_requests**: id, draft_id, account_id, to_number, status, provider_message_id, error_message, queued_at, sent_at

## Migration Notes
- Indexes for message lookups, draft status, source chunks
- pgvector index on knowledge_chunks.embedding

## API Endpoints (v1)
**Inbound WhatsApp**
- POST /webhooks/whatsapp
- GET /messages?account_id=...

**Knowledge**
- POST /knowledge
- GET /knowledge
- GET /knowledge/:id
- DELETE /knowledge/:id

**Drafts**
- POST /drafts
- GET /drafts
- GET /drafts/:id
- PATCH /drafts/:id
- DELETE /drafts/:id

**Send**
- POST /send
- GET /send/:id

## Background Jobs
- process_knowledge_source (extract → chunk → embed → persist)
- summarize_inbound (optional)
- send_whatsapp_message (send + retry + log outbound)
