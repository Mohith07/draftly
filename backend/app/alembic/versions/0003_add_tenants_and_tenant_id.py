"""add tenants and tenant_id columns

Revision ID: 0003_add_tenants_and_tenant_id
Revises: 0002_add_draft_safety_meta
Create Date: 2026-02-09
"""

from datetime import datetime

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0003_add_tenants_and_tenant_id"
down_revision = "0002_add_draft_safety_meta"
branch_labels = None
depends_on = None


def _add_tenant_id(table_name: str) -> None:
    op.add_column(table_name, sa.Column("tenant_id", sa.Integer(), nullable=True))
    op.execute(sa.text(f"UPDATE {table_name} SET tenant_id = 1"))
    op.alter_column(table_name, "tenant_id", nullable=False)
    op.create_foreign_key(
        f"fk_{table_name}_tenant_id",
        table_name,
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(f"ix_{table_name}_tenant_id", table_name, ["tenant_id"])


def upgrade():
    op.create_table(
        "tenants",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.execute(
        sa.text(
            "INSERT INTO tenants (id, name, created_at) VALUES (:id, :name, :created_at)"
        ).bindparams(id=1, name="Default", created_at=datetime.utcnow())
    )
    # Keep the PK sequence in sync after explicit id insert.
    op.execute(
        sa.text(
            "SELECT setval(pg_get_serial_sequence('tenants', 'id'), "
            "COALESCE((SELECT MAX(id) FROM tenants), 1))"
        )
    )

    _add_tenant_id("users")
    _add_tenant_id("whatsapp_accounts")
    _add_tenant_id("conversations")
    _add_tenant_id("whatsapp_messages")
    _add_tenant_id("knowledge_sources")
    _add_tenant_id("knowledge_chunks")
    _add_tenant_id("drafts")
    _add_tenant_id("send_requests")


def downgrade():
    for table_name in [
        "send_requests",
        "drafts",
        "knowledge_chunks",
        "knowledge_sources",
        "whatsapp_messages",
        "conversations",
        "whatsapp_accounts",
        "users",
    ]:
        op.drop_index(f"ix_{table_name}_tenant_id", table_name=table_name)
        op.drop_constraint(
            f"fk_{table_name}_tenant_id",
            table_name,
            type_="foreignkey",
        )
        op.drop_column(table_name, "tenant_id")

    op.drop_table("tenants")
