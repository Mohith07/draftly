"""add github installations table

Revision ID: 4abd4ef7d7a6
Revises: 91979b40eb38
Create Date: 2025-11-19 11:37:57.607730-08:00

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "4abd4ef7d7a6"
down_revision = "91979b40eb38"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "github_installations",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("user.id"), nullable=False),
        sa.Column("installation_id", sa.BigInteger, nullable=False, unique=True),
        sa.Column("account_login", sa.String(255), nullable=False),
        sa.Column("account_type", sa.String(50), nullable=False),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime,
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_github_installations_user_id",
        "github_installations",
        ["user_id"],
    )


def downgrade():
    op.drop_index("ix_github_installations_user_id", table_name="github_installations")
    op.drop_table("github_installations")
