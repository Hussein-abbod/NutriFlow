"""Add custom_food_ingredients and custom_foods.servings (recipes built from catalog foods)

Revision ID: e7b2c9d4f1a6
Revises: d5a8e3f1c7b2
Create Date: 2026-12-10 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e7b2c9d4f1a6'
down_revision: Union[str, None] = 'd5a8e3f1c7b2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'custom_foods',
        sa.Column('servings', sa.Integer(), server_default='1', nullable=False),
    )
    op.create_table('custom_food_ingredients',
    sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
    sa.Column('custom_food_id', sa.Integer(), nullable=False),
    sa.Column('position', sa.Integer(), nullable=False),
    sa.Column('food_name', sa.String(length=255), nullable=False),
    sa.Column('brand_name', sa.String(length=255), nullable=True),
    sa.Column('fdc_id', sa.Integer(), nullable=True),
    sa.Column('amount', sa.Float(), nullable=False),
    sa.Column('unit', sa.String(length=8), nullable=False),
    sa.Column('grams', sa.Float(), nullable=False),
    sa.Column('calories_per_100g', sa.Float(), nullable=False),
    sa.Column('protein_per_100g', sa.Float(), nullable=False),
    sa.Column('carbs_per_100g', sa.Float(), nullable=False),
    sa.Column('fat_per_100g', sa.Float(), nullable=False),
    sa.ForeignKeyConstraint(['custom_food_id'], ['custom_foods.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(
        op.f('ix_custom_food_ingredients_id'), 'custom_food_ingredients', ['id'], unique=False
    )
    op.create_index(
        op.f('ix_custom_food_ingredients_custom_food_id'),
        'custom_food_ingredients',
        ['custom_food_id'],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f('ix_custom_food_ingredients_custom_food_id'), table_name='custom_food_ingredients'
    )
    op.drop_index(op.f('ix_custom_food_ingredients_id'), table_name='custom_food_ingredients')
    op.drop_table('custom_food_ingredients')
    op.drop_column('custom_foods', 'servings')
