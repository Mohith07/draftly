# RAG Implementation Architecture for Draftly

## Executive Summary

This document defines the technical architecture for implementing Retrieval-Augmented Generation (RAG) in Draftly. The RAG system will enable context-aware draft generation by retrieving relevant information from user-uploaded documents and integrating that context into the draft generation workflow.

**Key Design Principles:**
- Async-first processing for document ingestion (avoid blocking API requests)
- pgvector for efficient semantic search with PostgreSQL
- OpenAI embeddings for document vectorization
- TogetherAPI for LLM-based draft generation
- Secure, tenant-isolated document storage and retrieval
- Clean integration with existing webhook and knowledge management systems

---

## 1. System Architecture Overview

### 1.1 High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        UI[Knowledge Management UI]
    end

    subgraph "API Layer - FastAPI"
        KnowledgeAPI[Knowledge Router]
        WebhookAPI[Webhook Router]
        DraftAPI[Draft Router]
    end

    subgraph "Service Layer"
        DocumentService[Document Service]
        RAGService[RAG Service]
        EmbeddingService[Embedding Service]
        LLMService[LLM Service]
    end

    subgraph "Background Processing - Celery"
        ProcessDocTask[Process Document Task]
        EmbedChunkTask[Embed Chunk Task]
    end

    subgraph "Storage Layer"
        S3[S3 Object Storage]
        PostgreSQL[(PostgreSQL + pgvector)]
        Redis[(Redis Cache)]
    end

    subgraph "External APIs"
        OpenAI[OpenAI Embeddings API]
        TogetherAPI[TogetherAPI LLM]
    end

    UI -->|Upload Document| KnowledgeAPI
    KnowledgeAPI -->|Create Record| DocumentService
    DocumentService -->|Store File| S3
    DocumentService -->|Queue Task| ProcessDocTask

    ProcessDocTask -->|Extract Text| DocumentService
    ProcessDocTask -->|Chunk Text| DocumentService
    ProcessDocTask -->|Queue Embedding| EmbedChunkTask

    EmbedChunkTask -->|Generate Embedding| EmbeddingService
    EmbeddingService -->|API Call| OpenAI
    EmbedChunkTask -->|Store Vector| PostgreSQL

    WebhookAPI -->|Trigger Draft| RAGService
    RAGService -->|Semantic Search| PostgreSQL
    RAGService -->|Generate Draft| LLMService
    LLMService -->|API Call| TogetherAPI
    RAGService -->|Create Draft| DraftAPI

    PostgreSQL -->|Cache Embeddings| Redis
```

### 1.2 Component Responsibilities

| Component | Responsibility | Technology |
|-----------|---------------|------------|
| **Document Service** | Document upload, text extraction, chunking strategy | FastAPI, PyPDF2, python-docx, openpyxl |
| **RAG Service** | Orchestrates retrieval and generation pipeline | FastAPI Service Layer |
| **Embedding Service** | Generates embeddings for documents and queries | OpenAI Embeddings API |
| **LLM Service** | Draft generation with retrieved context | TogetherAPI |
| **Process Document Task** | Async document processing (extract, chunk) | Celery Background Task |
| **Embed Chunk Task** | Async embedding generation for chunks | Celery Background Task |
| **Vector Search** | Semantic similarity search | pgvector (PostgreSQL extension) |
| **Object Storage** | Raw document file storage | S3-compatible storage |

---

## 2. API Design

### 2.1 Document Upload Endpoint

**Endpoint:** `POST /api/v1/knowledge/documents/upload`

**Authentication:** Required (JWT Bearer token)

**Request:**
```http
POST /api/v1/knowledge/documents/upload
Content-Type: multipart/form-data
Authorization: Bearer <token>

Content-Disposition: form-data; name="file"; filename="company_handbook.pdf"
Content-Type: application/pdf

[binary file content]

Content-Disposition: form-data; name="category"
policies

Content-Disposition: form-data; name="metadata"
{"department": "HR", "version": "2.1"}
```

**Response (202 Accepted):**
```json
{
  "id": 123,
  "tenant_id": 1,
  "user_id": 5,
  "name": "company_handbook.pdf",
  "type": "pdf",
  "category": "policies",
  "status": "processing",
  "meta": {
    "file_size": 1048576,
    "file_path": "s3://bucket/tenant_1/docs/123_company_handbook.pdf",
    "department": "HR",
    "version": "2.1"
  },
  "created_at": "2026-02-15T10:30:00Z"
}
```

**Validation:**
- File size limit: 50 MB
- Allowed MIME types: `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `text/plain`, `text/csv`
- Filename sanitization (remove special characters, limit length)

**Error Responses:**
- `400 Bad Request`: Invalid file type, file too large, missing file
- `401 Unauthorized`: Invalid or missing token
- `413 Payload Too Large`: File exceeds size limit
- `500 Internal Server Error`: Upload failure

---

### 2.2 Document Status Endpoint

**Endpoint:** `GET /api/v1/knowledge/documents/{document_id}/status`

**Authentication:** Required

**Response:**
```json
{
  "id": 123,
  "status": "ready",
  "processing_details": {
    "total_chunks": 42,
    "chunks_embedded": 42,
    "processing_started_at": "2026-02-15T10:30:05Z",
    "processing_completed_at": "2026-02-15T10:31:20Z"
  },
  "error": null
}
```

**Status Values:**
- `pending`: Document uploaded, not yet processed
- `processing`: Text extraction and chunking in progress
- `embedding`: Generating embeddings for chunks
- `ready`: Fully processed and available for retrieval
- `failed`: Processing error occurred

---

### 2.3 Document Search Endpoint

**Endpoint:** `POST /api/v1/knowledge/documents/search`

**Authentication:** Required

**Request:**
```json
{
  "query": "What is the company's vacation policy?",
  "category": "policies",
  "top_k": 5,
  "similarity_threshold": 0.7
}
```

**Response:**
```json
{
  "results": [
    {
      "chunk_id": 456,
      "source_id": 123,
      "source_name": "company_handbook.pdf",
      "content": "Employees are entitled to 20 days of paid vacation per year...",
      "similarity_score": 0.92,
      "metadata": {
        "chunk_index": 12,
        "page": 15
      }
    }
  ],
  "query_time_ms": 45
}
```

---

### 2.4 RAG-Enhanced Draft Generation

**Integration Point:** Webhook message processing triggers RAG

**Modified Webhook Flow:**
```python
# Existing: POST /api/webhooks/whatsapp
# Enhancement: After message creation, trigger RAG-based draft generation

# Pseudo-code flow:
1. Webhook receives inbound WhatsApp message
2. Create Message record (existing logic)
3. NEW: Check if user has knowledge sources with status='ready'
4. NEW: If yes, trigger RAG draft generation task
5. Return 200 OK to webhook provider
```

**RAG Draft Generation Task:**
```python
# Celery task: generate_rag_draft
Input: message_id, tenant_id, user_id
Process:
  1. Retrieve message content
  2. Generate query embedding (OpenAI)
  3. Semantic search in pgvector (top_k=5, threshold=0.7)
  4. Build context from retrieved chunks
  5. Generate draft with TogetherAPI (prompt includes context)
  6. Create Draft record with citations in safety_meta
Output: draft_id
```

---

## 3. Data Model Design

### 3.1 Database Schema Changes

#### 3.1.1 Enable pgvector Extension

```sql
-- Migration: 0004_enable_pgvector.py
CREATE EXTENSION IF NOT EXISTS vector;
```

#### 3.1.2 Modify KnowledgeSource Table

```sql
-- Migration: 0005_add_knowledge_source_fields.py
ALTER TABLE knowledge_sources
ADD COLUMN file_path VARCHAR(512),
ADD COLUMN file_size INTEGER,
ADD COLUMN mime_type VARCHAR(100),
ADD COLUMN processing_started_at TIMESTAMP,
ADD COLUMN processing_completed_at TIMESTAMP,
ADD COLUMN total_chunks INTEGER DEFAULT 0,
ADD COLUMN error_message TEXT;

-- Add index for status queries
CREATE INDEX idx_knowledge_sources_status ON knowledge_sources(status, tenant_id);
```

**Updated Status Values:**
- `pending`: Initial upload
- `processing`: Text extraction in progress
- `embedding`: Generating embeddings
- `ready`: Available for retrieval
- `failed`: Processing error

#### 3.1.3 Modify KnowledgeChunk Table

```sql
-- Migration: 0006_update_knowledge_chunks_with_vector.py
ALTER TABLE knowledge_chunks
DROP COLUMN embedding,
ADD COLUMN embedding vector(1536),  -- OpenAI text-embedding-3-small dimension
ADD COLUMN chunk_metadata JSONB;  -- Store page numbers, sections, etc.

-- Create ivfflat index for similarity search (add after data is populated)
CREATE INDEX idx_knowledge_chunks_embedding
ON knowledge_chunks
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Index for tenant isolation
CREATE INDEX idx_knowledge_chunks_tenant_source
ON knowledge_chunks(tenant_id, source_id);
```

**KnowledgeChunk Fields:**
- `id`: Primary key
- `tenant_id`: Tenant isolation (CRITICAL for security)
- `source_id`: Foreign key to knowledge_sources
- `chunk_index`: Sequence number within document
- `content`: Text content (indexed for full-text search)
- `embedding`: 1536-dimensional vector (pgvector)
- `token_count`: Approximate token count (for context window management)
- `chunk_metadata`: JSONB (page numbers, section headers, etc.)

### 3.2 SQLAlchemy Models

**Updated KnowledgeSource Model:**
```python
class KnowledgeSource(Base):
    __tablename__ = "knowledge_sources"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False)  # pdf|docx|xlsx|csv|txt
    category = Column(String, nullable=True)  # User-defined category
    status = Column(String, default="pending", nullable=False)
    file_path = Column(String(512), nullable=True)  # S3 path
    file_size = Column(Integer, nullable=True)  # Bytes
    mime_type = Column(String(100), nullable=True)
    total_chunks = Column(Integer, default=0)
    processing_started_at = Column(DateTime, nullable=True)
    processing_completed_at = Column(DateTime, nullable=True)
    error_message = Column(Text, nullable=True)
    meta = Column(JSONB, nullable=True)  # User metadata
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="knowledge_sources")
    chunks = relationship("KnowledgeChunk", back_populates="source", cascade="all, delete-orphan")
```

**Updated KnowledgeChunk Model:**
```python
from pgvector.sqlalchemy import Vector

class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(Integer, ForeignKey("tenants.id"), nullable=False, index=True)
    source_id = Column(Integer, ForeignKey("knowledge_sources.id"), nullable=False, index=True)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    embedding = Column(Vector(1536), nullable=True)  # pgvector type
    token_count = Column(Integer, nullable=True)
    chunk_metadata = Column(JSONB, nullable=True)  # {"page": 5, "section": "Benefits"}

    source = relationship("KnowledgeSource", back_populates="chunks")
```

### 3.3 Pydantic Schemas

**DocumentUploadResponse:**
```python
class DocumentUploadResponse(BaseModel):
    id: int
    tenant_id: int
    user_id: int
    name: str
    type: str
    category: Optional[str] = None
    status: str
    meta: Optional[dict] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
```

**DocumentStatusResponse:**
```python
class ProcessingDetails(BaseModel):
    total_chunks: int
    chunks_embedded: int
    processing_started_at: Optional[datetime]
    processing_completed_at: Optional[datetime]

class DocumentStatusResponse(BaseModel):
    id: int
    status: str
    processing_details: Optional[ProcessingDetails] = None
    error: Optional[str] = None
```

**SearchResult:**
```python
class SearchResultChunk(BaseModel):
    chunk_id: int
    source_id: int
    source_name: str
    content: str
    similarity_score: float
    metadata: Optional[dict] = None

class DocumentSearchResponse(BaseModel):
    results: List[SearchResultChunk]
    query_time_ms: int
```

---

## 4. Service Layer Design

### 4.1 Document Service

**File:** `/backend/app/services/document_service.py`

**Responsibilities:**
- Handle file uploads to S3
- Orchestrate document processing workflow
- Extract text from various document formats
- Implement chunking strategy

**Key Methods:**

```python
class DocumentService:
    def __init__(self, s3_client, db_session):
        self.s3 = s3_client
        self.db = db_session

    async def upload_document(
        self,
        file: UploadFile,
        user_id: int,
        tenant_id: int,
        category: Optional[str] = None,
        metadata: Optional[dict] = None
    ) -> KnowledgeSource:
        """
        1. Validate file (type, size)
        2. Generate unique S3 key: tenant_{tenant_id}/docs/{source_id}_{filename}
        3. Upload file to S3
        4. Create KnowledgeSource record (status='pending')
        5. Queue process_document_task
        6. Return KnowledgeSource
        """
        pass

    def extract_text(self, file_path: str, file_type: str) -> str:
        """
        Extract text based on file type:
        - PDF: PyPDF2.PdfReader
        - DOCX: python-docx
        - XLSX: openpyxl (concatenate cell values)
        - CSV: pandas (convert to text)
        - TXT: direct read

        Returns: Extracted text string
        """
        pass

    def chunk_text(
        self,
        text: str,
        chunk_size: int = 1000,
        overlap: int = 200
    ) -> List[Dict]:
        """
        Implement sliding window chunking:
        - chunk_size: ~1000 characters (≈200-250 tokens)
        - overlap: 200 characters to preserve context
        - Split on sentence boundaries when possible

        Returns: List of {"content": str, "chunk_index": int, "metadata": dict}
        """
        pass

    def estimate_tokens(self, text: str) -> int:
        """
        Rough token estimation: len(text) / 4
        (More accurate: use tiktoken library)
        """
        pass
```

**Chunking Strategy:**
- **Chunk Size**: 1000 characters (~200-250 tokens)
- **Overlap**: 200 characters to maintain context across boundaries
- **Splitting Logic**: Prefer sentence boundaries (split on `.`, `!`, `?` followed by whitespace)
- **Metadata Preservation**: Store page numbers, section headers if extractable

---

### 4.2 Embedding Service

**File:** `/backend/app/services/embedding_service.py`

**Responsibilities:**
- Generate embeddings using OpenAI API
- Implement rate limiting and retry logic
- Batch embedding generation for efficiency

**Key Methods:**

```python
class EmbeddingService:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.model = "text-embedding-3-small"  # 1536 dimensions
        self.client = openai.Client(api_key=api_key)

    async def generate_embedding(self, text: str) -> List[float]:
        """
        Generate embedding for a single text chunk.

        Rate limiting:
        - OpenAI: 3,000 RPM, 1M TPM (varies by tier)
        - Implement exponential backoff on rate limit errors

        Returns: 1536-dimensional embedding vector
        """
        try:
            response = self.client.embeddings.create(
                input=text,
                model=self.model
            )
            return response.data[0].embedding
        except openai.RateLimitError as e:
            # Exponential backoff, then retry
            raise

    async def generate_batch_embeddings(
        self,
        texts: List[str],
        batch_size: int = 100
    ) -> List[List[float]]:
        """
        Batch embedding generation for efficiency.
        OpenAI supports up to 2048 inputs per request.

        Process in batches of 100 to avoid token limits.
        """
        pass

    async def generate_query_embedding(self, query: str) -> List[float]:
        """
        Same as generate_embedding, but can add query-specific preprocessing.
        """
        return await self.generate_embedding(query)
```

**Rate Limiting Strategy:**
- Use Redis for distributed rate limiting (token bucket algorithm)
- Track API usage per minute and per day
- Implement exponential backoff: 1s, 2s, 4s, 8s delays
- Log rate limit errors for monitoring

---

### 4.3 RAG Service

**File:** `/backend/app/services/rag_service.py`

**Responsibilities:**
- Semantic search over knowledge chunks
- Context assembly for LLM prompts
- Orchestrate retrieval + generation pipeline

**Key Methods:**

```python
class RAGService:
    def __init__(self, db_session, embedding_service, llm_service):
        self.db = db_session
        self.embedding = embedding_service
        self.llm = llm_service

    async def semantic_search(
        self,
        query: str,
        tenant_id: int,
        user_id: int,
        top_k: int = 5,
        similarity_threshold: float = 0.7,
        category: Optional[str] = None
    ) -> List[KnowledgeChunk]:
        """
        1. Generate query embedding
        2. Execute pgvector similarity search
        3. Filter by tenant_id (CRITICAL for security)
        4. Filter by category if provided
        5. Return top_k chunks above similarity_threshold

        SQL Query (using pgvector):
        SELECT
            kc.id, kc.content, kc.chunk_metadata, ks.name as source_name,
            1 - (kc.embedding <=> :query_embedding) as similarity
        FROM knowledge_chunks kc
        JOIN knowledge_sources ks ON kc.source_id = ks.id
        WHERE kc.tenant_id = :tenant_id
          AND ks.status = 'ready'
          AND (:category IS NULL OR ks.category = :category)
          AND 1 - (kc.embedding <=> :query_embedding) > :threshold
        ORDER BY kc.embedding <=> :query_embedding
        LIMIT :top_k;
        """
        pass

    async def generate_draft_with_context(
        self,
        query: str,
        context_chunks: List[KnowledgeChunk],
        conversation_history: List[Message],
        tenant_id: int,
        user_id: int
    ) -> Draft:
        """
        1. Assemble context from retrieved chunks
        2. Build prompt with context + conversation history
        3. Call LLM service to generate draft
        4. Extract citations from context chunks
        5. Create Draft record with safety_meta (citations, confidence)

        Returns: Draft object
        """
        pass

    def build_context_string(
        self,
        chunks: List[KnowledgeChunk],
        max_tokens: int = 2000
    ) -> str:
        """
        Concatenate chunk content with source attribution.
        Limit total context to max_tokens to fit in LLM context window.

        Format:
        ---
        Source: company_handbook.pdf (Page 5)
        Content: [chunk content]
        ---
        Source: policies.docx (Section 2.1)
        Content: [chunk content]
        ---
        """
        pass

    def extract_citations(
        self,
        chunks: List[KnowledgeChunk]
    ) -> List[DraftCitation]:
        """
        Create citation objects for Draft.safety_meta
        """
        return [
            DraftCitation(
                source_id=chunk.source_id,
                snippet=chunk.content[:200],
                label=chunk.source.name
            )
            for chunk in chunks
        ]
```

**Similarity Search Implementation:**
```python
from sqlalchemy import text

def execute_vector_search(query_embedding, tenant_id, top_k, threshold, category):
    query_str = text("""
        SELECT
            kc.id,
            kc.content,
            kc.chunk_metadata,
            kc.source_id,
            ks.name as source_name,
            1 - (kc.embedding <=> :query_embedding) as similarity
        FROM knowledge_chunks kc
        JOIN knowledge_sources ks ON kc.source_id = ks.id
        WHERE kc.tenant_id = :tenant_id
          AND ks.status = 'ready'
          AND (:category IS NULL OR ks.category = :category)
          AND 1 - (kc.embedding <=> :query_embedding) > :threshold
        ORDER BY kc.embedding <=> :query_embedding
        LIMIT :top_k;
    """)

    result = db.execute(
        query_str,
        {
            "query_embedding": str(query_embedding),
            "tenant_id": tenant_id,
            "category": category,
            "threshold": threshold,
            "top_k": top_k
        }
    )
    return result.fetchall()
```

---

### 4.4 LLM Service (TogetherAPI)

**File:** `/backend/app/services/llm_service.py`

**Responsibilities:**
- Interface with TogetherAPI for text generation
- Implement prompt engineering for draft generation
- Handle rate limiting and retries

**Key Methods:**

```python
import together

class LLMService:
    def __init__(self, api_key: str):
        self.api_key = api_key
        together.api_key = api_key

    async def generate_draft(
        self,
        query: str,
        context: str,
        conversation_history: str,
        model: str = "meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo",
        max_tokens: int = 500
    ) -> str:
        """
        Generate draft response using TogetherAPI.

        Prompt Structure:
        - System: Role definition (customer service agent)
        - Context: Retrieved knowledge base information
        - Conversation: Recent message history
        - Task: Generate response to latest customer message

        Returns: Generated draft text
        """
        prompt = self._build_prompt(query, context, conversation_history)

        response = together.Complete.create(
            prompt=prompt,
            model=model,
            max_tokens=max_tokens,
            temperature=0.7,
            top_p=0.9,
            stop=["Human:", "Customer:"]
        )

        return response['output']['choices'][0]['text']

    def _build_prompt(self, query: str, context: str, history: str) -> str:
        """
        Prompt template:

        System: You are a helpful customer service agent. Use the provided knowledge base
        to answer customer questions accurately.

        Knowledge Base:
        {context}

        Conversation History:
        {history}

        Customer Message: {query}

        Instructions:
        - Generate a professional, helpful response
        - Use information from the knowledge base when relevant
        - Be concise (under 300 words)
        - Maintain friendly tone
        - If knowledge base doesn't have the answer, acknowledge and offer to help differently

        Your Response:
        """
        pass
```

---

## 5. Background Task Design (Celery)

### 5.1 Process Document Task

**File:** `/backend/app/tasks/document_tasks.py`

```python
from app.core.celery_app import celery_app
from app.services.document_service import DocumentService
from app.db.session import SessionLocal

@celery_app.task(
    name="process_document",
    bind=True,
    max_retries=3,
    default_retry_delay=60
)
def process_document_task(self, source_id: int):
    """
    Step 1: Extract text and chunk document

    Workflow:
    1. Retrieve KnowledgeSource by ID
    2. Update status to 'processing'
    3. Download file from S3
    4. Extract text based on file type
    5. Chunk text with overlap
    6. Create KnowledgeChunk records (without embeddings)
    7. Update KnowledgeSource (total_chunks, status='embedding')
    8. Queue embed_chunks_task for each chunk

    Error Handling:
    - Catch extraction errors (corrupted files, unsupported formats)
    - Update status='failed' with error_message
    - Retry up to 3 times with exponential backoff
    """
    db = SessionLocal()
    try:
        doc_service = DocumentService(s3_client, db)

        # Update status
        source = db.query(KnowledgeSource).get(source_id)
        source.status = "processing"
        source.processing_started_at = datetime.utcnow()
        db.commit()

        # Download from S3
        file_content = doc_service.download_from_s3(source.file_path)

        # Extract text
        text = doc_service.extract_text(file_content, source.type)

        # Chunk text
        chunks = doc_service.chunk_text(text)

        # Create chunk records
        chunk_ids = []
        for idx, chunk_data in enumerate(chunks):
            chunk = KnowledgeChunk(
                tenant_id=source.tenant_id,
                source_id=source_id,
                chunk_index=idx,
                content=chunk_data["content"],
                token_count=doc_service.estimate_tokens(chunk_data["content"]),
                chunk_metadata=chunk_data.get("metadata")
            )
            db.add(chunk)
            db.flush()
            chunk_ids.append(chunk.id)

        # Update source
        source.total_chunks = len(chunks)
        source.status = "embedding"
        db.commit()

        # Queue embedding tasks (batch for efficiency)
        celery_app.send_task(
            "embed_chunks",
            args=[chunk_ids, source_id]
        )

    except Exception as e:
        source.status = "failed"
        source.error_message = str(e)
        db.commit()
        raise self.retry(exc=e)
    finally:
        db.close()
```

### 5.2 Embed Chunks Task

```python
@celery_app.task(
    name="embed_chunks",
    bind=True,
    max_retries=5,
    default_retry_delay=30
)
def embed_chunks_task(self, chunk_ids: List[int], source_id: int):
    """
    Step 2: Generate embeddings for chunks

    Workflow:
    1. Retrieve chunks by IDs
    2. Batch chunks (100 at a time)
    3. Generate embeddings using EmbeddingService
    4. Update KnowledgeChunk records with embeddings
    5. Check if all chunks embedded
    6. Update KnowledgeSource status='ready' when complete

    Error Handling:
    - Retry on rate limit errors (exponential backoff)
    - Retry on API errors (network, timeout)
    - Mark source as 'failed' after max retries
    """
    db = SessionLocal()
    try:
        embedding_service = EmbeddingService(api_key=config.OPENAI_API_KEY)

        # Retrieve chunks
        chunks = db.query(KnowledgeChunk).filter(
            KnowledgeChunk.id.in_(chunk_ids)
        ).all()

        # Extract text content
        texts = [chunk.content for chunk in chunks]

        # Generate embeddings (batch)
        embeddings = embedding_service.generate_batch_embeddings(texts)

        # Update chunks with embeddings
        for chunk, embedding in zip(chunks, embeddings):
            chunk.embedding = embedding
            db.add(chunk)

        db.commit()

        # Check if all chunks of source are embedded
        source = db.query(KnowledgeSource).get(source_id)
        total_embedded = db.query(KnowledgeChunk).filter(
            KnowledgeChunk.source_id == source_id,
            KnowledgeChunk.embedding.isnot(None)
        ).count()

        if total_embedded == source.total_chunks:
            source.status = "ready"
            source.processing_completed_at = datetime.utcnow()
            db.commit()

    except openai.RateLimitError as e:
        # Exponential backoff for rate limits
        raise self.retry(exc=e, countdown=2 ** self.request.retries)
    except Exception as e:
        source = db.query(KnowledgeSource).get(source_id)
        source.status = "failed"
        source.error_message = f"Embedding failed: {str(e)}"
        db.commit()
        raise self.retry(exc=e)
    finally:
        db.close()
```

### 5.3 Generate RAG Draft Task

```python
@celery_app.task(
    name="generate_rag_draft",
    bind=True,
    max_retries=3
)
def generate_rag_draft_task(self, message_id: int, tenant_id: int, user_id: int):
    """
    Step 3: Generate draft using RAG pipeline

    Workflow:
    1. Retrieve message and conversation history
    2. Check if user has ready knowledge sources
    3. Perform semantic search
    4. If relevant chunks found (similarity > threshold):
       - Build context from chunks
       - Generate draft with LLM
       - Create Draft record with citations
    5. If no relevant chunks:
       - Skip RAG, optionally fall back to simple LLM generation

    This task is triggered automatically when a webhook message is received.
    """
    db = SessionLocal()
    try:
        rag_service = RAGService(db, embedding_service, llm_service)

        # Retrieve message
        message = db.query(Message).get(message_id)
        if not message or not message.body_text:
            return

        # Check for ready knowledge sources
        ready_sources = db.query(KnowledgeSource).filter(
            KnowledgeSource.tenant_id == tenant_id,
            KnowledgeSource.user_id == user_id,
            KnowledgeSource.status == "ready"
        ).count()

        if ready_sources == 0:
            # No knowledge base available, skip RAG
            return

        # Semantic search
        chunks = rag_service.semantic_search(
            query=message.body_text,
            tenant_id=tenant_id,
            user_id=user_id,
            top_k=5,
            similarity_threshold=0.7
        )

        if not chunks:
            # No relevant knowledge found, skip RAG
            return

        # Get conversation history
        conversation = message.conversation
        history_messages = db.query(Message).filter(
            Message.conversation_id == conversation.id
        ).order_by(Message.received_at.desc()).limit(10).all()

        # Generate draft with context
        draft = rag_service.generate_draft_with_context(
            query=message.body_text,
            context_chunks=chunks,
            conversation_history=history_messages,
            tenant_id=tenant_id,
            user_id=user_id
        )

        # Link draft to message
        draft.conversation_id = conversation.id
        draft.context_message_id = message_id

        db.add(draft)
        db.commit()

    except Exception as e:
        # Log error but don't fail the webhook
        logger.error(f"RAG draft generation failed: {str(e)}")
    finally:
        db.close()
```

---

## 6. Security Architecture

### 6.1 Authentication & Authorization

**Document Access Control:**
- All document operations require JWT authentication
- Documents are scoped to `tenant_id` and `user_id`
- Cross-tenant access is prevented at the database query level

**Tenant Isolation:**
```python
# CRITICAL: All queries MUST filter by tenant_id
def get_knowledge_sources(db, user_id, tenant_id):
    return db.query(KnowledgeSource).filter(
        KnowledgeSource.user_id == user_id,
        KnowledgeSource.tenant_id == tenant_id  # REQUIRED
    ).all()

def semantic_search(query_embedding, tenant_id, top_k):
    # Vector search MUST include tenant_id filter
    return db.execute(text("""
        SELECT * FROM knowledge_chunks
        WHERE tenant_id = :tenant_id  -- CRITICAL
        ORDER BY embedding <=> :query_embedding
        LIMIT :top_k
    """), {"tenant_id": tenant_id, ...})
```

### 6.2 Input Validation

**File Upload Validation:**
- File size limit: 50 MB (configurable)
- MIME type validation (allowlist)
- Filename sanitization (remove `../`, special chars)
- Virus scanning (optional, integrate with ClamAV)

**Query Validation:**
```python
from pydantic import validator

class DocumentSearchRequest(BaseModel):
    query: str
    top_k: int = 5
    similarity_threshold: float = 0.7

    @validator('query')
    def validate_query(cls, v):
        if len(v) < 3:
            raise ValueError("Query must be at least 3 characters")
        if len(v) > 500:
            raise ValueError("Query too long")
        return v

    @validator('top_k')
    def validate_top_k(cls, v):
        if v < 1 or v > 20:
            raise ValueError("top_k must be between 1 and 20")
        return v
```

### 6.3 Data Protection

**Encryption:**
- **At Rest**: S3 server-side encryption (SSE-S3 or SSE-KMS)
- **In Transit**: TLS 1.3 for all API communication
- **Database**: PostgreSQL encryption at rest (filesystem level)

**Sensitive Data Handling:**
- API keys stored in environment variables (never committed)
- Use AWS Secrets Manager or HashiCorp Vault for production
- Rotate API keys regularly

**PII Detection (Future Enhancement):**
- Scan uploaded documents for PII (emails, phone numbers, SSN)
- Redact or flag documents containing sensitive data

### 6.4 OWASP Top 10 Mitigations

| Risk | Mitigation |
|------|-----------|
| **A01: Broken Access Control** | Tenant isolation at DB level, JWT verification, user-scoped queries |
| **A02: Cryptographic Failures** | TLS 1.3, S3 encryption, secure password hashing (bcrypt) |
| **A03: Injection** | Parameterized SQL queries, ORM usage, input sanitization |
| **A04: Insecure Design** | Tenant isolation design, rate limiting, secure defaults |
| **A05: Security Misconfiguration** | Environment-based config, disable debug in prod, CORS restrictions |
| **A07: Identification and Authentication** | JWT with expiration, bcrypt password hashing, OAuth2 |
| **A08: Software and Data Integrity** | Webhook signature verification, dependency scanning |
| **A09: Security Logging** | Structured logging, audit trail for document access |
| **A10: SSRF** | Validate S3 URLs, restrict file upload sources |

### 6.5 Rate Limiting

**API Rate Limits:**
```python
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

@app.post("/api/v1/knowledge/documents/upload")
@limiter.limit("10/hour")  # 10 uploads per hour per IP
async def upload_document(...):
    pass

@app.post("/api/v1/knowledge/documents/search")
@limiter.limit("100/minute")  # 100 searches per minute
async def search_documents(...):
    pass
```

**External API Rate Limits:**
- OpenAI: Track usage with Redis, implement token bucket
- TogetherAPI: Similar rate tracking
- Graceful degradation on limit exceeded (queue requests, return 429)

---

## 7. Integration Architecture

### 7.1 Webhook Integration

**Trigger Point:** Inbound WhatsApp message received

**Modified Webhook Handler:**
```python
@r.post("/webhooks/whatsapp")
async def whatsapp_webhook(request: Request, db: Session = Depends(get_db)):
    # ... existing message creation logic ...

    # NEW: After message is created
    message = models.Message(...)
    db.add(message)
    db.commit()
    db.refresh(message)

    # Trigger RAG draft generation (async, non-blocking)
    celery_app.send_task(
        "generate_rag_draft",
        args=[message.id, tenant_id, account.user_id]
    )

    return {"status": "ok"}
```

**Key Design Decisions:**
- RAG generation is **asynchronous** (doesn't block webhook response)
- Webhook returns 200 OK immediately to avoid timeout
- Drafts are created in background and appear in UI when ready

### 7.2 Knowledge Management Integration

**Existing Knowledge Page:**
- Already has `KnowledgeSource` listing
- Add file upload component
- Add status indicators (pending, processing, ready, failed)
- Add search/filter by category

**New UI Components:**
```
Knowledge Management Page:
├── Upload Section
│   ├── File drop zone (drag & drop)
│   ├── Category selector
│   └── Upload button
├── Documents List
│   ├── Document cards (name, type, status, date)
│   ├── Status badges (with progress for 'embedding')
│   ├── Delete button
│   └── Search bar (filter by name, category)
└── Statistics Panel
    ├── Total documents
    ├── Total chunks indexed
    └── Storage used
```

### 7.3 Draft Generation Integration

**Draft Creation Flow:**

```mermaid
sequenceDiagram
    participant WA as WhatsApp
    participant Webhook as Webhook Handler
    participant DB as PostgreSQL
    participant Celery as Celery Worker
    participant RAG as RAG Service
    participant OpenAI as OpenAI API
    participant Together as TogetherAPI
    participant UI as Draftly UI

    WA->>Webhook: POST /webhooks/whatsapp (message)
    Webhook->>DB: Create Message record
    Webhook->>Celery: Queue generate_rag_draft task
    Webhook-->>WA: 200 OK

    Celery->>RAG: Execute RAG pipeline
    RAG->>OpenAI: Generate query embedding
    OpenAI-->>RAG: Return embedding
    RAG->>DB: Vector similarity search
    DB-->>RAG: Return relevant chunks
    RAG->>Together: Generate draft with context
    Together-->>RAG: Return draft text
    RAG->>DB: Create Draft with citations

    UI->>DB: Poll for new drafts
    DB-->>UI: Return draft with citations
    UI->>UI: Display draft in inbox
```

---

## 8. Performance Optimization

### 8.1 Vector Search Optimization

**Index Strategy:**
```sql
-- Use IVFFlat index for approximate nearest neighbor search
-- Trade-off: Speed vs accuracy (99%+ recall with proper tuning)
CREATE INDEX idx_knowledge_chunks_embedding
ON knowledge_chunks
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);  -- Adjust based on data size

-- Maintenance: Reindex when data grows significantly
-- Rule of thumb: lists ≈ sqrt(total_rows)
```

**Query Optimization:**
- Use `<=>` operator for cosine distance (efficient)
- Filter by `tenant_id` before vector search (reduces search space)
- Cache query embeddings in Redis (same query → same embedding)

### 8.2 Caching Strategy

**Redis Caching Layers:**

```python
# 1. Query embedding cache (avoid redundant OpenAI calls)
cache_key = f"embedding:query:{hash(query)}"
embedding = redis.get(cache_key)
if not embedding:
    embedding = embedding_service.generate_embedding(query)
    redis.setex(cache_key, 3600, embedding)  # 1 hour TTL

# 2. Search result cache (frequent queries)
cache_key = f"search:{tenant_id}:{hash(query)}:{top_k}"
results = redis.get(cache_key)
if not results:
    results = rag_service.semantic_search(...)
    redis.setex(cache_key, 1800, results)  # 30 min TTL

# 3. Document metadata cache
cache_key = f"source:{source_id}"
source = redis.get(cache_key)
if not source:
    source = db.query(KnowledgeSource).get(source_id)
    redis.setex(cache_key, 7200, source)  # 2 hour TTL
```

### 8.3 Batch Processing

**Embedding Generation:**
- Batch chunks (100 at a time) for OpenAI API
- Parallel task execution (Celery concurrency)
- Use Celery chord for coordinating batch completion

**Document Processing:**
- Process multiple documents in parallel (separate Celery workers)
- Use worker pool sizing based on CPU cores

### 8.4 Database Connection Pooling

```python
# SQLAlchemy connection pool
engine = create_engine(
    DATABASE_URL,
    pool_size=20,          # Max connections in pool
    max_overflow=10,       # Additional connections under load
    pool_pre_ping=True,    # Check connection health
    pool_recycle=3600      # Recycle connections hourly
)
```

---

## 9. Monitoring & Observability

### 9.1 Logging Strategy

**Structured Logging:**
```python
import structlog

logger = structlog.get_logger()

# Document processing logs
logger.info(
    "document_uploaded",
    source_id=source.id,
    tenant_id=tenant_id,
    file_size=file_size,
    file_type=file_type
)

logger.info(
    "document_processing_started",
    source_id=source.id,
    total_chunks=len(chunks)
)

# RAG pipeline logs
logger.info(
    "rag_search_completed",
    tenant_id=tenant_id,
    query_length=len(query),
    chunks_found=len(chunks),
    query_time_ms=query_time,
    top_similarity=max(chunk.similarity for chunk in chunks)
)

# Error logs
logger.error(
    "embedding_generation_failed",
    source_id=source.id,
    chunk_ids=chunk_ids,
    error=str(e),
    exc_info=True
)
```

**Log Aggregation:**
- Use ELK stack (Elasticsearch, Logstash, Kibana) or CloudWatch Logs
- Index logs by `tenant_id`, `user_id`, `source_id`, `task_id`

### 9.2 Metrics & Alerting

**Key Metrics:**

| Metric | Description | Alert Threshold |
|--------|-------------|-----------------|
| `document_upload_count` | Documents uploaded per hour | - |
| `document_processing_duration` | Time to process document (seconds) | > 300s |
| `embedding_generation_rate` | Embeddings generated per minute | < 10/min (indicates backlog) |
| `rag_search_latency` | Time for semantic search (ms) | > 500ms |
| `rag_search_success_rate` | % of searches finding relevant chunks | < 60% |
| `openai_api_errors` | OpenAI API error rate | > 5% |
| `together_api_latency` | TogetherAPI response time (ms) | > 2000ms |
| `celery_queue_length` | Tasks waiting in queue | > 1000 |

**Prometheus Metrics:**
```python
from prometheus_client import Counter, Histogram, Gauge

document_uploads = Counter(
    'document_uploads_total',
    'Total document uploads',
    ['tenant_id', 'file_type']
)

embedding_duration = Histogram(
    'embedding_generation_seconds',
    'Time to generate embeddings',
    buckets=[0.1, 0.5, 1.0, 2.0, 5.0, 10.0]
)

rag_search_latency = Histogram(
    'rag_search_latency_ms',
    'RAG search latency',
    buckets=[10, 50, 100, 200, 500, 1000]
)

active_celery_tasks = Gauge(
    'celery_active_tasks',
    'Number of active Celery tasks',
    ['task_name']
)
```

### 9.3 Distributed Tracing

**OpenTelemetry Integration:**
```python
from opentelemetry import trace
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor

tracer = trace.get_tracer(__name__)

# Trace RAG pipeline
async def generate_rag_draft(message_id: int):
    with tracer.start_as_current_span("generate_rag_draft") as span:
        span.set_attribute("message_id", message_id)

        with tracer.start_as_current_span("semantic_search"):
            chunks = rag_service.semantic_search(...)
            span.set_attribute("chunks_found", len(chunks))

        with tracer.start_as_current_span("llm_generation"):
            draft = llm_service.generate_draft(...)
            span.set_attribute("draft_length", len(draft.body))

        return draft
```

**Trace Export:**
- Export to Jaeger or Zipkin for visualization
- Track end-to-end latency: webhook → draft creation

### 9.4 Health Checks

**Service Health Endpoints:**
```python
@app.get("/health")
async def health_check():
    return {"status": "ok"}

@app.get("/health/ready")
async def readiness_check(db: Session = Depends(get_db)):
    """Check dependencies are ready"""
    checks = {
        "database": check_database(db),
        "redis": check_redis(),
        "s3": check_s3(),
        "celery": check_celery()
    }

    if all(checks.values()):
        return {"status": "ready", "checks": checks}
    else:
        raise HTTPException(
            status_code=503,
            detail={"status": "not_ready", "checks": checks}
        )

@app.get("/health/live")
async def liveness_check():
    """Simple liveness check"""
    return {"status": "alive"}
```

---

## 10. Risk Assessment & Mitigation

### 10.1 Technical Risks

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| **pgvector performance degradation at scale** | High | Medium | Use IVFFlat index, partition by tenant, monitor query latency, plan for dedicated vector DB (Pinecone, Weaviate) if needed |
| **OpenAI API rate limits** | High | High | Implement rate limiting, batch requests, exponential backoff, consider caching embeddings |
| **Document processing failures (corrupted files)** | Medium | High | Robust error handling, retry logic, user-friendly error messages, file validation |
| **Context window overflow (too many chunks)** | Medium | Medium | Limit context to 2000 tokens, implement smart chunk selection (prioritize by similarity) |
| **Tenant data leakage** | Critical | Low | Mandatory tenant_id filters in all queries, automated tests, code review checklist |
| **S3 storage costs** | Medium | Medium | Set file size limits, implement retention policies, monitor storage usage |
| **Celery queue backlog** | Medium | Medium | Auto-scaling workers, queue monitoring, rate limit uploads |
| **Inaccurate search results (low relevance)** | Medium | High | Tune similarity threshold, collect user feedback, A/B test chunking strategies |

### 10.2 Mitigation Strategies

**1. Tenant Isolation Testing:**
```python
# Automated test to prevent cross-tenant access
def test_tenant_isolation():
    # Create documents for tenant 1 and tenant 2
    tenant1_doc = create_document(tenant_id=1, user_id=1)
    tenant2_doc = create_document(tenant_id=2, user_id=2)

    # User from tenant 1 searches
    results = semantic_search(query="test", tenant_id=1, user_id=1)

    # Assert no results from tenant 2
    assert all(r.tenant_id == 1 for r in results)
    assert tenant2_doc.id not in [r.source_id for r in results]
```

**2. Gradual Rollout:**
- Phase 1: Internal testing with limited users
- Phase 2: Beta with select customers
- Phase 3: General availability with feature flag
- Monitor error rates and latency at each phase

**3. Fallback Mechanisms:**
```python
# Fallback to non-RAG draft generation if RAG fails
try:
    draft = rag_service.generate_draft_with_context(...)
except Exception as e:
    logger.error("RAG failed, falling back to simple generation", error=e)
    draft = llm_service.generate_simple_draft(query)
```

**4. Cost Monitoring:**
```python
# Track API usage costs
def track_openai_usage(tokens_used: int):
    cost_per_1k_tokens = 0.0001  # text-embedding-3-small pricing
    cost = (tokens_used / 1000) * cost_per_1k_tokens

    prometheus_metrics.openai_cost.inc(cost)

    if daily_cost > BUDGET_THRESHOLD:
        alert_ops_team("OpenAI budget exceeded")
```

---

## 11. Deployment Strategy

### 11.1 Infrastructure Requirements

**New Dependencies:**
```python
# requirements.txt additions
pgvector==0.3.0
pypdf2==3.0.1
python-docx==1.1.0
openpyxl==3.1.2
pandas==2.2.0
openai==1.12.0
together==1.1.0
boto3==1.34.0  # S3 client
tiktoken==0.6.0  # Token counting
prometheus-client==0.20.0
```

**PostgreSQL Setup:**
```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Verify installation
SELECT * FROM pg_extension WHERE extname = 'vector';
```

**Environment Variables:**
```bash
# .env additions
OPENAI_API_KEY=sk-...
TOGETHER_API_KEY=...
S3_BUCKET=draftly-documents
S3_REGION=us-east-1
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
MAX_FILE_SIZE_MB=50
EMBEDDING_BATCH_SIZE=100
RAG_TOP_K=5
RAG_SIMILARITY_THRESHOLD=0.7
```

### 11.2 Database Migration

**Migration Sequence:**
1. `0004_enable_pgvector.py` - Enable pgvector extension
2. `0005_add_knowledge_source_fields.py` - Add file metadata fields
3. `0006_update_knowledge_chunks_with_vector.py` - Add embedding column, create indexes

**Rollback Plan:**
- Keep migrations reversible (downgrade methods)
- Backup database before migration
- Test migrations on staging environment first

### 11.3 Celery Worker Configuration

```python
# celery_config.py
CELERY_WORKER_CONCURRENCY = 4  # Adjust based on CPU cores
CELERY_TASK_TIME_LIMIT = 600  # 10 min timeout
CELERY_TASK_SOFT_TIME_LIMIT = 540  # 9 min soft limit

# Task routing
CELERY_ROUTES = {
    'process_document': {'queue': 'document_processing'},
    'embed_chunks': {'queue': 'embeddings'},
    'generate_rag_draft': {'queue': 'draft_generation'}
}
```

**Worker Deployment:**
```bash
# Start specialized workers
celery -A app.core.celery_app worker -Q document_processing -c 2
celery -A app.core.celery_app worker -Q embeddings -c 4
celery -A app.core.celery_app worker -Q draft_generation -c 2
```

### 11.4 Deployment Checklist

- [ ] Database migrations applied
- [ ] pgvector extension installed and verified
- [ ] S3 bucket created with proper IAM permissions
- [ ] Environment variables configured (API keys, S3 credentials)
- [ ] Celery workers deployed (3 queues)
- [ ] Redis cluster available (for caching and Celery broker)
- [ ] Monitoring dashboards configured (Grafana, CloudWatch)
- [ ] Alerts configured (PagerDuty, Slack)
- [ ] Load testing completed (file uploads, searches)
- [ ] Security review completed (tenant isolation tests)
- [ ] Documentation updated (API docs, runbooks)

---

## 12. Testing Strategy

### 12.1 Unit Tests

**Test Coverage:**
- Document text extraction (PDF, DOCX, XLSX, CSV, TXT)
- Chunking logic (boundaries, overlap, token counting)
- Embedding generation (mocked OpenAI responses)
- Vector search (mocked database queries)
- Tenant isolation (critical)

**Example Test:**
```python
def test_chunk_text_with_overlap():
    text = "A" * 1500  # 1500 characters
    chunks = document_service.chunk_text(text, chunk_size=1000, overlap=200)

    assert len(chunks) == 2
    assert len(chunks[0]["content"]) == 1000
    assert len(chunks[1]["content"]) == 700
    # Verify overlap
    assert chunks[0]["content"][-200:] == chunks[1]["content"][:200]

def test_tenant_isolation_in_search():
    # Create chunks for two tenants
    tenant1_chunk = create_chunk(tenant_id=1, content="Test content")
    tenant2_chunk = create_chunk(tenant_id=2, content="Test content")

    # Search as tenant 1
    results = rag_service.semantic_search(
        query="test",
        tenant_id=1,
        user_id=1
    )

    # Assert only tenant 1 results
    assert all(r.tenant_id == 1 for r in results)
```

### 12.2 Integration Tests

**Test Scenarios:**
- End-to-end document upload → processing → embedding → search
- Webhook → RAG draft generation → draft creation
- Error handling (API failures, corrupted files)

```python
@pytest.mark.integration
async def test_end_to_end_document_processing(test_client, test_db):
    # Upload document
    with open("test_document.pdf", "rb") as f:
        response = test_client.post(
            "/api/v1/knowledge/documents/upload",
            files={"file": f},
            headers={"Authorization": f"Bearer {token}"}
        )
    assert response.status_code == 202
    source_id = response.json()["id"]

    # Wait for processing (or mock Celery tasks)
    await process_document_task(source_id)

    # Verify chunks created
    source = test_db.query(KnowledgeSource).get(source_id)
    assert source.status == "ready"
    assert source.total_chunks > 0

    # Test search
    search_response = test_client.post(
        "/api/v1/knowledge/documents/search",
        json={"query": "test query", "top_k": 5}
    )
    assert search_response.status_code == 200
    assert len(search_response.json()["results"]) > 0
```

### 12.3 Load Testing

**Scenarios:**
- Concurrent document uploads (100 users uploading simultaneously)
- High-volume search queries (1000 req/min)
- Celery queue saturation (backlog handling)

**Tools:**
- Locust for load testing
- Monitor latency, error rate, queue length

```python
from locust import HttpUser, task, between

class DraftlyUser(HttpUser):
    wait_time = between(1, 3)

    @task(3)
    def search_documents(self):
        self.client.post(
            "/api/v1/knowledge/documents/search",
            json={"query": "vacation policy", "top_k": 5},
            headers={"Authorization": f"Bearer {self.token}"}
        )

    @task(1)
    def upload_document(self):
        with open("test_doc.pdf", "rb") as f:
            self.client.post(
                "/api/v1/knowledge/documents/upload",
                files={"file": f},
                headers={"Authorization": f"Bearer {self.token}"}
            )
```

---

## 13. Documentation Requirements

### 13.1 API Documentation

- OpenAPI schema for new endpoints (upload, search, status)
- Request/response examples
- Error codes and messages
- Rate limit information

### 13.2 Operational Runbooks

**Document Processing Failures:**
```
Symptom: Documents stuck in 'processing' status
Diagnosis:
  1. Check Celery worker logs: kubectl logs -l app=celery-worker
  2. Check Redis queue length: redis-cli LLEN celery
  3. Verify S3 access: aws s3 ls s3://draftly-documents
Resolution:
  1. Restart stuck tasks: celery -A app inspect active
  2. Purge failed tasks: celery -A app purge
  3. Requeue document: POST /api/v1/knowledge/documents/{id}/reprocess
```

**High Search Latency:**
```
Symptom: Search queries taking > 1s
Diagnosis:
  1. Check pgvector index: EXPLAIN ANALYZE [search query]
  2. Check database connections: SELECT count(*) FROM pg_stat_activity
  3. Verify Redis cache hit rate
Resolution:
  1. Rebuild vector index: REINDEX INDEX idx_knowledge_chunks_embedding
  2. Increase Redis cache TTL
  3. Scale up database resources
```

---

## 14. Future Enhancements

### 14.1 Phase 2 Features

- **Hybrid Search**: Combine vector search with full-text search (PostgreSQL tsquery)
- **Advanced Chunking**: Semantic chunking (split on topic boundaries, not fixed size)
- **Multi-modal RAG**: Support image documents (OCR with Tesseract)
- **Fine-tuned Embeddings**: Train custom embedding model on domain data
- **Re-ranking**: Use cross-encoder to re-rank retrieved chunks

### 14.2 Scalability Improvements

- **Dedicated Vector Database**: Migrate to Pinecone, Weaviate, or Qdrant for scale
- **Distributed Caching**: Redis cluster with sharding
- **Streaming Embeddings**: Process large documents in streaming fashion
- **Horizontal Scaling**: Auto-scale Celery workers based on queue length

### 14.3 User Experience

- **Real-time Processing Status**: WebSocket updates for document processing progress
- **Draft Feedback Loop**: Users rate draft quality, feed back into retrieval tuning
- **Source Attribution UI**: Show which knowledge sources contributed to draft
- **Suggested Searches**: Recommend common queries based on knowledge base

---

## 15. Appendices

### 15.1 Technology Stack Summary

| Layer | Technology | Version |
|-------|-----------|---------|
| **API Framework** | FastAPI | 0.115.12 |
| **Database** | PostgreSQL + pgvector | 14+ with pgvector 0.3.0 |
| **Task Queue** | Celery + Redis | 5.5.1 |
| **Object Storage** | S3 (or compatible) | - |
| **Embeddings** | OpenAI text-embedding-3-small | Latest |
| **LLM** | TogetherAPI (Llama 3.1 70B) | Latest |
| **Document Parsing** | PyPDF2, python-docx, openpyxl | Latest |
| **Monitoring** | Prometheus + Grafana | Latest |

### 15.2 Cost Estimation

**OpenAI Embeddings:**
- Model: text-embedding-3-small
- Cost: $0.02 per 1M tokens
- Estimate: 1000 pages = ~500K tokens = $0.01

**TogetherAPI:**
- Model: Llama 3.1 70B Instruct Turbo
- Cost: ~$0.90 per 1M tokens
- Estimate: 100 drafts/day (500 tokens each) = 50K tokens = $0.045/day

**S3 Storage:**
- Cost: $0.023 per GB/month
- Estimate: 1000 documents (avg 1 MB) = 1 GB = $0.023/month

**Total Monthly Cost (1000 documents, 3000 drafts):**
- Embeddings: $0.01 (one-time)
- LLM Generation: $1.35/month
- Storage: $0.023/month
- **Total: ~$1.38/month per 1000 documents**

### 15.3 Glossary

- **RAG**: Retrieval-Augmented Generation (retrieve context, then generate)
- **Embedding**: Dense vector representation of text (1536 dimensions)
- **Chunking**: Splitting documents into smaller segments for processing
- **pgvector**: PostgreSQL extension for vector similarity search
- **Cosine Similarity**: Measure of similarity between two vectors (0-1 scale)
- **IVFFlat**: Inverted File with Flat compression (vector index type)
- **Top-K**: Retrieve top K most similar results
- **Similarity Threshold**: Minimum similarity score to consider result relevant

---

## Document Revision History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-15 | Backend System Architect | Initial architecture design |

---

**End of Document**
