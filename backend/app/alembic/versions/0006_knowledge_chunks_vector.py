"""update knowledge chunks with vector

Revision ID: 0006_knowledge_chunks_vector
Revises: 0005_add_knowledge_source_fields
Create Date: 2026-02-15
"""

from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector

# revision identifiers, used by Alembic.
revision = "0006_knowledge_chunks_vector"
down_revision = "0005_add_knowledge_source_fields"
branch_labels = None
depends_on = None


def upgrade():
    # Drop old embedding column (ARRAY(Float))
    op.drop_column("knowledge_chunks", "embedding")

    # Add new embedding column (Vector)
    op.add_column("knowledge_chunks", sa.Column("embedding", Vector(1536), nullable=True))

    # Add chunk_metadata column
    op.add_column("knowledge_chunks", sa.Column("chunk_metadata", sa.dialects.postgresql.JSONB(), nullable=True))

    # Create vector index for similarity search using ivfflat
    op.execute("""
        CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding
        ON knowledge_chunks
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100)
    """)

    # Create index on tenant_id for tenant isolation
    op.create_index("ix_knowledge_chunks_tenant_id_embedding", "knowledge_chunks", ["tenant_id"])


def downgrade():
    op.drop_index("ix_knowledge_chunks_tenant_id_embedding", table_name="knowledge_chunks")
    op.execute("DROP INDEX IF EXISTS idx_knowledge_chunks_embedding")
    op.drop_column("knowledge_chunks", "chunk_metadata")
    op.drop_column("knowledge_chunks", "embedding")
    op.add_column("knowledge_chunks", sa.Column("embedding", sa.ARRAY(sa.Float()), nullable=True))
