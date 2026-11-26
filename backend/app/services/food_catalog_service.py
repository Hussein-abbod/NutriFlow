"""
Local food catalog service: fast search over verified MySQL/SQLite `foods` + `food_portions`,
local-first barcode lookup (including UPC-E and GTIN zero-padding), and barcode auto-caching.
"""

import re
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.food import Food, FoodPortion
from app.schemas.food_log import QUANTITY_MAX, FoodItemResult, FoodPortionOut
from app.services.usda_client import expand_upce
from app.utils.food_cleaner import (
    MAX_CALORIES_PER_100G,
    build_search_text,
    detect_liquid_and_density,
    extract_clean_portions,
)

_STOP_WORDS = frozenset({"and", "with", "the", "for", "from", "prepared", "commercially", "only"})
_COOKED_DEFAULT_GRAINS = ("rice", "pasta", "spaghetti", "noodle", "macaroni", "lentil", "quinoa")

_QUERY_ALIASES: dict[str, str] = {
    "toast": "bread white toasted",
    "eggs": "egg",
    "whites": "egg white",
    "egg whites": "egg white",
    "white rice": "rice white cooked",
    "brown rice": "rice brown cooked",
    "oatmeal": "oats",
    "skim milk": "milk nonfat",
}


def _stem(word: str) -> str:
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 4 and word.endswith("es") and not word.endswith(("ches", "shes", "sses")):
        return word[:-1]
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def _tokenize(query: str) -> list[str]:
    low = query.lower().strip()
    mapped = _QUERY_ALIASES.get(low, low)
    words = re.findall(r"[a-z0-9%]+", mapped)
    tokens = [_stem(w) for w in words if w not in _STOP_WORDS and len(w) >= 2]
    return tokens or [_stem(w) for w in words if w]


def _score_food(food: Food, raw_query: str, tokens: list[str]) -> int:
    name_low = food.name.lower()
    q_low = raw_query.lower().strip()
    q_stem = _stem(q_low)
    q_first_stem = _stem(q_low.split(",")[0].strip())
    first_seg = name_low.split(",")[0].strip()
    first_seg_stem = _stem(first_seg)

    score = 0
    if name_low == q_low or name_low == q_stem:
        score += 1200
    elif first_seg == q_low or first_seg_stem == q_stem:
        score += 850
    elif name_low.startswith(q_low + ",") or name_low.startswith(q_low + " ") or name_low.startswith(q_stem + ","):
        score += 750
    elif first_seg_stem == q_first_stem:
        # "banana, raw" -> "Bananas, raw": the same food, described the USDA way.
        score += 700
    elif first_seg.startswith(q_stem):
        score += 550
    elif q_stem and (inside := re.search(r"\b" + re.escape(q_stem), name_low)):
        score += max(150, 400 - inside.start() * 4)

    # Whole words only: "apple" must not count as a match inside "pineapple".
    matched = sum(1 for tok in tokens if re.search(r"\b" + re.escape(tok), food.search_text))
    score += matched * 140

    if food.is_primary:
        score += 350
    if food.is_verified:
        score += 120

    wants_raw_or_dry = any(w in q_low for w in ("raw", "dry", "uncooked", "dried", "powder"))
    if not wants_raw_or_dry:
        if "egg" in q_low or any(grain in q_low for grain in _COOKED_DEFAULT_GRAINS):
            if "cooked" in name_low:
                score += 260
            elif "raw" in name_low or "dry" in name_low or "uncooked" in name_low:
                score -= 220
        for bad in ("dried", "powder", "dehydrated", "imitation", "substitute", "pickled", "canned"):
            if bad in name_low:
                score -= 260
                break
        for good in ("cooked", "boiled", "roasted", "toasted", "raw", "whole", "fresh"):
            if good in name_low:
                score += 60
                break

    score -= min(len(food.name), 120)
    return score


def search_local_foods(db: Session, query: str, limit: int = 10) -> list[Food]:
    """Search `foods` by normalized tokens and rank verified everyday staples first."""
    tokens = _tokenize(query)
    if not tokens:
        return []

    base = (
        db.query(Food)
        .options(joinedload(Food.portions))
        .order_by(Food.is_primary.desc(), Food.is_verified.desc(), Food.id.asc())
    )
    strict_q = base
    for tok in tokens[:5]:
        strict_q = strict_q.filter(Food.search_text.contains(tok))
    candidates = strict_q.limit(250).all()

    if len(candidates) < limit and len(tokens) > 1:
        seen_ids = {f.id for f in candidates}
        primary_tok = tokens[0]
        broader = (
            base.filter(
                or_(Food.search_text.contains(primary_tok), Food.search_text.contains(tokens[-1]))
            )
            .limit(250)
            .all()
        )
        for item in broader:
            if item.id not in seen_ids:
                candidates.append(item)
                seen_ids.add(item.id)

    candidates.sort(
        key=lambda f: (1 if f.is_verified else 0, _score_food(f, query, tokens)),
        reverse=True,
    )
    deduped: list[Food] = []
    seen_labels: set[tuple[str, str]] = set()
    for item in candidates:
        label_key = (item.name.lower(), (item.brand_name or "").lower())
        if label_key in seen_labels:
            continue
        seen_labels.add(label_key)
        deduped.append(item)
        if len(deduped) >= limit:
            break
    return deduped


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
        brand_name=food.brand_name,
        is_verified=food.is_verified,
        is_liquid=food.is_liquid,
        serving_size=size,
        serving_unit=unit,
        portions=[FoodPortionOut(unit=p.unit_name, gram_weight=p.gram_weight) for p in food.portions],
        calories=food.calories_per_100g,
        protein=food.protein_per_100g,
        carbs=food.carbs_per_100g,
        fat=food.fat_per_100g,
        fiber=food.fiber_per_100g,
        sugar=food.sugar_per_100g,
        sodium=food.sodium_per_100g,
    )
