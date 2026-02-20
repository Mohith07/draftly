"""Add composite index on whatsapp_messages for conversation history selector

Revision ID: 0012_wamsg_conv_idx
Revises: 0011_fix_tenants_id_sequence
Create Date: 2026-02-19

Background:
  The _select_conversation_history query in rag_service filters on
  (conversation_id, tenant_id) and orders by received_at DESC NULLS LAST.
  Without a covering index, every draft generation performs a full sequential
  scan of whatsapp_messages. The conversation_id FK column has no index in
  the original schema — this migration adds one.

  CONCURRENTLY means zero downtime and no table lock on the live table.
  Note: Alembic cannot run CREATE INDEX CONCURRENTLY inside an implicit
  transaction, so the index creation is executed outside the transaction block.
"""

from alembic import op


# revision identifiers, used by Alembic.
revision = "0012_wamsg_conv_idx"
down_revision = "0011_fix_tenants_id_sequence"
branch_labels = None
depends_on = None


def upgrade():
    dialect_name = op.get_context().dialect.name

    # PostgreSQL: CONCURRENTLY must execute outside a transaction.
    if dialect_name == "postgresql":
        with op.get_context().autocommit_block():
            op.execute(
                "CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_wamsg_conv_tenant_received "
                "ON whatsapp_messages (conversation_id, tenant_id, received_at DESC NULLS LAST)"
            )
        return

    # Fallback for non-Postgres environments.
    op.create_index(
        "ix_wamsg_conv_tenant_received",
        "whatsapp_messages",
        ["conversation_id", "tenant_id", "received_at"],
    )


def downgrade():
    dialect_name = op.get_context().dialect.name

    if dialect_name == "postgresql":
        with op.get_context().autocommit_block():
            op.execute("DROP INDEX CONCURRENTLY IF EXISTS ix_wamsg_conv_tenant_received")
        return

    op.drop_index("ix_wamsg_conv_tenant_received", table_name="whatsapp_messages")
