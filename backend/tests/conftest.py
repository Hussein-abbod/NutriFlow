"""
Shared pytest fixtures.

- Uses a separate test database: in-memory SQLite by default, or TEST_DATABASE_URL.
  The dev DATABASE_URL from .env is never used (env vars override .env).
- Verified food staples are seeded into the local `foods` + `food_portions` tables.
- Groq, OpenRouter, USDA and OpenFoodFacts are mocked; real outbound HTTP is blocked.
"""

import os

TEST_ENV = {
    "DATABASE_URL": os.environ.get("TEST_DATABASE_URL", "sqlite://"),
    "SECRET_KEY": "test-secret-key-that-is-long-enough-for-hs256-signing",
    "CORS_ORIGINS": "http://localhost:5173,https://app.nutriflow.test",
    "RATE_LIMIT_ENABLED": "false",
    "REFRESH_COOKIE_SECURE": "true",
    "REFRESH_COOKIE_SAMESITE": "strict",
    "GROQ_API_KEY": "",
    "OPENROUTER_API_KEY": "",
    "OPENAI_API_KEY": "",
    "USDA_API_KEY": "test-usda-key",
    # Never load the real translation models; tests that need one use `fake_translator`.
    "TRANSLATION_MODELS_DIR": os.path.join(os.path.dirname(__file__), "no-translation-models"),
}
os.environ.update(TEST_ENV)

import httpx  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.limiter import limiter  # noqa: E402
from app.main import app  # noqa: E402
from app.models.food import Food, FoodPortion  # noqa: E402
from app.services import (  # noqa: E402
    advice_agent,
    barcode_client,
    coach_agent,
    food_report_parser,
    llm_config,
    machine_translator,
    usda_client,
)
from app.utils import security  # noqa: E402
from app.utils.food_cleaner import build_search_text  # noqa: E402

from app import models as _models  # noqa: E402,F401  (registers every table on Base.metadata)
from tests.helpers import LOSE_GOAL, VALID_PROFILE, bearer, register  # noqa: E402

FAKE_USDA_FOOD = {
    "fdc_id": 999999,
    "food_name": "Rice, white, cooked",
    "brand_name": None,
    "calories": 130.0,
    "protein": 2.7,
    "carbs": 28.0,
    "fat": 0.3,
    "fiber": 0.4,
    "sugar": 0.1,
    "sodium": 1.0,
}


def _seed_test_catalog() -> None:
    """Populate a small set of verified staples (solids + drinks + portions) for tests."""
    with SessionLocal() as db:
        foods = [
            Food(
                fdc_id=169757,
                name="Rice, white, long-grain, cooked",
                search_text=build_search_text("Rice, white, long-grain, cooked"),
                category="Cereal Grains and Pasta",
                source="usda_sr_legacy",
                is_verified=True,
                is_primary=True,
                calories_per_100g=130.0,
                protein_per_100g=2.7,
                carbs_per_100g=28.0,
                fat_per_100g=0.3,
                fiber_per_100g=0.4,
                sugar_per_100g=0.1,
                sodium_per_100g=1.0,
                portions=[FoodPortion(unit_name="cup", gram_weight=158.0)],
            ),
            Food(
                fdc_id=169756,
                name="Rice, white, long-grain, raw",
                search_text=build_search_text("Rice, white, long-grain, raw"),
                category="Cereal Grains and Pasta",
                source="usda_sr_legacy",
                is_verified=True,
                is_primary=False,
                calories_per_100g=365.0,
                protein_per_100g=7.1,
                carbs_per_100g=80.0,
                fat_per_100g=0.7,
            ),
            Food(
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
                portions=[FoodPortion(unit_name="breast", gram_weight=140.0)],
            ),
            Food(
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
                portions=[
                    FoodPortion(unit_name="large egg", gram_weight=50.0),
                    FoodPortion(unit_name="medium egg", gram_weight=44.0),
                    FoodPortion(unit_name="small egg", gram_weight=38.0),
                ],
            ),
            Food(
                fdc_id=171287,
                name="Egg, whole, raw",
                search_text=build_search_text("Egg, whole, raw"),
                category="Dairy and Egg Products",
                source="usda_sr_legacy",
                is_verified=True,
                is_primary=True,
                calories_per_100g=143.0,
                protein_per_100g=12.6,
                carbs_per_100g=0.7,
                fat_per_100g=9.5,
                portions=[FoodPortion(unit_name="large egg", gram_weight=50.0)],
            ),
            Food(
                fdc_id=171265,
                name="Milk, whole, 3.25% milkfat",
                search_text=build_search_text("Milk, whole, 3.25% milkfat"),
                category="Dairy and Egg Products",
                source="usda_sr_legacy",
                is_verified=True,
                is_primary=True,
                is_liquid=True,
                default_unit="ml",
                default_serving_size=240.0,
                density_g_per_ml=1.0167,
                calories_per_100g=61.0,
                protein_per_100g=3.2,
                carbs_per_100g=4.8,
                fat_per_100g=3.3,
                portions=[
                    FoodPortion(unit_name="ml", gram_weight=1.0167),
                    FoodPortion(unit_name="L", gram_weight=1016.7),
                    FoodPortion(unit_name="cup", gram_weight=244.0),
                ],
            ),
            Food(
                fdc_id=174925,
                name="Bread, white, commercially prepared, toasted",
                search_text=build_search_text("Bread, white, commercially prepared, toasted", aliases="toast"),
                category="Baked Products",
                source="usda_sr_legacy",
                is_verified=True,
                is_primary=True,
                calories_per_100g=293.0,
                protein_per_100g=9.0,
                carbs_per_100g=54.4,
                fat_per_100g=4.0,
                portions=[FoodPortion(unit_name="slice", gram_weight=28.0)],
            ),
            Food(
                fdc_id=170379,
                name="Broccoli, cooked, boiled",
                search_text=build_search_text("Broccoli, cooked, boiled"),
                category="Vegetables",
                source="usda_sr_legacy",
                is_verified=True,
                is_primary=True,
                calories_per_100g=35.0,
                protein_per_100g=2.4,
                carbs_per_100g=7.2,
                fat_per_100g=0.4,
                fiber_per_100g=3.3,
            ),
        ]
        db.add_all(foods)
        db.commit()


# ---------- Isolation ----------


@pytest.fixture(autouse=True)
def database():
    """Fresh schema + verified food catalog for every test."""
    Base.metadata.create_all(bind=engine)
    _seed_test_catalog()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def reset_security_state():
    security._revoked_token_ids.clear()
    limiter.reset()
    yield
    security._revoked_token_ids.clear()
    limiter.enabled = False


@pytest.fixture
def rate_limited():
    """Turn the (normally disabled) rate limiter on for one test."""
    limiter.enabled = True
    limiter.reset()
    yield
    limiter.enabled = False


@pytest.fixture(autouse=True)
def mock_external_services(monkeypatch):
    """No test may reach Groq, OpenRouter, USDA or OpenFoodFacts."""
    monkeypatch.setattr(llm_config, "get_groq_llm", lambda: None)
    monkeypatch.setattr(llm_config, "get_openrouter_llm", lambda: None)
    monkeypatch.setattr(advice_agent, "get_groq_llm", lambda: None)
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: None)
    monkeypatch.setattr(coach_agent, "get_openrouter_llm", lambda: None)
    monkeypatch.setattr(food_report_parser, "get_openrouter_llm", lambda: None)

    async def fake_search_foods(query, page_size=10):
        return [dict(FAKE_USDA_FOOD, food_name=f"{query} (USDA)")]

    async def fake_get_food_by_id(fdc_id):
        return dict(FAKE_USDA_FOOD, fdc_id=fdc_id)

    async def fake_search_by_barcode(upc):
        return dict(FAKE_USDA_FOOD, fdc_id=None, food_name=f"Barcode {upc}")

    async def fake_openfoodfacts(upc):
        return None

    monkeypatch.setattr(usda_client, "search_foods", fake_search_foods)
    monkeypatch.setattr(usda_client, "get_food_by_id", fake_get_food_by_id)
    monkeypatch.setattr(usda_client, "search_by_barcode", fake_search_by_barcode)
    monkeypatch.setattr(barcode_client, "search_openfoodfacts", fake_openfoodfacts)

    def blocked(*args, **kwargs):
        raise RuntimeError("Outbound HTTP is blocked in tests")

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", blocked)
    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", blocked)


# ---------- Clients & users ----------


# What the fake translation model answers, like the real one: a sentence around the food.
FAKE_AR_EN = {"كشري": "I ate the koshari."}
FAKE_EN_AR = {"basmati": "بسمتي.", "roll": "لفة"}


@pytest.fixture
def fake_translator(monkeypatch):
    """Stands in for the offline translation model and records what it was asked."""
    calls: list[tuple[str, list[str]]] = []

    def translate(texts, direction):
        calls.append((direction, list(texts)))
        table = FAKE_AR_EN if direction == "ar-en" else FAKE_EN_AR
        return [table.get(text.removeprefix("أكلت "), "") for text in texts]

    monkeypatch.setattr(machine_translator, "translate", translate)
    return calls


@pytest.fixture
def no_translator(monkeypatch):
    """No translation model installed: only the dictionaries work."""
    monkeypatch.setattr(machine_translator, "translate", lambda texts, direction: None)


@pytest.fixture
def client():
    with TestClient(app, base_url="https://testserver") as test_client:
        yield test_client


@pytest.fixture
def db_session():
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture
def user_tokens(client) -> dict:
    return register(client, "alice@example.com", full_name="Alice")


@pytest.fixture
def auth_headers(user_tokens) -> dict:
    return bearer(user_tokens["access_token"])


@pytest.fixture
def other_auth_headers() -> dict:
    """A second, independent user (own client so cookies don't mix)."""
    with TestClient(app, base_url="https://testserver") as other_client:
        tokens = register(other_client, "bob@example.com", full_name="Bob")
    return bearer(tokens["access_token"])


@pytest.fixture
def onboarded_headers(client, auth_headers) -> dict:
    """Alice with a finished onboarding (lose 5 kg in 10 weeks)."""
    assert client.post("/onboarding/profile", json=VALID_PROFILE, headers=auth_headers).status_code == 200
    assert client.post("/onboarding/goal", json=LOSE_GOAL, headers=auth_headers).status_code == 200
    assert client.post("/onboarding/complete", headers=auth_headers).status_code == 200
    return auth_headers
