"""Celery tasks for dispatching WhatsApp send requests."""

import asyncio
import logging
from datetime import datetime

from app.core.celery_app import celery_app
from app.db import models
from app.db.session import SessionLocal

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.dispatch_send_request_task", bind=True, max_retries=3)
def dispatch_send_request_task(self, send_request_id: int):
    """Fetch a queued SendRequest, call the WhatsApp API, and update status."""
    logger.info(f"[SEND] Dispatching send_request_id={send_request_id}")
    db = SessionLocal()
    try:
        from app.services.whatsapp_service import whatsapp_service
        from app.core import config as app_config

        send_req = (
            db.query(models.SendRequest)
            .filter(models.SendRequest.id == send_request_id)
            .first()
        )
        if not send_req:
            logger.error(f"[SEND] SendRequest {send_request_id} not found")
            return {"status": "error", "reason": "not found"}

        if send_req.status != "queued":
            logger.warning(
                f"[SEND] SendRequest {send_request_id} already processed: status={send_req.status}"
            )
            return {"status": "skipped"}

        # Load the WhatsApp account for credentials
        account = (
            db.query(models.WhatsAppAccount)
            .filter(models.WhatsAppAccount.id == send_req.account_id)
            .first()
        )
        if not account:
            send_req.status = "failed"
            send_req.error_message = f"WhatsApp account {send_req.account_id} not found"
            db.commit()
            return {"status": "error", "reason": "account not found"}

        # Per-account credentials with env-var fallback
        access_token = account.access_token or app_config.WHATSAPP_ACCESS_TOKEN
        phone_number_id = account.phone_number_id or app_config.WHATSAPP_PHONE_NUMBER_ID

        if not access_token or not phone_number_id:
            send_req.status = "failed"
            send_req.error_message = "Missing WhatsApp credentials (access_token or phone_number_id)"
            db.commit()
            logger.error(
                f"[SEND] Missing credentials for send_request_id={send_request_id} "
                f"account_id={send_req.account_id}"
            )
            return {"status": "error", "reason": "missing credentials"}

        token_source = "account_db" if account.access_token else "env_fallback"
        masked_token = access_token[:8] + "..." if access_token else "none"
        logger.info(
            f"[SEND] Using credentials: phone_number_id={phone_number_id} "
            f"token_source={token_source} token_prefix={masked_token}"
        )

        # Load the draft body
        draft = (
            db.query(models.Draft)
            .filter(models.Draft.id == send_req.draft_id)
            .first()
        )
        if not draft:
            send_req.status = "failed"
            send_req.error_message = f"Draft {send_req.draft_id} not found"
            db.commit()
            return {"status": "error", "reason": "draft not found"}

        # Call the WhatsApp Cloud API
        try:
            result = asyncio.run(
                whatsapp_service.send_text_message(
                    phone_number_id=phone_number_id,
                    access_token=access_token,
                    to=send_req.to_number,
                    text=draft.body,
                )
            )
            provider_message_id = (result.get("messages") or [{}])[0].get("id")

            send_req.status = "sent"
            send_req.provider_message_id = provider_message_id
            send_req.sent_at = datetime.utcnow()

            masked = send_req.to_number[:4] + "****" if send_req.to_number else "unknown"
            logger.info(
                f"[SEND] Message sent: send_request_id={send_request_id} "
                f"provider_id={provider_message_id} to={masked}"
            )

            # Record the outbound message in the conversation
            if draft.conversation_id:
                outbound_msg = models.Message(
                    tenant_id=send_req.tenant_id,
                    conversation_id=draft.conversation_id,
                    direction="outbound",
                    wa_message_id=provider_message_id,
                    from_number=account.phone_number,
                    to_number=send_req.to_number,
                    msg_type="text",
                    body_text=draft.body,
                    received_at=datetime.utcnow(),  # fix: was NULL, now set for correct history ordering
                    sent_at=datetime.utcnow(),
                )
                db.add(outbound_msg)

            # Mark draft as sent if it isn't already (e.g. manual send path)
            if draft.status not in ("auto_sent", "sent"):
                draft.status = "sent"

        except Exception as exc:
            send_req.status = "failed"
            send_req.error_message = str(exc)
            db.commit()
            logger.error(
                f"[SEND] WhatsApp API call failed: send_request_id={send_request_id}: {exc}",
                exc_info=True,
            )
            raise self.retry(exc=exc, countdown=30)

        db.commit()
        return {"status": "sent", "provider_message_id": provider_message_id}

    except Exception as exc:
        logger.error(
            f"[SEND] Task failed for send_request_id={send_request_id}: {exc}", exc_info=True
        )
        db.rollback()
        raise
    finally:
        db.close()
