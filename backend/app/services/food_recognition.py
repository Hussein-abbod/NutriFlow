"""
What NutriFlow asks the AI about a meal and how the answers are read: naming the foods in a
photo, and turning a written meal into foods and amounts.

No model is called here. `advice_agent` sends these messages in the app, and the accuracy
evaluation (`evaluation/`) sends the same ones to other models.
"""

import json
import math
import re

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

PHOTO_PROMPT = (
    "You are a food identification expert. Carefully analyze this meal image.\n"
    "Identify every distinct food item visible. For each item:\n"
    "1. Give a specific, USDA-style food name that includes the cooking method "
    "(e.g. 'chicken breast, cooked, roasted' — NOT just 'chicken').\n"
    "2. Estimate solid food weight in GRAMS (unit 'g') and drinks/beverages in MILLILITERS (unit 'ml'). "
    "Never use oz, cups, or pieces for photo estimates — use 'g' for solids and 'ml' for liquids.\n"
    "3. Use these visual references for estimates:\n"
    "   - 1 chicken breast \u2248 150g, 1 egg \u2248 50g, 1 apple \u2248 180g\n"
    "   - 1 banana \u2248 120g, 1 cup of rice (cooked) \u2248 160g\n"
    "   - 1 glass/cup of milk or juice \u2248 240ml, 1 slice of bread \u2248 28g\n"
    "   - 1 medium potato \u2248 150g, 1 oz of meat \u2248 28g\n"
    "4. Name one food per item, never 'A or B'. Split salads and other mixed dishes into their main "
    "parts: a Caesar salad is romaine lettuce, Caesar dressing, croutons and parmesan cheese. "
    "Keep pizza whole, with its topping: 'pizza, cheese, baked'.\n"
    "5. Include sauces, dressings and oil when you can see them.\n\n"
    "Return ONLY a valid JSON array with no other text:\n"
    '[{"food_name": "chicken breast, cooked, roasted", "estimated_quantity": 150, "unit": "g"}]\n'
    "Do not include any explanation or text outside the JSON array."
)

TEXT_PROMPT = (
    "You are a nutrition expert that converts meal descriptions into structured data "
    "for USDA FoodData Central lookup.\n\n"
    "Rules:\n"
    "1. Keep the NATURAL unit the user described. Use these units only:\n"
    "   'g', 'oz', 'lb', 'ml', 'l', 'cup', 'tbsp', 'tsp', 'slice', 'egg', 'piece', 'bowl'\n"
    "2. Use specific, USDA-style food names that include the cooking method:\n"
    "   Good: 'egg, whole, cooked' | Bad: 'egg'\n"
    "   Good: 'milk, whole, 3.25% milkfat' | Bad: 'milk'\n"
    "   Good: 'bread, white, commercially prepared, toasted' | Bad: 'toast'\n"
    "   Good: 'chicken, cooked, roasted' | Bad: 'chicken'\n"
    "   Do not add a cut, fat level or brand the user did not mention: 'pork' is 'pork, cooked', "
    "not 'pork tenderloin, cooked'.\n"
    "   Grains, pasta, beans, lentils, meat and fish are cooked unless the user says raw or dry.\n"
    "3. Extract the quantity exactly as the user said it:\n"
    "   '5 eggs' → quantity: 5, unit: 'egg'\n"
    "   'a cup of milk' → quantity: 1, unit: 'cup'\n"
    "   '5 toast' → quantity: 5, unit: 'slice'\n"
    "   '200g rice' → quantity: 200, unit: 'g'\n"
    "   '2 tbsp olive oil' → quantity: 2, unit: 'tbsp'\n"
    "4. food_name is ALWAYS in English, also when the description is in Arabic.\n"
    "5. Return ONLY a valid JSON array — no explanation, no markdown.\n\n"
    "Example input: 'I had 2 eggs and a cup of milk with 2 slices of toast'\n"
    'Example output: [{"food_name": "egg, whole, cooked", "quantity": 2, "unit": "egg"}, '
    '{"food_name": "milk, whole, 3.25% milkfat", "quantity": 1, "unit": "cup"}, '
    '{"food_name": "bread, white, commercially prepared, toasted", "quantity": 2, "unit": "slice"}]'
)

_JSON_LIST = re.compile(r"\[.*\]", re.DOTALL)
# A food without a readable amount ("chicken") counts as 100 g, whatever unit the model gave.
DEFAULT_QUANTITY = 100.0
DEFAULT_UNIT = "g"


class InvalidAnswerError(ValueError):
    """The model answered, but not with a readable JSON list."""


def photo_messages(image_base64: str, mime_type: str) -> list[BaseMessage]:
    return [HumanMessage(content=[
        {"type": "text", "text": PHOTO_PROMPT},
        {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_base64}"}},
    ])]


def text_messages(text: str) -> list[BaseMessage]:
    return [
        SystemMessage(content=TEXT_PROMPT),
        HumanMessage(content=f"Parse this meal description into USDA food items: {text}"),
    ]


def _json_list(answer: str) -> list:
    match = _JSON_LIST.search(answer)
    if not match:
        raise InvalidAnswerError("No JSON list in the answer.")
    try:
        return json.loads(match.group())
    except ValueError as exc:
        raise InvalidAnswerError("The JSON list in the answer is broken.") from exc


def amount_or_default(quantity: object, unit: object) -> tuple[float, str]:
    """The model's amount, or 100 g when it gives none: 100 of its unit could be 100 pieces."""
    try:
        amount = float(quantity)
    except (TypeError, ValueError):
        return DEFAULT_QUANTITY, DEFAULT_UNIT
    if not (math.isfinite(amount) and amount > 0):
        return DEFAULT_QUANTITY, DEFAULT_UNIT
    return amount, str(unit or DEFAULT_UNIT).strip().lower() or DEFAULT_UNIT


def read_photo_answer(answer: str) -> list:
    """[{food_name, estimated_quantity, unit}], not validated yet. Raises InvalidAnswerError."""
    return _json_list(answer)


def read_text_answer(answer: str) -> list[dict]:
    """[{food_name, quantity, unit}] with positive amounts. Raises InvalidAnswerError."""
    foods = []
    for item in _json_list(answer):
        try:
            float(item.get("quantity") or 0)  # no amount is fine, "two" is not
        except (AttributeError, TypeError, ValueError) as exc:
            raise InvalidAnswerError("A food in the answer is not readable.") from exc
        name = str(item.get("food_name") or "").strip()
        if name:
            quantity, unit = amount_or_default(item.get("quantity"), item.get("unit"))
            foods.append({"food_name": name, "quantity": quantity, "unit": unit})
    if not foods:
        raise InvalidAnswerError("The answer names no food.")
    return foods
