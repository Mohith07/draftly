"""add daily_summaries and daily_summary_items tables

Revision ID: 0014_add_daily_summaries_tables
Revises: 0013_add_timezone_to_users
Create Date: 2026-02-19
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "0014_add_daily_summaries_tables"
down_revision = "0013_add_timezone_to_users"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "daily_summaries",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("tenant_id", sa.Integer, sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("account_id", sa.Integer, sa.ForeignKey("whatsapp_accounts.id"), nullable=True),
        sa.Column("summary_date", sa.String(10), nullable=False),
        sa.Column("timezone", sa.String(64), nullable=False, server_default="UTC"),
        sa.Column("inbound_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("outbound_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("unresolved_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("auto_sent_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("manual_sent_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("failed_send_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("computed_at", sa.DateTime, nullable=False),
        sa.Column("window_start_utc", sa.DateTime, nullable=False),
        sa.Column("window_end_utc", sa.DateTime, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
    )

    op.create_index("ix_daily_summaries_tenant_id", "daily_summaries", ["tenant_id"])
    op.create_index("ix_daily_summaries_account_id", "daily_summaries", ["account_id"])
    op.create_index("ix_daily_summaries_summary_date", "daily_summaries", ["summary_date"])
    # Primary lookup index (also enforces uniqueness for upsert logic)
    op.create_index(
        "ix_daily_summaries_tenant_account_date",
        "daily_summaries",
        ["tenant_id", "account_id", "summary_date"],
    )

    op.create_table(
        "daily_summary_items",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column(
            "summary_id",
            sa.Integer,
            sa.ForeignKey("daily_summaries.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("tenant_id", sa.Integer, sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("highlight_type", sa.String(32), nullable=False),
        sa.Column("item_key", sa.String(255), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("conversation_id", sa.Integer, sa.ForeignKey("conversations.id"), nullable=True),
        sa.Column("account_id", sa.Integer, sa.ForeignKey("whatsapp_accounts.id"), nullable=True),
        sa.Column("meta", JSONB, nullable=True),
        sa.Column("is_reviewed", sa.Boolean, nullable=False, server_default=sa.text("false")),
        sa.Column("reviewed_at", sa.DateTime, nullable=True),
        sa.Column("reviewed_by", sa.Integer, sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint("summary_id", "item_key", name="uq_daily_summary_items_summary_key"),
    )

    op.create_index("ix_daily_summary_items_summary_id", "daily_summary_items", ["summary_id"])
    op.create_index("ix_daily_summary_items_tenant_id", "daily_summary_items", ["tenant_id"])
    # Partial index: unreviewed items per tenant (badge counts, bulk review queries)
    op.execute(
        "CREATE INDEX ix_daily_summary_items_unreviewed "
        "ON daily_summary_items (tenant_id, is_reviewed) "
        "WHERE is_reviewed = false"
    )


def downgrade():
    op.execute("DROP INDEX IF EXISTS ix_daily_summary_items_unreviewed")
    op.drop_index("ix_daily_summary_items_tenant_id", table_name="daily_summary_items")
    op.drop_index("ix_daily_summary_items_summary_id", table_name="daily_summary_items")
    op.drop_table("daily_summary_items")

    op.drop_index("ix_daily_summaries_tenant_account_date", table_name="daily_summaries")
    op.drop_index("ix_daily_summaries_summary_date", table_name="daily_summaries")
    op.drop_index("ix_daily_summaries_account_id", table_name="daily_summaries")
    op.drop_index("ix_daily_summaries_tenant_id", table_name="daily_summaries")
    op.drop_table("daily_summaries")
