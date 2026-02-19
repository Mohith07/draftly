"""Celery tasks for document processing."""

import logging
from datetime import datetime

from app.core.celery_app import celery_app
from app.db import models
from app.db.session import SessionLocal
from app.services.document_service import document_service
from app.services.embedding_service import embedding_service

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.process_document_task")
def process_document_task(source_id: int):
    """Process document: extract text and create chunks."""
    logger.info(f"[DOC] Processing document: source_id={source_id}")
    db = SessionLocal()
    try:
        # Get knowledge source
        source = db.query(models.KnowledgeSource).filter(models.KnowledgeSource.id == source_id).first()

        if not source:
            return {"status": "error", "message": f"Knowledge source {source_id} not found"}

        # Update status
        source.status = "processing"
        source.processing_started_at = datetime.utcnow()
        db.commit()

        # Download file
        file_content = None
        try:
            import asyncio
            file_content = asyncio.run(document_service.download_file(source.file_path))
        except Exception as e:
            source.status = "failed"
            source.error_message = f"Failed to download file: {str(e)}"
            db.commit()
            return {"status": "error", "message": str(e)}

        # Extract text
        try:
            import asyncio
            text = asyncio.run(document_service.extract_text(file_content, source.mime_type))
        except Exception as e:
            source.status = "failed"
            source.error_message = f"Failed to extract text: {str(e)}"
            db.commit()
            return {"status": "error", "message": str(e)}

        # Chunk text
        chunks = document_service.chunk_text(text, doc_type=source.doc_type or "generic")

        if not chunks:
            source.status = "failed"
            source.error_message = "No text content found in document"
            db.commit()
            return {"status": "error", "message": "No text content found"}

        # Create chunk records
        for chunk_data in chunks:
            # Merge any structured metadata from the chunker with positional info
            base_meta = {
                "start_char": chunk_data["start_char"],
                "end_char": chunk_data["end_char"],
            }
            extra_meta = chunk_data.get("chunk_metadata") or {}
            chunk = models.KnowledgeChunk(
                tenant_id=source.tenant_id,
                source_id=source.id,
                chunk_index=chunk_data["chunk_index"],
                content=chunk_data["content"],
                chunk_metadata={**base_meta, **extra_meta},
            )
            db.add(chunk)

        db.commit()

        # Trigger embedding generation
        celery_app.send_task("app.tasks.embed_chunks_task", args=[source_id])

        logger.info(f"[DOC] Document processed: source_id={source_id} chunks={len(chunks)}")
        return {"status": "success", "chunks_created": len(chunks)}

    except Exception as e:
        logger.error(f"[DOC] Failed to process document {source_id}: {e}", exc_info=True)
        db.rollback()
        source = db.query(models.KnowledgeSource).filter(models.KnowledgeSource.id == source_id).first()
        if source:
            source.status = "failed"
            source.error_message = str(e)
            db.commit()
        raise
    finally:
        db.close()


@celery_app.task(name="app.tasks.embed_chunks_task")
def embed_chunks_task(source_id: int):
    """Generate embeddings for all chunks of a document."""
    logger.info(f"[EMBED] Generating embeddings: source_id={source_id}")
    db = SessionLocal()
    try:
        # Get knowledge source
        source = db.query(models.KnowledgeSource).filter(models.KnowledgeSource.id == source_id).first()

        if not source:
            return {"status": "error", "message": f"Knowledge source {source_id} not found"}

        # Get all chunks without embeddings
        chunks = (
            db.query(models.KnowledgeChunk)
            .filter(
                models.KnowledgeChunk.source_id == source_id,
                models.KnowledgeChunk.embedding.is_(None),
            )
            .all()
        )

        if not chunks:
            source.status = "completed"
            source.processing_completed_at = datetime.utcnow()
            db.commit()
            return {"status": "success", "message": "No chunks to embed"}

        # Generate embeddings in batch
        texts = [chunk.content for chunk in chunks]
        try:
            import asyncio
            embeddings = asyncio.run(embedding_service.generate_embeddings_batch(texts))
        except Exception as e:
            source.status = "failed"
            source.error_message = f"Failed to generate embeddings: {str(e)}"
            db.commit()
            return {"status": "error", "message": str(e)}

        # Update chunks with embeddings
        for chunk, embedding in zip(chunks, embeddings):
            chunk.embedding = embedding
            chunk.token_count = len(chunk.content.split())  # Rough estimate

        db.commit()

        # Generate source-level summary embedding for Stage 1 retrieval
        try:
            import asyncio as _asyncio
            from app.services.llm_service import llm_service
            combined_text = " ".join(c.content for c in chunks)
            doc_type = source.doc_type or "generic"
            summary = _asyncio.run(llm_service.generate_document_summary(combined_text, doc_type))
            source_embed_text = f"{doc_type}. {summary}"
            source_embedding = _asyncio.run(embedding_service.generate_embedding(source_embed_text))
            source.source_embedding = source_embedding
            logger.info(f"[EMBED] Source embedding generated for source_id={source_id} summary={summary!r}")
        except Exception as e:
            # Non-fatal: log and continue — chunk embeddings are already saved
            logger.warning(f"[EMBED] Failed to generate source embedding for source_id={source_id}: {e}")

        source.status = "completed"
        source.processing_completed_at = datetime.utcnow()
        db.commit()

        logger.info(f"[EMBED] Embeddings complete: source_id={source_id} chunks={len(chunks)}")
        return {"status": "success", "chunks_embedded": len(chunks)}

    except Exception as e:
        logger.error(f"[EMBED] Failed to embed chunks for source {source_id}: {e}", exc_info=True)
        db.rollback()
        source = db.query(models.KnowledgeSource).filter(models.KnowledgeSource.id == source_id).first()
        if source:
            source.status = "failed"
            source.error_message = str(e)
            db.commit()
        raise
    finally:
        db.close()


@celery_app.task(name="app.tasks.generate_rag_draft_task")
def generate_rag_draft_task(
    message_id: int,
    conversation_id: int,
    tenant_id: int,
    user_id: int,
):
    """Generate RAG-based draft for an inbound message and send reply via WhatsApp."""
    logger.info(
        f"[RAG] Starting draft generation: message_id={message_id} "
        f"conversation_id={conversation_id} tenant_id={tenant_id}"
    )
    db = SessionLocal()
    try:
        import asyncio
        from app.services.rag_service import rag_service

        # Get the message
        message = (
            db.query(models.Message)
            .filter(
                models.Message.id == message_id,
                models.Message.tenant_id == tenant_id,
            )
            .first()
        )
        if not message or not message.body_text:
            logger.warning(f"[RAG] Message {message_id} not found or has no text, skipping")
            return {"status": "skipped", "reason": "no message text"}

        logger.info(f"[RAG] Generating draft for: '{message.body_text[:100]}'")

        # Generate RAG draft
        draft_data = asyncio.run(
            rag_service.generate_rag_draft(
                db=db,
                query=message.body_text,
                tenant_id=tenant_id,
                user_id=user_id,
                conversation_id=conversation_id,
                top_k=5,
            )
        )

        sources_used = len(draft_data.get("source_ids", []))
        logger.info(
            f"[RAG] Draft generated: confidence={draft_data['confidence_level']} "
            f"sources={sources_used} length={len(draft_data['body'])}"
        )

        # Save draft to DB — visible in the UI under the conversation
        draft = models.Draft(
            tenant_id=tenant_id,
            user_id=user_id,
            conversation_id=conversation_id,
            context_message_id=message_id,
            body=draft_data["body"],
            status="suggested",
            confidence_level=draft_data["confidence_level"],
            source_ids=draft_data["source_ids"] if draft_data["source_ids"] else None,
        )
        db.add(draft)
        db.commit()
        db.refresh(draft)
        logger.info(f"[RAG] Draft saved: draft_id={draft.id}")

        # --- Auto-send evaluation ---
        auto_sent = False
        try:
            from app.services.auto_send_service import auto_send_service

            auto_sent = auto_send_service.evaluate_auto_send(
                db=db,
                tenant_id=tenant_id,
                draft=draft,
                message=message,
                conversation_id=conversation_id,
            )
            if auto_sent:
                # Persist draft status + queued SendRequest created by auto-send evaluation.
                db.commit()
                logger.info(f"[RAG] Draft auto-sent: draft_id={draft.id}")

                # Dispatch the actual WhatsApp delivery
                send_req = (
                    db.query(models.SendRequest)
                    .filter(
                        models.SendRequest.draft_id == draft.id,
                        models.SendRequest.tenant_id == tenant_id,
                    )
                    .order_by(models.SendRequest.id.desc())
                    .first()
                )
                if send_req:
                    celery_app.send_task(
                        "app.tasks.dispatch_send_request_task", args=[send_req.id]
                    )
                    logger.info(
                        f"[RAG] Dispatch task queued: send_request_id={send_req.id}"
                    )
        except Exception as e:
            logger.warning(f"[RAG] Auto-send evaluation failed (non-fatal): {e}", exc_info=True)

        return {
            "status": "success",
            "draft_id": draft.id,
            "confidence": draft_data["confidence_level"],
            "sources_used": sources_used,
            "auto_sent": auto_sent,
        }

    except Exception as e:
        logger.error(f"[RAG] Task failed: {e}", exc_info=True)
        db.rollback()
        raise  # Re-raise so Celery marks task as FAILED (not SUCCESS)
    finally:
        db.close()


@celery_app.task(
    name="app.tasks.process_inbound_media_task",
    bind=True,          # enables self.retry()
    max_retries=3,
    default_retry_delay=60,
)
def process_inbound_media_task(
    self,
    message_id: int,
    conversation_id: int,
    tenant_id: int,
    user_id: int,
    media_id: str,
    account_id: int,
    msg_type: str,
    mime_type: str,
):
    """Download inbound WhatsApp media, extract + summarize text, then trigger RAG draft."""
    logger.info(
        f"[MEDIA] Processing inbound media: message_id={message_id} "
        f"msg_type={msg_type} mime_type={mime_type}"
    )
    db = SessionLocal()
    try:
        import asyncio
        from app.services.whatsapp_service import whatsapp_service
        from app.services.inbound_media_service import inbound_media_service
        from app.services.llm_service import llm_service

        # 1. Fetch credentials from DB — never pass access tokens as Celery args
        account = (
            db.query(models.WhatsAppAccount)
            .filter(
                models.WhatsAppAccount.id == account_id,
                models.WhatsAppAccount.tenant_id == tenant_id,
            )
            .first()
        )
        if not account or not account.access_token:
            logger.warning(f"[MEDIA] No credentials for account_id={account_id}, skipping")
            return {"status": "skipped", "reason": "no account credentials"}

        # 2. Fetch the message early — needed for caption context on image messages
        message = (
            db.query(models.Message)
            .filter(
                models.Message.id == message_id,
                models.Message.tenant_id == tenant_id,
            )
            .first()
        )
        if not message:
            logger.warning(f"[MEDIA] Message {message_id} not found")
            return {"status": "error", "reason": "message not found"}

        # Extract caption if the customer included one with the image
        caption = None
        if msg_type == "image":
            caption = (message.raw_payload or {}).get("image", {}).get("caption")

        # 3. Download media bytes from Meta API (single asyncio.run for all async work)
        try:
            file_bytes, resolved_mime, download_url = asyncio.run(
                whatsapp_service.download_media(
                    media_id=media_id,
                    access_token=account.access_token,
                    phone_number_id=account.phone_number_id,
                )
            )
        except ValueError as e:
            # Non-retryable: file too large, untrusted URL, etc.
            logger.error(f"[MEDIA] Non-retryable download error for media_id={media_id}: {e}")
            return {"status": "error", "reason": f"download rejected: {e}"}
        except Exception as e:
            logger.error(f"[MEDIA] Failed to download media_id={media_id}: {e}")
            raise self.retry(exc=e)

        # Re-validate resolved MIME type against the supported allowlist.
        # Meta's API may return a different MIME than what the webhook reported.
        effective_mime = resolved_mime or mime_type
        if not inbound_media_service.is_supported(msg_type, effective_mime):
            logger.warning(
                f"[MEDIA] Resolved mime_type={effective_mime} not in supported list "
                f"for msg_type={msg_type}, skipping"
            )
            return {"status": "skipped", "reason": f"unsupported resolved mime: {effective_mime}"}

        # 4. Extract raw text
        try:
            if msg_type == "image":
                raw_text = inbound_media_service.extract_text_from_image(
                    file_bytes, effective_mime, caption=caption
                )
            else:
                raw_text = inbound_media_service.extract_text_from_document(
                    file_bytes, effective_mime
                )
        except ValueError as e:
            # Non-retryable: unsupported type, file too large, etc.
            logger.error(f"[MEDIA] Non-retryable extraction error for {msg_type}: {e}")
            return {"status": "error", "reason": f"extraction failed: {e}"}
        except Exception as e:
            logger.error(f"[MEDIA] Failed to extract text from {msg_type}: {e}")
            raise self.retry(exc=e)

        if not raw_text or not raw_text.strip():
            logger.warning(f"[MEDIA] No text extracted from {msg_type} message_id={message_id}")
            return {"status": "skipped", "reason": "no text extracted"}

        # 5. Summarize documents for a focused RAG query.
        #    Images: GPT-4o already returns a concise description — use directly.
        #    Documents: raw text may be very long; summarize to improve embedding quality.
        #    summarize_inbound_media is synchronous — no asyncio.run() needed.
        if msg_type == "document":
            try:
                body_text = llm_service.summarize_inbound_media(raw_text, msg_type="document")
                logger.info(
                    f"[MEDIA] Document summarized: message_id={message_id} "
                    f"raw_len={len(raw_text)} summary_len={len(body_text)}"
                )
            except Exception as e:
                logger.warning(
                    f"[MEDIA] Summarization failed (falling back to truncated text): {e}"
                )
                body_text = raw_text[:500]
        else:
            body_text = raw_text  # image: GPT-4o description is already concise

        # 6. Persist body_text (summary) + media_url on the message.
        #    Stash full extracted text in raw_payload for audit/reference.
        #    Truncate very large texts to avoid bloating the JSONB column.
        MAX_STORED_TEXT = 50_000  # characters
        stored_text = raw_text if len(raw_text) <= MAX_STORED_TEXT else raw_text[:MAX_STORED_TEXT]

        message.body_text = body_text
        message.media_url = download_url

        # Assign a new dict object to force SQLAlchemy to detect the JSONB mutation.
        # Do NOT mutate message.raw_payload in place — SQLAlchemy won't track that.
        existing_payload = dict(message.raw_payload or {})
        existing_payload["media_extracted_text"] = stored_text
        message.raw_payload = existing_payload

        db.commit()
        logger.info(
            f"[MEDIA] Message updated: id={message_id} "
            f"body_text_len={len(body_text)} media_url set"
        )

        # 7. Trigger existing RAG draft pipeline (reads message.body_text)
        celery_app.send_task(
            "app.tasks.generate_rag_draft_task",
            args=[message_id, conversation_id, tenant_id, user_id],
        )
        logger.info(f"[MEDIA] RAG task queued for message_id={message_id}")

        return {
            "status": "success",
            "raw_text_length": len(raw_text),
            "summary_length": len(body_text),
        }

    except Exception as e:
        logger.error(f"[MEDIA] Task failed: {e}", exc_info=True)
        db.rollback()
        raise
    finally:
        db.close()
