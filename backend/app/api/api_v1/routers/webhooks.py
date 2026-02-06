from datetime import datetime

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.db import models
from app.db.session import get_db

webhooks_router = r = APIRouter()


@r.post("/webhooks/whatsapp")
async def whatsapp_webhook(
    request: Request,
    db: Session = Depends(get_db),
):
    payload = await request.json()
    account_id = payload.get("account_id")
    from_number = payload.get("from_number")
    to_number = payload.get("to_number")
    body_text = payload.get("body_text")
    wa_message_id = payload.get("wa_message_id")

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
