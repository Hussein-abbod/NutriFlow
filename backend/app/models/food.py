"""Local food catalog models (`foods` and `food_portions`) for NutriFlow."""

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Food(Base):
    """A cleaned food or beverage item with standardized per-100g nutrients."""

    __tablename__ = "foods"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    fdc_id = Column(Integer, unique=True, nullable=True, index=True)
    barcode = Column(String(32), unique=True, nullable=True, index=True)

    name = Column(String(255), nullable=False, index=True)
    search_text = Column(String(512), nullable=False)
    # Arabic display name, translated once from `name` (NULL until translated).
    name_ar = Column(String(512), nullable=True)
    brand_name = Column(String(255), nullable=True)
    category = Column(String(100), nullable=True)
    source = Column(String(32), nullable=False, index=True, default="custom")

    is_verified = Column(Boolean, nullable=False, default=True)
    is_primary = Column(Boolean, nullable=False, default=False, index=True)
    is_liquid = Column(Boolean, nullable=False, default=False)

    default_unit = Column(String(16), nullable=False, default="g")
    default_serving_size = Column(Float, nullable=False, default=100.0)
    density_g_per_ml = Column(Float, nullable=False, default=1.0)

    # Standardized nutrients per 100 grams
    calories_per_100g = Column(Float, nullable=False, default=0.0)
    protein_per_100g = Column(Float, nullable=False, default=0.0)
    carbs_per_100g = Column(Float, nullable=False, default=0.0)
    fat_per_100g = Column(Float, nullable=False, default=0.0)
    fiber_per_100g = Column(Float, nullable=False, default=0.0)
    sugar_per_100g = Column(Float, nullable=False, default=0.0)
    sodium_per_100g = Column(Float, nullable=False, default=0.0)

    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    portions = relationship(
        "FoodPortion",
        back_populates="food",
        cascade="all, delete-orphan",
        order_by="FoodPortion.id",
    )

    def __repr__(self) -> str:
        return f"<Food id={self.id} name={self.name!r} source={self.source}>"


class FoodPortion(Base):
    """Verified household or package portion weight in grams for 1 unit of a Food."""

    __tablename__ = "food_portions"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    food_id = Column(
        Integer,
        ForeignKey("foods.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    unit_name = Column(String(50), nullable=False)
    gram_weight = Column(Float, nullable=False)

    food = relationship("Food", back_populates="portions")

    def __repr__(self) -> str:
        return f"<FoodPortion food_id={self.food_id} unit={self.unit_name!r} g={self.gram_weight}>"
