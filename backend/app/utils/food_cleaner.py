"""
Cleaning, validation, liquid-density detection, and portion normalization for USDA
Foundation / SR Legacy records, cached barcode products, and custom CSV foods.

Every accepted item is strictly normalized to nutrients per 100 grams.
"""

from dataclasses import dataclass, field
import re

MAX_CALORIES_PER_100G = 900.0
MAX_MACRO_SUM_PER_100G = 105.0
MAX_SODIUM_MG_PER_100G = 50_000.0

NUTRIENT_IDS: dict[str, tuple[int, ...]] = {
    # Foundation Foods give two energy values: with the factors of the food itself (2048), as in
    # SR Legacy, or with the general 4-4-9 (2047), up to 28% more for nuts, fruit and vegetables.
    "calories": (1008, 2048, 2047),
    "protein": (1003,),
    "fat": (1004,),
    "carbs": (1005,),
    "fiber": (1079,),
    "sugar": (2000, 1063),
    "sodium": (1093,),
}

_ZERO_CALORIE_OK = ("water", "tea", "coffee", "salt", "club soda", "sparkling", "diet", "zero")
_EXCLUDED_CATEGORIES = ("babyfood",)
_EXCLUDED_PREFIXES = ("babyfood", "usda commodity", "formulated bar", "industrial")
_INDUSTRIAL_POWDERS = (
    "egg, whole, dried",
    "egg, white, dried",
    "egg, yolk, dried",
    "eggs, dried",
    "frozen, pasteurized",
    "frozen, salted",
    "frozen, sugared",
    "beef, cured, dried",
    "freeze-dried",
    "dehydrated",
)
_PANTRY_POWDER_OK = ("cocoa", "milk, dry", "whey", "protein powder", "garlic powder", "onion powder", "spice")

_SOLID_KEYWORDS = (
    "powder", "dried", "dry", "cheese", "butter", "yogurt", "ice cream", "pudding",
    "solid", "shortening", "lard", "margarine", "leaves", "beans", "grounds", "bar",
    "cake", "bread", "cookie", "cracker", "chips", "paste", "seed", "nut", "mayonnaise",
    "canned", "drained",
)
# Whole words: "watermelon" and "chocolate" are not drinks. What a food is made or packed with
# does not count: "ham, water added", "tuna, canned in water", "waffle, made with milk".
_LIQUID_WORDS = re.compile(
    r"\b(?:milk|soymilk|juice|water|coffee, brewed|tea, brewed|soda|cola|drink|beverage|broth|bouillon"
    r"|smoothie|kefir|lemonade|nectar)s?\b"
)
_ADDED_LIQUID = re.compile(
    r"\b(?:with|in|from)\b.*|\([^)]*\b(?:water|milk|juice)\b[^)]*\)"
    r"|\b(?:water|juices?) (?:added|pack)\b|\bnatural juices?\b"
)
_VOLUME_ML: dict[str, float] = {
    "ml": 1.0, "milliliter": 1.0, "l": 1000.0, "liter": 1000.0, "litre": 1000.0,
    "fl oz": 29.5735, "fluid ounce": 29.5735, "cup": 240.0,
    "tbsp": 15.0, "tablespoon": 15.0, "tsp": 5.0, "teaspoon": 5.0,
}

# A cup of these weighs much more or less than a cup of the food as people serve it.
_OTHER_FORM = re.compile(
    r"\b(?:pureed?|mashed|melted|yields?|dry|crushed|ground|thin|thick|thawed|unpopped|whipped|\d+ oz)\b",
    re.IGNORECASE,
)

_PRIMARY_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(pat)
    for pat in (
        r"^egg, whole, (raw, fresh|raw|cooked, (hard-boiled|fried|scrambled|poached|omelet))$",
        r"^eggs, grade a, large, egg whole$",
        r"^egg, white, raw, fresh$",
        r"^chicken breast, (meat only, )?cooked, (roasted|grilled)",
        r"^rice, (white|brown), long-grain, (regular, )?(enriched, |unenriched, )?cooked( without salt)?$",
        r"^milk, (whole|reduced fat|lowfat|nonfat)",
        r"^(bananas|apples|oranges|strawberries|blueberries|avocados), raw",
        r"^bread, (white|whole-wheat), commercially prepared(, toasted)?$",
        r"^oats, (regular and quick|rolled)",
        r"^olive oil$",
        r"^butter, (with salt|without salt)$",
        r"^beef, ground, (80%|85%|90%) lean meat / .* cooked",
        r"^salmon, atlantic, .*, cooked",
        r"^potatoes, boiled, cooked",
        r"^broccoli, cooked, boiled",
        r"^yogurt, (plain|greek, plain)",
        r"^cheese, cheddar$",
        r"^orange juice, raw$",
        r"^water, tap",
    )
)


@dataclass(frozen=True)
class CleanedPortion:
    unit_name: str
    gram_weight: float


@dataclass
class CleanedFood:
    name: str
    search_text: str
    source: str
    calories_per_100g: float
    protein_per_100g: float
    carbs_per_100g: float
    fat_per_100g: float
    fiber_per_100g: float = 0.0
    sugar_per_100g: float = 0.0
    sodium_per_100g: float = 0.0
    fdc_id: int | None = None
    barcode: str | None = None
    brand_name: str | None = None
    category: str | None = None
    is_verified: bool = True
    is_primary: bool = False
    is_liquid: bool = False
    default_unit: str = "g"
    default_serving_size: float = 100.0
    density_g_per_ml: float = 1.0
    portions: list[CleanedPortion] = field(default_factory=list)


def _extract_usda_nutrients(food_nutrients: list[dict]) -> dict[str, float] | None:
    """
    Nutrients per 100 g, or None when the calories are neither given nor computable: some
    Foundation records leave out carbs and fat, and counting those as 0 g would make
    mayonnaise a 5 kcal food.
    """
    found: dict[tuple[str, int], float] = {}
    for entry in food_nutrients:
        nutrient_obj = entry.get("nutrient") or {}
        nid = entry.get("nutrientId") or nutrient_obj.get("id")
        unit_name = str(entry.get("unitName") or nutrient_obj.get("unitName") or "kcal").lower()
        if nid in NUTRIENT_IDS["calories"] and unit_name == "kj":
            continue
        raw_amount = entry.get("amount") if entry.get("amount") is not None else entry.get("value")
        if raw_amount is None:
            continue
        try:
            amount = round(float(raw_amount), 2)
        except (TypeError, ValueError):
            continue
        for key, ids in NUTRIENT_IDS.items():
            if nid in ids and amount >= 0:
                found[key, nid] = amount

    values: dict[str, float] = {}
    for key, ids in NUTRIENT_IDS.items():
        amounts = [found[key, nid] for nid in ids if (key, nid) in found]
        if amounts:
            values[key] = next((amount for amount in amounts if amount > 0), 0.0)

    known_macros = sum(key in values for key in ("protein", "carbs", "fat"))
    if "calories" not in values and 0 < known_macros < 3:
        return None
    protein = values.get("protein", 0.0)
    carbs = values.get("carbs", 0.0)
    fat = values.get("fat", 0.0)
    if values.get("calories", 0.0) == 0.0 and (protein > 0 or carbs > 0 or fat > 0):
        values["calories"] = round(protein * 4.0 + carbs * 4.0 + fat * 9.0, 2)
    return {key: values.get(key, 0.0) for key in NUTRIENT_IDS}


def _nutrients_are_valid(nutrients: dict[str, float], text_lower: str) -> bool:
    cal = nutrients["calories"]
    macro_sum = nutrients["protein"] + nutrients["carbs"] + nutrients["fat"]
    if cal < 0 or cal > MAX_CALORIES_PER_100G:
        return False
    if any(nutrients[k] < 0 for k in NUTRIENT_IDS):
        return False
    if macro_sum > MAX_MACRO_SUM_PER_100G or nutrients["sodium"] > MAX_SODIUM_MG_PER_100G:
        return False
    if cal == 0 and macro_sum == 0 and not any(ok in text_lower for ok in _ZERO_CALORIE_OK):
        return False
    return True


def should_exclude_usda_food(description: str, category: str) -> bool:
    desc = description.lower().strip()
    cat = category.lower().strip()
    if not desc or any(c in cat for c in _EXCLUDED_CATEGORIES):
        return True
    if any(desc.startswith(p) for p in _EXCLUDED_PREFIXES):
        return True
    if any(bad in desc for bad in _INDUSTRIAL_POWDERS) and not any(ok in desc for ok in _PANTRY_POWDER_OK):
        return True
    return False


def clean_food_name(raw_description: str) -> str:
    name = re.sub(r"\s+", " ", raw_description).strip()
    replacements = (
        (r"^Chicken,\s*broilers or fryers,\s*breast,\s*meat only,\s*", "Chicken breast, "),
        (r"^Chicken,\s*broilers or fryers,\s*breast,\s*", "Chicken breast, "),
        (r"^Chicken,\s*broilers or fryers,\s*", "Chicken, "),
        (r"^Rice,\s*white,\s*long-grain,\s*regular,\s*enriched,\s*cooked$", "Rice, white, long-grain, cooked"),
        (r"^Beverages,\s*", ""),
        (r"^Oil,\s*olive,\s*salad or cooking$", "Olive oil"),
        (r"^Oil,\s*([a-zA-Z -]+?)(?:,\s*salad or cooking)?$", r"\1 oil"),
        (r"^Sugars,\s*granulated$", "Sugar, granulated"),
    )
    for pattern, repl in replacements:
        updated = re.sub(pattern, repl, name, flags=re.IGNORECASE)
        if updated != name:
            name = updated[0].upper() + updated[1:] if updated else name
            break
    return name[:255]


def _normalise_portion_label(raw_unit: str, modifier: str, desc: str, food_lower: str) -> str | None:
    combined = " ".join(part for part in (raw_unit, desc, modifier) if part and part.lower() != "undetermined")
    low = re.sub(r"\(.*?\)", "", combined.lower()).strip(" ,.-")
    low = re.sub(r"^1\s+", "", low).strip()
    if not low or any(skip in low for skip in ("racc", "quantity not specified", "undetermined")):
        return None
    low = re.sub(r"^serving (?:1 )?(?=[a-z])", "", low)  # "serving 1 cup" is a cup
    if low.startswith("serving "):  # but not "serving 1/4 cup" or "serving 4 pieces"
        return "serving"
    for vol in ("fl oz", "tbsp", "tablespoon", "tsp", "teaspoon", "cup", "ml", "liter", "litre"):
        if re.search(rf"\b{re.escape(vol)}\b", low):
            return {"tablespoon": "tbsp", "teaspoon": "tsp", "litre": "L", "liter": "L"}.get(vol, vol)
    if "egg" in food_lower:
        for sz in ("jumbo", "extra large", "large", "medium", "small"):
            if sz in low:
                return f"{sz} egg"
        if "egg whole" in low or low == "egg":
            return "large egg"
    for common in ("slice", "piece", "breast", "fillet", "strip", "patty", "link", "wedge", "spear", "oz", "ounce"):
        if re.search(rf"\b{common}s?\b", low):
            return "oz" if common == "ounce" else common
    for size_word in ("small", "medium", "large"):
        if re.search(rf"\b{size_word}\b", low):
            return size_word
    if "nlea serving" in low or low == "serving":
        return "serving"
    return low[:50] if len(low) <= 24 else None


def detect_liquid_and_density(raw_desc: str, category: str, raw_portions: list[dict]) -> tuple[bool, float]:
    desc = raw_desc.lower()
    cat = category.lower()
    if any(solid in desc for solid in _SOLID_KEYWORDS):
        return False, 1.0

    is_oil = ("fats and oils" in cat and "oil" in desc) or desc.endswith(" oil")
    is_drink = (
        "beverages" in cat
        or ("fruit juices" in cat and "juice" in desc)
        or bool(_LIQUID_WORDS.search(_ADDED_LIQUID.sub("", desc)))
    )
    if not (is_oil or is_drink):
        return False, 1.0

    default_density = 0.915 if is_oil else 1.0
    for portion in raw_portions:
        gw = portion.get("gramWeight")
        amount = portion.get("amount") or 1.0
        unit_text = " ".join(
            str(portion.get(k) or "") for k in ("portionDescription", "modifier")
        ) + " " + str((portion.get("measureUnit") or {}).get("name") or "")
        unit_low = unit_text.lower()
        if not gw or gw <= 0 or amount <= 0:
            continue
        for vol_unit, ml_per_unit in _VOLUME_ML.items():
            if re.search(rf"\b{re.escape(vol_unit)}\b", unit_low):
                density = float(gw) / (float(amount) * ml_per_unit)
                if 0.80 <= density <= 1.30:
                    return True, round(density, 4)
    return True, default_density


def _portion_order(portion: dict) -> tuple[bool, int]:
    """The usual form of the food first, then USDA's own order: of "cup, pureed", "cup, halves"
    and "cup, whole" strawberries only the first one is kept as a cup."""
    label = f"{portion.get('modifier') or ''} {portion.get('portionDescription') or ''}"
    return bool(_OTHER_FORM.search(re.sub(r"\(.*?\)", "", label))), int(portion.get("sequenceNumber") or 0)


def extract_clean_portions(
    raw_portions: list[dict], food_name: str, is_liquid: bool, density: float
) -> list[CleanedPortion]:
    seen: dict[str, float] = {}
    food_low = food_name.lower()

    if is_liquid:
        seen["ml"] = round(density, 4)
        seen["L"] = round(density * 1000.0, 2)
        seen["cup"] = round(density * 240.0, 1)
        seen["fl oz"] = round(density * 29.5735, 2)
        seen["tbsp"] = round(density * 15.0, 2)
        seen["tsp"] = round(density * 5.0, 2)

    for portion in sorted(raw_portions, key=_portion_order):
        gw = portion.get("gramWeight")
        amount = portion.get("amount") or 1.0
        try:
            unit_grams = round(float(gw) / float(amount if float(amount) > 0 else 1.0), 2)
        except (TypeError, ValueError, ZeroDivisionError):
            continue
        if unit_grams <= 0 or unit_grams > 5000:
            continue
        measure_name = str((portion.get("measureUnit") or {}).get("name") or "")
        label = _normalise_portion_label(
            measure_name,
            str(portion.get("modifier") or ""),
            str(portion.get("portionDescription") or ""),
            food_low,
        )
        if label and label.lower() not in ("g", "gram", "grams") and label not in seen:
            seen[label] = unit_grams

    return [CleanedPortion(unit_name=u, gram_weight=w) for u, w in seen.items()]


def build_search_text(name: str, raw_desc: str = "", aliases: str = "", brand: str = "") -> str:
    tokens = f"{name} {raw_desc} {aliases} {brand}".lower()
    tokens = re.sub(r"[^a-z0-9%.\s-]", " ", tokens)
    return re.sub(r"\s+", " ", tokens).strip()[:512]


def clean_usda_food(raw: dict, source: str) -> CleanedFood | None:
    raw_desc = str(raw.get("description") or "").strip()
    cat_obj = raw.get("foodCategory")
    category = str(cat_obj.get("description") if isinstance(cat_obj, dict) else (cat_obj or "")).strip()[:100]
    if should_exclude_usda_food(raw_desc, category):
        return None

    nutrients = _extract_usda_nutrients(raw.get("foodNutrients") or [])
    name = clean_food_name(raw_desc)
    if nutrients is None or not _nutrients_are_valid(nutrients, f"{name} {raw_desc}".lower()):
        return None

    raw_portions = raw.get("foodPortions") or []
    is_liquid, density = detect_liquid_and_density(raw_desc, category, raw_portions)
    is_oil = is_liquid and "oil" in name.lower()
    portions = extract_clean_portions(raw_portions, name, is_liquid, density)
    check_names = (name.lower(), raw_desc.lower())
    is_primary = any(pat.search(candidate) for pat in _PRIMARY_PATTERNS for candidate in check_names)

    return CleanedFood(
        fdc_id=int(raw["fdcId"]) if raw.get("fdcId") else None,
        name=name,
        search_text=build_search_text(name, raw_desc),
        category=category or None,
        source=source,
        is_verified=True,
        is_primary=is_primary,
        is_liquid=is_liquid,
        default_unit="ml" if is_liquid else "g",
        default_serving_size=15.0 if is_oil else (240.0 if is_liquid else 100.0),
        density_g_per_ml=density,
        calories_per_100g=nutrients["calories"],
        protein_per_100g=nutrients["protein"],
        carbs_per_100g=nutrients["carbs"],
        fat_per_100g=nutrients["fat"],
        fiber_per_100g=nutrients["fiber"],
        sugar_per_100g=nutrients["sugar"],
        sodium_per_100g=nutrients["sodium"],
        portions=portions,
    )
