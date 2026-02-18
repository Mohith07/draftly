"""add auto_send_settings and auto_send_rules tables

Revision ID: 0010_add_auto_send_tables
Revises: 0009_add_oauth_fields_whatsapp
Create Date: 2026-02-18
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

# revision identifiers, used by Alembic.
revision = "0010_add_auto_send_tables"
down_revision = "0009_add_oauth_fields_whatsapp"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "auto_send_settings",
        sa.Column("id", sa.Integer, primary_key=True, index=True),
        sa.Column("tenant_id", sa.Integer, sa.ForeignKey("tenants.id"), nullable=False, unique=True, index=True),
        sa.Column("enabled", sa.Boolean, nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
    )

    op.create_table(
        "auto_send_rules",
        sa.Column("id", sa.Integer, primary_key=True, index=True),
        sa.Column("tenant_id", sa.Integer, sa.ForeignKey("tenants.id"), nullable=False, index=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("conditions", JSONB, nullable=False),
        sa.Column("priority", sa.Integer, nullable=False, server_default=sa.text("0")),
        sa.Column("created_by", sa.Integer, sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_by", sa.Integer, sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
    )

    op.create_index(
        "ix_auto_send_rules_tenant_active",
        "auto_send_rules",
        ["tenant_id", "is_active"],
    )
    op.create_index(
        "ix_auto_send_rules_tenant_priority",
        "auto_send_rules",
        ["tenant_id", "priority"],
    )


def downgrade():
    op.drop_index("ix_auto_send_rules_tenant_priority", table_name="auto_send_rules")
    op.drop_index("ix_auto_send_rules_tenant_active", table_name="auto_send_rules")
    op.drop_table("auto_send_rules")
    op.drop_table("auto_send_settings")
