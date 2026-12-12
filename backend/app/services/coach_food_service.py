"""
Logging food from the coach chat.

"I ate 2 eggs and a cup of milk" -> the parser names the foods and amounts, each food is
matched in the verified local catalog (nutrients per 100 g + verified portion weights) and
the coach answers with a draft the user confirms. The meal is the one the user named, else
the one for their local hour; between meals it is left empty and the coach asks.
"""

from dataclasses import dataclass

from fastapi import HTTPException, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.models.coach_message import CoachMessage, MessageRole
from app.models.food import Food
from app.models.user import User
from app.schemas.food_log import FoodSubmitRequest
from app.services import (
    coach_replies,
    food_catalog_service,
    food_log_service,
    food_report_parser,
    food_translation,
)
from app.services.food_report_parser import FoodReport, ReportedFood
from app.utils.language import Language, message_language

MAX_DRAFT_ITEMS = 10

# Units the app converts to grams without a food-specific portion.
_MEASURED_UNITS = frozenset({"g", "kg", "oz", "lb", "ml", "l", "cup", "tbsp", "tsp", "fl oz"})

# Local hour ranges with an obvious meal; the hours in between are asked about.
_MEAL_HOURS: tuple[tuple[range, str], ...] = (
    (range(5, 11), "breakfast"),
    (range(11, 15), "lunch"),
    (range(18, 22), "dinner"),
)


@dataclass(frozen=True)
class DraftReply:
    """The coach's answer to a food report; `draft` is None when no food was found."""
    reply: str
    draft: dict | None


def meal_for_hour(hour: int | None) -> str | None:
    if hour is None:
        return None
    return next((meal for hours, meal in _MEAL_HOURS if hour in hours), None)


def _verified_unit(food: Food, unit: str) -> str:
    """
    The reported unit as one of the food's verified portions ("egg" -> "large egg").
    A count unit the food has no portion for ("piece" of a banana) becomes the food's
    first counted portion ("medium"), so the grams come from the catalog, not a guess.
    """
    resolved = food_catalog_service.resolve_portion_unit(food, unit)
    known = {portion.unit_name.lower() for portion in food.portions}
    if resolved.lower() in known or resolved.lower() in _MEASURED_UNITS:
        return resolved
    counted = [p.unit_name for p in food.portions if p.unit_name.lower() not in _MEASURED_UNITS]
    return counted[0] if counted else resolved


def build_draft(
    db: Session, report: FoodReport, local_hour: int | None, language: Language = "en"
) -> DraftReply:
    found: list[tuple[ReportedFood, Food]] = []
    missing: list[ReportedFood] = []
    for reported in report.foods:
        matches = food_catalog_service.search_local_foods(db, reported.name, limit=1)
        if matches:
            found.append((reported, matches[0]))
        else:
            missing.append(reported)
    if language == "ar":
        food_translation.fill_arabic_names(db, [food for _, food in found])
    items = [
        food_catalog_service.to_food_item_result(
            food, serving_size=reported.quantity, serving_unit=_verified_unit(food, reported.unit)
        ).model_dump()
        for reported, food in found
    ]

    if not items and report.question:  # nothing to show yet: just ask what the food was
        return DraftReply(reply=report.question, draft=None)

    meal = report.meal or meal_for_hour(local_hour)
    draft = {"meal_type": meal, "items": items} if items else None
    missing_names = [food.said_as or food.name for food in missing]
    reply = coach_replies.draft_reply(len(items), meal, missing_names, language)
    if report.question:
        reply = f"{reply} {report.question}"
    return DraftReply(reply=reply, draft=draft)


async def find_food_draft(
    db: Session, message: str, local_hour: int | None, app_language: Language = "en"
) -> DraftReply | None:
    """The coach's draft for a food report, or None when the message is not one."""
    if not food_report_parser.might_report_food(message):
        return None
    report = await food_report_parser.parse_food_report(message, MAX_DRAFT_ITEMS)
    if report is None:
        return None
    language = message_language(message, app_language)
    return await run_in_threadpool(build_draft, db, report, local_hour, language)


def log_draft(
    db: Session, user: User, message_id: int, data: FoodSubmitRequest, language: Language = "en"
) -> CoachMessage:
    """
    Save the confirmed (and possibly edited) draft of one of the user's coach messages as a
    meal. Another user's message answers 404 like a missing one; a draft is logged once.
    """
    message = (
        db.query(CoachMessage)
        .filter(
            CoachMessage.id == message_id,
            CoachMessage.user_id == user.id,
            CoachMessage.role == MessageRole.ASSISTANT,
        )
        .first()
    )
    if message is None or not message.food_draft:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food draft not found.")
    if message.food_log_id is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This food is already logged.")

    log = food_log_service.submit_log(db, user, data, language)
    message.food_log_id = log.id
    db.commit()
    db.refresh(message)
    return message
