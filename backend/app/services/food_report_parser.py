"""
Reads a coach chat message and, when the user reports food they ate or drank, extracts each
food with its amount and unit (OpenRouter, OPENROUTER_MODEL). Nutrients never come from the model: the
foods are matched against the verified local catalog by coach_food_service.
"""

from dataclasses import dataclass
import json
import logging
import re

from langchain_core.messages import HumanMessage, SystemMessage

from app.services.llm_config import get_openrouter_llm

logger = logging.getLogger(__name__)

MEAL_NAMES = ("breakfast", "lunch", "dinner", "snack")

# Only messages with one of these words (or a number) are sent to the parser, so ordinary
# questions do not pay for a second model call.
_FOOD_REPORT_HINT = re.compile(
    r"\b(ate|eaten|eat|eating|had|have|having|drank|drunk|drink|drinking|log|add|consumed|"
    r"finished|breakfast|lunch|dinner|supper|snack|\d+(\.\d+)?)\b",
    re.IGNORECASE,
)
# Arabic words take prefixes ("وأكلت", "بالفطور"), so these match anywhere in a word.
_FOOD_REPORT_HINT_AR = re.compile(r"أكل|اكل|تناول|شرب|فطور|فطرت|غدا|تغد|عشا|تعش|سناك|وجبة|سجل|سجّل|أضف|اضف|[٠-٩]")
QUESTION_MAX_LENGTH = 300

SYSTEM_PROMPT = """You read one chat message (in English or Arabic) sent to a nutrition coach and decide whether the
user is REPORTING food or drink they already had (or asking to log it). Questions, plans and
wishes ("what should I eat?", "I want to eat less sugar", "can I have pizza tonight?") are NOT
reports.

Return ONLY a JSON object, no markdown, no explanation:
{"is_food_log": true|false, "meal": "breakfast"|"lunch"|"dinner"|"snack"|null,
 "items": [{"food_name": "...", "said_as": "...", "quantity": <number>, "unit": "..."}],
 "question": null | "..."}

Rules for items:
1. One item per distinct food or drink. Keep the amount EXACTLY as the user said it:
   "2 eggs" -> 2 egg | "a cup of milk" -> 1 cup | "half a cup of rice" -> 0.5 cup |
   "200g chicken" -> 200 g | "2 slices of toast" -> 2 slice | "a glass of juice" -> 1 cup |
   "1.5 l of water" -> 1.5 l | "3 tbsp olive oil" -> 3 tbsp | "an apple" -> 1 piece.
2. Units allowed: g, kg, oz, lb, ml, l, cup, tbsp, tsp, slice, egg, piece, bowl, serving.
   Solids by weight use g/kg/oz/lb, drinks by volume use ml/l/cup. Never convert the amount.
3. When no amount is given, use quantity 1 with the most natural unit (piece, slice, cup, bowl).
4. food_name: a specific USDA-style name with the cooking method the user gave, else the usual one:
   "egg, whole, cooked, hard-boiled" (eggs with no method; "fried egg" -> "egg, whole, cooked,
   fried") | "milk, whole" | "bread, white, toasted" | "rice, white, cooked" |
   "chicken breast, cooked, roasted" | "banana, raw".
   food_name is ALWAYS English, also for an Arabic message ("أكلت بيضتين" -> "egg, whole, cooked,
   hard-boiled", 2 egg | "كوب حليب" -> "milk, whole", 1 cup | "رز" -> "rice, white, cooked").
   said_as: the food as the user wrote it, in their words and language ("بيضتين" -> "بيض").
5. "meal": only when the user names it ("for lunch", "at breakfast", "supper" = dinner);
   otherwise null. Never guess it.
6. question: when the user clearly reports eating but a food is too vague to look up
   ("something", "some food", "a snack", "شي", "أكل"), leave that food out and ask ONE short
   question about what it was, in the language of the message. Never ask about amounts (rule 3).
   Otherwise null.
7. Not a report: {"is_food_log": false, "meal": null, "items": [], "question": null}."""


@dataclass(frozen=True)
class ReportedFood:
    name: str
    quantity: float
    unit: str
    # The user's own words for the food (shown when it is not in the catalog).
    said_as: str = ""


@dataclass(frozen=True)
class FoodReport:
    meal: str | None
    foods: list[ReportedFood]
    # One short question when a reported food was too vague to look up.
    question: str | None = None


def might_report_food(message: str) -> bool:
    return bool(_FOOD_REPORT_HINT.search(message) or _FOOD_REPORT_HINT_AR.search(message))


def _json_object(text: str) -> dict | None:
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if not match:
        return None
    try:
        return json.loads(match.group())  # "{...}" always parses to a dict
    except ValueError:
        return None


def _foods(raw_items: object, max_items: int) -> list[ReportedFood]:
    """Well-formed items only (the model's JSON is untrusted)."""
    if not isinstance(raw_items, list):
        return []
    foods: list[ReportedFood] = []
    for raw in raw_items[:max_items]:
        if not isinstance(raw, dict):
            continue
        name = str(raw.get("food_name") or "").strip()[:255]
        unit = str(raw.get("unit") or "").strip().lower()[:50]
        try:
            quantity = float(raw.get("quantity"))
        except (TypeError, ValueError):
            continue
        said_as = str(raw.get("said_as") or "").strip()[:255]
        if name and unit and quantity > 0:
            foods.append(ReportedFood(name=name, quantity=quantity, unit=unit, said_as=said_as))
    return foods


def to_report(parsed: dict | None, max_items: int) -> FoodReport | None:
    """A FoodReport from the model's JSON, or None when it is not a usable food report."""
    if not parsed or parsed.get("is_food_log") is not True:
        return None
    foods = _foods(parsed.get("items"), max_items)
    question = str(parsed.get("question") or "").strip()[:QUESTION_MAX_LENGTH] or None
    if not foods and not question:
        return None
    meal = str(parsed.get("meal") or "").strip().lower()
    return FoodReport(meal=meal if meal in MEAL_NAMES else None, foods=foods, question=question)


async def parse_food_report(message: str, max_items: int) -> FoodReport | None:
    """The foods the user reports eating, or None (not a report, no model, or a bad answer)."""
    llm = get_openrouter_llm()
    if llm is None:
        return None
    try:
        response = await llm.ainvoke(
            [SystemMessage(content=SYSTEM_PROMPT), HumanMessage(content=message)]
        )
    except Exception as exc:  # provider/network errors vary by LangChain integration
        logger.warning("Food report parsing failed: %s: %s", type(exc).__name__, exc)
        return None
    return to_report(_json_object(str(response.content)), max_items)
