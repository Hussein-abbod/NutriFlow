"""
Coach AI agent for NutriFlow: LangChain + OpenRouter (OPENROUTER_MODEL) with the user's data as context.

The conversation memory is the stored chat history (passed in by coach_service), so it
survives restarts, is shared by all workers and is gone when the user clears the chat.
"""

import json
import logging
from collections.abc import Sequence
from datetime import date, timedelta

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from sqlalchemy.orm import Session

from app.models.coach_message import CoachMessage, MessageRole
from app.models.food_log import FoodLog
from app.models.goal import Goal
from app.models.user import User
from app.services import allergy_guard, food_catalog_service
from app.services.llm_config import get_openrouter_llm
from app.utils.language import LANGUAGE_INSTRUCTIONS, Language

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are NutriFlow's nutrition coach: friendly, practical and to the point.
You know the user's profile, goal, allergies and what they ate (below).

How to answer:
- Keep it short and easy to read: 1-3 short sentences. For a list, at most 4 short lines
  starting with "- ". No intro, no repeating the question, no filler, no closing pep talk.
- Plain everyday words. Give a number (kcal, grams) when it helps.
- Fit every tip to the user's goal, what is left today and their allergies.
  Never suggest a food they are allergic to.
- If you are not sure what the user means, or they say they ate something without saying
  what it was, ask ONE short question instead of guessing. When the meaning is clear, just answer.
- No markdown: no **bold**, no headings, no tables.
- {language}

Current Context:
"""

class CoachUnavailableError(Exception):
    """The language model is not configured, failed, or returned nothing."""


def _sum(logs: Sequence[FoodLog], field: str) -> float:
    return sum(getattr(log, field) or 0 for log in logs)


def allergy_list(stored: object) -> list[str]:
    """Allergies as a list; early Flutter rows stored the JSON list as a string."""
    if isinstance(stored, str):
        try:
            stored = json.loads(stored)
        except ValueError:
            return [stored] if stored.strip() else []
    if not isinstance(stored, list):
        return []
    return [str(item) for item in stored]


_HINT_STOP = frozenset(
    {
        "what", "when", "where", "which", "should", "could", "would", "have", "about",
        "eat", "eating", "meal", "meals", "food", "foods", "good", "best", "today",
        "calories", "protein", "carbs", "diet", "weight", "lose", "gain", "much", "many",
        "with", "from", "that", "this", "discuss", "advice", "want", "wants", "user",
        "how", "left", "for", "after", "and", "the", "are", "can", "will", "had", "has", "some", "more",
        "breakfast", "lunch", "dinner", "snack", "tonight", "tomorrow", "now", "please", "instead",
        "better", "than", "versus", "between", "compared", "healthy", "give",
    }
)
HINT_FOODS = 3


def _foods_in(message: str) -> list[str]:
    """
    The foods a message may be about. Words that stand together are one food, so "150 g of roasted
    chicken breast" is looked up as chicken breast and not as any roasted chicken.
    """
    foods: list[list[str]] = [[]]
    for raw in message.split():
        word = raw.strip(".,!?;:\"'()").lower()
        if len(word) >= 3 and word.isalpha() and word not in _HINT_STOP:
            foods[-1].append(word)
            if raw[-1].isalpha():
                continue
        foods.append([])
    return [" ".join(words) for words in foods if words][:HINT_FOODS]


def _catalog_context(db: Session, query_hint: str | None, allergies: list[str]) -> str:
    seen_ids: set[int] = set()
    lines: list[str] = []
    for name in _foods_in(query_hint or ""):
        for food in food_catalog_service.search_local_foods(db, name, limit=2):
            if food.id in seen_ids or not food.is_verified:
                continue
            if allergy_guard.food_has_allergen(f"{food.name} {food.search_text or ''}", allergies):
                continue
            seen_ids.add(food.id)
            basis = "100ml" if food.is_liquid else "100g"
            lines.append(
                f"- {food.name}: {food.calories_per_100g:.0f} kcal, "
                f"{food.protein_per_100g:.1f}g protein, {food.carbs_per_100g:.1f}g carbs, "
                f"{food.fat_per_100g:.1f}g fat per {basis}"
            )
            if len(lines) >= 5:
                break
        if len(lines) >= 5:
            break
    return ("\nVERIFIED CATALOG REFERENCE:\n" + "\n".join(lines) + "\n") if lines else ""


def build_user_context(
    db: Session, user: User, today: date | None = None, query_hint: str | None = None
) -> str:
    """The user's profile, goal and recent intake as plain text for the system prompt."""
    day = today or date.today()
    goal = db.query(Goal).filter(Goal.user_id == user.id, Goal.is_active.is_(True)).first()
    goal_text = "No active goal."
    if goal:
        goal_text = (
            f"Goal: {goal.goal_type.value}. "
            f"Start weight: {goal.start_weight}kg, Target weight: {goal.target_weight}kg. "
            f"Days remaining: {(goal.target_date - day).days} days."
        )

    today_logs = db.query(FoodLog).filter(FoodLog.user_id == user.id, FoodLog.log_date == day).all()
    today_text = (
        f"Today's intake: {_sum(today_logs, 'total_calories'):.0f} kcal, "
        f"{_sum(today_logs, 'total_protein'):.0f}g protein, "
        f"{_sum(today_logs, 'total_carbs'):.0f}g carbs, {_sum(today_logs, 'total_fat'):.0f}g fat. "
        f"Target: {user.daily_calories_target or 2000:.0f} kcal."
    )

    recent_logs = (
        db.query(FoodLog)
        .filter(FoodLog.user_id == user.id, FoodLog.log_date >= day - timedelta(days=7), FoodLog.log_date < day)
        .all()
    )
    weekly_text = (
        f"Avg calories last 7 days: {_sum(recent_logs, 'total_calories') / 7:.0f} kcal/day."
        if recent_logs
        else "No log data for the past 7 days."
    )

    allergy_items = allergy_list(user.food_allergies)
    allergies = ", ".join(allergy_items) or "None"
    catalog_text = _catalog_context(db, query_hint, allergy_items)
    return (
        "USER PROFILE:\n"
        f"Age: {user.age or 'Unknown'}, Gender: {user.gender or 'Unknown'}, "
        f"Height: {user.height_cm or 'Unknown'}cm, Weight: {user.weight_kg or 'Unknown'}kg\n"
        f"Allergies: {allergies}\n\n"
        f"GOAL STATUS:\n{goal_text}\n\n"
        f"DIETARY LOG:\n{today_text}\n{weekly_text}\n"
        f"{catalog_text}"
    )


def _as_llm_message(message: CoachMessage) -> BaseMessage:
    if message.role == MessageRole.USER:
        return HumanMessage(content=message.content)
    return AIMessage(content=message.content)


async def generate_reply(
    user_context: str, history: Sequence[CoachMessage], message: str, language: Language = "en"
) -> str:
    """The coach's answer to `message` in `language`, given the earlier chat. Raises CoachUnavailableError."""
    llm = get_openrouter_llm()
    if llm is None:
        raise CoachUnavailableError("No language model configured.")
    prompt = [
        SystemMessage(content=SYSTEM_PROMPT.format(language=LANGUAGE_INSTRUCTIONS[language]) + user_context),
        *(_as_llm_message(item) for item in history),
        HumanMessage(content=message),
    ]
    try:
        response = await llm.ainvoke(prompt)
    except Exception as exc:  # provider/network errors vary by LangChain integration
        # The provider's message says why (e.g. model_not_found) and never holds the API key.
        logger.warning("Coach LLM call failed: %s: %s", type(exc).__name__, exc)
        raise CoachUnavailableError("The language model call failed.") from exc
    reply = response.text().strip()
    if not reply:
        raise CoachUnavailableError("The language model returned an empty reply.")
    return reply
