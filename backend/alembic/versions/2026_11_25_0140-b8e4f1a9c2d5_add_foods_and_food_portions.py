"""Add foods and food_portions tables for local verified USDA catalog

Revision ID: b8e4f1a9c2d5
Revises: a4c1d9e2f7b3
Create Date: 2026-11-25 01:40:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b8e4f1a9c2d5'
down_revision: Union[str, None] = 'a4c1d9e2f7b3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'foods',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('fdc_id', sa.Integer(), nullable=True),
        sa.Column('barcode', sa.String(length=32), nullable=True),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('search_text', sa.String(length=512), nullable=False),
        sa.Column('brand_name', sa.String(length=255), nullable=True),
        sa.Column('category', sa.String(length=100), nullable=True),
        sa.Column('source', sa.String(length=32), nullable=False),
        sa.Column('is_verified', sa.Boolean(), nullable=False),
        sa.Column('is_primary', sa.Boolean(), nullable=False),
        sa.Column('is_liquid', sa.Boolean(), nullable=False),
        sa.Column('default_unit', sa.String(length=16), nullable=False),
        sa.Column('default_serving_size', sa.Float(), nullable=False),
        sa.Column('density_g_per_ml', sa.Float(), nullable=False),
        sa.Column('calories_per_100g', sa.Float(), nullable=False),
        sa.Column('protein_per_100g', sa.Float(), nullable=False),
        sa.Column('carbs_per_100g', sa.Float(), nullable=False),
        sa.Column('fat_per_100g', sa.Float(), nullable=False),
        sa.Column('fiber_per_100g', sa.Float(), nullable=False),
        sa.Column('sugar_per_100g', sa.Float(), nullable=False),
        sa.Column('sodium_per_100g', sa.Float(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_foods_barcode'), 'foods', ['barcode'], unique=True)
    op.create_index(op.f('ix_foods_fdc_id'), 'foods', ['fdc_id'], unique=True)
    op.create_index(op.f('ix_foods_id'), 'foods', ['id'], unique=False)
    op.create_index(op.f('ix_foods_is_primary'), 'foods', ['is_primary'], unique=False)
    op.create_index(op.f('ix_foods_name'), 'foods', ['name'], unique=False)
    op.create_index(op.f('ix_foods_source'), 'foods', ['source'], unique=False)

    op.create_table(
        'food_portions',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('food_id', sa.Integer(), nullable=False),
        sa.Column('unit_name', sa.String(length=50), nullable=False),
        sa.Column('gram_weight', sa.Float(), nullable=False),
        sa.ForeignKeyConstraint(['food_id'], ['foods.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_food_portions_food_id'), 'food_portions', ['food_id'], unique=False)
    op.create_index(op.f('ix_food_portions_id'), 'food_portions', ['id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_food_portions_id'), table_name='food_portions')
    op.drop_index(op.f('ix_food_portions_food_id'), table_name='food_portions')
    op.drop_table('food_portions')
    op.drop_index(op.f('ix_foods_source'), table_name='foods')
    op.drop_index(op.f('ix_foods_name'), table_name='foods')
    op.drop_index(op.f('ix_foods_is_primary'), table_name='foods')
    op.drop_index(op.f('ix_foods_id'), table_name='foods')
    op.drop_index(op.f('ix_foods_fdc_id'), table_name='foods')
    op.drop_index(op.f('ix_foods_barcode'), table_name='foods')
    op.drop_table('foods')
