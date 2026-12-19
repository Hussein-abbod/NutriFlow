"""
The AI calls about one meal: short, personalised advice after it is logged (Groq, GROQ_MODEL), in
the user's language, and naming the foods in a photo or a written meal (OpenRouter, OPENROUTER_MODEL).
"""

import logging

from langchain_core.messages import HumanMessage, SystemMessage

from app.services import allergy_guard, food_recognition
from app.services.llm_config import get_groq_llm, get_openrouter_llm
from app.utils.language import LANGUAGE_INSTRUCTIONS, Language
from app.utils.translations import meal_name

logger = logging.getLogger(__name__)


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
) -> str:
    """
    Short post-meal advice in `language`.
    Falls back to a static message if the LLM is unavailable or suggests an allergen.
    """
    llm = get_groq_llm()
    if llm is None:
        return _fallback_advice(meal_type, calories, remaining_calories, language)

    system_prompt = (
        "You are NutriFlow's nutrition advisor. Give quick, friendly, practical feedback on the "
        "meal the user just logged, based on their goal, what is left today and their allergies. "
        "Be encouraging but honest. At most 3 short sentences in plain words: one about this "
        "meal, one idea for the next meal. No markdown, no greetings, no filler. "
        "Never recommend foods the user is allergic to. "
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
        "Please give immediate advice about this meal and suggest what to eat for the next meal."
    )

    try:
        response = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ])
        advice = response.text().strip()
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
