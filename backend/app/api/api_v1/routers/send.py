from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user

send_router = r = APIRouter()


@r.post("/send", response_model=schemas.SendRequestOut)
async def create_send_request(
    send_request: schemas.SendRequestCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    db_request = models.SendRequest(**send_request.model_dump())
    db.add(db_request)
    db.commit()
    db.refresh(db_request)
    return db_request


@r.get("/send/{request_id}", response_model=schemas.SendRequestOut)
async def get_send_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.SendRequest)
        .filter(models.SendRequest.id == request_id)
        .first()
    )
