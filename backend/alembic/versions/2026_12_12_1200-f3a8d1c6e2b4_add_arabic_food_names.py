"""Add Arabic food names and the translations cache

Revision ID: f3a8d1c6e2b4
Revises: e7b2c9d4f1a6
Create Date: 2026-12-12 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f3a8d1c6e2b4'
down_revision: Union[str, None] = 'e7b2c9d4f1a6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('translations',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('direction', sa.String(length=8), nullable=False),
    sa.Column('source_text', sa.String(length=255), nullable=False),
    sa.Column('translated_text', sa.String(length=512), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('direction', 'source_text', name='uq_translation_source')
    )
    op.add_column('foods', sa.Column('name_ar', sa.String(length=512), nullable=True))
    op.add_column('food_log_items', sa.Column('food_name_ar', sa.String(length=512), nullable=True))
    op.add_column(
        'custom_food_ingredients', sa.Column('food_name_ar', sa.String(length=512), nullable=True)
    )


def downgrade() -> None:
    op.drop_column('custom_food_ingredients', 'food_name_ar')
    op.drop_column('food_log_items', 'food_name_ar')
    op.drop_column('foods', 'name_ar')
    op.drop_table('translations')
