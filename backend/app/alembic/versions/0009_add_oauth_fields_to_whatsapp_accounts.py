"""add OAuth credential fields to whatsapp_accounts

Revision ID: 0009_add_oauth_fields_whatsapp
Revises: 0008_add_source_embedding
Create Date: 2026-02-15
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0009_add_oauth_fields_whatsapp"
down_revision = "0008_add_source_embedding"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "whatsapp_accounts",
        sa.Column("waba_id", sa.String(64), nullable=True),
    )
    op.add_column(
        "whatsapp_accounts",
        sa.Column("business_id", sa.String(64), nullable=True),
    )
    op.add_column(
        "whatsapp_accounts",
        sa.Column("access_token", sa.Text, nullable=True),
    )
    op.add_column(
        "whatsapp_accounts",
        sa.Column("connection_method", sa.String(16), nullable=True),
    )


def downgrade():
    op.drop_column("whatsapp_accounts", "connection_method")
    op.drop_column("whatsapp_accounts", "access_token")
    op.drop_column("whatsapp_accounts", "business_id")
    op.drop_column("whatsapp_accounts", "waba_id")
