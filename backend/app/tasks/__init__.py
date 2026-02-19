"""Celery tasks module."""

from app.tasks.document_tasks import (
    embed_chunks_task,
    generate_rag_draft_task,
    process_document_task,
)
from app.tasks.send_tasks import dispatch_send_request_task
from app.tasks.summary_tasks import generate_daily_summaries_task

__all__ = [
    "process_document_task",
    "embed_chunks_task",
    "generate_rag_draft_task",
    "dispatch_send_request_task",
    "generate_daily_summaries_task",
]
