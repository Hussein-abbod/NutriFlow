"""
The AI calls about one meal: short, personalised advice after it is logged (Groq, GROQ_MODEL), in
the user's language, and naming the foods in a photo or a written meal (OpenRouter, OPENROUTER_MODEL).
"""

import logging
from collections.abc import Sequence

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from app.services import allergy_guard, food_recognition
from app.services.llm_config import get_groq_llm, get_openrouter_llm
from app.utils.language import LANGUAGE_INSTRUCTIONS, Language
from app.utils.translations import meal_name

logger = logging.getLogger(__name__)

# With fewer calories left than this, no more food is suggested for today.
ROOM_FOR_FOOD_KCAL = 50
RECENT_TIP_MAX_LENGTH = 400

NEXT_STEPS = {
    "breakfast": (
        "lunch. It should use about half of the calories left today, so that enough stays for dinner."
    ),
    "lunch": (
        "dinner, the last main meal. Everything you suggest should together use roughly all the calories left "
        "today. If that is too much for one normal dinner, add a snack for the evening; if little is left, "
        "keep dinner light."
    ),
    "dinner": (
        "the main meals of today are done, so no other big meal. If there is clearly room, name one light snack, "
        "then give one simple idea for a meal tomorrow."
    ),
    "snack": (
        "the next meal. It should fit in the calories left today. If little is left, keep it light."
    ),
}


def _fallback_advice(meal_type: str, calories: float, remaining_calories: float, language: Language) -> str:
    """Advice without the model: what was logged and what is left today."""
    if language == "ar":
        return (
            f"سجّلت {meal_name(meal_type, language)} بـ {round(calories)} سعرة. "
            f"تبقّى لك اليوم {round(remaining_calories)} سعرة. استمر في تسجيل وجباتك!"
        )
    return (
        f"You logged {meal_type} with {round(calories)} kcal. "
        f"You have {round(remaining_calories)} kcal remaining today. "
        "Keep tracking your meals to stay on target!"
    )


def _what_comes_next(meal_type: str, remaining_calories: float) -> str:
    """What to suggest, which depends on the meal just eaten and on whether the day has room for more."""
    if remaining_calories < ROOM_FOR_FOOD_KCAL:
        return (
            "The calories for today are used up. Do not blame the user and do not suggest a meal: say that "
            "tomorrow goes on as usual, and name one very light thing in case they get hungry."
        )
    return NEXT_STEPS.get(meal_type, NEXT_STEPS["snack"])


def meal_advice_messages(
    meal_type: str,
    food_items_summary: str,
    calories: float,
    protein: float,
    carbs: float,
    fat: float,
    remaining_calories: float,
    remaining_protein: float,
    goal_type: str,
    allergies: list[str],
    language: Language = "en",
    recent_advice: Sequence[str] = (),
) -> list[BaseMessage]:
    """What the model is told about the logged meal. The advice evaluation (`evaluation/`) sends the same."""
    system_prompt = (
        "You are NutriFlow's nutrition advisor. The user just logged a meal. Answer in 2 to 4 short, friendly "
        "sentences in plain words: one honest remark about this meal, then what to eat next. "
        "No markdown, no greetings, no filler.\n\n"
        f"What to eat next: {_what_comes_next(meal_type, remaining_calories)}\n\n"
        "How to suggest it:\n"
        "- One concrete and simple idea that people really eat, not a choice between foods. Give every food an everyday amount: grams for meat, fish "
        "and the like, cups, tablespoons or slices for the rest, or a number of whole pieces.\n"
        "- Before you answer, add up the calories of these amounts in your head. If they are far from what the user "
        "should eat, change the amounts. Roughly right is enough.\n"
        "- When a lot of protein is left, build the idea around a protein food.\n"
        "- Do not list the calories of each food. Mention a calorie number only when it really helps.\n"
        "- Be varied: pick from many kitchens and kinds of dishes, not the usual chicken with rice or quinoa, "
        "and do not always start your sentences the same way.\n"
        "- Never recommend foods the user is allergic to.\n\n"
        f"{LANGUAGE_INSTRUCTIONS[language]}"
    )

    allergies_str = ", ".join(allergies) if allergies else "None"
    user_prompt = (
        f"User just logged {meal_type}.\n"
        f"Goal: {goal_type}.\n"
        f"Meal: {food_items_summary}.\n"
        f"Nutritional values: {round(calories)}kcal, {round(protein)}g protein, "
        f"{round(carbs)}g carbs, {round(fat)}g fat.\n"
        f"Remaining today: {round(remaining_calories)}kcal, {round(remaining_protein)}g protein.\n"
        f"Allergies: {allergies_str}.\n"
    )
    if recent_advice:
        tips = "\n".join(f"- {' '.join(tip.split())[:RECENT_TIP_MAX_LENGTH]}" for tip in recent_advice)
        user_prompt += f"Your last tips to this user. Suggest other foods and use other words this time:\n{tips}\n"
    user_prompt += "Please give your advice about this meal and what to eat next."
    return [SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)]


def generate_meal_advice(
    meal_type: str,
    food_items_summary: str,
    calories: float,
    protein: float,
    carbs: float,
    fat: float,
    remaining_calories: float,
    remaining_protein: float,
    goal_type: str,
    allergies: list[str],
    language: Language = "en",
    recent_advice: Sequence[str] = (),
) -> str:
    """
    Short post-meal advice in `language`. `recent_advice` holds the user's last tips, so that the
    new one is different.
    Falls back to a static message if the LLM is unavailable or suggests an allergen.
    """
    llm = get_groq_llm()
    if llm is None:
        return _fallback_advice(meal_type, calories, remaining_calories, language)

    messages = meal_advice_messages(
        meal_type, food_items_summary, calories, protein, carbs, fat,
        remaining_calories, remaining_protein, goal_type, allergies, language, recent_advice,
    )
    try:
        advice = llm.invoke(messages).text().strip()
    except Exception as exc:  # provider/network errors vary by LangChain integration
        logger.warning("Meal advice failed: %s: %s", type(exc).__name__, exc)
        return _fallback_advice(meal_type, calories, remaining_calories, language)
    if not advice:
        return _fallback_advice(meal_type, calories, remaining_calories, language)
    if allergy_guard.suggested_allergens(advice, allergies):
        # No food names in the log: the user's allergies are private.
        logger.warning("Meal advice named a food the user is allergic to; it was replaced.")
        return _fallback_advice(meal_type, calories, remaining_calories, language)
    return advice


async def identify_foods_from_image(image_base64: str, mime_type: str = "image/jpeg") -> list[dict]:
    """
    Identify food items from a base64 image (already validated by the caller).
    Returns a list of dicts: [{food_name, estimated_quantity, unit}], empty when the AI fails.
    """
    llm = get_openrouter_llm()
    if llm is None:
        return []
    try:
        response = await llm.ainvoke(food_recognition.photo_messages(image_base64, mime_type))
        return food_recognition.read_photo_answer(response.text())
    except Exception as exc:  # provider/network errors vary by LangChain integration
        logger.warning("Photo recognition failed: %s: %s", type(exc).__name__, exc)
        return []


async def parse_food_text(text: str) -> list[dict]:
    """
    Parse a free-text meal description into [{food_name, quantity, unit}].
    When the AI fails, the whole text comes back as one 100 g food to search for.
    """
    as_one_food = [{"food_name": text, "quantity": 100.0, "unit": "g"}]
    llm = get_openrouter_llm()
    if llm is None:
        return as_one_food
    try:
        response = await llm.ainvoke(food_recognition.text_messages(text))
        return food_recognition.read_text_answer(response.text())
    except Exception as exc:  # provider/network errors vary by LangChain integration
        logger.warning("Meal text parsing failed: %s: %s", type(exc).__name__, exc)
        return as_one_food
