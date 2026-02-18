from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import models, schemas
from app.db.session import get_db
from app.core.auth import get_current_active_user

auto_send_router = r = APIRouter()


# --- Settings endpoints ---


@r.get("/auto-send/settings", response_model=schemas.AutoSendSettingsOut)
async def get_auto_send_settings(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    settings = (
        db.query(models.AutoSendSettings)
        .filter(models.AutoSendSettings.tenant_id == current_user.tenant_id)
        .first()
    )
    if not settings:
        return schemas.AutoSendSettingsOut(
            tenant_id=current_user.tenant_id,
            enabled=False,
            updated_at=None,
        )
    return settings


@r.put("/auto-send/settings", response_model=schemas.AutoSendSettingsOut)
async def update_auto_send_settings(
    payload: schemas.AutoSendSettingsUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    settings = (
        db.query(models.AutoSendSettings)
        .filter(models.AutoSendSettings.tenant_id == current_user.tenant_id)
        .first()
    )
    if settings:
        settings.enabled = payload.enabled
    else:
        settings = models.AutoSendSettings(
            tenant_id=current_user.tenant_id,
            enabled=payload.enabled,
        )
        db.add(settings)
    db.commit()
    db.refresh(settings)
    return settings


# --- Rules endpoints ---


@r.get("/auto-send/rules", response_model=list[schemas.AutoSendRuleOut])
async def list_auto_send_rules(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    return (
        db.query(models.AutoSendRule)
        .filter(models.AutoSendRule.tenant_id == current_user.tenant_id)
        .order_by(models.AutoSendRule.priority.asc(), models.AutoSendRule.created_at.asc())
        .all()
    )


@r.post("/auto-send/rules", response_model=schemas.AutoSendRuleOut, status_code=status.HTTP_201_CREATED)
async def create_auto_send_rule(
    payload: schemas.AutoSendRuleCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    rule_count = (
        db.query(models.AutoSendRule)
        .filter(models.AutoSendRule.tenant_id == current_user.tenant_id)
        .count()
    )
    if rule_count >= 50:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum of 50 rules per tenant",
        )
    rule = models.AutoSendRule(
        tenant_id=current_user.tenant_id,
        name=payload.name,
        is_active=payload.is_active,
        conditions=[c.model_dump() for c in payload.conditions],
        priority=payload.priority,
        created_by=current_user.id,
        updated_by=current_user.id,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@r.get("/auto-send/rules/{rule_id}", response_model=schemas.AutoSendRuleOut)
async def get_auto_send_rule(
    rule_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    rule = (
        db.query(models.AutoSendRule)
        .filter(
            models.AutoSendRule.id == rule_id,
            models.AutoSendRule.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    return rule


@r.patch("/auto-send/rules/{rule_id}", response_model=schemas.AutoSendRuleOut)
async def update_auto_send_rule(
    rule_id: int,
    payload: schemas.AutoSendRuleUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    rule = (
        db.query(models.AutoSendRule)
        .filter(
            models.AutoSendRule.id == rule_id,
            models.AutoSendRule.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    if payload.name is not None:
        rule.name = payload.name
    if payload.is_active is not None:
        rule.is_active = payload.is_active
    if payload.conditions is not None:
        rule.conditions = [c.model_dump() for c in payload.conditions]
    if payload.priority is not None:
        rule.priority = payload.priority
    rule.updated_by = current_user.id
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@r.delete("/auto-send/rules/{rule_id}")
async def delete_auto_send_rule(
    rule_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    rule = (
        db.query(models.AutoSendRule)
        .filter(
            models.AutoSendRule.id == rule_id,
            models.AutoSendRule.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    db.delete(rule)
    db.commit()
    return {"status": "ok"}
