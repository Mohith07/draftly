"""summary_tasks.py — Hourly Celery beat task to pre-compute daily summaries."""

import logging
from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.core.celery_app import celery_app
from app.db import models
from app.db.session import SessionLocal
from app.services.summary_service import compute_daily_summary

logger = logging.getLogger(__name__)

DEFAULT_TIMEZONE = "UTC"


def _tenant_timezone(db, tenant_id: int) -> str:
    """Return timezone for a tenant: first active user with timezone set, else UTC."""
    user = (
        db.query(models.User)
        .filter(
            models.User.tenant_id == tenant_id,
            models.User.is_active.is_(True),
            models.User.timezone.isnot(None),
        )
        .first()
    )
    if user and user.timezone:
        try:
            ZoneInfo(user.timezone)
            return user.timezone
        except (ZoneInfoNotFoundError, Exception):
            logger.warning(
                "[SUMMARY_TASK] Invalid timezone %r for tenant=%s, using UTC",
                user.timezone, tenant_id,
            )
    return DEFAULT_TIMEZONE


@celery_app.task(name="app.tasks.generate_daily_summaries_task", bind=False)
def generate_daily_summaries_task():
    """
    Pre-compute daily summaries for all tenants and their connected accounts.
    Runs every hour via Celery beat. Idempotent — safe to run multiple times.

    Uses a fresh DB session per tenant to prevent identity map bloat and ensure
    a failed tenant cannot poison the session state for subsequent tenants.
    """
    logger.info("[SUMMARY_TASK] Starting hourly daily summary generation")
    total_computed = 0
    total_errors = 0

    # Use a short-lived session only to fetch the tenant ID list
    tenant_ids: list[int] = []
    with SessionLocal() as list_db:
        tenant_ids = [row[0] for row in list_db.query(models.Tenant.id).all()]

    for tenant_id in tenant_ids:
        # Fresh session per tenant — prevents identity map accumulation
        db = SessionLocal()
        try:
            tz_str = _tenant_timezone(db, tenant_id)
            try:
                tz = ZoneInfo(tz_str)
            except (ZoneInfoNotFoundError, Exception):
                tz_str = DEFAULT_TIMEZONE
                tz = ZoneInfo(DEFAULT_TIMEZONE)

            today_local = datetime.now(tz).date()

            # Tenant-level summary (account_id=None — all accounts rolled up)
            try:
                compute_daily_summary(
                    db=db,
                    tenant_id=tenant_id,
                    date_local=today_local,
                    timezone_str=tz_str,
                    account_id=None,
                )
                total_computed += 1
            except Exception as exc:
                logger.error(
                    "[SUMMARY_TASK] Failed for tenant=%s (all-accounts): %s",
                    tenant_id, exc, exc_info=True,
                )
                total_errors += 1
                db.rollback()

            # Per-account summaries for connected accounts
            account_ids = [
                row[0]
                for row in db.query(models.WhatsAppAccount.id)
                .filter(
                    models.WhatsAppAccount.tenant_id == tenant_id,
                    models.WhatsAppAccount.status == "connected",
                )
                .all()
            ]
            for acct_id in account_ids:
                try:
                    compute_daily_summary(
                        db=db,
                        tenant_id=tenant_id,
                        date_local=today_local,
                        timezone_str=tz_str,
                        account_id=acct_id,
                    )
                    total_computed += 1
                except Exception as exc:
                    logger.error(
                        "[SUMMARY_TASK] Failed for tenant=%s account=%s: %s",
                        tenant_id, acct_id, exc, exc_info=True,
                    )
                    total_errors += 1
                    db.rollback()
        finally:
            db.close()

    logger.info(
        "[SUMMARY_TASK] Complete: computed=%s errors=%s",
        total_computed, total_errors,
    )
    return {"computed": total_computed, "errors": total_errors}
