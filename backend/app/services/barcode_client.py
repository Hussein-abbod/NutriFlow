"""
External barcode fallback client used ONLY when a scanned barcode is not yet in the
local `foods` table. Checks USDA Branded first, then OpenFoodFacts for global products.
"""

import re
import httpx

from app.services import usda_client

OPENFOODFACTS_URL = "https://world.openfoodfacts.org/api/v2/product/{barcode}.json"


def _parse_serving_grams_or_ml(raw_serving: str | None) -> tuple[float | None, str]:
    if not raw_serving:
        return None, "g"
    match = re.search(r"(\d+(?:\.\d+)?)\s*(g|ml)\b", raw_serving.lower())
    if not match:
        return None, "g"
    return float(match.group(1)), match.group(2)


async def search_openfoodfacts(barcode: str) -> dict | None:
    """Fallback lookup in OpenFoodFacts (nutrients per 100 g / 100 ml)."""
    async with httpx.AsyncClient(timeout=8.0) as client:
        resp = await client.get(
            OPENFOODFACTS_URL.format(barcode=barcode),
            headers={"User-Agent": "NutriFlow/1.0"},
        )
        if resp.status_code == 404:
            return None
        resp.raise_for_status()
        payload = resp.json()

    if payload.get("status") != 1 or not payload.get("product"):
        return None

    product = payload["product"]
    nutr = product.get("nutriments") or {}
    name = (
        product.get("product_name_en")
        or product.get("product_name")
        or ""
    ).strip()
    if not name:
        return None

    kcal = nutr.get("energy-kcal_100g")
    if kcal is None and nutr.get("energy_100g") is not None:
        kcal = round(float(nutr["energy_100g"]) / 4.184, 2)

    sodium_g = nutr.get("sodium_100g")
    if sodium_g is None and nutr.get("salt_100g") is not None:
        sodium_g = float(nutr["salt_100g"]) / 2.5
    sodium_mg = round(float(sodium_g or 0) * 1000.0, 2)

    serving_size, serving_unit = _parse_serving_grams_or_ml(product.get("serving_size"))
    return {
        "fdc_id": None,
        "food_name": name,
        "brand_name": (product.get("brands") or "").split(",")[0].strip() or None,
        "serving_size": serving_size or 100.0,
        "serving_unit": serving_unit,
        "calories": round(float(kcal or 0), 2),
        "protein": round(float(nutr.get("proteins_100g") or 0), 2),
        "carbs": round(float(nutr.get("carbohydrates_100g") or 0), 2),
        "fat": round(float(nutr.get("fat_100g") or 0), 2),
        "fiber": round(float(nutr.get("fiber_100g") or 0), 2),
        "sugar": round(float(nutr.get("sugars_100g") or 0), 2),
        "sodium": sodium_mg,
    }


async def fetch_barcode_food(barcode: str) -> dict | None:
    """Look up an uncached barcode in USDA Branded first, then OpenFoodFacts."""
    food = await usda_client.search_by_barcode(barcode)
    if food is not None:
        return food
    return await search_openfoodfacts(barcode)
