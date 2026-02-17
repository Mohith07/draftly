from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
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


@r.post("/drafts/{draft_id}/regenerate", response_model=schemas.DraftOut)
async def regenerate_draft(
    draft_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    """Delete the old draft and trigger a new RAG generation for the same conversation/message."""
    db_draft = (
        db.query(models.Draft)
        .filter(
            models.Draft.id == draft_id,
            models.Draft.user_id == current_user.id,
            models.Draft.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not db_draft:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Draft not found")
    if not db_draft.conversation_id or not db_draft.context_message_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Draft has no linked conversation or message to regenerate from",
        )

    conversation_id = db_draft.conversation_id
    context_message_id = db_draft.context_message_id

    # Delete the old draft
    db.delete(db_draft)
    db.commit()

    # Run RAG generation synchronously via Celery .apply() so we can return the new draft
    from app.core.celery_app import celery_app

    result = celery_app.send_task(
        "app.tasks.generate_rag_draft_task",
        args=[context_message_id, conversation_id, current_user.tenant_id, current_user.id],
    )
    # Wait for the result (with a timeout)
    try:
        task_result = result.get(timeout=60)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Draft regeneration failed: {str(e)}",
        )

    if task_result.get("status") != "success":
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=task_result.get("reason", "Draft regeneration failed"),
        )

    # Fetch and return the newly created draft
    new_draft = (
        db.query(models.Draft)
        .filter(models.Draft.id == task_result["draft_id"])
        .first()
    )
    if not new_draft:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="New draft was not found after regeneration",
        )
    return new_draft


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
