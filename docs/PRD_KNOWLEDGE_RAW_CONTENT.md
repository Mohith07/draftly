# PRD: Paste Raw Content Into Knowledge

## Summary

Draftly should let an authenticated admin paste raw text directly into the Knowledge surface and have that content processed into searchable chunks for retrieval-augmented draft generation.

Today, the Knowledge flow is biased toward structured sources such as uploaded documents or URLs. There is no first-class path for an operator to quickly paste FAQ text, policy snippets, macros, escalation rules, or product notes into the system. That creates unnecessary friction for the highest-frequency knowledge entry case: "I already have the text, I just need Draftly to use it."

This feature adds a lightweight "paste content" path that stores the source, queues chunking and embedding, exposes processing status, and makes the content available to the existing knowledge search and RAG draft pipeline.

## Problem

Operations and support teams often maintain working knowledge in places that are not worth uploading as files:

- internal SOP snippets
- refund or shipping policy text
- approved reply playbooks
- copied text from Notion, Google Docs, Slack, or email
- one-off escalation instructions for a campaign or incident

Without a paste flow, users must either:

- create a temporary file before uploading
- skip adding the knowledge entirely
- rely on agents to remember content manually outside Draftly

This slows down knowledge capture, reduces usage of the Knowledge feature, and weakens the quality and consistency of generated drafts.

## Goals

- Allow users to create a knowledge source by pasting raw text directly in the UI.
- Reuse the existing chunking, embedding, indexing, and retrieval pipeline as much as possible.
- Show clear processing state so users know when the content is usable.
- Preserve enough metadata for auditability and safe reprocessing.
- Keep the UX fast enough for short snippets and robust enough for long pasted documents.

## Non-Goals

- Rich-text or markdown editing.
- Collaborative editing or version history for pasted knowledge.
- Bulk multi-item paste ingestion in a single submit.
- OCR, HTML scraping, or browser extension capture.
- Replacing the existing document upload flow.

## Primary Users

- Support managers maintaining canonical reply guidance
- CX operators adding temporary campaign guidance
- Founders or admins bootstrapping knowledge from existing docs
- Ops leads updating escalation or routing instructions

## User Stories

1. As an admin, I want to paste a policy directly into Knowledge so Draftly can use it for replies without forcing me to upload a file.
2. As an admin, I want to label the pasted content with a name and category so it remains understandable later.
3. As an admin, I want Draftly to show whether processing is pending, in progress, complete, or failed.
4. As an admin, I want to retry or re-save a failed knowledge source instead of redoing the work elsewhere.
5. As an operator reviewing drafts, I want pasted knowledge to appear in citations and retrieval results the same way uploaded sources do.

## Proposed UX

### Entry point

In the Knowledge create flow, support a new direct-input form optimized for pasted text.

Required fields:

- `name`
- `type`
- `content`

Optional fields:

- `category`
- `doc_type`

### Content input behavior

- Use a multiline text area sized for long-form content.
- Support paste-first interaction with no formatting assumptions.
- Show live character count.
- Warn if content is empty or too short to be useful.
- Warn if content exceeds the recommended size, but allow submission up to the backend hard limit.

### Empty state

When no knowledge exists, the primary CTA should lead directly to source creation. The create surface should make it obvious that users can either upload a file or paste content.

### Status states

After submit, show the created source immediately with one of these states:

- `pending`
- `processing`
- `completed`
- `failed`

For `failed`, show a concise error message and a retry path.

## Functional Requirements

### FR1: Create pasted knowledge source

The system must allow an authenticated user to submit a new knowledge source containing raw text content directly from the UI.

### FR2: Persist source metadata

The system must store:

- source name
- source type
- category
- tenant and user ownership
- processing status
- content-related metadata needed for asynchronous processing

### FR3: Queue async processing

If content is present, the system must enqueue background processing that:

- reads the raw text
- chunks it
- generates embeddings
- stores searchable knowledge chunks
- updates the source status and metadata

### FR4: Retrieval compatibility

Completed pasted sources must be usable by the same semantic retrieval pipeline used for RAG draft generation and knowledge search.

### FR5: Failure handling

If processing fails, the system must:

- mark the source as `failed`
- persist an error indicator
- avoid partial or duplicate chunk state for the same source

### FR6: Reprocessing safety

Reprocessing the same source must replace or safely refresh existing chunks rather than duplicating them.

## Proposed System Flow

```text
Admin opens Knowledge create form
  -> enters name, type, category, pasted content
  -> submits
  -> API creates KnowledgeSource with status=pending
  -> API stores raw content in source metadata or dedicated raw-content field
  -> API queues async processing task
  -> worker loads source
  -> worker chunks text
  -> worker generates embeddings
  -> worker replaces prior chunks for that source
  -> worker marks source completed with chunk_count and token metadata
  -> RAG and search can now use the source
```

## API / Data Requirements

### API shape

The backend should support one of these approaches:

1. Extend `POST /knowledge` to accept `content` on create.
2. Add a dedicated endpoint such as `POST /knowledge/upload` for direct text ingestion.

Preferred direction:

- Extend the existing create endpoint if it keeps the schema coherent.
- Use a separate endpoint only if the current upload and source models are too divergent.

### Request fields

- `name: string`
- `type: string`
- `category?: string`
- `doc_type?: string`
- `content: string`

### Response fields

- source id
- status
- created timestamp
- any immediately available processing metadata

### Storage

The implementation must preserve the raw content long enough to support asynchronous processing. If content is stored in metadata initially, that is acceptable for v1, but a dedicated storage field may be cleaner if pasted knowledge becomes a major workflow.

## Validation Rules

- Reject empty or whitespace-only content.
- Reject content above a backend-defined hard limit.
- Normalize excessive whitespace where helpful, but do not aggressively rewrite user text.
- Require authenticated access and preserve tenant scoping.

Recommended starting limits:

- minimum useful length: 20 characters
- soft warning threshold: 20,000 characters
- hard reject threshold: implementation-defined, based on worker and storage limits

## Processing Requirements

- Reuse the existing document or knowledge chunking strategy where practical.
- Use the current embedding provider already used by the RAG pipeline.
- Record chunk count and total token count after success.
- Remove stale chunks for the source before writing the refreshed set.
- Log processing failures with source id and tenant context.

## UX Acceptance Criteria

- A user can paste content into the Knowledge create flow without uploading a file.
- On submit, the new item appears in the list with a visible processing state.
- When processing completes, the item is searchable and eligible for draft citation.
- If processing fails, the user sees that failure clearly and the system does not silently drop the content.
- The empty state CTA for Knowledge leads to a creation path that supports pasted content.

## Technical Acceptance Criteria

- `POST` create flow accepts direct pasted content.
- Background processing is asynchronous and idempotent for a given source.
- Chunk rows are created for completed pasted sources.
- Retrieval returns pasted sources in semantic search when relevant.
- Tenant isolation is preserved in both source creation and retrieval.
- Existing upload-based knowledge flows continue to work.

## Metrics

Track at least:

- number of pasted knowledge sources created
- processing success rate
- median processing latency
- percent of knowledge sources created via paste vs upload
- percent of generated drafts citing pasted knowledge

## Risks

- Very long pasted content may create slow or expensive embedding jobs.
- Metadata-based raw content storage may be awkward or too large over time.
- Users may paste poorly structured text that retrieves badly without better chunking heuristics.
- Duplicate or stale policy text may create conflicting retrieval results.

## Open Questions

- Should pasted content live in `meta["content"]` initially or in a dedicated column?
- Do we want a retry action in the UI for failed processing in v1?
- Should the UI support previewing the raw pasted content after creation?
- Should `type` include a dedicated value such as `text` or `pasted`?
- Do we need deduplication or warnings for near-identical pasted sources?

## Recommended v1 Scope

- Text area in Knowledge create form
- Backend support for `content` on create
- Async chunk + embedding task
- Status updates in list/detail views
- Basic failure state
- No rich editor
- No inline editing after create

## Rollout Plan

1. Add backend create support for pasted content.
2. Add worker path for chunking and embedding.
3. Add frontend content field and empty-state CTA wiring.
4. Verify retrieval and citation behavior.
5. Add instrumentation and error logging.
6. Roll out behind normal authenticated admin access.

## Test Plan

1. Create a short pasted knowledge source and verify it completes.
2. Create a long pasted knowledge source and verify chunk counts look reasonable.
3. Trigger a worker failure and verify status becomes `failed`.
4. Reprocess the same source and verify chunks are replaced, not duplicated.
5. Search for a distinctive phrase from pasted content and verify the source is returned.
6. Generate a draft for a related inbound message and verify the pasted source can be cited.
7. Confirm tenant A cannot retrieve tenant B's pasted knowledge.
