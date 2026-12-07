"""
Pydantic schemas for the user's own foods (`/custom-foods`).

The limits are mirrored by the React form
(frontend/src/features/food-log/schemas/limits.ts `CUSTOM_FOOD_LIMITS`); keep both in sync.
"""

from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

NAME_MAX_LENGTH = 100
SERVING_GRAMS_MAX = 5_000
CALORIES_PER_SERVING_MAX = 10_000
MACRO_GRAMS_MAX = 1_000
MAX_CUSTOM_FOODS = 200

CustomFoodName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=NAME_MAX_LENGTH)
]
MacroGrams = Annotated[float, Field(ge=0, le=MACRO_GRAMS_MAX, allow_inf_nan=False)]


class CustomFoodIn(BaseModel):
    """Create or replace one of the user's foods. Nutrients are for one serving."""
    name: CustomFoodName
    serving_grams: Annotated[float, Field(gt=0, le=SERVING_GRAMS_MAX, allow_inf_nan=False)] = 100
    is_liquid: bool = False
    calories: Annotated[float, Field(ge=0, le=CALORIES_PER_SERVING_MAX, allow_inf_nan=False)]
    protein: MacroGrams = 0
    carbs: MacroGrams = 0
    fat: MacroGrams = 0


class CustomFoodOut(BaseModel):
    id: int
    name: str
    serving_grams: float
    is_liquid: bool
    calories: float
    protein: float
    carbs: float
    fat: float
    updated_at: datetime

    model_config = {"from_attributes": True}
