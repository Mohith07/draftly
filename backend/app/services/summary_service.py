"""
summary_service.py
==================
Computes the daily operations summary for a tenant/account/date combination.

The service is stateless: all DB access goes through the `db: Session` argument,
making it usable by both the HTTP router (on-demand) and the Celery beat task
(scheduled batch).

Highlight rules (v1, rule-based, no ML):
  - sla_at_risk:          Conversation with inbound message older than SLA_WARN_HOURS
                          and no outbound reply in the same window.
  - failed_send_cluster:  >= FAILED_CLUSTER_THRESHOLD failed send_requests per account
                          in the window.
  - repeated_contact:     Same from_number sent >= REPEAT_CONTACT_THRESHOLD inbound
                          messages in the same window (unresolved intent signal).
"""

import logging
from dataclasses import dataclass, field
from datetime import date as DateType, datetime, timezone as dt_timezone, timedelta
from typing import Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

from sqlalchemy import func, and_, text
from sqlalchemy.orm import Session

from app.db import models

logger = logging.getLogger(__name__)

SLA_WARN_HOURS = 4
FAILED_CLUSTER_THRESHOLD = 3
REPEAT_CONTACT_THRESHOLD = 3


def _mask_phone(phone: Optional[str]) -> str:
    """Mask a phone number keeping only country prefix and last 4 digits.
    E.g. +919876543210 → +91***3210. Reduces PII exposure in stored descriptions.
    """
    if not phone:
        return "unknown"
    if len(phone) <= 6:
        return "***"
    # Keep up to 3 leading chars ('+' + country code) and last 4 digits
    prefix = phone[:3]
    suffix = phone[-4:]
    return f"{prefix}***{suffix}"


@dataclass
class HighlightItem:
    highlight_type: str
    item_key: str
    description: str
    conversation_id: Optional[int] = None
    account_id: Optional[int] = None
    meta: dict = field(default_factory=dict)


def day_utc_window(date_local: DateType, tz: ZoneInfo) -> Tuple[datetime, datetime]:
    """Convert a local calendar date to naive UTC start/end boundaries (exclusive end)."""
    local_midnight = datetime(date_local.year, date_local.month, date_local.day, 0, 0, 0, tzinfo=tz)
    local_end = local_midnight + timedelta(days=1)
    return (
        local_midnight.astimezone(dt_timezone.utc).replace(tzinfo=None),
        local_end.astimezone(dt_timezone.utc).replace(tzinfo=None),
    )


def _compute_kpis(
    db: Session,
    tenant_id: int,
    window_start: datetime,
    window_end: datetime,
    account_id: Optional[int],
) -> dict:
    """Run the six KPI aggregation queries and return a dict."""

    # -- inbound count --
    inbound_q = (
        db.query(func.count(models.Message.id))
        .join(models.Conversation, models.Message.conversation_id == models.Conversation.id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "inbound",
            models.Message.received_at >= window_start,
            models.Message.received_at < window_end,
        )
    )
    if account_id is not None:
        inbound_q = inbound_q.filter(models.Conversation.account_id == account_id)
    inbound_count = inbound_q.scalar() or 0

    # -- outbound count --
    outbound_q = (
        db.query(func.count(models.Message.id))
        .join(models.Conversation, models.Message.conversation_id == models.Conversation.id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "outbound",
            models.Message.sent_at >= window_start,
            models.Message.sent_at < window_end,
        )
    )
    if account_id is not None:
        outbound_q = outbound_q.filter(models.Conversation.account_id == account_id)
    outbound_count = outbound_q.scalar() or 0

    # -- unresolved: conversations that had inbound but no outbound in the window --
    inbound_conv_ids = (
        db.query(models.Message.conversation_id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "inbound",
            models.Message.received_at >= window_start,
            models.Message.received_at < window_end,
        )
        .distinct()
        .subquery()
    )
    outbound_conv_ids = (
        db.query(models.Message.conversation_id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "outbound",
            models.Message.sent_at >= window_start,
            models.Message.sent_at < window_end,
        )
        .distinct()
        .subquery()
    )
    unresolved_q = (
        db.query(func.count(models.Conversation.id))
        .filter(
            models.Conversation.tenant_id == tenant_id,
            models.Conversation.id.in_(inbound_conv_ids),
            ~models.Conversation.id.in_(outbound_conv_ids),
        )
    )
    if account_id is not None:
        unresolved_q = unresolved_q.filter(models.Conversation.account_id == account_id)
    unresolved_count = unresolved_q.scalar() or 0

    # -- base filter for send_requests --
    sr_base = and_(
        models.SendRequest.tenant_id == tenant_id,
        models.SendRequest.queued_at >= window_start,
        models.SendRequest.queued_at < window_end,
    )
    if account_id is not None:
        sr_base = and_(sr_base, models.SendRequest.account_id == account_id)

    # -- auto-sent (draft.status = 'auto_sent') --
    auto_sent_count = (
        db.query(func.count(models.SendRequest.id))
        .join(models.Draft, models.SendRequest.draft_id == models.Draft.id)
        .filter(sr_base, models.SendRequest.status == "sent", models.Draft.status == "auto_sent")
        .scalar() or 0
    )

    # -- manual sent --
    manual_sent_count = (
        db.query(func.count(models.SendRequest.id))
        .join(models.Draft, models.SendRequest.draft_id == models.Draft.id)
        .filter(sr_base, models.SendRequest.status == "sent", models.Draft.status != "auto_sent")
        .scalar() or 0
    )

    # -- failed sends --
    failed_send_count = (
        db.query(func.count(models.SendRequest.id))
        .filter(sr_base, models.SendRequest.status == "failed")
        .scalar() or 0
    )

    return {
        "inbound_count": inbound_count,
        "outbound_count": outbound_count,
        "unresolved_count": unresolved_count,
        "auto_sent_count": auto_sent_count,
        "manual_sent_count": manual_sent_count,
        "failed_send_count": failed_send_count,
    }


def _detect_highlights(
    db: Session,
    tenant_id: int,
    window_start: datetime,
    window_end: datetime,
    account_id: Optional[int],
) -> List[HighlightItem]:
    items: List[HighlightItem] = []

    # ── Rule 1: SLA-at-risk ──────────────────────────────────────────────────
    # Conversations with inbound message received before (window_end - SLA_WARN_HOURS)
    # and no outbound reply anywhere in the window.
    sla_cutoff = window_end - timedelta(hours=SLA_WARN_HOURS)

    sla_inbound_conv_ids = (
        db.query(models.Message.conversation_id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "inbound",
            models.Message.received_at >= window_start,
            models.Message.received_at < sla_cutoff,
        )
        .distinct()
        .subquery()
    )
    sla_outbound_conv_ids = (
        db.query(models.Message.conversation_id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "outbound",
            models.Message.sent_at >= window_start,
            models.Message.sent_at < window_end,
        )
        .distinct()
        .subquery()
    )
    sla_q = (
        db.query(
            models.Conversation.id,
            models.Conversation.account_id,
            models.Conversation.customer_phone,
        )
        .filter(
            models.Conversation.tenant_id == tenant_id,
            models.Conversation.id.in_(sla_inbound_conv_ids),
            ~models.Conversation.id.in_(sla_outbound_conv_ids),
        )
    )
    if account_id is not None:
        sla_q = sla_q.filter(models.Conversation.account_id == account_id)

    for conv_id, conv_account_id, customer_phone in sla_q.all():
        # Mask phone number: keep country code + last 4 digits only (e.g. +91***4567)
        masked_phone = _mask_phone(customer_phone)
        items.append(HighlightItem(
            highlight_type="sla_at_risk",
            item_key=f"sla_at_risk:conv:{conv_id}",
            description=(
                f"No reply sent to {masked_phone} "
                f"within {SLA_WARN_HOURS}h of their last inbound message."
            ),
            conversation_id=conv_id,
            account_id=conv_account_id,
            meta={"sla_hours": SLA_WARN_HOURS},  # phone omitted from meta to reduce PII surface
        ))

    # ── Rule 2: Failed send cluster ──────────────────────────────────────────
    sr_filter = and_(
        models.SendRequest.tenant_id == tenant_id,
        models.SendRequest.status == "failed",
        models.SendRequest.queued_at >= window_start,
        models.SendRequest.queued_at < window_end,
    )
    if account_id is not None:
        sr_filter = and_(sr_filter, models.SendRequest.account_id == account_id)

    failed_clusters = (
        db.query(
            models.SendRequest.account_id,
            func.count(models.SendRequest.id).label("fail_count"),
        )
        .filter(sr_filter)
        .group_by(models.SendRequest.account_id)
        .having(func.count(models.SendRequest.id) >= FAILED_CLUSTER_THRESHOLD)
        .all()
    )
    for acct_id, fail_count in failed_clusters:
        items.append(HighlightItem(
            highlight_type="failed_send_cluster",
            item_key=f"failed_send_cluster:account:{acct_id}",
            description=f"{fail_count} failed send attempts on account #{acct_id} today.",
            account_id=acct_id,
            meta={"fail_count": fail_count, "account_id": acct_id},
        ))

    # ── Rule 3: Repeated contact ─────────────────────────────────────────────
    repeat_q = (
        db.query(
            models.Message.from_number,
            models.Message.conversation_id,
            func.count(models.Message.id).label("msg_count"),
        )
        .join(models.Conversation, models.Message.conversation_id == models.Conversation.id)
        .filter(
            models.Message.tenant_id == tenant_id,
            models.Message.direction == "inbound",
            models.Message.received_at >= window_start,
            models.Message.received_at < window_end,
        )
        .group_by(models.Message.from_number, models.Message.conversation_id)
        .having(func.count(models.Message.id) >= REPEAT_CONTACT_THRESHOLD)
    )
    if account_id is not None:
        repeat_q = repeat_q.filter(models.Conversation.account_id == account_id)

    for from_number, conv_id, msg_count in repeat_q.all():
        masked = _mask_phone(from_number)
        items.append(HighlightItem(
            highlight_type="repeated_contact",
            item_key=f"repeated_contact:{from_number}:conv:{conv_id}",
            description=(
                f"{masked} sent {msg_count} messages today — "
                "possible unresolved intent."
            ),
            conversation_id=conv_id,
            meta={"message_count": msg_count},  # phone omitted from meta
        ))

    return items


def compute_daily_summary(
    db: Session,
    tenant_id: int,
    date_local: DateType,
    timezone_str: str,
    account_id: Optional[int] = None,
) -> models.DailySummary:
    """
    Compute (or recompute) the daily summary for the given tenant/date/timezone.

    Idempotent: upserts into daily_summaries based on (tenant_id, account_id,
    summary_date). If a row already exists it is updated; its child items are
    replaced while preserving existing is_reviewed state keyed by item_key.

    Returns the upserted DailySummary ORM object with items loaded.
    """
    tz = ZoneInfo(timezone_str)
    window_start, window_end = day_utc_window(date_local, tz)
    date_str = date_local.isoformat()
    now_utc = datetime.utcnow()

    logger.info(
        "[SUMMARY] Computing: tenant=%s date=%s tz=%s account=%s window=[%s, %s)",
        tenant_id, date_str, timezone_str, account_id, window_start, window_end,
    )

    # Look for existing row
    existing = (
        db.query(models.DailySummary)
        .filter(
            models.DailySummary.tenant_id == tenant_id,
            models.DailySummary.account_id == account_id,
            models.DailySummary.summary_date == date_str,
        )
        .first()
    )

    kpis = _compute_kpis(db, tenant_id, window_start, window_end, account_id)
    highlights = _detect_highlights(db, tenant_id, window_start, window_end, account_id)

    # Preserve review state from existing items before replacing them
    reviewed_map: Dict[str, bool] = {}
    reviewed_at_map: Dict[str, Optional[datetime]] = {}

    if existing is not None:
        for item in existing.items:
            reviewed_map[item.item_key] = item.is_reviewed
            reviewed_at_map[item.item_key] = item.reviewed_at
        # Delete old items (cascade would handle it, but explicit is safer)
        for item in list(existing.items):
            db.delete(item)
        db.flush()

        # Update the header row
        for k, v in kpis.items():
            setattr(existing, k, v)
        existing.timezone = timezone_str
        existing.computed_at = now_utc
        existing.window_start_utc = window_start
        existing.window_end_utc = window_end
        summary = existing
    else:
        summary = models.DailySummary(
            tenant_id=tenant_id,
            account_id=account_id,
            summary_date=date_str,
            timezone=timezone_str,
            computed_at=now_utc,
            window_start_utc=window_start,
            window_end_utc=window_end,
            **kpis,
        )
        db.add(summary)
        db.flush()  # get summary.id before inserting items

    # Re-insert highlight items, restoring reviewed state by item_key
    for h in highlights:
        db_item = models.DailySummaryItem(
            summary_id=summary.id,
            tenant_id=tenant_id,
            highlight_type=h.highlight_type,
            item_key=h.item_key,
            description=h.description,
            conversation_id=h.conversation_id,
            account_id=h.account_id,
            meta=h.meta,
            is_reviewed=reviewed_map.get(h.item_key, False),
            reviewed_at=reviewed_at_map.get(h.item_key),
        )
        db.add(db_item)

    db.commit()
    db.refresh(summary)

    logger.info(
        "[SUMMARY] Done: tenant=%s date=%s highlights=%s",
        tenant_id, date_str, len(highlights),
    )
    return summary
