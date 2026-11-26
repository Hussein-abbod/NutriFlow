"""Add coach_messages.food_draft and food_log_id (log food from the coach chat)

Revision ID: c3f7a2d9e5b1
Revises: b8e4f1a9c2d5
Create Date: 2026-11-26 10:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3f7a2d9e5b1'
down_revision: Union[str, None] = 'b8e4f1a9c2d5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

FK_NAME = 'fk_coach_messages_food_log_id_food_logs'


def upgrade() -> None:
    op.add_column('coach_messages', sa.Column('food_draft', sa.JSON(), nullable=True))
    op.add_column('coach_messages', sa.Column('food_log_id', sa.Integer(), nullable=True))
    op.create_index(
        op.f('ix_coach_messages_food_log_id'), 'coach_messages', ['food_log_id'], unique=False
    )
    op.create_foreign_key(
        FK_NAME, 'coach_messages', 'food_logs', ['food_log_id'], ['id'], ondelete='SET NULL'
    )


def downgrade() -> None:
    op.drop_constraint(FK_NAME, 'coach_messages', type_='foreignkey')
    op.drop_index(op.f('ix_coach_messages_food_log_id'), table_name='coach_messages')
    op.drop_column('coach_messages', 'food_log_id')
    op.drop_column('coach_messages', 'food_draft')
