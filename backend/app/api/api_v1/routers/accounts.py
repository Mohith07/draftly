from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user

accounts_router = r = APIRouter()


@r.get("/accounts", response_model=list[schemas.WhatsAppAccountOut])
async def list_accounts(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.WhatsAppAccount)
        .filter(models.WhatsAppAccount.user_id == current_user.id)
        .all()
    )


@r.post("/accounts", response_model=schemas.WhatsAppAccountOut)
async def create_account(
    account: schemas.WhatsAppAccountCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    db_account = models.WhatsAppAccount(**account.model_dump())
    db.add(db_account)
    db.commit()
    db.refresh(db_account)
    return db_account


@r.get("/accounts/{account_id}", response_model=schemas.WhatsAppAccountOut)
async def get_account(
    account_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.WhatsAppAccount)
        .filter(models.WhatsAppAccount.id == account_id)
        .first()
    )
