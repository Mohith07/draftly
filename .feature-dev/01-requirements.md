# Requirements: Use-case-aware chunking strategy for RAG knowledge base

## Problem Statement

The current chunking strategy uses fixed-size character windows (1000 chars, 200 overlap) across all document types. This causes two problems simultaneously:
1. Logical units get split mid-entry (e.g., a pricing row or a Q&A pair gets cut in half)
2. Unrelated content gets bundled into the same chunk, diluting the embedding signal

Result: similarity scores of ~0.29 for clearly relevant queries — well below the 0.6 threshold — so RAG always falls back to the LLM with no knowledge context.

**Users**: WhatsApp business owners / support agents who upload knowledge documents and expect the AI to draft accurate, grounded replies.

## Acceptance Criteria

- [ ] Five document types supported: `pricing`, `faq`, `policy`, `product_catalog`, `troubleshooting`
- [ ] Each doc type has its own chunking strategy that preserves logical units
- [ ] Upload UI lets the user select the document type before submitting
- [ ] `doc_type` is stored on the knowledge source and passed to the chunking pipeline
- [ ] Similarity scores for relevant queries improve above 0.4 for well-matched documents
- [ ] Existing documents continue to work (not re-processed, not broken)
- [ ] The doc type label is visible on each document card in the Knowledge page

## Scope

### In Scope
- 5 doc type-specific chunking strategies in `DocumentService.chunk_text()`
- `doc_type` column added to `knowledge_sources` via a new Alembic migration
- Upload API updated to accept `doc_type` parameter
- KnowledgePage UI: type selector on upload dialog, type chip on document cards

### Out of Scope
- Auto-detection / ML classification of document type — user always selects manually
- Re-processing of already-uploaded documents with the new chunking strategy

## Document Types & Chunking Strategies

### 1. `pricing` — Pricing List
- **Pattern**: tabular data or structured text with item + price pairs
- **Strategy**: one chunk per row/item. Each chunk = "Item: X | Price: Y | Notes: Z"
- **Why**: embedding one product price at a time means "how much is X?" maps directly to the right chunk

### 2. `faq` — Q&A / FAQ
- **Pattern**: question + answer pairs in a doc or PDF
- **Strategy**: one chunk per Q&A pair, prefixed with "Q: ... A: ..."
- **Why**: the question text is part of the embedding, so customer queries match on both question wording and answer

### 3. `policy` — Policy Documents
- **Pattern**: long prose sections with headings (Shipping Policy, Refund Policy, etc.)
- **Strategy**: chunk by heading/section — heading + its body paragraph(s) as one chunk
- **Why**: "refund" queries match the Refund section chunk, not a window spanning multiple sections

### 4. `product_catalog` — Product Catalog
- **Pattern**: product entries with name, description, specs, variants
- **Strategy**: one chunk per product entry, including all its fields concatenated
- **Why**: "tell me about Product X" returns one complete chunk with all product details

### 5. `troubleshooting` — Troubleshooting Guides
- **Pattern**: symptom → numbered resolution steps
- **Strategy**: one chunk per symptom/problem block (symptom heading + all its steps together)
- **Why**: "device won't turn on" returns the full resolution flow, not just one step

## Technical Constraints

- No hard constraints — use whatever architecture makes the most sense
- New `doc_type` column added to `knowledge_sources` via Alembic migration

## Dependencies

- Modifies: `document_service.py`, `document_tasks.py`, `knowledge.py` router, `KnowledgePage.tsx`, `schemas.py`, `models.py`
- No changes needed to `embedding_service.py` or `rag_service.py`

## Methodology: traditional
## Complexity: medium
