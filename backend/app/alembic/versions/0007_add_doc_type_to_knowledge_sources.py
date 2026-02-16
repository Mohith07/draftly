"""add doc_type column to knowledge_sources

Revision ID: 0007_doc_type_knowledge_sources
Revises: 0006_knowledge_chunks_vector
Create Date: 2026-02-15
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0007_doc_type_knowledge_sources"
down_revision = "0006_knowledge_chunks_vector"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "knowledge_sources",
        sa.Column("doc_type", sa.String(50), nullable=True),
    )


def downgrade():
    op.drop_column("knowledge_sources", "doc_type")
