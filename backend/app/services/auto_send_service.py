"""Auto-send rule engine: evaluates rules against drafts and triggers sending."""

import logging

from sqlalchemy.orm import Session

from app.db import models

logger = logging.getLogger(__name__)

CONFIDENCE_ORDER = {"low": 1, "medium": 2, "high": 3}


class AutoSendService:

    @staticmethod
    def _normalize_phone(phone: str) -> str:
        """Normalize phone values to digits-only for reliable provider/UI matching."""
        if not phone:
            return ""
        return "".join(ch for ch in phone if ch.isdigit())

    def evaluate_auto_send(
        self,
        db: Session,
        tenant_id: int,
        draft: models.Draft,
        message: models.Message,
        conversation_id: int,
    ) -> bool:
        """Evaluate auto-send rules. Returns True if draft was auto-sent."""
        # Fail-safe tenant guards for runtime inputs.
        if getattr(draft, "tenant_id", None) != tenant_id:
            logger.warning(
                f"[AUTO-SEND] Tenant mismatch: draft_id={getattr(draft, 'id', None)} "
                f"draft_tenant={getattr(draft, 'tenant_id', None)} request_tenant={tenant_id}"
            )
            return False
        if getattr(message, "tenant_id", None) != tenant_id:
            logger.warning(
                f"[AUTO-SEND] Tenant mismatch: message_id={getattr(message, 'id', None)} "
                f"message_tenant={getattr(message, 'tenant_id', None)} request_tenant={tenant_id}"
            )
            return False

        # 1. Check global toggle
        settings = (
            db.query(models.AutoSendSettings)
            .filter(models.AutoSendSettings.tenant_id == tenant_id)
            .first()
        )
        if not settings or not settings.enabled:
            return False

        # 2. Load active rules ordered by priority
        rules = (
            db.query(models.AutoSendRule)
            .filter(
                models.AutoSendRule.tenant_id == tenant_id,
                models.AutoSendRule.is_active.is_(True),
            )
            .order_by(models.AutoSendRule.priority.asc())
            .all()
        )
        if not rules:
            return False

        # 3. Evaluate rules (first-match-wins)
        for rule in rules:
            if rule.tenant_id != tenant_id:
                logger.warning(
                    f"[AUTO-SEND] Skipping cross-tenant rule: rule_id={rule.id} "
                    f"rule_tenant={rule.tenant_id} request_tenant={tenant_id}"
                )
                continue
            if self._evaluate_rule(rule, draft, message):
                # Only load conversation when we actually need to send
                conversation = (
                    db.query(models.Conversation)
                    .filter(
                        models.Conversation.id == conversation_id,
                        models.Conversation.tenant_id == tenant_id,
                    )
                    .first()
                )
                if not conversation:
                    logger.warning(f"[AUTO-SEND] Conversation {conversation_id} not found, skipping auto-send")
                    return False
                logger.info(
                    f"[AUTO-SEND] Rule matched: rule_id={rule.id} name={rule.name!r} "
                    f"draft_id={draft.id} conversation_id={conversation_id}"
                )
                self._create_auto_send_request(db, draft, conversation, tenant_id)
                return True

        return False

    def _evaluate_rule(
        self,
        rule: models.AutoSendRule,
        draft: models.Draft,
        message: models.Message,
    ) -> bool:
        """Evaluate all conditions in a rule (AND logic). All must pass."""
        conditions = rule.conditions or []
        if not conditions:
            return False

        for condition in conditions:
            ctype = condition.get("type")
            value = condition.get("value", "")

            if ctype == "confidence_gte":
                if not self._eval_confidence_gte(draft, value):
                    return False
            elif ctype == "phone_number_match":
                if not self._eval_phone_number_match(message, value):
                    return False
            elif ctype == "keyword_match":
                if not self._eval_keyword_match(message, value):
                    return False
            else:
                # Unknown condition type — fail safe (don't match)
                return False

        return True

    def _eval_confidence_gte(self, draft: models.Draft, threshold: str) -> bool:
        if not draft.confidence_level:
            return False
        draft_order = CONFIDENCE_ORDER.get(draft.confidence_level, 0)
        threshold_order = CONFIDENCE_ORDER.get(threshold, 0)
        return draft_order >= threshold_order

    def _eval_phone_number_match(self, message: models.Message, phone: str) -> bool:
        if not message.from_number:
            return False
        incoming = self._normalize_phone(message.from_number)
        expected = self._normalize_phone(phone)
        if not incoming or not expected:
            return False
        return incoming == expected

    def _eval_keyword_match(self, message: models.Message, keyword: str) -> bool:
        if not message.body_text:
            return False
        return keyword.lower() in message.body_text.lower()

    def _create_auto_send_request(
        self,
        db: Session,
        draft: models.Draft,
        conversation: models.Conversation,
        tenant_id: int,
    ) -> models.SendRequest:
        """Mark draft as auto_sent and create a SendRequest."""
        draft.status = "auto_sent"

        send_request = models.SendRequest(
            tenant_id=tenant_id,
            draft_id=draft.id,
            account_id=conversation.account_id,
            to_number=conversation.customer_phone,
        )
        db.add(send_request)
        db.flush()

        masked_phone = conversation.customer_phone[:4] + "****" if conversation.customer_phone else "unknown"
        logger.info(
            f"[AUTO-SEND] SendRequest created: id={send_request.id} "
            f"draft_id={draft.id} to={masked_phone}"
        )
        return send_request


auto_send_service = AutoSendService()
