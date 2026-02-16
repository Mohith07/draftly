from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user

conversations_router = r = APIRouter()


@r.get("/conversations", response_model=list[schemas.ConversationOut])
async def list_conversations(
    account_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    account = (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.id == account_id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    return (
        db.query(models.Conversation)
        .filter(
            models.Conversation.account_id == account_id,
            models.Conversation.tenant_id == current_user.tenant_id,
        )
        .order_by(models.Conversation.last_message_at.desc().nullslast())
        .all()
    )


@r.get(
    "/conversations/{conversation_id}/messages",
    response_model=list[schemas.MessageOut],
)
async def conversation_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    conversation = (
        db.query(models.Conversation)
        .filter(
            models.Conversation.id == conversation_id,
            models.Conversation.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not conversation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found"
        )
    return (
        db.query(models.Message)
        .filter(
            models.Message.conversation_id == conversation_id,
            models.Message.tenant_id == current_user.tenant_id,
        )
        .order_by(models.Message.received_at.asc().nullslast())
        .all()
    )
