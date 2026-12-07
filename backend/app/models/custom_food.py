"""CustomFood model: a food or meal the user created with their own nutrition values."""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.sql import func

from app.database import Base


class CustomFood(Base):
    """One of the user's own foods. Nutrients are for one serving of `serving_grams`."""

    __tablename__ = "custom_foods"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )

    name = Column(String(255), nullable=False)
    # Weight of one serving: grams, or millilitres for a drink (`is_liquid`).
    serving_grams = Column(Float, nullable=False, default=100.0)
    is_liquid = Column(Boolean, nullable=False, default=False)

    calories = Column(Float, nullable=False, default=0.0)
    protein = Column(Float, nullable=False, default=0.0)
    carbs = Column(Float, nullable=False, default=0.0)
    fat = Column(Float, nullable=False, default=0.0)

    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return f"<CustomFood id={self.id} name={self.name!r}>"
