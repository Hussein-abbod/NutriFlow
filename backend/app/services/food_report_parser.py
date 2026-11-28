"""
Reads a coach chat message and, when the user reports food they ate or drank, extracts each
food with its amount and unit (LangChain + Groq). Nutrients never come from the model: the
foods are matched against the verified local catalog by coach_food_service.
"""

from dataclasses import dataclass
import json
import logging
import re

from langchain_core.messages import HumanMessage, SystemMessage

from app.services.llm_config import get_groq_llm

logger = logging.getLogger(__name__)

MEAL_NAMES = ("breakfast", "lunch", "dinner", "snack")

# Only messages with one of these words (or a number) are sent to the parser, so ordinary
# questions do not pay for a second model call.
_FOOD_REPORT_HINT = re.compile(
    r"\b(ate|eaten|eat|eating|had|have|having|drank|drunk|drink|drinking|log|add|consumed|"
    r"finished|breakfast|lunch|dinner|supper|snack|\d+(\.\d+)?)\b",
    re.IGNORECASE,
)

SYSTEM_PROMPT = """You read one chat message sent to a nutrition coach and decide whether the
user is REPORTING food or drink they already had (or asking to log it). Questions, plans and
wishes ("what should I eat?", "I want to eat less sugar", "can I have pizza tonight?") are NOT
reports.

Return ONLY a JSON object, no markdown, no explanation:
{"is_food_log": true|false, "meal": "breakfast"|"lunch"|"dinner"|"snack"|null,
 "items": [{"food_name": "...", "quantity": <number>, "unit": "..."}]}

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
5. "meal": only when the user names it ("for lunch", "at breakfast", "supper" = dinner);
   otherwise null. Never guess it.
6. Not a report: {"is_food_log": false, "meal": null, "items": []}."""


@dataclass(frozen=True)
class ReportedFood:
    name: str
    quantity: float
    unit: str


@dataclass(frozen=True)
class FoodReport:
    meal: str | None
    foods: list[ReportedFood]


def might_report_food(message: str) -> bool:
    return bool(_FOOD_REPORT_HINT.search(message))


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
        if name and unit and quantity > 0:
            foods.append(ReportedFood(name=name, quantity=quantity, unit=unit))
    return foods


def to_report(parsed: dict | None, max_items: int) -> FoodReport | None:
    """A FoodReport from the model's JSON, or None when it is not a usable food report."""
    if not parsed or parsed.get("is_food_log") is not True:
        return None
    foods = _foods(parsed.get("items"), max_items)
    if not foods:
        return None
    meal = str(parsed.get("meal") or "").strip().lower()
    return FoodReport(meal=meal if meal in MEAL_NAMES else None, foods=foods)


async def parse_food_report(message: str, max_items: int) -> FoodReport | None:
    """The foods the user reports eating, or None (not a report, no model, or a bad answer)."""
    llm = get_groq_llm()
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
