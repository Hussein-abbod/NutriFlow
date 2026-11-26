"""
Food lookups for the food log:
- Text search, AI meal-text parsing, and AI photo recognition match exclusively against the
  cleaned, verified local `foods` + `food_portions` database (zero external USDA calls).
- Barcode lookup checks the local database first; on a cache miss, fetches externally once,
  normalizes to per-100g, caches into `foods`, and serves locally thereafter.
"""

from dataclasses import dataclass
import logging

from fastapi import HTTPException, status
from fastapi.concurrency import run_in_threadpool
import httpx
from sqlalchemy.orm import Session
from tenacity import RetryError

from app.schemas.food_log import QUANTITY_MAX, FoodItemResult
from app.services import advice_agent, barcode_client, food_catalog_service
from app.utils.image_validation import decode_image

logger = logging.getLogger(__name__)

DEFAULT_SERVING_G = 100.0
TEXT_SEARCH_PAGE_SIZE = 10
MAX_AI_ITEMS = 10
FOOD_NAME_MAX = 255
UNIT_MAX = 50
EXTERNAL_DB_UNAVAILABLE = "The food database is not available right now. Please try again."


@dataclass(frozen=True)
class ParsedFood:
    """One food named by the AI (text parser or photo recognition)."""
    name: str
    quantity: float
    unit: str


def _valid_quantity(value: object) -> float:
    try:
        quantity = float(value)
    except (TypeError, ValueError):
        return DEFAULT_SERVING_G
    return quantity if 0 < quantity <= QUANTITY_MAX else DEFAULT_SERVING_G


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
        unit = str(raw.get("unit") or "g").strip().lower()[:UNIT_MAX] or "g"
        foods.append(ParsedFood(name=name, quantity=_valid_quantity(raw.get(quantity_key)), unit=unit))
    return foods


def _match_in_local_catalog(db: Session, foods: list[ParsedFood]) -> list[FoodItemResult]:
    """Match every AI-named food in the local verified catalog; unknown foods keep 0 nutrients."""
    results: list[FoodItemResult] = []
    for parsed in foods:
        matches = food_catalog_service.search_local_foods(db, parsed.name, limit=1)
        if matches:
            results.append(
                food_catalog_service.to_food_item_result(
                    matches[0], serving_size=parsed.quantity, serving_unit=parsed.unit
                )
            )
        else:
            results.append(
                FoodItemResult(
                    food_name=parsed.name,
                    is_verified=False,
                    serving_size=parsed.quantity,
                    serving_unit=parsed.unit,
                )
            )
    return results


def _search_local_results(db: Session, query: str) -> list[FoodItemResult]:
    matches = food_catalog_service.search_local_foods(db, query, limit=TEXT_SEARCH_PAGE_SIZE)
    return [food_catalog_service.to_food_item_result(food) for food in matches]


async def lookup_barcode(db: Session, barcode: str) -> FoodItemResult:
    cached = await run_in_threadpool(food_catalog_service.get_by_barcode, db, barcode)
    if cached is not None:
        return food_catalog_service.to_food_item_result(cached)

    external = await _from_external(barcode_client.fetch_barcode_food(barcode))
    if not external:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No food found for barcode: {barcode}",
        )
    saved = await run_in_threadpool(food_catalog_service.cache_barcode_food, db, barcode, external)
    return food_catalog_service.to_food_item_result(saved)


async def identify_image(db: Session, image_base64: str) -> list[FoodItemResult]:
    image = decode_image(image_base64)
    identified = await advice_agent.identify_foods_from_image(image_base64, image.mime_type)
    foods = _parsed_foods(identified, quantity_key="estimated_quantity")
    if not foods:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not identify food items in the image.",
        )
    return await run_in_threadpool(_match_in_local_catalog, db, foods)


async def search_text(db: Session, query: str, use_ai_parse: bool) -> list[FoodItemResult]:
    if not use_ai_parse:
        return await run_in_threadpool(_search_local_results, db, query)

    parsed = _parsed_foods(await advice_agent.parse_food_text(query), quantity_key="quantity")
    items = parsed or [ParsedFood(query[:FOOD_NAME_MAX], DEFAULT_SERVING_G, "g")]
    return await run_in_threadpool(_match_in_local_catalog, db, items)
