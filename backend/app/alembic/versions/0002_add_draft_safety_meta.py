"""add draft safety metadata

Revision ID: 0002_add_draft_safety_meta
Revises: 0001_create_draftly_tables
Create Date: 2026-02-07
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "0002_add_draft_safety_meta"
down_revision = "0001_create_draftly_tables"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("drafts", sa.Column("safety_meta", postgresql.JSONB(), nullable=True))


def downgrade():
    op.drop_column("drafts", "safety_meta")
