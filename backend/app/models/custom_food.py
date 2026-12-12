"""
CustomFood model: a food or meal the user created, either with their own nutrition values or
built from ingredients picked in the food catalog (a recipe).
"""

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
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
    # How many servings the recipe makes (1 for a food without ingredients).
    servings = Column(Integer, nullable=False, default=1, server_default="1")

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

    ingredients = relationship(
        "CustomFoodIngredient",
        back_populates="custom_food",
        cascade="all, delete-orphan",
        order_by="CustomFoodIngredient.position",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<CustomFood id={self.id} name={self.name!r}>"


class CustomFoodIngredient(Base):
    """
    One ingredient of a recipe: a catalog food and how much of it goes in. The nutrients per
    100 g are kept, so the amount can be changed later without searching the food again.
    """

    __tablename__ = "custom_food_ingredients"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    custom_food_id = Column(
        Integer, ForeignKey("custom_foods.id", ondelete="CASCADE"), nullable=False, index=True
    )
    position = Column(Integer, nullable=False, default=0)

    food_name = Column(String(255), nullable=False)
    food_name_ar = Column(String(512), nullable=True)  # catalog Arabic name, when known
    brand_name = Column(String(255), nullable=True)
    fdc_id = Column(Integer, nullable=True)

    # The amount as typed (`unit` is "g" or "ml") and its weight in grams.
    amount = Column(Float, nullable=False)
    unit = Column(String(8), nullable=False, default="g")
    grams = Column(Float, nullable=False)

    calories_per_100g = Column(Float, nullable=False, default=0.0)
    protein_per_100g = Column(Float, nullable=False, default=0.0)
    carbs_per_100g = Column(Float, nullable=False, default=0.0)
    fat_per_100g = Column(Float, nullable=False, default=0.0)

    custom_food = relationship("CustomFood", back_populates="ingredients")

    def __repr__(self) -> str:
        return f"<CustomFoodIngredient id={self.id} food_name={self.food_name!r}>"
