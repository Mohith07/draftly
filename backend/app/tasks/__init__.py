"""Celery tasks module."""

from app.tasks.document_tasks import (
    embed_chunks_task,
    generate_rag_draft_task,
    process_document_task,
)

__all__ = [
    "process_document_task",
    "embed_chunks_task",
    "generate_rag_draft_task",
]
