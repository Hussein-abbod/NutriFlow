"""
Backend for the Playwright E2E tests: the real app and the real database (DATABASE_URL from
.env), with canonical verified E2E foods ensured in the local `foods` table and Groq, OpenRouter
and external barcode APIs replaced by deterministic offline fakes.

    venv/Scripts/python -m uvicorn tests.e2e_server:app --port 8001

frontend/playwright.config.ts starts it together with a Vite dev server on port 5174
(`--mode e2e`, see frontend/.env.e2e). Never use this module for anything but E2E tests.
"""

import os

# The E2E web app runs on its own port so it never reuses a developer's dev servers.
os.environ["CORS_ORIGINS"] = "http://localhost:5174"

from app.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.services import (  # noqa: E402
    advice_agent,
    barcode_client,
    coach_agent,
    food_report_parser,
    usda_client,
)
from app.services.food_report_parser import FoodReport, ReportedFood  # noqa: E402
from app.utils.food_cleaner import CleanedFood, CleanedPortion, build_search_text  # noqa: E402
from scripts.seed_foods import upsert_foods  # noqa: E402

E2E_CATALOG = [
    CleanedFood(
        fdc_id=169757,
        name="Rice, white, long-grain, cooked",
        search_text=build_search_text("Rice, white, long-grain, cooked"),
        category="Cereal Grains and Pasta",
        source="usda_sr_legacy",
        is_verified=True,
        is_primary=True,
        calories_per_100g=130.0,
        protein_per_100g=2.7,
        carbs_per_100g=28.2,
        fat_per_100g=0.3,
        fiber_per_100g=0.4,
        sugar_per_100g=0.1,
        sodium_per_100g=1.0,
        portions=[CleanedPortion(unit_name="cup", gram_weight=158.0)],
    ),
    CleanedFood(
        fdc_id=171477,
        name="Chicken breast, cooked, roasted",
        search_text=build_search_text("Chicken breast, cooked, roasted"),
        category="Poultry Products",
        source="usda_sr_legacy",
        is_verified=True,
        is_primary=True,
        calories_per_100g=165.0,
        protein_per_100g=31.0,
        carbs_per_100g=0.0,
        fat_per_100g=3.6,
        sodium_per_100g=74.0,
    ),
    CleanedFood(
        fdc_id=173424,
        name="Egg, whole, cooked, hard-boiled",
        search_text=build_search_text("Egg, whole, cooked, hard-boiled"),
        category="Dairy and Egg Products",
        source="usda_sr_legacy",
        is_verified=True,
        is_primary=True,
        calories_per_100g=155.0,
        protein_per_100g=12.6,
        carbs_per_100g=1.1,
        fat_per_100g=10.6,
        sugar_per_100g=1.1,
        sodium_per_100g=124.0,
        portions=[CleanedPortion(unit_name="large egg", gram_weight=50.0)],
    ),
]

FAKE_BARCODES = {
    "012345678905": {
        "fdc_id": None,
        "food_name": "Grilled Chicken Strips",
        "brand_name": "E2E Foods",
        "serving_size": 85.0,
        "serving_unit": "g",
        "calories": 165.0,
        "protein": 31.0,
        "carbs": 0.0,
        "fat": 3.6,
        "fiber": 0.0,
        "sugar": 0.0,
        "sodium": 74.0,
    },
}

with SessionLocal() as _db:
    upsert_foods(_db, E2E_CATALOG)


async def fake_search_by_barcode(upc: str) -> dict | None:
    return FAKE_BARCODES.get(upc)


async def fake_openfoodfacts(upc: str) -> dict | None:
    return None


async def fake_parse_food_text(text: str) -> list[dict]:
    return [{"food_name": part.strip(), "quantity": 100.0, "unit": "g"} for part in text.split(" and ")]


async def fake_identify_foods_from_image(image_base64: str, mime_type: str = "image/jpeg") -> list[dict]:
    return [{"food_name": "chicken breast", "estimated_quantity": 150, "unit": "g"}]


def fake_meal_advice(**kwargs) -> str:
    return (
        f"Solid {kwargs['meal_type']}: {round(kwargs['calories'])} kcal. "
        f"You have {round(kwargs['remaining_calories'])} kcal left today."
    )


async def fake_coach_reply(user_context: str, history, message: str, language: str = "en") -> str:
    if message.startswith("The user wants to discuss this meal advice"):
        return "Happy to talk about this meal. What would you like to know?"
    return f"Coach says: try more vegetables with \"{message[:60]}\"."


async def fake_parse_food_report(message: str, max_items: int) -> FoodReport | None:
    """'I ate ...' always reports 2 eggs and a cup of rice (the meal comes from the hour)."""
    if not message.lower().startswith("i ate"):
        return None
    return FoodReport(
        meal=None,
        foods=[
            # Exact catalog names: the dev database also holds the full USDA catalog.
            ReportedFood("Egg, whole, cooked, hard-boiled", 2, "egg"),
            ReportedFood("Rice, white, long-grain, cooked", 1, "cup"),
        ],
    )


usda_client.search_by_barcode = fake_search_by_barcode
barcode_client.search_openfoodfacts = fake_openfoodfacts
advice_agent.parse_food_text = fake_parse_food_text
advice_agent.identify_foods_from_image = fake_identify_foods_from_image
advice_agent.generate_meal_advice = fake_meal_advice
coach_agent.generate_reply = fake_coach_reply
food_report_parser.parse_food_report = fake_parse_food_report

__all__ = ["app"]
