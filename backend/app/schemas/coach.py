"""Pydantic schemas for the Coach AI endpoints (mirrored by frontend/src/features/coach/schemas)."""

from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.models.coach_message import MessageRole
from app.schemas.food_log import FoodItemResult, MealTypeName

MESSAGE_MAX_LENGTH = 2000
HISTORY_DEFAULT_LIMIT = 20
HISTORY_MAX_LIMIT = 100

CoachText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MESSAGE_MAX_LENGTH)
]


class CoachMessageRequest(BaseModel):
    """
    A chat message, or (with `food_log_id`) the opening of a chat about the AI advice of one
    of the user's logged meals ("Discuss with Coach AI"). The advice is read from the food
    log on the server, never taken from the client.
    """
    message: Optional[CoachText] = None
    food_log_id: Optional[int] = Field(None, ge=1)
    # The user's local hour (0-23): picks the meal when they say what they ate. The server's
    # clock can be in another time zone, so the client sends it.
    local_hour: Optional[int] = Field(None, ge=0, le=23)

    @model_validator(mode="after")
    def _message_or_meal(self) -> "CoachMessageRequest":
        if (self.message is None) == (self.food_log_id is None):
            raise ValueError("Send either a message or the food log to discuss.")
        return self


class FoodDraftOut(BaseModel):
    """Foods found in an "I ate ..." message; `meal_type` is None when the coach asks for it."""
    meal_type: Optional[MealTypeName] = None
    items: list[FoodItemResult]


class CoachLoggedMealOut(BaseModel):
    """The meal a food draft was logged as."""
    id: int
    meal_type: str
    total_calories: Optional[float] = None

    model_config = {"from_attributes": True}


class CoachMessageOut(BaseModel):
    id: int
    role: MessageRole
    content: str
    created_at: datetime
    food_draft: Optional[FoodDraftOut] = None
    food_log: Optional[CoachLoggedMealOut] = None

    model_config = {"from_attributes": True}
