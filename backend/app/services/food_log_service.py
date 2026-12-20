"""
Food-log service: saving meals with post-meal AI advice, reading one day's logs, the foods
logged recently, changing the amount of a logged item and deleting items. Every query is
scoped to the authenticated user.
"""

import json
from datetime import date, datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.food_log import FoodLog, FoodLogItem, LogMethod, MealType
from app.models.user import User
from app.schemas.food_log import (
    FoodItemUpdate,
    FoodLogItemOut,
    FoodLogOut,
    FoodSubmitRequest,
    TodayLogsOut,
)
from app.services import advice_agent, food_translation
from app.utils.language import Language

# Fallbacks for users without calculated targets (same values the Flutter app assumed).
DEFAULT_CALORIES_TARGET = 2000
DEFAULT_PROTEIN_TARGET = 50

MEALS = ("breakfast", "lunch", "snack", "dinner")

# How many earlier tips the advice model sees, so that it does not repeat them.
RECENT_ADVICE_LIMIT = 5

# How many of the newest logged items are scanned for distinct recent foods.
RECENT_SCAN_LIMIT = 500


def _apply_totals(log: FoodLog) -> None:
    log.total_calories = round(sum(item.calories or 0 for item in log.items), 2)
    log.total_protein = round(sum(item.protein or 0 for item in log.items), 2)
    log.total_carbs = round(sum(item.carbs or 0 for item in log.items), 2)
    log.total_fat = round(sum(item.fat or 0 for item in log.items), 2)


def _day_logs(db: Session, user: User, day: date) -> list[FoodLog]:
    return (
        db.query(FoodLog)
        .filter(FoodLog.user_id == user.id, FoodLog.log_date == day)
        .order_by(FoodLog.id)
        .all()
    )


def _enum_value(value: object) -> str:
    return str(getattr(value, "value", value))


def _allergies(user: User) -> list[str]:
    allergies = user.food_allergies or []
    if isinstance(allergies, str):
        try:
            allergies = json.loads(allergies)
        except ValueError:
            return []
    return [str(allergy) for allergy in allergies] if isinstance(allergies, list) else []


def _recent_advice(db: Session, user: User, log: FoodLog) -> list[str]:
    """The advice the user got for the meals logged before this one, newest first."""
    rows = (
        db.query(FoodLog.ai_advice)
        .filter(FoodLog.user_id == user.id, FoodLog.id < log.id, FoodLog.ai_advice.isnot(None))
        .order_by(FoodLog.id.desc())
        .limit(RECENT_ADVICE_LIMIT)
    )
    return [advice for (advice,) in rows]


def _meal_advice(db: Session, user: User, log: FoodLog, language: Language) -> str:
    day_logs = _day_logs(db, user, log.log_date)
    eaten_calories = sum(day_log.total_calories or 0 for day_log in day_logs)
    eaten_protein = sum(day_log.total_protein or 0 for day_log in day_logs)
    return advice_agent.generate_meal_advice(
        meal_type=_enum_value(log.meal_type),
        food_items_summary=", ".join(f"{item.food_name} ({item.quantity}{item.unit})" for item in log.items),
        calories=log.total_calories,
        protein=log.total_protein,
        carbs=log.total_carbs,
        fat=log.total_fat,
        remaining_calories=max(0, (user.daily_calories_target or DEFAULT_CALORIES_TARGET) - eaten_calories),
        remaining_protein=max(0, (user.daily_protein_target or DEFAULT_PROTEIN_TARGET) - eaten_protein),
        goal_type=_enum_value(user.goal_type or "maintain_weight"),
        allergies=_allergies(user),
        language=language,
        recent_advice=_recent_advice(db, user, log),
    )


def submit_log(db: Session, user: User, data: FoodSubmitRequest, language: Language = "en") -> FoodLog:
    """Save the meal first, then add the AI advice in `language` (a slow AI call never loses the meal)."""
    log = FoodLog(
        user_id=user.id,
        meal_type=MealType(data.meal_type),
        log_date=data.log_date or date.today(),
        log_time=datetime.now().time(),
        log_method=LogMethod(data.log_method),
        items=[FoodLogItem(**item.model_dump()) for item in data.items],
    )
    _apply_totals(log)
    db.add(log)
    db.commit()

    log.ai_advice = _meal_advice(db, user, log, language)
    db.commit()
    db.refresh(log)
    return log


def _with_arabic_names(db: Session, items: list[FoodLogItem], language: Language) -> None:
    if language == "ar":
        food_translation.fill_logged_arabic_names(db, items)


def logs_for_day(db: Session, user: User, day: date, language: Language = "en") -> TodayLogsOut:
    result = TodayLogsOut(date=day)
    logs = _day_logs(db, user, day)
    _with_arabic_names(db, [item for log in logs for item in log.items], language)
    for log in logs:
        meal = _enum_value(log.meal_type)
        if meal in MEALS:
            getattr(result, meal).append(FoodLogOut.model_validate(log))
        result.total_calories += log.total_calories or 0
        result.total_protein += log.total_protein or 0
        result.total_carbs += log.total_carbs or 0
        result.total_fat += log.total_fat or 0

    result.total_calories = round(result.total_calories, 2)
    result.total_protein = round(result.total_protein, 2)
    result.total_carbs = round(result.total_carbs, 2)
    result.total_fat = round(result.total_fat, 2)
    return result


def recent_foods(
    db: Session, user: User, limit: int, language: Language = "en"
) -> list[FoodLogItem]:
    """
    The user's distinct foods, most recently logged first. Each food (same name and brand,
    ignoring case) appears once, with the amount it was last logged in.
    """
    newest_items = (
        db.query(FoodLogItem)
        .join(FoodLog)
        .filter(FoodLog.user_id == user.id)
        .order_by(FoodLogItem.id.desc())
        .limit(RECENT_SCAN_LIMIT)
        .all()
    )
    seen: set[tuple[str, str]] = set()
    recent: list[FoodLogItem] = []
    for item in newest_items:
        identity = (item.food_name.strip().lower(), (item.brand_name or "").strip().lower())
        if identity in seen:
            continue
        seen.add(identity)
        recent.append(item)
        if len(recent) == limit:
            break
    _with_arabic_names(db, recent, language)
    return recent


def _own_item(db: Session, user: User, item_id: int) -> FoodLogItem:
    """One of the user's items; someone else's answers 404 like a missing one (no probing)."""
    item = (
        db.query(FoodLogItem)
        .join(FoodLog)
        .filter(FoodLogItem.id == item_id, FoodLog.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")
    return item


def update_item(db: Session, user: User, item_id: int, data: FoodItemUpdate) -> FoodLogItemOut:
    """Change the amount (and so the nutrients) of a logged item; the meal totals follow."""
    item = _own_item(db, user, item_id)
    for field, value in data.model_dump().items():
        setattr(item, field, value)
    _apply_totals(item.food_log)
    db.commit()
    db.refresh(item)
    return FoodLogItemOut.model_validate(item)


def delete_item(db: Session, user: User, item_id: int) -> None:
    """Delete one of the user's items. A meal left without items is removed."""
    item = _own_item(db, user, item_id)
    log = item.food_log
    log.items.remove(item)
    if log.items:
        _apply_totals(log)
    else:
        db.delete(log)
    db.commit()
