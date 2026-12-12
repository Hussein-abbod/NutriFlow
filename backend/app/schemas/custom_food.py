"""
Pydantic schemas for the user's own foods (`/custom-foods`).

A food is saved either with its own nutrition values per serving, or as a recipe: catalog
foods (`ingredients`) and how many servings they make. For a recipe the server works out the
serving size, calories and macros from the ingredients; values sent for them are ignored.

The limits are mirrored by the React forms
(frontend/src/features/food-log/schemas/limits.ts `CUSTOM_FOOD_LIMITS`); keep both in sync.
"""

from datetime import datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field, StringConstraints, model_validator

NAME_MAX_LENGTH = 100
SERVING_GRAMS_MAX = 5_000
CALORIES_PER_SERVING_MAX = 10_000
MACRO_GRAMS_MAX = 1_000
MAX_CUSTOM_FOODS = 200

INGREDIENTS_MAX = 30
SERVINGS_MAX = 50
INGREDIENT_GRAMS_MAX = 5_000
INGREDIENT_NAME_MAX_LENGTH = 255
# Per 100 g: nothing has more than 100 g of a macro, and pure fat is about 900 kcal.
CALORIES_PER_100G_MAX = 1_000
MACRO_PER_100G_MAX = 100

CustomFoodName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=NAME_MAX_LENGTH)
]
MacroGrams = Annotated[float, Field(ge=0, le=MACRO_GRAMS_MAX, allow_inf_nan=False)]
Per100g = Annotated[float, Field(ge=0, le=MACRO_PER_100G_MAX, allow_inf_nan=False)]
IngredientGrams = Annotated[float, Field(gt=0, le=INGREDIENT_GRAMS_MAX, allow_inf_nan=False)]


def _one_decimal(value: float) -> float:
    return round(value, 1)


class IngredientIn(BaseModel):
    """A catalog food in a recipe. `grams` is the weight of `amount` (equal to it for "g")."""
    food_name: Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=1, max_length=INGREDIENT_NAME_MAX_LENGTH
        ),
    ]
    food_name_ar: Optional[
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=512)]
    ] = None
    brand_name: Optional[
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)]
    ] = None
    fdc_id: Optional[Annotated[int, Field(ge=1)]] = None
    amount: IngredientGrams
    unit: Literal["g", "ml"] = "g"
    grams: IngredientGrams
    calories_per_100g: Annotated[
        float, Field(ge=0, le=CALORIES_PER_100G_MAX, allow_inf_nan=False)
    ]
    protein_per_100g: Per100g = 0
    carbs_per_100g: Per100g = 0
    fat_per_100g: Per100g = 0

    @model_validator(mode="after")
    def _grams_of_a_gram_amount(self) -> "IngredientIn":
        if self.unit == "g":
            self.grams = self.amount
        return self

    def nutrient(self, per_100g: float) -> float:
        return per_100g * self.grams / 100


class CustomFoodIn(BaseModel):
    """Create or replace one of the user's foods. Nutrients are for one serving."""
    name: CustomFoodName
    serving_grams: Annotated[float, Field(gt=0, le=SERVING_GRAMS_MAX, allow_inf_nan=False)] = 100
    is_liquid: bool = False
    calories: Optional[
        Annotated[float, Field(ge=0, le=CALORIES_PER_SERVING_MAX, allow_inf_nan=False)]
    ] = None
    protein: MacroGrams = 0
    carbs: MacroGrams = 0
    fat: MacroGrams = 0
    servings: Annotated[int, Field(ge=1, le=SERVINGS_MAX)] = 1
    ingredients: Optional[
        Annotated[list[IngredientIn], Field(min_length=1, max_length=INGREDIENTS_MAX)]
    ] = None

    @model_validator(mode="after")
    def _nutrition_per_serving(self) -> "CustomFoodIn":
        if self.ingredients is None:
            if self.calories is None:
                raise ValueError("Enter the calories, or add ingredients.")
            self.servings = 1
            return self
        self._fill_from_ingredients(self.ingredients)
        return self

    def _fill_from_ingredients(self, ingredients: list[IngredientIn]) -> None:
        def per_serving(nutrient: str) -> float:
            total = sum(item.nutrient(getattr(item, f"{nutrient}_per_100g")) for item in ingredients)
            return _one_decimal(total / self.servings)

        serving_grams = _one_decimal(sum(item.grams for item in ingredients) / self.servings)
        calories = per_serving("calories")
        macros = {key: per_serving(key) for key in ("protein", "carbs", "fat")}
        if not 0 < serving_grams <= SERVING_GRAMS_MAX:
            raise ValueError(f"One serving must weigh up to {SERVING_GRAMS_MAX:,} g.")
        if calories > CALORIES_PER_SERVING_MAX or max(macros.values()) > MACRO_GRAMS_MAX:
            raise ValueError("One serving is too large. Use smaller amounts.")
        self.serving_grams = serving_grams
        self.is_liquid = False
        self.calories = calories
        self.protein, self.carbs, self.fat = macros["protein"], macros["carbs"], macros["fat"]


class IngredientOut(BaseModel):
    food_name: str
    food_name_ar: Optional[str] = None
    brand_name: Optional[str]
    fdc_id: Optional[int]
    amount: float
    unit: str
    grams: float
    calories_per_100g: float
    protein_per_100g: float
    carbs_per_100g: float
    fat_per_100g: float

    model_config = {"from_attributes": True}


class CustomFoodOut(BaseModel):
    id: int
    name: str
    serving_grams: float
    is_liquid: bool
    calories: float
    protein: float
    carbs: float
    fat: float
    servings: int
    ingredients: list[IngredientOut]
    updated_at: datetime

    model_config = {"from_attributes": True}
