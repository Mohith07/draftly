from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user


drafts_router = r = APIRouter()


@r.post("/drafts", response_model=schemas.DraftOut)
async def create_draft(
    draft: schemas.DraftCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    payload = draft.model_dump(exclude={"user_id", "tenant_id"})
    db_draft = models.Draft(
        **payload,
        user_id=current_user.id,
        tenant_id=current_user.tenant_id,
    )
    db.add(db_draft)
    db.commit()
    db.refresh(db_draft)
    return db_draft


@r.get("/drafts", response_model=list[schemas.DraftOut])
async def list_drafts(
    response: Response,
    conversation_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    query = db.query(models.Draft).filter(
        models.Draft.user_id == current_user.id,
        models.Draft.tenant_id == current_user.tenant_id,
    )
    if conversation_id is not None:
        query = query.filter(models.Draft.conversation_id == conversation_id)
    drafts = query.order_by(models.Draft.created_at.desc()).all()
    response.headers["Content-Range"] = f"0-{max(len(drafts)-1,0)}/{len(drafts)}"
    return drafts


@r.get("/drafts/{draft_id}", response_model=schemas.DraftOut)
async def get_draft(
    draft_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.Draft)
        .filter(
            models.Draft.id == draft_id,
            models.Draft.user_id == current_user.id,
            models.Draft.tenant_id == current_user.tenant_id,
        )
        .first()
    )


@r.patch("/drafts/{draft_id}", response_model=schemas.DraftOut)
async def update_draft(
    draft_id: int,
    draft: schemas.DraftUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    db_draft = (
        db.query(models.Draft)
        .filter(
            models.Draft.id == draft_id,
            models.Draft.user_id == current_user.id,
            models.Draft.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    update_data = draft.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_draft, key, value)
    db.add(db_draft)
    db.commit()
    db.refresh(db_draft)
    return db_draft


@r.delete("/drafts/{draft_id}")
async def delete_draft(
    draft_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    db_draft = (
        db.query(models.Draft)
        .filter(
            models.Draft.id == draft_id,
            models.Draft.user_id == current_user.id,
            models.Draft.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if db_draft:
        db.delete(db_draft)
        db.commit()
    return {"status": "ok"}
