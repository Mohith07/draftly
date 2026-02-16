"""add source_embedding to knowledge_sources

Revision ID: 0008_add_source_embedding
Revises: 0007_doc_type_knowledge_sources
Create Date: 2026-02-15
"""

from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector

# revision identifiers, used by Alembic.
revision = "0008_add_source_embedding"
down_revision = "0007_doc_type_knowledge_sources"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "knowledge_sources",
        sa.Column("source_embedding", Vector(1536), nullable=True),
    )


def downgrade():
    op.drop_column("knowledge_sources", "source_embedding")
