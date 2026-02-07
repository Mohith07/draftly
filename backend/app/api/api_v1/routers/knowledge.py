from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user

knowledge_router = r = APIRouter()


@r.post("/knowledge", response_model=schemas.KnowledgeSourceOut)
async def create_source(
    source: schemas.KnowledgeSourceCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    db_source = models.KnowledgeSource(**source.model_dump())
    db.add(db_source)
    db.commit()
    db.refresh(db_source)
    return db_source


@r.get("/knowledge", response_model=list[schemas.KnowledgeSourceOut])
async def list_sources(
    response,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    sources = (
        db.query(models.KnowledgeSource)
        .filter(models.KnowledgeSource.user_id == current_user.id)
        .order_by(models.KnowledgeSource.created_at.desc())
        .all()
    )
    response.headers["Content-Range"] = f"0-{max(len(sources)-1,0)}/{len(sources)}"
    return sources


@r.get("/knowledge/{source_id}", response_model=schemas.KnowledgeSourceOut)
async def get_source(
    source_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.KnowledgeSource)
        .filter(models.KnowledgeSource.id == source_id)
        .first()
    )


@r.delete("/knowledge/{source_id}")
async def delete_source(
    source_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    source = (
        db.query(models.KnowledgeSource)
        .filter(models.KnowledgeSource.id == source_id)
        .first()
    )
    if source:
        db.delete(source)
        db.commit()
    return {"status": "ok"}
