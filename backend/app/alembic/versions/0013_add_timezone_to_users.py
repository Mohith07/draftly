"""add timezone column to users

Revision ID: 0013_add_timezone_to_users
Revises: 0012_add_wamsg_conversation_index
Create Date: 2026-02-19
"""

from alembic import op
import sqlalchemy as sa

revision = "0013_add_timezone_to_users"
down_revision = "0012_add_wamsg_conversation_index"
branch_labels = None
depends_on = None


def upgrade():
    # Step 1: add as nullable — no table rewrite on PG11+
    op.add_column("users", sa.Column("timezone", sa.String(64), nullable=True))
    # Step 2: backfill existing rows
    op.execute(sa.text("UPDATE users SET timezone = 'UTC' WHERE timezone IS NULL"))
    # Step 3: set server default for future inserts (column stays nullable in ORM)
    op.alter_column("users", "timezone", server_default="UTC")


def downgrade():
    op.drop_column("users", "timezone")
