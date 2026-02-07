from datetime import datetime
import hashlib
import hmac
import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core import config
from app.db import models
from app.db.session import get_db

webhooks_router = r = APIRouter()


def verify_webhook_signature(raw_body: bytes, signature_header: Optional[str]) -> bool:
    if not config.WEBHOOK_SECRET:
        return True
    if not signature_header:
        return False
    secret = config.WEBHOOK_SECRET.encode("utf-8")
    digest = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    expected = f"sha256={digest}"
    provided = signature_header.strip()
    if not provided.startswith("sha256="):
        provided = f"sha256={provided}"
    return hmac.compare_digest(expected, provided)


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
    account_id = payload.get("account_id")
    from_number = payload.get("from_number")
    to_number = payload.get("to_number")
    body_text = payload.get("body_text")
    wa_message_id = payload.get("wa_message_id")

    if wa_message_id:
        existing = (
            db.query(models.Message)
            .filter(models.Message.wa_message_id == wa_message_id)
            .first()
        )
        if existing:
            return {"status": "ok", "idempotent": True}

    conversation = (
        db.query(models.Conversation)
        .filter(
            models.Conversation.account_id == account_id,
            models.Conversation.customer_phone == from_number,
        )
        .first()
    )
    if not conversation:
        conversation = models.Conversation(
            account_id=account_id,
            customer_phone=from_number,
            last_message_at=datetime.utcnow(),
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
        body_text=body_text,
        received_at=datetime.utcnow(),
        raw_payload=payload,
    )
    db.add(message)
    conversation.last_message_at = datetime.utcnow()
    db.add(conversation)
    db.commit()

    return {"status": "ok"}
