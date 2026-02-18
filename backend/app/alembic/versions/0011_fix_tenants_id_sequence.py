"""fix tenants id sequence after seeded default tenant

Revision ID: 0011_fix_tenants_id_sequence
Revises: 0010_add_auto_send_tables
Create Date: 2026-02-18
"""

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0011_fix_tenants_id_sequence"
down_revision = "0010_add_auto_send_tables"
branch_labels = None
depends_on = None


def upgrade():
    # Seeded inserts with explicit IDs can leave sequence behind.
    op.execute(
        sa.text(
            "SELECT setval(pg_get_serial_sequence('tenants', 'id'), "
            "COALESCE((SELECT MAX(id) FROM tenants), 1))"
        )
    )


def downgrade():
    # No schema change to revert.
    pass
