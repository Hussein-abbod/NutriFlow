"""Add custom_foods (the user's own foods and meals with their own nutrition values)

Revision ID: d5a8e3f1c7b2
Revises: 63614f52aac8
Create Date: 2026-12-07 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd5a8e3f1c7b2'
down_revision: Union[str, None] = '63614f52aac8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('custom_foods',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=255), nullable=False),
    sa.Column('serving_grams', sa.Float(), nullable=False),
    sa.Column('is_liquid', sa.Boolean(), nullable=False),
    sa.Column('calories', sa.Float(), nullable=False),
    sa.Column('protein', sa.Float(), nullable=False),
    sa.Column('carbs', sa.Float(), nullable=False),
    sa.Column('fat', sa.Float(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_custom_foods_id'), 'custom_foods', ['id'], unique=False)
    op.create_index(op.f('ix_custom_foods_user_id'), 'custom_foods', ['user_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_custom_foods_user_id'), table_name='custom_foods')
    op.drop_index(op.f('ix_custom_foods_id'), table_name='custom_foods')
    op.drop_table('custom_foods')
