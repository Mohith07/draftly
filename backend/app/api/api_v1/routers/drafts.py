from fastapi import APIRouter, Depends, Response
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
    db_draft = models.Draft(**draft.model_dump())
    db.add(db_draft)
    db.commit()
    db.refresh(db_draft)
    return db_draft


@r.get("/drafts", response_model=list[schemas.DraftOut])
async def list_drafts(
    response,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    drafts = (
        db.query(models.Draft)
        .filter(models.Draft.user_id == current_user.id)
        .order_by(models.Draft.created_at.desc())
        .all()
    )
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
        .filter(models.Draft.id == draft_id)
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
        .filter(models.Draft.id == draft_id)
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
        .filter(models.Draft.id == draft_id)
        .first()
    )
    if db_draft:
        db.delete(db_draft)
        db.commit()
    return {"status": "ok"}
