"""
Food lookups for the food log:
- Text search, AI meal-text parsing, and AI photo recognition match exclusively against the
  cleaned, verified local `foods` + `food_portions` database (zero external USDA calls).
- Barcode lookup checks the local database first; on a cache miss, fetches externally once,
  normalizes to per-100g, caches into `foods`, and serves locally thereafter.
- Arabic searches are turned into English catalog words first (`food_translation`), and in
  Arabic the results carry their Arabic names.
"""

from dataclasses import dataclass
import logging

from fastapi import HTTPException, status
from fastapi.concurrency import run_in_threadpool
import httpx
from sqlalchemy.orm import Session
from tenacity import RetryError

from app.schemas.food_log import QUANTITY_MAX, FoodItemResult
from app.models.food import Food
from app.services import advice_agent, barcode_client, food_catalog_service, food_translation
from app.services.food_recognition import amount_or_default
from app.utils.arabic import has_arabic
from app.utils.image_validation import decode_image
from app.utils.language import Language

logger = logging.getLogger(__name__)

DEFAULT_SERVING_G = 100.0
TEXT_SEARCH_PAGE_SIZE = 10
MAX_AI_ITEMS = 10
# Their weight depends on the food; when the matched food has none, a similar one gives it.
HOUSEHOLD_UNITS = frozenset({"cup", "tbsp", "tsp", "slice", "piece"})
SIMILAR_FOODS = 10
FOOD_NAME_MAX = 255
UNIT_MAX = 50
EXTERNAL_DB_UNAVAILABLE = "The food database is not available right now. Please try again."


@dataclass(frozen=True)
class ParsedFood:
    """One food named by the AI (text parser or photo recognition)."""
    name: str
    quantity: float
    unit: str


async def _from_external(call):
    """Await an external barcode call; network/5xx/retry failures become a clean 503."""
    try:
        return await call
    except (httpx.HTTPError, RetryError) as exc:
        logger.warning("External barcode lookup failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=EXTERNAL_DB_UNAVAILABLE,
        ) from exc


def _parsed_foods(raw_items: object, quantity_key: str) -> list[ParsedFood]:
    """Keep only well-formed AI items (the model's JSON is untrusted)."""
    if not isinstance(raw_items, list):
        return []
    foods: list[ParsedFood] = []
    for raw in raw_items[:MAX_AI_ITEMS]:
        if not isinstance(raw, dict):
            continue
        name = str(raw.get("food_name") or "").strip()[:FOOD_NAME_MAX]
        if not name:
            continue
        quantity, unit = amount_or_default(raw.get(quantity_key), raw.get("unit"))
        if quantity > QUANTITY_MAX:
            quantity, unit = DEFAULT_SERVING_G, "g"
        foods.append(ParsedFood(name=name, quantity=quantity, unit=unit[:UNIT_MAX]))
    return foods


def _with_arabic_names(db: Session, foods: list[Food], language: Language) -> None:
    if language == "ar":
        food_translation.fill_arabic_names(db, foods)


def _search_words(db: Session, name: str) -> str:
    """The catalog is English. A name is Arabic when the AI failed and the user's own text is used."""
    return food_translation.english_query(db, name) if has_arabic(name) else name


def _match_in_local_catalog(
    db: Session, foods: list[ParsedFood], language: Language
) -> list[FoodItemResult]:
    """Match every AI-named food in the local verified catalog; unknown foods keep 0 nutrients."""
    found = [
        food_catalog_service.search_local_foods(
            db, _search_words(db, parsed.name), limit=SIMILAR_FOODS if parsed.unit in HOUSEHOLD_UNITS else 1)
        for parsed in foods
    ]
    matches = [next(iter(similar), None) for similar in found]
    _with_arabic_names(db, [food for food in matches if food is not None], language)
    unmatched = [
        parsed.name for parsed, food in zip(foods, matches)
        if food is None and not has_arabic(parsed.name)
    ]
    unmatched_ar = (
        food_translation.arabic_names(db, unmatched) if language == "ar" and unmatched else {}
    )

    results: list[FoodItemResult] = []
    for parsed, food, similar in zip(foods, matches, found):
        if food is not None:
            result = food_catalog_service.to_food_item_result(
                food, serving_size=parsed.quantity, serving_unit=parsed.unit
            )
            if parsed.unit in HOUSEHOLD_UNITS:
                borrowed = food_catalog_service.portion_from_similar(similar, parsed.unit)
                result.portions += [borrowed] if borrowed else []
            results.append(result)
        else:
            results.append(
                FoodItemResult(
                    food_name=parsed.name,
                    food_name_ar=unmatched_ar.get(parsed.name),
                    is_verified=False,
                    serving_size=parsed.quantity,
                    serving_unit=parsed.unit,
                )
            )
    return results


def _search_local_results(
    db: Session, query: str, language: Language, offset: int = 0
) -> list[FoodItemResult]:
    if has_arabic(query):
        query = food_translation.english_query(db, query)
        if not query:
            return []
        language = "ar"
    matches = food_catalog_service.search_local_foods(
        db, query, limit=TEXT_SEARCH_PAGE_SIZE, offset=offset
    )
    _with_arabic_names(db, matches, language)
    return [food_catalog_service.to_food_item_result(food) for food in matches]


def _barcode_result(db: Session, food: Food, language: Language) -> FoodItemResult:
    _with_arabic_names(db, [food], language)
    return food_catalog_service.to_food_item_result(food)


async def lookup_barcode(db: Session, barcode: str, language: Language = "en") -> FoodItemResult:
    cached = await run_in_threadpool(food_catalog_service.get_by_barcode, db, barcode)
    if cached is not None:
        return await run_in_threadpool(_barcode_result, db, cached, language)

    external = await _from_external(barcode_client.fetch_barcode_food(barcode))
    if not external:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No food found for barcode: {barcode}",
        )
    saved = await run_in_threadpool(food_catalog_service.cache_barcode_food, db, barcode, external)
    return await run_in_threadpool(_barcode_result, db, saved, language)


async def identify_image(
    db: Session, image_base64: str, language: Language = "en"
) -> list[FoodItemResult]:
    image = decode_image(image_base64)
    identified = await advice_agent.identify_foods_from_image(image_base64, image.mime_type)
    foods = _parsed_foods(identified, quantity_key="estimated_quantity")
    if not foods:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not identify food items in the image.",
        )
    return await run_in_threadpool(_match_in_local_catalog, db, foods, language)


async def search_text(
    db: Session, query: str, use_ai_parse: bool, language: Language = "en", offset: int = 0
) -> list[FoodItemResult]:
    if not use_ai_parse:
        return await run_in_threadpool(_search_local_results, db, query, language, offset)

    parsed = _parsed_foods(await advice_agent.parse_food_text(query), quantity_key="quantity")
    items = parsed or [ParsedFood(query[:FOOD_NAME_MAX], DEFAULT_SERVING_G, "g")]
    if has_arabic(query):
        language = "ar"
    return await run_in_threadpool(_match_in_local_catalog, db, items, language)
