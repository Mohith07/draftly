# Architecture: Use-case-aware chunking strategy

## Overview

Replace the single fixed-size `chunk_text()` with five doc-type-specific chunkers.
The user selects a `doc_type` on upload; it is stored on the `KnowledgeSource` and
drives which chunker runs during async processing.

---

## 1. Data Model Changes

### 1a. New Alembic migration
File: `backend/app/alembic/versions/0007_add_doc_type_to_knowledge_sources.py`

```sql
ALTER TABLE knowledge_sources ADD COLUMN doc_type VARCHAR(50) NULL;
```

### 1b. SQLAlchemy model (`models.py`)
Add one column to `KnowledgeSource`:
```python
doc_type = Column(String(50), nullable=True)  # pricing|faq|policy|product_catalog|troubleshooting
```

### 1c. Pydantic schemas (`schemas.py`)
Add `doc_type: Optional[str] = None` to `KnowledgeSourceBase` (inherits to `KnowledgeSourceCreate` and `KnowledgeSourceOut`).

---

## 2. API Changes

### `POST /api/v1/knowledge/documents/upload`
Accept new optional form field `doc_type` (alongside existing `category`).
Store it on the `KnowledgeSource` record.

---

## 3. Service Layer — Chunking strategies

`DocumentService.chunk_text()` becomes a dispatcher:

```python
def chunk_text(self, text: str, doc_type: str = "generic") -> List[dict]:
    if doc_type == "faq":
        return self._chunk_faq(text)
    elif doc_type == "pricing":
        return self._chunk_pricing(text)
    elif doc_type == "policy":
        return self._chunk_policy(text)
    elif doc_type == "product_catalog":
        return self._chunk_product_catalog(text)
    elif doc_type == "troubleshooting":
        return self._chunk_troubleshooting(text)
    else:
        return self._chunk_generic(text)   # existing sliding-window fallback
```

### Strategy details

| doc_type | Split boundary | Chunk content |
|---|---|---|
| `faq` | Blank line before a line ending in `?` | One Q&A pair per chunk, prefixed `Q: ... A: ...` |
| `pricing` | Row/line boundary (one item per line or CSV row) | `Item: X \| Price: Y \| Notes: Z` |
| `policy` | Heading line (ALL CAPS, `##`, or line followed by `---`/`===`) | Heading + its body as one chunk |
| `product_catalog` | Blank line separating entries, or heading pattern | All fields of one product concatenated |
| `troubleshooting` | Symptom/heading line (numbered `1.`, `Problem:`, etc.) | Symptom + all its steps as one chunk |
| `generic` (fallback) | Sentence/newline boundary (existing logic) | 1000-char sliding window, 200 overlap |

All strategies produce chunks in the same shape:
```python
{"chunk_index": int, "content": str, "start_char": int, "end_char": int}
```

---

## 4. Task Changes

`process_document_task` in `document_tasks.py`:
- Read `source.doc_type` from the DB record
- Pass it to `document_service.chunk_text(text, doc_type=source.doc_type)`

No other task changes needed.

---

## 5. Frontend Changes

### `KnowledgePage.tsx`
- Add a `doc_type` state variable (default `""`)
- Show a `Select` dropdown when the upload zone is clicked (before or alongside the file picker), with options:
  - FAQ / Q&A
  - Pricing List
  - Policy Document
  - Product Catalog
  - Troubleshooting Guide
- Include `doc_type` in the `FormData` sent to the upload endpoint
- Show the selected doc type as a `Chip` on each document card (alongside the existing status chip)

---

## 6. Files to change

| File | Change |
|---|---|
| `backend/app/alembic/versions/0007_add_doc_type...py` | New migration |
| `backend/app/db/models.py` | Add `doc_type` column |
| `backend/app/db/schemas.py` | Add `doc_type` field |
| `backend/app/services/document_service.py` | Replace `chunk_text` with dispatcher + 5 chunkers |
| `backend/app/tasks/document_tasks.py` | Pass `doc_type` to chunker |
| `backend/app/api/api_v1/routers/knowledge.py` | Accept `doc_type` form param |
| `frontend/src/admin/pages/KnowledgePage.tsx` | Doc type selector + chip display |
