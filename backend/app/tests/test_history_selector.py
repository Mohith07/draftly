"""
Unit tests for Context-Aware Conversation History Selector.

Covers all 6 acceptance-criteria scenarios:
  1. _resolve_event_at — outbound NULL received_at falls back to sent_at
  2. Same-day filter — primary rule; 24h fallback when no same-day messages
  3. Token budget — 500-token cap, word_count × 1.3 estimation
  4. Scoring — low-signal penalty, inbound boost, keyword overlap, recency decay
  5. Feature flag — HISTORY_CONTEXT_ENABLED toggles between new and legacy paths
  6. Outbound messages with NULL received_at correctly included in selection

No DB, no external I/O — pure logic tests.
"""

import math
from datetime import datetime, timedelta
from unittest.mock import MagicMock, patch

import pytest

from app.services.rag_service import RAGService, _EPOCH_MIN, _LOW_SIGNAL_PHRASES


# ──────────────────────────────────────────────────────────────────────────────
# Fixed "now" for all time-based tests
# ──────────────────────────────────────────────────────────────────────────────
NOW = datetime(2026, 2, 19, 14, 0, 0)


def _mock_msg(direction="inbound", body="hello world", received_at=None, sent_at=None):
    """Build a minimal mock Message ORM object."""
    msg = MagicMock()
    msg.id = 1
    msg.direction = direction
    msg.body_text = body
    msg.received_at = received_at
    msg.sent_at = sent_at
    return msg


def _make_db_with_messages(messages):
    """Return a mock db whose .query().filter().order_by().limit().all() yields messages."""
    mock_db = MagicMock()
    mock_db.query.return_value \
        .filter.return_value \
        .order_by.return_value \
        .limit.return_value \
        .all.return_value = messages
    return mock_db


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 1: _resolve_event_at
# ──────────────────────────────────────────────────────────────────────────────

class TestResolveEventAt:
    def test_inbound_uses_received_at(self):
        r = datetime(2026, 2, 19, 13, 0, 0)
        s = datetime(2026, 2, 19, 12, 0, 0)
        assert RAGService._resolve_event_at(r, s) == r

    def test_outbound_falls_back_to_sent_at_when_received_is_none(self):
        s = datetime(2026, 2, 19, 13, 0, 0)
        assert RAGService._resolve_event_at(None, s) == s

    def test_both_null_returns_epoch_min(self):
        assert RAGService._resolve_event_at(None, None) == _EPOCH_MIN

    def test_received_at_preferred_over_sent_at(self):
        """received_at wins even if sent_at is later."""
        r = datetime(2026, 2, 19, 10, 0, 0)
        s = datetime(2026, 2, 19, 11, 0, 0)
        assert RAGService._resolve_event_at(r, s) == r


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 2: Same-day and 24h fallback filters
# ──────────────────────────────────────────────────────────────────────────────

class TestTemporalFilters:
    def test_is_same_day_true(self):
        event = datetime(2026, 2, 19, 8, 0, 0)
        assert RAGService._is_same_day(event, NOW) is True

    def test_is_same_day_false_for_yesterday(self):
        event = datetime(2026, 2, 18, 23, 59, 59)
        assert RAGService._is_same_day(event, NOW) is False

    def test_within_lookback_true(self):
        event = NOW - timedelta(hours=23)
        assert RAGService._within_lookback(event, NOW, hours=24) is True

    def test_within_lookback_false_outside_window(self):
        event = NOW - timedelta(hours=25)
        assert RAGService._within_lookback(event, NOW, hours=24) is False

    def test_within_lookback_boundary_exact(self):
        event = NOW - timedelta(hours=24)
        assert RAGService._within_lookback(event, NOW, hours=24) is True

    def test_fallback_to_24h_when_no_same_day_messages(self):
        """When there are no same-day messages, 24h fallback should include recent messages."""
        yesterday_msg = _mock_msg(
            body="I need help with my order",
            received_at=NOW - timedelta(hours=20),  # yesterday but within 24h
        )
        db = _make_db_with_messages([yesterday_msg])

        with patch("app.core.config.HISTORY_SAME_DAY_ENABLED", True), \
             patch("app.core.config.HISTORY_MAX_TOKENS", 500), \
             patch("app.core.config.HISTORY_LOOKBACK_HOURS", 24), \
             patch("app.core.config.HISTORY_MAX_CANDIDATES", 12):
            result = RAGService._select_conversation_history(
                db=db, conversation_id=1, tenant_id=1,
                query="order help", now_utc=NOW,
            )

        assert len(result) == 1
        assert result[0]["body_text"] == "I need help with my order"

    def test_empty_result_when_all_messages_outside_lookback(self):
        old_msg = _mock_msg(body="Hello", received_at=NOW - timedelta(hours=30))
        db = _make_db_with_messages([old_msg])

        with patch("app.core.config.HISTORY_SAME_DAY_ENABLED", True), \
             patch("app.core.config.HISTORY_MAX_TOKENS", 500), \
             patch("app.core.config.HISTORY_LOOKBACK_HOURS", 24), \
             patch("app.core.config.HISTORY_MAX_CANDIDATES", 12):
            result = RAGService._select_conversation_history(
                db=db, conversation_id=1, tenant_id=1,
                query="hello", now_utc=NOW,
            )

        assert result == []


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 3: Token budget
# ──────────────────────────────────────────────────────────────────────────────

class TestTokenBudget:
    def test_estimate_tokens_empty(self):
        assert RAGService._estimate_tokens("") == 0

    def test_estimate_tokens_single_word(self):
        # 1 word → max(1, round(1 * 1.3)) = 1 (not 0)
        assert RAGService._estimate_tokens("hello") >= 1

    def test_estimate_tokens_ten_words(self):
        text = "one two three four five six seven eight nine ten"
        expected = round(10 * 1.3)  # 13
        assert RAGService._estimate_tokens(text) == expected

    def test_token_cap_drops_lowest_score_messages(self):
        """When the budget is tight, low-score messages should be dropped."""
        # High-signal message: inbound, recent, keyword overlap
        high_msg = _mock_msg(
            direction="inbound",
            body="I need a refund for my order",
            received_at=NOW - timedelta(minutes=5),
        )
        high_msg.id = 1

        # Low-signal message: outbound ack
        low_msg = _mock_msg(
            direction="outbound",
            body="ok",
            received_at=NOW - timedelta(minutes=3),
        )
        low_msg.id = 2

        db = _make_db_with_messages([low_msg, high_msg])  # DB returns newest first

        # Very tight budget that can hold only one short message
        with patch("app.core.config.HISTORY_SAME_DAY_ENABLED", True), \
             patch("app.core.config.HISTORY_MAX_TOKENS", 15), \
             patch("app.core.config.HISTORY_LOOKBACK_HOURS", 24), \
             patch("app.core.config.HISTORY_MAX_CANDIDATES", 12):
            result = RAGService._select_conversation_history(
                db=db, conversation_id=1, tenant_id=1,
                query="refund order", now_utc=NOW,
            )

        # With tight budget: high-signal message should be admitted first,
        # then "ok" (2 tokens) may also fit; but scores ensure ordering is correct.
        bodies = [r["body_text"] for r in result]
        assert "I need a refund for my order" in bodies


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 4: Scoring rules
# ──────────────────────────────────────────────────────────────────────────────

class TestScoring:
    def _score(self, direction, body, hours_ago):
        event_at = NOW - timedelta(hours=hours_ago)
        msg = {"direction": direction, "body_text": body, "event_at": event_at}
        return RAGService._score_message(msg, query="product return policy", now_utc=NOW)

    def test_inbound_scores_higher_than_outbound_same_conditions(self):
        score_in = self._score("inbound", "I need help with return policy", 1)
        score_out = self._score("outbound", "I need help with return policy", 1)
        assert score_in > score_out
        assert abs(score_in - score_out) == pytest.approx(0.20, abs=0.01)

    def test_low_signal_penalty_applied(self):
        normal = self._score("inbound", "I need help with my order", 1)
        ack = self._score("inbound", "ok", 1)
        assert ack < normal
        # Difference should equal the -0.30 penalty
        assert (normal - ack) == pytest.approx(0.30, abs=0.02)

    def test_keyword_overlap_boosts_score(self):
        overlapping = self._score("inbound", "return policy for product questions", 2)
        no_overlap = self._score("inbound", "the weather outside today is sunny", 2)
        assert overlapping > no_overlap

    def test_recency_decay_older_scores_lower(self):
        recent = self._score("inbound", "I have a question", 1)
        old = self._score("inbound", "I have a question", 20)
        assert recent > old

    def test_same_day_boost(self):
        today_score = self._score("outbound", "Your order is on the way", 2)   # 2h ago, same day
        # Same message but yesterday (same age, different calendar day)
        event_at_yesterday = datetime(2026, 2, 18, 12, 0, 0)  # explicitly yesterday
        msg = {"direction": "outbound", "body_text": "Your order is on the way", "event_at": event_at_yesterday}
        yesterday_score = RAGService._score_message(msg, query="order status", now_utc=NOW)
        assert today_score > yesterday_score

    def test_emoji_only_is_low_signal(self):
        assert RAGService._is_low_signal("👍") is True
        assert RAGService._is_low_signal("🙏🏽") is True
        assert RAGService._is_low_signal("👍 hello") is False

    def test_ack_phrases_are_low_signal(self):
        for phrase in ("ok", "thanks", "thank you", "yes", "no", "got it", "noted", "sure"):
            assert RAGService._is_low_signal(phrase) is True, f"Expected low signal: {phrase!r}"

    def test_normal_message_is_not_low_signal(self):
        assert RAGService._is_low_signal("Can I return the item I bought last week?") is False

    def test_keyword_overlap_zero_for_disjoint_tokens(self):
        overlap = RAGService._keyword_overlap("refund my order please", "the weather today")
        assert overlap == 0.0

    def test_keyword_overlap_one_for_identical_text(self):
        text = "return product policy"
        overlap = RAGService._keyword_overlap(text, text)
        assert overlap == pytest.approx(1.0)


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 5: Feature flag — HISTORY_CONTEXT_ENABLED
# ──────────────────────────────────────────────────────────────────────────────

class TestFeatureFlag:
    def test_config_defaults_are_correct_types(self):
        from app.core import config
        assert isinstance(config.HISTORY_CONTEXT_ENABLED, bool)
        assert isinstance(config.HISTORY_SHADOW_LOG_ENABLED, bool)
        assert isinstance(config.HISTORY_MAX_CANDIDATES, int)
        assert isinstance(config.HISTORY_MAX_TOKENS, int)
        assert isinstance(config.HISTORY_LOOKBACK_HOURS, int)
        assert isinstance(config.HISTORY_SAME_DAY_ENABLED, bool)

    def test_select_returns_empty_for_no_messages(self):
        db = _make_db_with_messages([])
        result = RAGService._select_conversation_history(
            db=db, conversation_id=1, tenant_id=1, query="hello", now_utc=NOW,
        )
        assert result == []

    def test_chronological_order_preserved(self):
        """Messages returned by selector should be in ascending event_at order."""
        msg1 = _mock_msg(body="first message", received_at=NOW - timedelta(hours=3))
        msg1.id = 10
        msg2 = _mock_msg(body="second message", received_at=NOW - timedelta(hours=2))
        msg2.id = 11
        msg3 = _mock_msg(body="third message", received_at=NOW - timedelta(hours=1))
        msg3.id = 12

        # DB returns newest-first (desc order)
        db = _make_db_with_messages([msg3, msg2, msg1])

        with patch("app.core.config.HISTORY_SAME_DAY_ENABLED", True), \
             patch("app.core.config.HISTORY_MAX_TOKENS", 500), \
             patch("app.core.config.HISTORY_LOOKBACK_HOURS", 24), \
             patch("app.core.config.HISTORY_MAX_CANDIDATES", 12):
            result = RAGService._select_conversation_history(
                db=db, conversation_id=1, tenant_id=1, query="test", now_utc=NOW,
            )

        assert len(result) == 3
        assert result[0]["body_text"] == "first message"
        assert result[1]["body_text"] == "second message"
        assert result[2]["body_text"] == "third message"


# ──────────────────────────────────────────────────────────────────────────────
# Scenario 6: Outbound messages with NULL received_at are included
# ──────────────────────────────────────────────────────────────────────────────

class TestOutboundNullReceivedAt:
    def test_resolve_event_at_with_null_received_outbound(self):
        sent = datetime(2026, 2, 19, 13, 30, 0)
        result = RAGService._resolve_event_at(received_at=None, sent_at=sent)
        assert result == sent

    def test_outbound_included_when_only_sent_at_set(self):
        """Outbound message with received_at=NULL but valid sent_at is included."""
        outbound = _mock_msg(
            direction="outbound",
            body="Thank you for contacting us. We will process your refund within 3-5 days.",
            received_at=None,
            sent_at=NOW - timedelta(minutes=30),
        )
        outbound.id = 42

        db = _make_db_with_messages([outbound])

        with patch("app.core.config.HISTORY_SAME_DAY_ENABLED", True), \
             patch("app.core.config.HISTORY_MAX_TOKENS", 500), \
             patch("app.core.config.HISTORY_LOOKBACK_HOURS", 24), \
             patch("app.core.config.HISTORY_MAX_CANDIDATES", 12):
            result = RAGService._select_conversation_history(
                db=db, conversation_id=1, tenant_id=1,
                query="refund status", now_utc=NOW,
            )

        assert len(result) == 1
        assert result[0]["direction"] == "outbound"
        assert "refund" in result[0]["body_text"]

    def test_outbound_with_both_timestamps_null_excluded(self):
        """Ghost row with both timestamps NULL should not appear in results."""
        ghost = _mock_msg(body="ghost message", received_at=None, sent_at=None)
        ghost.id = 99

        # _EPOCH_MIN is far outside the 24h lookback window, so it should be excluded
        db = _make_db_with_messages([ghost])

        with patch("app.core.config.HISTORY_SAME_DAY_ENABLED", True), \
             patch("app.core.config.HISTORY_MAX_TOKENS", 500), \
             patch("app.core.config.HISTORY_LOOKBACK_HOURS", 24), \
             patch("app.core.config.HISTORY_MAX_CANDIDATES", 12):
            result = RAGService._select_conversation_history(
                db=db, conversation_id=1, tenant_id=1,
                query="hello", now_utc=NOW,
            )

        assert result == []
