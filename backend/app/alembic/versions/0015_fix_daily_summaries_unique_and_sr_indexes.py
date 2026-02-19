"""Fix daily_summaries unique constraint and add send_requests composite indexes

Revision ID: 0015_fix_daily_summaries_unique_and_sr_indexes
Revises: 0014_add_daily_summaries_tables
Create Date: 2026-02-19

Changes:
  1. Replace non-unique index ix_daily_summaries_tenant_account_date with a proper
     UNIQUE constraint uq_daily_summaries_tenant_account_date.  The ORM model already
     declares this constraint; the previous migration accidentally created a plain index
     instead, leaving the uniqueness guarantee unenforced at the DB level.

  2. Add composite index on send_requests(tenant_id, queued_at, status) to accelerate
     the KPI queries in summary_service._compute_kpis that filter on all three columns.
"""

from alembic import op
import sqlalchemy as sa

revision = "0015_fix_daily_summaries_unique_and_sr_indexes"
down_revision = "0014_add_daily_summaries_tables"
branch_labels = None
depends_on = None


def upgrade():
    # 1. Promote the plain index to a real UNIQUE constraint
    op.drop_index("ix_daily_summaries_tenant_account_date", table_name="daily_summaries")
    op.create_unique_constraint(
        "uq_daily_summaries_tenant_account_date",
        "daily_summaries",
        ["tenant_id", "account_id", "summary_date"],
    )

    # 2. Composite index for KPI aggregation queries on send_requests
    op.create_index(
        "ix_send_requests_tenant_queued_status",
        "send_requests",
        ["tenant_id", "queued_at", "status"],
    )


def downgrade():
    op.drop_index("ix_send_requests_tenant_queued_status", table_name="send_requests")

    op.drop_constraint(
        "uq_daily_summaries_tenant_account_date", "daily_summaries", type_="unique"
    )
    op.create_index(
        "ix_daily_summaries_tenant_account_date",
        "daily_summaries",
        ["tenant_id", "account_id", "summary_date"],
    )
