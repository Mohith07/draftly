"""ops.py — Daily Operations Summary endpoints."""

import logging
from datetime import date as DateType, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.auth import get_current_active_user
from app.db import models
from app.db.schemas import DailySummaryOut, SummaryItemPatch
from app.db.session import get_db
from app.services.summary_service import compute_daily_summary

logger = logging.getLogger(__name__)

ops_router = r = APIRouter()

# Reject date requests older than this many days (prevents expensive historical scans)
MAX_HISTORY_DAYS = 90


def _resolve_timezone(tz_param: Optional[str], user_tz: Optional[str]) -> str:
    """Resolve timezone: request param > user preference > UTC.
    Raises HTTPException 422 if an explicitly supplied tz_param is invalid.
    Falls back silently only for user_tz (a stored value the user can't fix right now).
    """
    # Validate explicit request param — return error, don't silently fall back
    if tz_param:
        try:
            ZoneInfo(tz_param)
            return tz_param
        except (ZoneInfoNotFoundError, Exception):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid timezone: {tz_param!r}. Must be a valid IANA timezone name.",
            )
    # User-stored tz — fall back silently if invalid
    if user_tz:
        try:
            ZoneInfo(user_tz)
            return user_tz
        except (ZoneInfoNotFoundError, Exception):
            logger.warning("[OPS] Invalid stored timezone %r for user, using UTC", user_tz)
    return "UTC"


@r.get(
    "/ops/daily-summary",
    response_model=DailySummaryOut,
    summary="Get daily operations summary",
)
async def get_daily_summary(
    date: Optional[str] = Query(
        default=None,
        description="Local calendar date YYYY-MM-DD. Defaults to today in resolved timezone.",
    ),
    account_id: Optional[int] = Query(default=None),
    timezone: Optional[str] = Query(
        default=None,
        description="IANA timezone (e.g. 'Asia/Kolkata'). Overrides user preference.",
    ),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    user_tz = getattr(current_user, "timezone", None)
    resolved_tz = _resolve_timezone(timezone, user_tz)

    # Resolve date
    today = datetime.now(ZoneInfo(resolved_tz)).date()
    if date is not None:
        try:
            parsed_date = DateType.fromisoformat(date)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="date must be in YYYY-MM-DD format",
            )
        if parsed_date > today:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="date cannot be in the future",
            )
        if parsed_date < today - timedelta(days=MAX_HISTORY_DAYS):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"date cannot be more than {MAX_HISTORY_DAYS} days in the past",
            )
    else:
        parsed_date = today

    # Verify account_id belongs to this tenant
    if account_id is not None:
        account = (
            db.query(models.WhatsAppAccount)
            .filter(
                models.WhatsAppAccount.id == account_id,
                models.WhatsAppAccount.tenant_id == current_user.tenant_id,
            )
            .first()
        )
        if not account:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="account_id not found or not accessible",
            )

    date_str = parsed_date.isoformat()

    # Try to serve from pre-computed cache (joinedload avoids N+1 second query for items)
    existing = (
        db.query(models.DailySummary)
        .options(joinedload(models.DailySummary.items))
        .filter(
            models.DailySummary.tenant_id == current_user.tenant_id,
            models.DailySummary.account_id == account_id,
            models.DailySummary.summary_date == date_str,
        )
        .first()
    )

    if existing is not None:
        return DailySummaryOut.from_orm_with_items(existing)

    # Cache miss — compute on demand
    logger.info(
        "[OPS] Cache miss tenant=%s date=%s account=%s — computing on demand",
        current_user.tenant_id, date_str, account_id,
    )
    summary = compute_daily_summary(
        db=db,
        tenant_id=current_user.tenant_id,
        date_local=parsed_date,
        timezone_str=resolved_tz,
        account_id=account_id,
    )
    return DailySummaryOut.from_orm_with_items(summary)


@r.patch(
    "/ops/daily-summary/items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Mark a highlight as reviewed or unreviewed",
)
async def patch_summary_item(
    item_id: int,
    body: SummaryItemPatch,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_active_user),
):
    # Verify item belongs to this tenant via join through DailySummary
    item = (
        db.query(models.DailySummaryItem)
        .join(models.DailySummary, models.DailySummaryItem.summary_id == models.DailySummary.id)
        .filter(
            models.DailySummaryItem.id == item_id,
            models.DailySummary.tenant_id == current_user.tenant_id,
        )
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Summary item not found",
        )

    item.is_reviewed = body.is_reviewed
    item.reviewed_at = datetime.utcnow() if body.is_reviewed else None
    item.reviewed_by = current_user.id if body.is_reviewed else None
    db.commit()
