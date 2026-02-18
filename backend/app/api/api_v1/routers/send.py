from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user
from app.core.celery_app import celery_app

send_router = r = APIRouter()


@r.post("/send", response_model=schemas.SendRequestOut)
async def create_send_request(
    send_request: schemas.SendRequestCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    account = (
        db.query(models.WhatsAppAccount)
        .filter(
            models.WhatsAppAccount.id == send_request.account_id,
            models.WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    draft = (
        db.query(models.Draft)
        .filter(
            models.Draft.id == send_request.draft_id,
            models.Draft.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not draft:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found")
    payload = send_request.model_dump(exclude={"tenant_id"})
    db_request = models.SendRequest(
        **payload,
        tenant_id=current_user.tenant_id,
    )
    db.add(db_request)
    db.commit()
    db.refresh(db_request)

    # Dispatch actual WhatsApp delivery
    celery_app.send_task("app.tasks.dispatch_send_request_task", args=[db_request.id])

    return db_request


@r.get("/send/{request_id}", response_model=schemas.SendRequestOut)
async def get_send_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.SendRequest)
        .filter(
            models.SendRequest.id == request_id,
            models.SendRequest.tenant_id == current_user.tenant_id,
        )
        .first()
    )
