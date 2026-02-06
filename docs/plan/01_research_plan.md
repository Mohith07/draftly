# Draftly — Research & Planning (WhatsApp Inbox-First)

## Summary
Draftly is a WhatsApp Business inbox-first app that generates source-grounded draft replies with **strict human approval** and **no auto-send**. Drafts are created asynchronously via a RAG pipeline and must be approved before sending.

## Architecture Plan
- **Frontend:** React + Vite + React-Admin + MUI
- **Backend:** FastAPI + SQLAlchemy + Alembic
- **Vector Store:** pgvector (Postgres)
- **Queue:** Celery + Redis
- **Integrations:** WhatsApp Business API (Meta), LLM provider (Together AI), S3 for file storage
- **Workflow:**
  1) Inbound WhatsApp message stored
  2) Classification + retrieval + draft generation in background
  3) Draft appears in inbox for approval
  4) User approves + sends

## ERD (Proposed)
- **User**
- **Workspace/Org** (optional for future roles)
- **WhatsAppAccount / Channel**
- **Conversation**
- **Message** (inbound/outbound)
- **Draft**
- **Approval**
- **Contact**
- **Tag**
- **KnowledgeSource / Document**
- **KnowledgeChunk / EmbeddingIndex**
- **AuditLog**

**Relationships (high-level):**
- Conversation → Messages, Drafts
- Draft → Approval
- Message authored by user/AI
- Draft ↔ KnowledgeSource (citations)

## API Contract (Outline)
- **Inbox/Conversations**
  - GET /conversations
  - GET /conversations/:id/messages
- **Drafts**
  - POST /drafts (creates only, never sends)
  - PATCH /drafts/:id (edit)
  - POST /drafts/:id/approve
- **Send**
  - POST /send (requires approved draft)
- **Knowledge Sources**
  - POST /knowledge
  - GET /knowledge
  - GET /knowledge/:id
  - DELETE /knowledge/:id
- **Contacts / Tags**
- **Audit Logs**

## Milestones
0) Discovery + schema plan
1) Inbox read + manual reply
2) Draft generation (RAG) + approvals
3) Knowledge management + citations
4) Analytics + audit + permissions
5) Hardening + compliance
