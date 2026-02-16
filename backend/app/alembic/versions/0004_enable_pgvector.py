"""enable pgvector extension

Revision ID: 0004_enable_pgvector
Revises: 0003_add_tenants_and_tenant_id
Create Date: 2026-02-15
"""

from alembic import op

# revision identifiers, used by Alembic.
revision = "0004_enable_pgvector"
down_revision = "0003_add_tenants_and_tenant_id"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")


def downgrade():
    op.execute("DROP EXTENSION IF EXISTS vector")
