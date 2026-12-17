"""
Local food catalog service: fast search over verified MySQL/SQLite `foods` + `food_portions`,
local-first barcode lookup (including UPC-E and GTIN zero-padding), and barcode auto-caching.
"""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.food import Food, FoodPortion
from app.schemas.food_log import QUANTITY_MAX, FoodItemResult, FoodPortionOut
from app.services import food_search
from app.services.usda_client import expand_upce
from app.utils.food_cleaner import (
    MAX_CALORIES_PER_100G,
    build_search_text,
    detect_liquid_and_density,
    extract_clean_portions,
)

GRAMS_PER_OUNCE = 28.35


def search_local_foods(
    db: Session, query: str, limit: int = 10, offset: int = 0
) -> list[Food]:
    """Search the catalog; see `food_search` for how a query is read and ranked."""
    return food_search.search_foods(db, query, limit, offset)


def _barcode_variants(barcode: str) -> list[str]:
    clean = barcode.strip()
    stripped = clean.lstrip("0")
    candidates = {clean}
    if stripped:
        candidates.add(stripped)
        for width in (8, 12, 13, 14):
            if len(stripped) <= width:
                candidates.add(stripped.zfill(width))
    expanded = expand_upce(clean)
    if expanded:
        candidates.add(expanded)
        exp_stripped = expanded.lstrip("0")
        if exp_stripped:
            candidates.add(exp_stripped)
            candidates.add(exp_stripped.zfill(13))
    return [c for c in candidates if c]


def get_by_barcode(db: Session, barcode: str) -> Food | None:
    variants = _barcode_variants(barcode)
    if not variants:
        return None
    return (
        db.query(Food)
        .options(joinedload(Food.portions))
        .filter(Food.barcode.in_(variants))
        .first()
    )


def _clamp_nutrient(value: object, upper: float) -> float:
    try:
        num = round(float(value or 0.0), 2)
    except (TypeError, ValueError):
        return 0.0
    return num if 0.0 <= num <= upper else 0.0


def cache_barcode_food(db: Session, barcode: str, raw: dict) -> Food:
    """Clean an external barcode lookup result, normalize to per-100g, and save locally."""
    clean_code = barcode.strip()
    existing = get_by_barcode(db, clean_code)
    if existing is not None:
        return existing

    name = str(raw.get("food_name") or "Unknown").strip()[:255] or "Unknown"
    brand = (str(raw.get("brand_name")).strip()[:255] if raw.get("brand_name") else None) or None
    raw_unit = str(raw.get("serving_unit") or "g").strip().lower()

    is_liquid, density = detect_liquid_and_density(name, "", [])
    if raw_unit in ("ml", "l", "fl oz"):
        is_liquid = True

    default_unit = "ml" if is_liquid else "g"
    try:
        raw_serving = float(raw.get("serving_size") or 0)
    except (TypeError, ValueError):
        raw_serving = 0.0

    serving_size = (
        raw_serving
        if 0 < raw_serving <= QUANTITY_MAX and raw_unit in ("g", "ml")
        else (240.0 if is_liquid else 100.0)
    )
    portions = extract_clean_portions([], name, is_liquid, density)
    if 0 < raw_serving <= 5000 and raw_unit == "g" and all(p.unit_name != "serving" for p in portions):
        portions.append(type("P", (), {"unit_name": "serving", "gram_weight": round(raw_serving, 2)})())

    food = Food(
        fdc_id=int(raw["fdc_id"]) if raw.get("fdc_id") and not db.query(Food.id).filter_by(fdc_id=int(raw["fdc_id"])).first() else None,
        barcode=clean_code,
        name=name,
        search_text=build_search_text(name, brand=brand or ""),
        brand_name=brand,
        category="Branded",
        source="barcode_cached",
        is_verified=False,
        is_primary=False,
        is_liquid=is_liquid,
        default_unit=default_unit,
        default_serving_size=serving_size,
        density_g_per_ml=density,
        calories_per_100g=_clamp_nutrient(raw.get("calories"), MAX_CALORIES_PER_100G),
        protein_per_100g=_clamp_nutrient(raw.get("protein"), 100.0),
        carbs_per_100g=_clamp_nutrient(raw.get("carbs"), 100.0),
        fat_per_100g=_clamp_nutrient(raw.get("fat"), 100.0),
        fiber_per_100g=_clamp_nutrient(raw.get("fiber"), 100.0),
        sugar_per_100g=_clamp_nutrient(raw.get("sugar"), 100.0),
        sodium_per_100g=_clamp_nutrient(raw.get("sodium"), 50_000.0),
        portions=[FoodPortion(unit_name=p.unit_name, gram_weight=p.gram_weight) for p in portions],
    )
    db.add(food)
    try:
        db.commit()
        db.refresh(food)
        return food
    except IntegrityError:
        db.rollback()
        found = get_by_barcode(db, clean_code)
        if found is not None:
            return found
        raise


def _portions(food: Food) -> list[FoodPortionOut]:
    """The food's portions. Some USDA records call a whole package "oz": an ounce is an ounce."""
    return [
        FoodPortionOut(unit=portion.unit_name, gram_weight=portion.gram_weight)
        for portion in food.portions
        if portion.unit_name.lower() != "oz" or abs(portion.gram_weight - GRAMS_PER_OUNCE) < 1
    ]


def portion_from_similar(foods: list[Food], unit: str) -> FoodPortionOut | None:
    """The weight of a "slice" or "cup" that the first food lacks, from the next similar one
    (a slice of another cheese pizza). `foods` are search results, best first."""
    if any(portion.unit_name.lower() == unit for portion in foods[0].portions):
        return None
    for food in foods[1:]:
        for portion in food.portions:
            if portion.unit_name.lower() == unit:
                return FoodPortionOut(unit=portion.unit_name, gram_weight=portion.gram_weight)
    return None


def resolve_portion_unit(food: Food, requested_unit: str) -> str:
    """Map generic AI units (e.g. 'egg') to the food's exact verified portion name ('large egg')."""
    low = requested_unit.strip().lower()
    known = {p.unit_name.lower(): p.unit_name for p in food.portions}
    if low in known:
        return known[low]
    if low in ("egg", "eggs") and "large egg" in known:
        return known["large egg"]
    if low == "l" and "l" in known:
        return known["l"]
    return low or food.default_unit


def to_food_item_result(
    food: Food, serving_size: float | None = None, serving_unit: str | None = None
) -> FoodItemResult:
    unit = resolve_portion_unit(food, serving_unit) if serving_unit else food.default_unit
    size = serving_size if serving_size and 0 < serving_size <= QUANTITY_MAX else food.default_serving_size
    return FoodItemResult(
        fdc_id=food.fdc_id,
        food_id=food.id,
        food_name=food.name,
        food_name_ar=food.name_ar,
        brand_name=food.brand_name,
        is_verified=food.is_verified,
        is_liquid=food.is_liquid,
        serving_size=size,
        serving_unit=unit,
        portions=_portions(food),
        calories=food.calories_per_100g,
        protein=food.protein_per_100g,
        carbs=food.carbs_per_100g,
        fat=food.fat_per_100g,
        fiber=food.fiber_per_100g,
        sugar=food.sugar_per_100g,
        sodium=food.sodium_per_100g,
    )
