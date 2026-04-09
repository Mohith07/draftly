from datetime import datetime
import hashlib
import hmac
import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core import config
from app.core.celery_app import celery_app
from app.db import models
from app.db.session import get_db
from app.services.inbound_media_service import inbound_media_service

logger = logging.getLogger(__name__)

webhooks_router = r = APIRouter()


def verify_webhook_signature(raw_body: bytes, signature_header: Optional[str]) -> bool:
    if not config.WEBHOOK_SECRET:
        return not config.REQUIRE_WEBHOOK_SIGNATURE
    if not signature_header:
        return False
    secret = config.WEBHOOK_SECRET.encode("utf-8")
    digest = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    expected = f"sha256={digest}"
    provided = signature_header.strip()
    if not provided.startswith("sha256="):
        provided = f"sha256={provided}"
    return hmac.compare_digest(expected, provided)


@r.get("/webhooks/whatsapp")
async def whatsapp_webhook_verify(request: Request):
    """Handle WhatsApp webhook verification (GET request from Meta)."""
    mode = request.query_params.get("hub.mode")
    token = request.query_params.get("hub.verify_token")
    challenge = request.query_params.get("hub.challenge")

    if mode == "subscribe" and token == config.WHATSAPP_VERIFY_TOKEN:
        return int(challenge)

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Verification failed",
    )


@r.post("/webhooks/whatsapp")
async def whatsapp_webhook(
    request: Request,
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    signature_header = request.headers.get("X-Hub-Signature-256") or request.headers.get(
        "X-Webhook-Signature"
    )
    if not verify_webhook_signature(raw_body, signature_header):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature",
        )
    payload = json.loads(raw_body or b"{}")

    # Meta sends: { "object": "whatsapp_business_account", "entry": [...] }
    if payload.get("object") != "whatsapp_business_account":
        logger.info(f"[WEBHOOK] Ignored non-WA payload: object={payload.get('object')}")
        return {"status": "ok", "ignored": True}

    for entry in payload.get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value", {})
            if change.get("field") != "messages":
                logger.debug(f"[WEBHOOK] Skipping non-messages field: {change.get('field')}")
                continue

            metadata = value.get("metadata", {})
            phone_number_id = metadata.get("phone_number_id")
            display_phone = metadata.get("display_phone_number")
            logger.info(f"[WEBHOOK] Inbound message event: phone_number_id={phone_number_id}")

            # Look up account by phone_number_id — prefer connected accounts with a stored token
            account = (
                db.query(models.WhatsAppAccount)
                .filter(
                    models.WhatsAppAccount.phone_number_id == phone_number_id,
                    models.WhatsAppAccount.status == "connected",
                    models.WhatsAppAccount.access_token.isnot(None),
                )
                .order_by(models.WhatsAppAccount.id.desc())
                .first()
            )
            if not account:
                logger.warning(f"[WEBHOOK] No connected account with credentials found for phone_number_id={phone_number_id}")
                continue
            tenant_id = account.tenant_id
            logger.info(f"[WEBHOOK] Account found: account_id={account.id} tenant_id={tenant_id}")

            for msg in value.get("messages", []):
                wa_message_id = msg.get("id")
                from_number = msg.get("from")
                to_number = display_phone
                msg_type = msg.get("type", "text")

                # Extract body text and media metadata based on message type
                body_text = None
                media_id = None
                media_mime_type = None

                if msg_type == "text":
                    body_text = (msg.get("text") or {}).get("body")
                elif msg_type == "image":
                    image_data = msg.get("image") or {}
                    body_text = image_data.get("caption")
                    media_id = image_data.get("id")
                    media_mime_type = image_data.get("mime_type", "image/jpeg")
                elif msg_type == "video":
                    body_text = (msg.get("video") or {}).get("caption")
                elif msg_type == "document":
                    doc_data = msg.get("document") or {}
                    body_text = doc_data.get("filename")
                    media_id = doc_data.get("id")
                    media_mime_type = doc_data.get("mime_type", "")
                elif msg_type == "reaction":
                    body_text = (msg.get("reaction") or {}).get("emoji")

                # Idempotency check
                if wa_message_id:
                    existing = (
                        db.query(models.Message)
                        .filter(
                            models.Message.wa_message_id == wa_message_id,
                            models.Message.tenant_id == tenant_id,
                        )
                        .first()
                    )
                    if existing:
                        continue

                # Find or create conversation
                conversation = (
                    db.query(models.Conversation)
                    .filter(
                        models.Conversation.account_id == account.id,
                        models.Conversation.customer_phone == from_number,
                        models.Conversation.tenant_id == tenant_id,
                    )
                    .first()
                )
                if not conversation:
                    conversation = models.Conversation(
                        account_id=account.id,
                        customer_phone=from_number,
                        last_message_at=datetime.utcnow(),
                        tenant_id=tenant_id,
                    )
                    db.add(conversation)
                    db.commit()
                    db.refresh(conversation)

                message = models.Message(
                    conversation_id=conversation.id,
                    direction="inbound",
                    wa_message_id=wa_message_id,
                    from_number=from_number,
                    to_number=to_number,
                    msg_type=msg_type,
                    body_text=body_text,
                    received_at=datetime.utcnow(),
                    raw_payload=msg,
                    tenant_id=tenant_id,
                )
                db.add(message)
                conversation.last_message_at = datetime.utcnow()
                db.add(conversation)
                db.commit()
                db.refresh(message)

                # Trigger async processing based on message type
                logger.info(
                    f"[WEBHOOK] Message saved: id={message.id} type={msg_type} "
                    f"from={from_number} body={repr(body_text[:80]) if body_text else None}"
                )
                if msg_type == "text" and body_text:
                    celery_app.send_task(
                        "app.tasks.generate_rag_draft_task",
                        args=[
                            message.id,
                            conversation.id,
                            tenant_id,
                            account.user_id,
                        ],
                    )
                    logger.info(
                        f"[WEBHOOK] RAG task queued: message_id={message.id} "
                        f"conversation_id={conversation.id}"
                    )
                elif (
                    msg_type in ("image", "document")
                    and media_id
                    and inbound_media_service.is_supported(msg_type, media_mime_type or "")
                ):
                    celery_app.send_task(
                        "app.tasks.process_inbound_media_task",
                        args=[
                            message.id,
                            conversation.id,
                            tenant_id,
                            account.user_id,
                            media_id,
                            account.id,
                            msg_type,
                            media_mime_type,
                        ],
                    )
                    logger.info(
                        f"[WEBHOOK] Media task queued: message_id={message.id} "
                        f"msg_type={msg_type} mime_type={media_mime_type}"
                    )
                else:
                    logger.info(
                        f"[WEBHOOK] Skipping — msg_type={msg_type} "
                        f"media_id={bool(media_id)} "
                        f"supported={inbound_media_service.is_supported(msg_type, media_mime_type or '')}"
                    )

    return {"status": "ok"}
