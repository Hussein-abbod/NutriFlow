"""Add food_log_items.grams, portions and is_liquid (edit the amount of a logged food)

Revision ID: 63614f52aac8
Revises: c3f7a2d9e5b1
Create Date: 2026-11-28 23:04:16.036575

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '63614f52aac8'
down_revision: Union[str, None] = 'c3f7a2d9e5b1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # All nullable: items logged before this keep NULL and are edited by scaling instead.
    op.add_column('food_log_items', sa.Column('grams', sa.Float(), nullable=True))
    op.add_column('food_log_items', sa.Column('portions', sa.JSON(), nullable=True))
    op.add_column('food_log_items', sa.Column('is_liquid', sa.Boolean(), nullable=True))


def downgrade() -> None:
    op.drop_column('food_log_items', 'is_liquid')
    op.drop_column('food_log_items', 'portions')
    op.drop_column('food_log_items', 'grams')
