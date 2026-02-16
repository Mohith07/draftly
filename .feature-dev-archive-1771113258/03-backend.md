# Backend Implementation: RAG Feature

## Summary

Successfully implemented the RAG (Retrieval-Augmented Generation) backend for Draftly following the approved architecture. The implementation enables users to upload documents, process them asynchronously, and use them as context for AI-generated draft responses.

## Files Created (10 new files)

### Database Migrations
1. `backend/app/alembic/versions/0004_enable_pgvector.py` - Enables pgvector extension
2. `backend/app/alembic/versions/0005_add_knowledge_source_fields.py` - Adds document metadata fields
3. `backend/app/alembic/versions/0006_update_knowledge_chunks_with_vector.py` - Updates embedding column and adds vector index

### Service Layer
4. `backend/app/services/__init__.py` - Service exports
5. `backend/app/services/document_service.py` - Document upload, text extraction, chunking
6. `backend/app/services/embedding_service.py` - OpenAI embeddings generation
7. `backend/app/services/llm_service.py` - TogetherAPI integration for draft generation
8. `backend/app/services/rag_service.py` - Semantic search and RAG orchestration

### Background Tasks
9. `backend/app/tasks/__init__.py` - Task exports
10. `backend/app/tasks/document_tasks.py` - Celery tasks for async processing

## Files Modified (7 files)

1. `backend/requirements.txt` - Added pgvector, pypdf2, python-docx, openpyxl, openai, together, boto3
2. `backend/.env.example` - Added OPENAI_API_KEY, MAX_FILE_SIZE_MB, WEBHOOK_SECRET
3. `backend/app/core/config.py` - Added configuration for API keys and file size limits
4. `backend/app/db/models.py` - Updated KnowledgeSource and KnowledgeChunk models with vector support
5. `backend/app/db/schemas.py` - Added new schemas for document upload, status, and search
6. `backend/app/api/api_v1/routers/knowledge.py` - Added upload, status, and search endpoints
7. `backend/app/api/api_v1/routers/webhooks.py` - Integrated RAG draft generation trigger

## Key Features Implemented

### 1. Multi-Format Document Processing
- **Supported formats**: PDF, DOCX, XLSX, CSV, TXT
- **Text extraction**: PyPDF2, python-docx, openpyxl, pandas
- **Chunking strategy**: 1000 characters with 200 character overlap
- **Sentence-aware splitting**: Splits on sentence boundaries when possible

### 2. Vector Embeddings
- **Model**: OpenAI text-embedding-3-small (1536 dimensions)
- **Batch processing**: Up to 2048 texts per batch
- **Storage**: pgvector with ivfflat index for fast similarity search
- **Indexing**: Automatic vector indexing for cosine similarity search

### 3. RAG Pipeline
- **Semantic search**: pgvector cosine similarity
- **Context retrieval**: Top-k chunks above similarity threshold
- **Draft generation**: TogetherAPI (Llama 3.1 70B)
- **Fallback**: Non-RAG generation if no relevant context found
- **Confidence scoring**: Based on chunk similarity scores

### 4. Async Processing Workflow
```
1. Upload document → Status: "pending"
2. process_document_task → Extract text, chunk → Status: "processing"
3. embed_chunks_task → Generate embeddings → Status: "completed"
4. Webhook receives message → generate_rag_draft_task → Create draft
```

### 5. API Endpoints

**Document Upload**
- `POST /api/v1/knowledge/documents/upload`
- Accepts multipart/form-data file upload
- Returns 202 Accepted with document metadata
- Queues background processing task

**Processing Status**
- `GET /api/v1/knowledge/documents/{id}/status`
- Returns current processing status and error details
- Status values: pending, processing, completed, failed

**Semantic Search**
- `POST /api/v1/knowledge/documents/search`
- Accepts query, top_k, similarity_threshold
- Returns ranked chunks with similarity scores

**Webhook Integration**
- Automatic RAG draft generation on inbound messages
- Non-blocking async task execution
- Drafts appear in UI when ready

### 6. Security Features

**Tenant Isolation** (CRITICAL)
- All queries filter by tenant_id
- Cross-tenant access prevented at database level
- Vector search scoped to tenant

**Input Validation**
- File size limit: 50 MB (configurable)
- MIME type validation
- Filename sanitization
- Query length validation

**Authentication**
- JWT token required for all endpoints
- User-scoped document access
- Webhook signature verification

### 7. Storage Architecture

**S3 Storage** (Production)
- Documents stored in S3 bucket
- Path format: `tenant_{tenant_id}/docs/{source_id}_{filename}`
- Server-side encryption enabled

**Local Storage** (Development)
- Fallback for local testing
- Stored in `uploads/` directory

### 8. Error Handling

**Document Processing Errors**
- Corrupted files tracked with error_message
- Status set to "failed"
- Celery retry logic (3 attempts with exponential backoff)

**API Errors**
- OpenAI rate limits: Exponential backoff
- TogetherAPI errors: Graceful degradation
- File validation errors: 400 Bad Request

## Technical Implementation Details

### Database Schema Changes

**KnowledgeSource Table Updates:**
```python
file_path: VARCHAR(512)  # S3 or local path
file_size: INTEGER  # File size in bytes
mime_type: VARCHAR(100)  # MIME type
processing_started_at: TIMESTAMP
processing_completed_at: TIMESTAMP
total_chunks: INTEGER  # Number of chunks created
error_message: TEXT  # Error details if failed
```

**KnowledgeChunk Table Updates:**
```python
embedding: vector(1536)  # pgvector type for OpenAI embeddings
chunk_metadata: JSONB  # Page numbers, sections, etc.
```

**Vector Index:**
```sql
CREATE INDEX idx_knowledge_chunks_embedding
ON knowledge_chunks
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);
```

### Service Layer Architecture

**DocumentService**
- `upload_document()`: Handles file upload to storage
- `extract_text()`: Multi-format text extraction
- `chunk_text()`: Sliding window chunking with overlap
- `estimate_tokens()`: Token count estimation

**EmbeddingService**
- `generate_embedding()`: Single text embedding
- `generate_batch_embeddings()`: Batch processing for efficiency
- Rate limiting with exponential backoff

**RAGService**
- `semantic_search()`: pgvector similarity search
- `generate_draft_with_context()`: Orchestrates RAG pipeline
- Tenant isolation in all queries

**LLMService**
- `generate_draft()`: TogetherAPI draft generation
- `_build_prompt()`: Prompt engineering with context
- Conversation history integration

### Background Tasks

**process_document_task**
```python
1. Update status to "processing"
2. Download file from storage
3. Extract text based on file type
4. Chunk text with overlap
5. Create KnowledgeChunk records
6. Queue embed_chunks_task
```

**embed_chunks_task**
```python
1. Retrieve chunks by IDs
2. Generate embeddings in batches (100 at a time)
3. Update chunks with embeddings
4. Update source status to "completed"
```

**generate_rag_draft_task**
```python
1. Retrieve message and conversation history
2. Perform semantic search
3. Build context from retrieved chunks
4. Generate draft with LLM
5. Create Draft record with citations
```

## Configuration Required

### Environment Variables
```bash
OPENAI_API_KEY=sk-...
TOGETHER_API_KEY=...
MAX_FILE_SIZE_MB=50

# Optional S3 configuration
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_S3_BUCKET=draftly-documents
AWS_REGION=us-east-1
```

### Dependencies Added
```
pgvector==0.3.0
pypdf2==3.0.1
python-docx==1.1.0
openpyxl==3.1.2
pandas==2.2.0
openai==1.12.0
together==1.1.0
boto3==1.34.0
```

## Deployment Steps

1. **Install dependencies**:
   ```bash
   cd backend
   pip install -r requirements.txt
   ```

2. **Run database migrations**:
   ```bash
   alembic upgrade head
   ```

3. **Configure environment variables** in `.env`

4. **Start Celery worker**:
   ```bash
   celery -A app.core.celery_app worker --loglevel=info
   ```

5. **Restart FastAPI server** to load new routes

## Testing Recommendations

### Unit Tests
- Document text extraction for each file type
- Chunking logic with different text sizes
- Tenant isolation in database queries
- Embedding generation (mocked)

### Integration Tests
- End-to-end document upload → processing → search
- Webhook → RAG draft generation
- Error handling for corrupted files
- Rate limit handling

### Performance Tests
- Concurrent document uploads
- High-volume search queries
- Vector search latency
- Celery queue saturation

## Known Limitations

1. **English Only**: No multi-language support in initial implementation
2. **Basic Parsing**: No OCR, table extraction, or image processing
3. **Fixed Chunking**: Simple character-based chunking, not semantic
4. **pgvector Scale**: May need dedicated vector DB (Pinecone/Weaviate) at scale
5. **No Real-time Status**: Polling required for processing status updates

## Next Steps

1. Frontend implementation for document management UI
2. Testing suite creation
3. Performance optimization
4. Security audit
5. Deployment and monitoring setup
