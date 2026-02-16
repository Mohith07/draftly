"""add knowledge source fields

Revision ID: 0005_add_knowledge_source_fields
Revises: 0004_enable_pgvector
Create Date: 2026-02-15
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0005_add_knowledge_source_fields"
down_revision = "0004_enable_pgvector"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("knowledge_sources", sa.Column("file_path", sa.String(), nullable=True))
    op.add_column("knowledge_sources", sa.Column("file_size", sa.Integer(), nullable=True))
    op.add_column("knowledge_sources", sa.Column("mime_type", sa.String(), nullable=True))
    op.add_column("knowledge_sources", sa.Column("processing_started_at", sa.DateTime(), nullable=True))
    op.add_column("knowledge_sources", sa.Column("processing_completed_at", sa.DateTime(), nullable=True))
    op.add_column("knowledge_sources", sa.Column("error_message", sa.Text(), nullable=True))


def downgrade():
    op.drop_column("knowledge_sources", "error_message")
    op.drop_column("knowledge_sources", "processing_completed_at")
    op.drop_column("knowledge_sources", "processing_started_at")
    op.drop_column("knowledge_sources", "mime_type")
    op.drop_column("knowledge_sources", "file_size")
    op.drop_column("knowledge_sources", "file_path")
