# Requirements: RAG Implementation for Draftly

## Problem Statement

Users need AI-generated drafts that reference their own knowledge base and documents. Currently, draft generation lacks context from the user's proprietary information, resulting in generic responses that don't leverage company-specific knowledge, documentation, or historical data. This feature enables context-aware draft generation by retrieving relevant information from uploaded documents.

## Acceptance Criteria

- [ ] Users can upload documents (PDF, DOCX, TXT, XLS, CSV) via the knowledge page
- [ ] Documents are processed asynchronously in background and stored in vector database (pgvector)
- [ ] Document content is chunked, embedded (OpenAI embeddings), and indexed for semantic search
- [ ] Webhook messages trigger RAG-based draft generation using retrieved context
- [ ] Users can view and manage uploaded documents in the knowledge page
- [ ] RAG retrieval integrates seamlessly with existing draft generation workflow
- [ ] System uses TogetherAPI for LLM calls and OpenAI for embeddings

## Scope

### In Scope

- **Document Upload**: Support for PDF, DOC, DOCX, XLS, CSV file formats via knowledge page UI
- **Async Processing**: Background job to process uploaded documents (text extraction, chunking, embedding)
- **Vector Storage**: pgvector integration for storing and querying document embeddings
- **RAG Pipeline**: Retrieve relevant document chunks based on incoming webhook messages
- **Draft Generation**: Use retrieved context + TogetherAPI to generate contextual draft responses
- **Document Management**: UI to view, search, and delete knowledge base documents
- **Authentication**: Integration with existing FastAPI auth system

### Out of Scope

- Advanced document parsing (tables, images, complex layouts) - basic text extraction only
- Multi-language support and translation - English only for initial implementation
- Real-time collaborative editing of documents
- Fine-tuning custom embedding models - use pre-trained OpenAI embeddings
- Complex document versioning or change tracking
- OCR for scanned documents

## Technical Constraints

- **Backend**: Must use existing FastAPI backend structure and authentication system
- **LLM Provider**: TogetherAPI for text generation (draft creation)
- **Embeddings**: OpenAI embeddings API for document and query vectorization
- **Vector Database**: pgvector (PostgreSQL extension) for vector storage and similarity search
- **Integration**: Must integrate cleanly with existing webhook processing and knowledge management modules
- **Async Processing**: Use background job processing (Celery, ARQ, or similar) for document processing

## Dependencies

### Internal Dependencies

- **Webhook Processing System**: RAG will enhance existing webhook message handling by providing context retrieval
- **Knowledge Management Module**: Extends current knowledge features with document upload and vector search capabilities
- **Draft Generation Workflow**: Integrates RAG context retrieval into the draft creation process
- **Authentication System**: Uses existing user auth for document access control

### External Dependencies

- OpenAI API (embeddings)
- TogetherAPI (LLM generation)
- PostgreSQL with pgvector extension
- Document parsing libraries (PyPDF2, python-docx, openpyxl, etc.)
- Background job processing framework

## Methodology: traditional

## Complexity: complex

## Technical Notes

- Keep implementation straightforward - focus on core RAG pipeline first
- Ensure proper error handling for document parsing failures
- Implement rate limiting for external API calls (OpenAI, TogetherAPI)
- Consider chunking strategy carefully (overlap, size) for optimal retrieval
- Plan for scalability - documents may grow over time
