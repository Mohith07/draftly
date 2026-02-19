"""
test_summary_service.py
=======================
Pure-logic unit tests for app/services/summary_service.py.

No real database is used.  Every SQLAlchemy Session interaction is replaced
with a MagicMock whose query-chain is configured to return controlled values.

Implementation notes
--------------------
_compute_kpis calls db.query() exactly 8 times in this order:
  1. inbound count    : .query(count).join().filter().scalar()
  2. outbound count   : .query(count).join().filter().scalar()
  3. inbound subquery : .query(conv_id).filter().distinct().subquery()
  4. outbound subquery: .query(conv_id).filter().distinct().subquery()
  5. unresolved count : .query(count).filter().scalar()
  6. auto_sent count  : .query(count).join().filter().scalar()
  7. manual_sent count: .query(count).join().filter().scalar()
  8. failed count     : .query(count).filter().scalar()

_detect_highlights calls db.query() exactly 5 times:
  1. sla inbound subquery  : .query(conv_id).filter().distinct().subquery()
  2. sla outbound subquery : .query(conv_id).filter().distinct().subquery()
  3. sla tuples            : .query(id, account_id, customer_phone).filter().all()
                             → yields (conv_id, conv_account_id, customer_phone)
  4. failed cluster        : .query(account_id, count).filter().group_by().having().all()
  5. repeated contact      : .query(from_number, conv_id, count).join().filter()
                             .group_by().having().all()

Key behavioural details from the service implementation:
  - _mask_phone masks all but prefix+last-4 of the phone: "+15559876543" → "+15***6543"
  - SLA item.meta contains only {"sla_hours": SLA_WARN_HOURS} (no customer_phone)
  - Repeated contact item.meta contains only {"message_count": n} (no from_number)
  - from_number IS preserved in item_key for the repeated_contact rule

Test coverage
-------------
 1. test_day_utc_window_ist          -- IST (UTC+5:30) date → correct UTC window
 2. test_day_utc_window_est          -- EST (UTC-5) date → correct UTC window
 3. test_day_utc_window_utc          -- UTC date → midnight-to-midnight UTC
 4. test_day_utc_window_returns_naive_datetimes -- output must carry no tzinfo
 5. test_day_utc_window_window_span_is_24h -- window is always exactly 24 h
 6. test_compute_kpis_returns_correct_counts  -- scalars → correct dict values
 7. test_compute_kpis_zero_fallback           -- None scalars fall back to 0
 8. test_compute_kpis_keys_always_present     -- all 6 keys present in result
 9. test_detect_highlights_sla_at_risk        -- inbound > 4h ago → item produced
10. test_detect_highlights_sla_not_triggered  -- SLA query returns [] → no item
11. test_detect_highlights_sla_multiple_conversations -- two at-risk convs
12. test_detect_highlights_failed_cluster_threshold_met   -- 3 fails → item
13. test_detect_highlights_failed_cluster_threshold_not_met -- DB returns [] → no item
14. test_detect_highlights_failed_cluster_above_threshold -- count in meta is correct
15. test_detect_highlights_repeated_contact               -- ≥3 msgs → item
16. test_detect_highlights_repeated_contact_below_threshold -- DB returns [] → no item
17. test_detect_highlights_empty_window_returns_no_items  -- all rules empty
18. test_detect_highlights_all_rules_fire_simultaneously  -- three types at once
19. test_compute_daily_summary_idempotent_creates_once    -- second call updates, not inserts
20. test_compute_daily_summary_idempotent_no_duplicate_items -- old items deleted before new
21. test_compute_daily_summary_preserves_reviewed_state   -- reviewed flag carried over
22. test_compute_daily_summary_new_items_default_unreviewed -- new item defaults False/None
23. test_compute_daily_summary_preserves_only_matching_key  -- key must match exactly
"""

from datetime import date as DateType, datetime, timezone as dt_timezone
from unittest.mock import MagicMock, patch
from zoneinfo import ZoneInfo

import pytest

from app.services.summary_service import (
    SLA_WARN_HOURS,
    FAILED_CLUSTER_THRESHOLD,
    REPEAT_CONTACT_THRESHOLD,
    day_utc_window,
    _compute_kpis,
    _detect_highlights,
    compute_daily_summary,
    HighlightItem,
)


# ---------------------------------------------------------------------------
# Shared constants
# ---------------------------------------------------------------------------

WINDOW_START = datetime(2024, 3, 14, 18, 30, 0)
WINDOW_END = datetime(2024, 3, 15, 18, 30, 0)


# ---------------------------------------------------------------------------
# 1-5: day_utc_window
# ---------------------------------------------------------------------------

class TestDayUtcWindow:
    """Validate UTC boundary conversion for multiple timezones."""

    def test_day_utc_window_ist(self):
        """IST is UTC+5:30 → midnight IST = 18:30 UTC previous day."""
        tz = ZoneInfo("Asia/Kolkata")
        local_date = DateType(2024, 3, 15)
        start, end = day_utc_window(local_date, tz)

        # 2024-03-15 00:00 IST = 2024-03-14 18:30 UTC
        assert start == datetime(2024, 3, 14, 18, 30, 0)
        # 2024-03-16 00:00 IST = 2024-03-15 18:30 UTC
        assert end == datetime(2024, 3, 15, 18, 30, 0)

    def test_day_utc_window_est(self):
        """EST is UTC-5 → midnight EST = 05:00 UTC same day."""
        tz = ZoneInfo("America/New_York")
        local_date = DateType(2024, 1, 10)  # January → EST (no DST)
        start, end = day_utc_window(local_date, tz)

        # 2024-01-10 00:00 EST = 2024-01-10 05:00 UTC
        assert start == datetime(2024, 1, 10, 5, 0, 0)
        assert end == datetime(2024, 1, 11, 5, 0, 0)

    def test_day_utc_window_utc(self):
        """UTC zone → window is exactly midnight-to-midnight UTC."""
        tz = ZoneInfo("UTC")
        local_date = DateType(2024, 6, 1)
        start, end = day_utc_window(local_date, tz)

        assert start == datetime(2024, 6, 1, 0, 0, 0)
        assert end == datetime(2024, 6, 2, 0, 0, 0)

    def test_day_utc_window_returns_naive_datetimes(self):
        """Output datetimes must be timezone-naive (tzinfo must be None)."""
        tz = ZoneInfo("Asia/Kolkata")
        local_date = DateType(2024, 3, 15)
        start, end = day_utc_window(local_date, tz)

        assert start.tzinfo is None, "start should be a naive datetime"
        assert end.tzinfo is None, "end should be a naive datetime"

    def test_day_utc_window_window_span_is_24h(self):
        """End minus start should always be exactly 24 hours."""
        from datetime import timedelta
        for tz_str in ("UTC", "Asia/Kolkata", "America/New_York", "Australia/Sydney"):
            tz = ZoneInfo(tz_str)
            local_date = DateType(2024, 7, 4)
            start, end = day_utc_window(local_date, tz)
            assert (end - start) == timedelta(hours=24), (
                f"Window for {tz_str} is not 24 h: {end - start}"
            )


# ---------------------------------------------------------------------------
# Helpers for mock DB construction
# ---------------------------------------------------------------------------

def _make_kpi_db(
    inbound=5,
    outbound=3,
    unresolved=2,
    auto_sent=1,
    manual_sent=2,
    failed=1,
):
    """
    Build a mock Session whose query() side_effect returns the right mock for
    each of the 8 call sites in _compute_kpis.

    Call order (8 total):
      0 inbound:          join().filter().scalar()
      1 outbound:         join().filter().scalar()
      2 inbound_subq:     filter().distinct().subquery()
      3 outbound_subq:    filter().distinct().subquery()
      4 unresolved:       filter().scalar()
      5 auto_sent:        join().filter().scalar()
      6 manual_sent:      join().filter().scalar()
      7 failed:           filter().scalar()
    """
    db = MagicMock()

    def _join_scalar(val):
        q = MagicMock()
        q.join.return_value.filter.return_value.scalar.return_value = val
        # second .filter() call when account_id is not None
        q.join.return_value.filter.return_value.filter.return_value.scalar.return_value = val
        return q

    def _filter_scalar(val):
        q = MagicMock()
        q.filter.return_value.scalar.return_value = val
        q.filter.return_value.filter.return_value.scalar.return_value = val
        return q

    def _subquery():
        q = MagicMock()
        q.filter.return_value.distinct.return_value.subquery.return_value = MagicMock()
        return q

    db.query.side_effect = [
        _join_scalar(inbound),    # 0 inbound
        _join_scalar(outbound),   # 1 outbound
        _subquery(),              # 2 inbound_conv_ids subquery
        _subquery(),              # 3 outbound_conv_ids subquery
        _filter_scalar(unresolved),  # 4 unresolved
        _join_scalar(auto_sent),  # 5 auto_sent
        _join_scalar(manual_sent),  # 6 manual_sent
        _filter_scalar(failed),   # 7 failed
    ]
    return db


# ---------------------------------------------------------------------------
# 6-8: _compute_kpis
# ---------------------------------------------------------------------------

class TestComputeKpis:
    """Verify that _compute_kpis assembles the correct dict from DB scalars."""

    def _run(self, db, account_id=None):
        return _compute_kpis(
            db=db,
            tenant_id=1,
            window_start=WINDOW_START,
            window_end=WINDOW_END,
            account_id=account_id,
        )

    def test_compute_kpis_returns_correct_counts(self):
        """DB scalars return known values; dict must reflect them exactly."""
        db = _make_kpi_db(
            inbound=7,
            outbound=4,
            unresolved=2,
            auto_sent=3,
            manual_sent=1,
            failed=2,
        )
        result = self._run(db)

        assert result == {
            "inbound_count": 7,
            "outbound_count": 4,
            "unresolved_count": 2,
            "auto_sent_count": 3,
            "manual_sent_count": 1,
            "failed_send_count": 2,
        }

    def test_compute_kpis_zero_fallback_when_scalar_returns_none(self):
        """None returned by scalar() must be normalised to 0."""
        db = _make_kpi_db(
            inbound=None, outbound=None, unresolved=None,
            auto_sent=None, manual_sent=None, failed=None,
        )
        result = self._run(db)

        for key in (
            "inbound_count", "outbound_count", "unresolved_count",
            "auto_sent_count", "manual_sent_count", "failed_send_count",
        ):
            assert result[key] == 0, (
                f"{key} should be 0 when scalar() returns None"
            )

    def test_compute_kpis_keys_always_present(self):
        """Result dict must always contain all six KPI keys."""
        db = _make_kpi_db()
        result = self._run(db)

        expected_keys = {
            "inbound_count", "outbound_count", "unresolved_count",
            "auto_sent_count", "manual_sent_count", "failed_send_count",
        }
        assert set(result.keys()) == expected_keys


# ---------------------------------------------------------------------------
# Helpers for _detect_highlights mock DB
# ---------------------------------------------------------------------------

def _make_highlight_db(
    sla_tuples=None,
    failed_clusters=None,
    repeated_contacts=None,
):
    """
    Build a mock Session for _detect_highlights.

    _detect_highlights calls db.query() exactly 5 times:
      0: sla inbound subquery   → filter().distinct().subquery()
      1: sla outbound subquery  → filter().distinct().subquery()
      2: sla main query         → filter().all()
                                  yields (conv_id, conv_account_id, customer_phone)
      3: failed cluster query   → filter().group_by().having().all()
      4: repeated contact query → join().filter().group_by().having().all()
    """
    sla_tuples = sla_tuples if sla_tuples is not None else []
    failed_clusters = failed_clusters if failed_clusters is not None else []
    repeated_contacts = repeated_contacts if repeated_contacts is not None else []

    db = MagicMock()

    # Call 0: sla inbound subquery
    sla_inbound_q = MagicMock()
    sla_inbound_q.filter.return_value.distinct.return_value.subquery.return_value = (
        MagicMock(name="sla_inbound_subq")
    )

    # Call 1: sla outbound subquery
    sla_outbound_q = MagicMock()
    sla_outbound_q.filter.return_value.distinct.return_value.subquery.return_value = (
        MagicMock(name="sla_outbound_subq")
    )

    # Call 2: sla main query — yields (conv_id, account_id, customer_phone) tuples
    sla_main_q = MagicMock()
    sla_main_q.filter.return_value.all.return_value = sla_tuples

    # Call 3: failed cluster — group_by().having().all()
    failed_q = MagicMock()
    failed_q.filter.return_value.group_by.return_value.having.return_value.all.return_value = (
        failed_clusters
    )

    # Call 4: repeated contact — join().filter().group_by().having().all()
    repeat_q = MagicMock()
    (repeat_q.join.return_value
              .filter.return_value
              .group_by.return_value
              .having.return_value
              .all.return_value) = repeated_contacts

    db.query.side_effect = [
        sla_inbound_q,
        sla_outbound_q,
        sla_main_q,
        failed_q,
        repeat_q,
    ]
    return db


def _run_highlights(db, account_id=None):
    return _detect_highlights(
        db=db,
        tenant_id=1,
        window_start=WINDOW_START,
        window_end=WINDOW_END,
        account_id=account_id,
    )


# ---------------------------------------------------------------------------
# 9-18: _detect_highlights
# ---------------------------------------------------------------------------

class TestDetectHighlightsSlaAtRisk:
    """Rule 1: conversations with old unanswered inbound messages."""

    def test_detect_highlights_sla_at_risk(self):
        """
        Tuple (conv_id, account_id, customer_phone) returned by sla_q.all()
        must produce one sla_at_risk HighlightItem.

        The description uses the masked phone; meta contains only sla_hours.
        The item_key is stable: 'sla_at_risk:conv:<conv_id>'.
        """
        customer_phone = "+15550001111"
        db = _make_highlight_db(
            sla_tuples=[(42, 10, customer_phone)]
        )

        items = _run_highlights(db)

        sla_items = [i for i in items if i.highlight_type == "sla_at_risk"]
        assert len(sla_items) == 1, "Expected exactly one sla_at_risk item"
        item = sla_items[0]

        assert item.conversation_id == 42
        assert item.account_id == 10
        assert item.item_key == "sla_at_risk:conv:42"
        assert str(SLA_WARN_HOURS) in item.description
        # Phone must be masked in the description, not plain text
        assert customer_phone not in item.description
        assert "***" in item.description
        # Meta must contain sla_hours but no customer_phone (PII reduction)
        assert item.meta["sla_hours"] == SLA_WARN_HOURS
        assert "customer_phone" not in item.meta

    def test_detect_highlights_sla_not_triggered(self):
        """
        When sla_q.all() returns an empty list (inbound was recent, within 4h),
        no sla_at_risk item is produced.
        """
        db = _make_highlight_db(sla_tuples=[])

        items = _run_highlights(db)

        assert not any(i.highlight_type == "sla_at_risk" for i in items)

    def test_detect_highlights_sla_multiple_conversations(self):
        """Multiple at-risk conversations each produce their own highlight."""
        db = _make_highlight_db(
            sla_tuples=[
                (10, 20, "+15550000001"),
                (11, 20, "+15550000002"),
            ]
        )

        items = _run_highlights(db)

        sla_items = [i for i in items if i.highlight_type == "sla_at_risk"]
        assert len(sla_items) == 2
        assert {i.conversation_id for i in sla_items} == {10, 11}


class TestDetectHighlightsFailedCluster:
    """Rule 2: >= FAILED_CLUSTER_THRESHOLD failures per account."""

    def test_detect_highlights_failed_cluster_threshold_met(self):
        """
        Exactly FAILED_CLUSTER_THRESHOLD (3) failures on one account must
        produce one failed_send_cluster HighlightItem.
        """
        db = _make_highlight_db(
            failed_clusters=[(99, FAILED_CLUSTER_THRESHOLD)]
        )

        items = _run_highlights(db)

        cluster_items = [i for i in items if i.highlight_type == "failed_send_cluster"]
        assert len(cluster_items) == 1
        item = cluster_items[0]
        assert item.account_id == 99
        assert item.item_key == "failed_send_cluster:account:99"
        assert str(FAILED_CLUSTER_THRESHOLD) in item.description
        assert item.meta["fail_count"] == FAILED_CLUSTER_THRESHOLD
        assert item.meta["account_id"] == 99

    def test_detect_highlights_failed_cluster_threshold_not_met(self):
        """
        Fewer than FAILED_CLUSTER_THRESHOLD failures must not produce a
        highlight. The HAVING clause prevents such rows from being returned;
        we simulate this by returning an empty list.
        """
        db = _make_highlight_db(failed_clusters=[])

        items = _run_highlights(db)

        assert not any(i.highlight_type == "failed_send_cluster" for i in items)

    def test_detect_highlights_failed_cluster_above_threshold(self):
        """A fail_count above the threshold is surfaced with the correct count."""
        high_count = FAILED_CLUSTER_THRESHOLD + 5
        db = _make_highlight_db(failed_clusters=[(7, high_count)])

        items = _run_highlights(db)

        cluster_items = [i for i in items if i.highlight_type == "failed_send_cluster"]
        assert len(cluster_items) == 1
        assert cluster_items[0].meta["fail_count"] == high_count


class TestDetectHighlightsRepeatedContact:
    """Rule 3: >= REPEAT_CONTACT_THRESHOLD inbound messages from the same number."""

    def test_detect_highlights_repeated_contact(self):
        """
        A (from_number, conv_id, msg_count) tuple with msg_count >= threshold
        must produce one repeated_contact HighlightItem.

        Behavioural notes from the implementation:
          - item_key preserves the raw from_number
          - description uses the masked phone (not raw from_number)
          - meta contains message_count but NOT from_number (PII reduction)
          - account_id is not set on this item (left as None)
        """
        from_number = "+15559876543"
        conv_id = 77
        msg_count = REPEAT_CONTACT_THRESHOLD

        db = _make_highlight_db(
            repeated_contacts=[(from_number, conv_id, msg_count)]
        )

        items = _run_highlights(db)

        repeat_items = [i for i in items if i.highlight_type == "repeated_contact"]
        assert len(repeat_items) == 1
        item = repeat_items[0]

        assert item.conversation_id == conv_id
        # item_key uses the raw phone number
        assert item.item_key == f"repeated_contact:{from_number}:conv:{conv_id}"
        # description must not expose the raw phone
        assert from_number not in item.description
        assert "***" in item.description
        assert str(msg_count) in item.description
        # meta has message_count but not from_number
        assert item.meta["message_count"] == msg_count
        assert "from_number" not in item.meta

    def test_detect_highlights_repeated_contact_below_threshold(self):
        """
        Fewer than REPEAT_CONTACT_THRESHOLD messages from one number must not
        surface a repeated_contact item (DB HAVING clause returns []).
        """
        db = _make_highlight_db(repeated_contacts=[])

        items = _run_highlights(db)

        assert not any(i.highlight_type == "repeated_contact" for i in items)

    def test_detect_highlights_repeated_contact_above_threshold(self):
        """A count well above the threshold is included with the correct count."""
        high_count = REPEAT_CONTACT_THRESHOLD + 7
        db = _make_highlight_db(
            repeated_contacts=[("+15551234567", 9, high_count)]
        )

        items = _run_highlights(db)

        repeat_items = [i for i in items if i.highlight_type == "repeated_contact"]
        assert len(repeat_items) == 1
        assert repeat_items[0].meta["message_count"] == high_count


class TestDetectHighlightsCombined:
    """Cross-rule tests."""

    def test_detect_highlights_empty_window_returns_no_items(self):
        """When all three rule queries return empty results no highlights are produced."""
        db = _make_highlight_db()
        assert _run_highlights(db) == []

    def test_detect_highlights_all_rules_fire_simultaneously(self):
        """When all three rules have matching data, all three types appear."""
        db = _make_highlight_db(
            sla_tuples=[(5, 20, "+15550001111")],
            failed_clusters=[(20, FAILED_CLUSTER_THRESHOLD)],
            repeated_contacts=[("+15550001234", 8, REPEAT_CONTACT_THRESHOLD)],
        )

        items = _run_highlights(db)

        types = {i.highlight_type for i in items}
        assert "sla_at_risk" in types
        assert "failed_send_cluster" in types
        assert "repeated_contact" in types


# ---------------------------------------------------------------------------
# 19-23: compute_daily_summary (idempotency + review preservation)
# ---------------------------------------------------------------------------

class TestComputeDailySummary:
    """
    Unit tests for compute_daily_summary.

    We mock _compute_kpis, _detect_highlights, and the SQLAlchemy Session to
    avoid requiring a real database.
    """

    DATE_LOCAL = DateType(2024, 3, 15)
    TIMEZONE_STR = "Asia/Kolkata"
    TENANT_ID = 1

    def _kpis(self, **overrides):
        base = {
            "inbound_count": 5,
            "outbound_count": 3,
            "unresolved_count": 1,
            "auto_sent_count": 2,
            "manual_sent_count": 1,
            "failed_send_count": 0,
        }
        base.update(overrides)
        return base

    def _make_db_no_existing(self):
        """DB that reports no pre-existing DailySummary row."""
        db = MagicMock()
        db.query.return_value.filter.return_value.first.return_value = None
        return db

    def _make_db_with_existing(self, existing_summary):
        """DB that returns existing_summary on the DailySummary lookup."""
        db = MagicMock()
        db.query.return_value.filter.return_value.first.return_value = existing_summary
        return db

    def _make_summary(self, summary_id=1, items=None):
        summary = MagicMock()
        summary.id = summary_id
        summary.items = items if items is not None else []
        return summary

    def _make_item(self, item_key, is_reviewed=False, reviewed_at=None):
        item = MagicMock()
        item.item_key = item_key
        item.is_reviewed = is_reviewed
        item.reviewed_at = reviewed_at
        return item

    # ---- 19: Idempotency (first call creates, second call updates) ----------

    def test_compute_daily_summary_idempotent_creates_once(self):
        """
        First call (no existing row) must call db.add() with a new DailySummary.
        Second call (existing row found) must update KPI attributes on the
        existing object rather than inserting another row.
        """
        with (
            patch("app.services.summary_service._compute_kpis") as mock_kpis,
            patch("app.services.summary_service._detect_highlights") as mock_hl,
            patch("app.services.summary_service.models.DailySummary") as MockDS,
        ):
            mock_hl.return_value = []

            # ---- First call: create path ----
            mock_kpis.return_value = self._kpis(inbound_count=5)
            new_instance = MagicMock()
            new_instance.id = 1
            new_instance.items = []
            MockDS.return_value = new_instance

            db_first = self._make_db_no_existing()
            compute_daily_summary(
                db=db_first,
                tenant_id=self.TENANT_ID,
                date_local=self.DATE_LOCAL,
                timezone_str=self.TIMEZONE_STR,
            )

            db_first.add.assert_called()
            db_first.commit.assert_called()

            # ---- Second call: update path ----
            mock_kpis.return_value = self._kpis(inbound_count=8)
            existing_summary = self._make_summary(summary_id=99)

            db_second = self._make_db_with_existing(existing_summary)
            compute_daily_summary(
                db=db_second,
                tenant_id=self.TENANT_ID,
                date_local=self.DATE_LOCAL,
                timezone_str=self.TIMEZONE_STR,
            )

            # KPI attributes set on the existing row (update path)
            assert existing_summary.inbound_count == 8
            db_second.commit.assert_called()

    # ---- 20: No duplicate items on recompute --------------------------------

    def test_compute_daily_summary_idempotent_no_duplicate_items(self):
        """
        When recomputing, old items are deleted before new ones are inserted,
        ensuring no duplicate DailySummaryItem rows.
        """
        old_item = self._make_item("sla_at_risk:conv:1")
        existing_summary = self._make_summary(summary_id=10, items=[old_item])

        new_highlight = HighlightItem(
            highlight_type="sla_at_risk",
            item_key="sla_at_risk:conv:1",
            description="No reply within 4h.",
            conversation_id=1,
        )

        with (
            patch("app.services.summary_service._compute_kpis") as mock_kpis,
            patch("app.services.summary_service._detect_highlights") as mock_hl,
            patch("app.services.summary_service.models.DailySummaryItem") as MockItem,
        ):
            mock_kpis.return_value = self._kpis()
            mock_hl.return_value = [new_highlight]
            new_item_instance = MagicMock()
            MockItem.return_value = new_item_instance

            db = self._make_db_with_existing(existing_summary)
            compute_daily_summary(
                db=db,
                tenant_id=self.TENANT_ID,
                date_local=self.DATE_LOCAL,
                timezone_str=self.TIMEZONE_STR,
            )

        # The old item must have been deleted
        db.delete.assert_called_with(old_item)
        # A single new item must have been added
        db.add.assert_called_with(new_item_instance)

    # ---- 21: Reviewed state preserved on matching item_key ------------------

    def test_compute_daily_summary_preserves_reviewed_state(self):
        """
        An item previously marked is_reviewed=True must keep that flag
        (and its reviewed_at timestamp) after recomputation.
        """
        reviewed_at_ts = datetime(2024, 3, 15, 10, 0, 0)
        old_item = self._make_item(
            "sla_at_risk:conv:42",
            is_reviewed=True,
            reviewed_at=reviewed_at_ts,
        )
        existing_summary = self._make_summary(summary_id=5, items=[old_item])

        highlight = HighlightItem(
            highlight_type="sla_at_risk",
            item_key="sla_at_risk:conv:42",
            description="No reply within 4h.",
            conversation_id=42,
        )

        captured = []

        with (
            patch("app.services.summary_service._compute_kpis") as mock_kpis,
            patch("app.services.summary_service._detect_highlights") as mock_hl,
            patch("app.services.summary_service.models.DailySummaryItem") as MockItem,
        ):
            mock_kpis.return_value = self._kpis()
            mock_hl.return_value = [highlight]

            def _capture(**kwargs):
                inst = MagicMock()
                inst._ctor_kwargs = kwargs
                captured.append(inst)
                return inst

            MockItem.side_effect = _capture

            db = self._make_db_with_existing(existing_summary)
            compute_daily_summary(
                db=db,
                tenant_id=self.TENANT_ID,
                date_local=self.DATE_LOCAL,
                timezone_str=self.TIMEZONE_STR,
            )

        assert len(captured) == 1
        kw = captured[0]._ctor_kwargs
        assert kw["is_reviewed"] is True, (
            "is_reviewed should be preserved as True for a previously-reviewed item"
        )
        assert kw["reviewed_at"] == reviewed_at_ts, (
            "reviewed_at timestamp should be carried over from the old item"
        )

    # ---- 22: Brand-new items default to unreviewed --------------------------

    def test_compute_daily_summary_new_items_default_unreviewed(self):
        """
        A highlight with no prior review state must be created with
        is_reviewed=False and reviewed_at=None.
        """
        existing_summary = self._make_summary(summary_id=6, items=[])

        highlight = HighlightItem(
            highlight_type="repeated_contact",
            item_key="repeated_contact:+15551234567:conv:9",
            description="3 messages.",
            conversation_id=9,
        )

        captured = []

        with (
            patch("app.services.summary_service._compute_kpis") as mock_kpis,
            patch("app.services.summary_service._detect_highlights") as mock_hl,
            patch("app.services.summary_service.models.DailySummaryItem") as MockItem,
        ):
            mock_kpis.return_value = self._kpis()
            mock_hl.return_value = [highlight]

            def _capture(**kwargs):
                inst = MagicMock()
                inst._ctor_kwargs = kwargs
                captured.append(inst)
                return inst

            MockItem.side_effect = _capture

            db = self._make_db_with_existing(existing_summary)
            compute_daily_summary(
                db=db,
                tenant_id=self.TENANT_ID,
                date_local=self.DATE_LOCAL,
                timezone_str=self.TIMEZONE_STR,
            )

        assert len(captured) == 1
        kw = captured[0]._ctor_kwargs
        assert kw["is_reviewed"] is False
        assert kw["reviewed_at"] is None

    # ---- 23: Only matching item_key gets the reviewed state -----------------

    def test_compute_daily_summary_preserves_only_matching_key(self):
        """
        A new highlight with a different item_key must NOT inherit the reviewed
        state from an old item that had a different key.
        """
        old_item = self._make_item(
            "sla_at_risk:conv:1",
            is_reviewed=True,
            reviewed_at=datetime(2024, 3, 15, 9, 0, 0),
        )
        existing_summary = self._make_summary(summary_id=7, items=[old_item])

        new_highlight = HighlightItem(
            highlight_type="repeated_contact",
            item_key="repeated_contact:+15559990000:conv:55",
            description="3 msgs.",
            conversation_id=55,
        )

        captured = []

        with (
            patch("app.services.summary_service._compute_kpis") as mock_kpis,
            patch("app.services.summary_service._detect_highlights") as mock_hl,
            patch("app.services.summary_service.models.DailySummaryItem") as MockItem,
        ):
            mock_kpis.return_value = self._kpis()
            mock_hl.return_value = [new_highlight]

            def _capture(**kwargs):
                inst = MagicMock()
                inst._ctor_kwargs = kwargs
                captured.append(inst)
                return inst

            MockItem.side_effect = _capture

            db = self._make_db_with_existing(existing_summary)
            compute_daily_summary(
                db=db,
                tenant_id=self.TENANT_ID,
                date_local=self.DATE_LOCAL,
                timezone_str=self.TIMEZONE_STR,
            )

        assert len(captured) == 1
        kw = captured[0]._ctor_kwargs
        # Must NOT inherit reviewed state from the differently-keyed old item
        assert kw["is_reviewed"] is False
        assert kw["reviewed_at"] is None
