"""Tests for USDA food cleaning, drink/liquid density, ranking, custom CSV, barcode fallback, and AI Coach grounding."""

import asyncio
from pathlib import Path

import httpx
import pytest

from app.models.food import Food
from app.models.user import User
from app.services import barcode_client, coach_agent, food_catalog_service, usda_client
from app.utils.food_cleaner import clean_usda_food
from scripts.seed_foods import (
    load_custom_csv,
    merge_and_deduplicate,
    remove_dropped_foods,
    upsert_foods,
)

REAL_OPENFOODFACTS = barcode_client.search_openfoodfacts


def _usda_entry(
    desc: str,
    category: str = "Dairy and Egg Products",
    nutrients: list[dict] | None = None,
    portions: list[dict] | None = None,
    fdc_id: int = 100,
) -> dict:
    return {
        "fdcId": fdc_id,
        "description": desc,
        "foodCategory": {"description": category},
        "foodNutrients": nutrients
        if nutrients is not None
        else [
            {"nutrient": {"id": 1008, "unitName": "kcal"}, "amount": 155},
            {"nutrient": {"id": 1003, "unitName": "g"}, "amount": 12.6},
            {"nutrient": {"id": 1004, "unitName": "g"}, "amount": 10.6},
            {"nutrient": {"id": 1005, "unitName": "g"}, "amount": 1.1},
        ],
        "foodPortions": portions or [],
    }


def test_cleaner_filters_industrial_powders_babyfood_and_bad_calories():
    assert clean_usda_food(_usda_entry("Babyfood, cereal, rice", "Babyfood"), "usda_sr_legacy") is None
    assert clean_usda_food(_usda_entry("Egg, whole, dried, powder"), "usda_sr_legacy") is None
    assert (
        clean_usda_food(
            _usda_entry(
                "Corrupt oil",
                "Fats and Oils",
                nutrients=[{"nutrient": {"id": 1008, "unitName": "kcal"}, "amount": 1200}],
            ),
            "usda_sr_legacy",
        )
        is None
    )
    assert clean_usda_food(_usda_entry("Mystery empty entry", "Snacks", nutrients=[]), "usda_sr_legacy") is None

    # Water with 0 kcal is valid and marked as liquid
    water = clean_usda_food(
        _usda_entry(
            "Beverages, water, tap, drinking",
            "Beverages",
            nutrients=[{"nutrient": {"id": 1008, "unitName": "kcal"}, "amount": 0}],
        ),
        "usda_sr_legacy",
    )
    assert water is not None
    assert water.name == "Water, tap, drinking"
    assert water.is_liquid is True
    assert water.default_unit == "ml"


def test_a_food_without_calories_or_all_macros_is_left_out():
    """Real case: Foundation "Blackberries, raw" has protein but no energy, carbs or fat."""
    protein = {"nutrient": {"id": 1003, "unitName": "g"}, "amount": 1.53}
    carbs = {"nutrient": {"id": 1005, "unitName": "g"}, "amount": 9.6}
    fat = {"nutrient": {"id": 1004, "unitName": "g"}, "amount": 0.5}

    def cleaned(*nutrients):
        return clean_usda_food(_usda_entry("Blackberries, raw", "Fruits", list(nutrients)), "usda_foundation")

    assert cleaned(protein) is None
    assert cleaned(protein, carbs) is None
    assert cleaned(protein, carbs, fat).calories_per_100g == 49.02


def test_the_energy_made_for_the_food_is_used_before_the_general_one():
    """Real case: Foundation almonds have 626 kcal (general factors) and 584 (their own)."""
    general = {"nutrient": {"id": 2047, "unitName": "kcal"}, "amount": 626}
    specific = {"nutrient": {"id": 2048, "unitName": "kcal"}, "amount": 584}

    def calories(*nutrients):
        almonds = _usda_entry("Nuts, almonds, whole, raw", "Nut and Seed Products", list(nutrients))
        return clean_usda_food(almonds, "usda_foundation").calories_per_100g

    assert calories(general, specific) == calories(specific, general) == 584
    assert calories(general) == 626


@pytest.mark.parametrize(
    ("name", "is_liquid"),
    [
        ("Soymilk, original and vanilla, unfortified", True),
        ("Orange juice, raw", True),
        ("Watermelon, raw", False),
        ("Nectarines, raw", False),
        ("Candies, semisweet chocolate", False),
        ("Pork, cured, ham -- water added, whole, boneless, roasted", False),
        ("Cereals, farina, enriched, cooked with water, with salt", False),
    ],
)
def test_only_drinks_are_liquid(name, is_liquid):
    assert clean_usda_food(_usda_entry(name, "Other"), "usda_sr_legacy").is_liquid is is_liquid


def test_seeding_again_removes_foods_the_datasets_dropped(db_session):
    def berry(name, fdc_id):
        return clean_usda_food(_usda_entry(name, "Fruits", fdc_id=fdc_id), "usda_foundation")

    old, kept = berry("Oldberry, raw", 501), berry("Keptberry, raw", 502)
    upsert_foods(db_session, [old, kept])
    db_session.query(Food).filter(Food.fdc_id == 169757).update({"source": "custom"})

    remove_dropped_foods(db_session, [kept])

    remaining = {food.fdc_id for food in db_session.query(Food)}
    assert 501 not in remaining
    assert remaining == {502, 169757}  # foods from other sources stay


def test_cleaner_detects_liquids_computes_density_and_excludes_solid_dairy():
    milk = clean_usda_food(
        _usda_entry(
            "Milk, whole, 3.25% milkfat",
            "Dairy and Egg Products",
            nutrients=[
                {"nutrient": {"id": 1008, "unitName": "kcal"}, "amount": 61},
                {"nutrient": {"id": 1003, "unitName": "g"}, "amount": 3.2},
                {"nutrient": {"id": 1004, "unitName": "g"}, "amount": 3.3},
                {"nutrient": {"id": 1005, "unitName": "g"}, "amount": 4.8},
            ],
            portions=[{"amount": 1.0, "portionDescription": "1 cup", "gramWeight": 244.0}],
        ),
        "usda_foundation",
    )
    assert milk is not None
    assert milk.is_liquid is True
    assert milk.is_primary is True
    assert milk.default_unit == "ml"
    assert milk.default_serving_size == 240.0
    assert round(milk.density_g_per_ml, 3) == 1.017
    portion_map = {p.unit_name: p.gram_weight for p in milk.portions}
    assert portion_map["ml"] == milk.density_g_per_ml
    assert portion_map["L"] == round(milk.density_g_per_ml * 1000, 2)

    # Cheese in Dairy and Egg Products is solid, never liquid
    cheese = clean_usda_food(_usda_entry("Cheese, cheddar", "Dairy and Egg Products"), "usda_sr_legacy")
    assert cheese is not None
    assert cheese.is_liquid is False
    assert cheese.default_unit == "g"


def test_cleaner_atwater_fallback_and_merge_deduplication():
    foundation_egg = clean_usda_food(
        _usda_entry(
            "Egg, whole, cooked, hard-boiled",
            fdc_id=10,
            nutrients=[
                {"nutrient": {"id": 1008, "unitName": "kJ"}, "amount": 648},  # kJ ignored, Atwater used
                {"nutrient": {"id": 1003, "unitName": "g"}, "amount": 12.6},
                {"nutrient": {"id": 1004, "unitName": "g"}, "amount": 10.6},
                {"nutrient": {"id": 1005, "unitName": "g"}, "amount": 1.1},
            ],
            portions=[{"amount": 1.0, "modifier": "large", "gramWeight": 50.0}],
        ),
        "usda_foundation",
    )
    sr_egg = clean_usda_food(
        _usda_entry(
            "Egg, whole, cooked, hard-boiled",
            fdc_id=20,
            portions=[{"amount": 1.0, "modifier": "small", "gramWeight": 38.0}],
        ),
        "usda_sr_legacy",
    )
    assert foundation_egg is not None and sr_egg is not None
    assert foundation_egg.calories_per_100g == round(12.6 * 4 + 1.1 * 4 + 10.6 * 9, 2)

    merged = merge_and_deduplicate([foundation_egg], [sr_egg])
    assert len(merged) == 1
    assert merged[0].source == "usda_foundation"
    assert {p.unit_name for p in merged[0].portions} == {"large egg", "small egg"}


def test_ranking_prefers_verified_primary_staples_and_cooked_grains(db_session):
    db_session.add(
        Food(
            fdc_id=888888,
            name="Egg, pickled, commercial",
            search_text="egg pickled commercial dairy",
            source="usda_sr_legacy",
            is_verified=True,
            is_primary=False,
            calories_per_100g=180,
            protein_per_100g=13,
            carbs_per_100g=2,
            fat_per_100g=12,
        )
    )
    db_session.commit()

    egg_results = food_catalog_service.search_local_foods(db_session, "egg", limit=5)
    assert egg_results[0].is_primary is True
    assert egg_results[0].name in ("Egg, whole, raw", "Egg, whole, cooked, hard-boiled")
    names = [food.name for food in egg_results]
    assert "Egg, pickled, commercial" in names
    # Eggs are eaten cooked: the raw egg comes after every other egg.
    assert names[-1] == "Egg, whole, raw"

    rice_results = food_catalog_service.search_local_foods(db_session, "rice", limit=5)
    assert rice_results[0].name == "Rice, white, long-grain, cooked"


def _fruit(name: str, fdc_id: int, is_primary: bool = False) -> Food:
    return Food(
        fdc_id=fdc_id,
        name=name,
        search_text=name.lower().replace(",", ""),
        source="usda_sr_legacy",
        is_verified=True,
        is_primary=is_primary,
        calories_per_100g=50,
    )


def test_ranking_matches_whole_words_and_the_food_before_the_comma(db_session):
    """"banana, raw" is not "Pepper, banana, raw"; "apple" is not inside "pineapple"."""
    db_session.add_all(
        [
            _fruit("Pepper, banana, raw", 900001),
            _fruit("Bananas, raw", 900002, is_primary=True),
            _fruit("Pineapple, raw", 900003),
            _fruit("Apples, raw, with skin", 900004, is_primary=True),
        ]
    )
    db_session.commit()

    def best(query: str) -> str:
        return food_catalog_service.search_local_foods(db_session, query, limit=1)[0].name

    assert best("banana, raw") == "Bananas, raw"
    assert best("banana") == "Bananas, raw"
    assert best("apple, raw") == "Apples, raw, with skin"
    assert best("apple") == "Apples, raw, with skin"
    assert best("pineapple") == "Pineapple, raw"
    assert best("banana pepper") == "Pepper, banana, raw"


def test_verified_items_always_appear_above_unverified_items(db_session):
    db_session.add(
        Food(
            barcode="000111222333",
            name="Egg",
            brand_name="Unverified Brand",
            search_text="egg unverified brand",
            source="barcode_cached",
            is_verified=False,
            is_primary=False,
            calories_per_100g=150,
            protein_per_100g=12,
            carbs_per_100g=1,
            fat_per_100g=10,
        )
    )
    db_session.commit()

    results = food_catalog_service.search_local_foods(db_session, "egg", limit=10)
    verified_flags = [item.is_verified for item in results]
    assert verified_flags == sorted(verified_flags, reverse=True)
    assert results[0].is_verified is True
    assert results[-1].name == "Egg"
    assert results[-1].is_verified is False


def test_drink_search_returns_ml_default_and_liter_portion(client, auth_headers):
    response = client.post("/food-log/text", json={"query": "milk", "meal_type": "breakfast"}, headers=auth_headers)
    assert response.status_code == 200
    milk = response.json()[0]
    assert milk["food_name"] == "Milk, whole, 3.25% milkfat"
    assert milk["is_liquid"] is True
    assert milk["serving_unit"] == "ml"
    assert milk["serving_size"] == 240.0
    units = {p["unit"] for p in milk["portions"]}
    assert {"ml", "L", "cup"} <= units


def test_custom_csv_import_and_local_barcode_hit(client, auth_headers, db_session, monkeypatch):
    example_csv = Path(__file__).resolve().parent.parent / "data" / "custom_foods.example.csv"
    items = load_custom_csv(example_csv)
    assert len(items) == 2
    upsert_foods(db_session, items)

    async def never_call_external(upc):
        raise AssertionError("Should hit local custom barcode directly")

    monkeypatch.setattr(usda_client, "search_by_barcode", never_call_external)
    resp = client.post("/food-log/barcode", json={"barcode": "9550000000012"}, headers=auth_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["food_name"] == "Nasi Lemak (with egg & anchovies)"
    assert body["is_verified"] is True
    assert body["serving_size"] == 280.0


def test_openfoodfacts_fallback_parses_100g_nutrients(monkeypatch):
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "status": 1,
                "product": {
                    "product_name": "Oat Drink Barista",
                    "brands": "Oatly, Sweden",
                    "serving_size": "1 glass (250 ml)",
                    "nutriments": {
                        "energy-kcal_100g": 61,
                        "proteins_100g": 1.1,
                        "carbohydrates_100g": 6.8,
                        "fat_100g": 3.0,
                        "fiber_100g": 0.8,
                        "sugars_100g": 3.4,
                        "salt_100g": 0.1,
                    },
                },
            },
        )

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        barcode_client.httpx, "AsyncClient", lambda **kwargs: real_client(transport=httpx.MockTransport(handler))
    )
    result = asyncio.run(REAL_OPENFOODFACTS("7394376616228"))
    assert result is not None
    assert result["food_name"] == "Oat Drink Barista"
    assert result["brand_name"] == "Oatly"
    assert result["serving_size"] == 250.0
    assert result["serving_unit"] == "ml"
    assert result["calories"] == 61.0
    assert result["sodium"] == 40.0  # 0.1g salt / 2.5 * 1000


def test_coach_context_includes_verified_foods_and_respects_allergies(db_session):
    user = User(email="coach@test.com", hashed_password="x", food_allergies=["milk"])
    db_session.add(user)
    db_session.commit()

    context = coach_agent.build_user_context(
        db_session, user, query_hint="How much protein is in chicken and milk?"
    )
    assert "VERIFIED CATALOG REFERENCE:" in context
    assert "Chicken breast, cooked, roasted" in context
    assert "Milk, whole" not in context

@pytest.mark.parametrize(
    ("message", "foods"),
    [
        ("How many calories are left if I have 150 g of roasted chicken breast for dinner?", ["roasted chicken breast"]),
        ("Is grilled salmon better than white rice?", ["grilled salmon", "white rice"]),
        ("a banana, an apple or greek yogurt", ["banana", "apple", "greek yogurt"]),
        ("What should I eat today?", []),
    ],
)
def test_coach_looks_up_whole_food_names(message, foods):
    assert coach_agent._foods_in(message) == foods
