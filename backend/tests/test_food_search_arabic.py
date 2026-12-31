"""Arabic food search and Arabic food names through the API (search, log, recent, coach, recipes)."""

import base64
import json

import pytest

from app.models.food import Food
from app.models.food_log import FoodLogItem
from app.services import advice_agent, food_report_parser
from tests.test_coach_food_log import ScriptedLLM

ARABIC = {"Accept-Language": "ar"}
CHICKEN_AR = "صدر دجاج، مطبوخ، مشوي"


def search(client, headers, query, language=None):
    extra = {"Accept-Language": language} if language else {}
    return client.post(
        "/food-log/text",
        json={"query": query, "meal_type": "lunch", "use_ai_parse": False},
        headers={**headers, **extra},
    )


def logged_item(**extra) -> dict:
    return {
        "food_name": "Chicken breast, cooked, roasted",
        "quantity": 100,
        "unit": "g",
        "calories": 165,
        "protein": 31,
        "carbs": 0,
        "fat": 3.6,
        **extra,
    }


# ---------- Search ----------


def test_an_arabic_search_finds_english_catalog_foods_with_arabic_names(
    client, auth_headers, no_translator
):
    response = search(client, auth_headers, "صدر الدجاج المشوي", language="ar")
    assert response.status_code == 200, response.text
    first = response.json()[0]
    assert (first["food_name"], first["food_name_ar"]) == (
        "Chicken breast, cooked, roasted",
        CHICKEN_AR,
    )


def test_an_arabic_search_gets_arabic_names_in_the_english_app_too(
    client, auth_headers, no_translator
):
    first = search(client, auth_headers, "بيض مسلوق").json()[0]
    assert first["food_name"] == "Egg, whole, cooked, hard-boiled"
    assert first["food_name_ar"] == "بيض، كامل، مطبوخ، مسلوق جيدا"


def test_dialect_words_are_understood(client, auth_headers, no_translator):
    names = [food["food_name"] for food in search(client, auth_headers, "رز").json()]
    assert names[0] == "Rice, white, long-grain, cooked"


def test_an_english_search_in_english_does_not_translate(
    client, auth_headers, db_session, fake_translator
):
    first = search(client, auth_headers, "chicken").json()[0]
    assert first["food_name_ar"] is None
    assert fake_translator == []
    assert db_session.query(Food).filter(Food.name_ar.isnot(None)).count() == 0


def test_an_english_search_in_arabic_gets_arabic_names(client, auth_headers, db_session, no_translator):
    first = search(client, auth_headers, "chicken", language="ar").json()[0]
    assert first["food_name_ar"] == CHICKEN_AR
    saved = db_session.query(Food).filter_by(name="Chicken breast, cooked, roasted").one()
    assert saved.name_ar == CHICKEN_AR


def test_words_only_the_model_knows_are_translated(client, auth_headers, db_session, fake_translator):
    db_session.add(
        Food(name="Koshari, Egyptian", search_text="koshari egyptian", source="custom")
    )
    db_session.commit()
    names = [food["food_name"] for food in search(client, auth_headers, "كشري", language="ar").json()]
    assert names == ["Koshari, Egyptian"]
    assert ("ar-en", ["أكلت كشري"]) in fake_translator


def test_an_arabic_search_nobody_understands_finds_nothing(client, auth_headers, no_translator):
    response = search(client, auth_headers, "زقزق", language="ar")
    assert response.status_code == 200
    assert response.json() == []


def ai_search(client, headers, query):
    return client.post(
        "/food-log/text",
        json={"query": query, "meal_type": "lunch", "use_ai_parse": True},
        headers={**headers, **ARABIC},
    )


def test_an_arabic_meal_is_searched_in_the_catalog_when_the_ai_fails(
    client, auth_headers, monkeypatch, fake_translator
):
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: None)
    response = ai_search(client, auth_headers, "صدر دجاج")
    assert response.status_code == 200, response.text
    [food] = response.json()
    assert (food["food_name"], food["food_name_ar"], food["calories"]) == (
        "Chicken breast, cooked, roasted", CHICKEN_AR, 165)


def test_an_unknown_arabic_meal_keeps_the_words_of_the_user(
    client, auth_headers, monkeypatch, fake_translator
):
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: None)
    [food] = ai_search(client, auth_headers, "زقزق").json()
    assert (food["food_name"], food["food_name_ar"], food["is_verified"]) == ("زقزق", None, False)
    assert all(direction != "en-ar" for direction, _ in fake_translator)


def test_searching_requires_auth(client):
    assert search(client, {}, "دجاج").status_code == 401


def test_photo_foods_missing_from_the_catalog_get_arabic_names(
    client, auth_headers, monkeypatch, fake_translator
):
    async def identify(image_base64, mime_type="image/jpeg"):
        return [{"food_name": "Basmati", "estimated_quantity": 150, "unit": "g"}]

    monkeypatch.setattr(advice_agent, "identify_foods_from_image", identify)
    image = base64.b64encode(b"\xff\xd8\xff\xe0" + b"\x00" * 64).decode()
    response = client.post(
        "/food-log/image",
        json={"image_base64": image, "meal_type": "lunch"},
        headers={**auth_headers, **ARABIC},
    )
    assert response.status_code == 200, response.text
    assert [item["food_name_ar"] for item in response.json()] == ["بسمتي"]


# ---------- Logged foods ----------


def test_a_logged_food_keeps_its_arabic_name(client, auth_headers):
    body = {"meal_type": "lunch", "items": [logged_item(food_name_ar=CHICKEN_AR)]}
    assert client.post("/food-log/submit", json=body, headers=auth_headers).status_code == 200

    today = client.get("/food-log/today", headers=auth_headers).json()
    assert today["lunch"][0]["items"][0]["food_name_ar"] == CHICKEN_AR
    recent = client.get("/food-log/recent", headers=auth_headers).json()
    assert recent[0]["food_name_ar"] == CHICKEN_AR


def test_an_arabic_name_is_optional_and_limited(client, auth_headers):
    plain = {"meal_type": "lunch", "items": [logged_item()]}
    assert client.post("/food-log/submit", json=plain, headers=auth_headers).status_code == 200

    too_long = {"meal_type": "lunch", "items": [logged_item(food_name_ar="ا" * 513)]}
    assert client.post("/food-log/submit", json=too_long, headers=auth_headers).status_code == 422


def test_other_users_do_not_see_my_arabic_names(client, auth_headers, other_auth_headers):
    body = {"meal_type": "lunch", "items": [logged_item(food_name_ar=CHICKEN_AR)]}
    client.post("/food-log/submit", json=body, headers=auth_headers)
    assert client.get("/food-log/recent", headers=other_auth_headers).json() == []


def test_a_coach_draft_in_arabic_has_arabic_names(client, auth_headers, monkeypatch, no_translator):
    report = {
        "is_food_log": True,
        "meal": "lunch",
        "items": [{"food_name": "chicken breast, cooked, roasted", "said_as": "صدر دجاج",
                   "quantity": 1, "unit": "breast"}],
    }
    parser = ScriptedLLM(json.dumps(report))
    monkeypatch.setattr(food_report_parser, "get_openrouter_llm", lambda: parser)
    response = client.post(
        "/coach/message", json={"message": "أكلت صدر دجاج", "local_hour": 13}, headers=auth_headers
    )
    assert response.status_code == 200, response.text
    items = response.json()["food_draft"]["items"]
    assert items[0]["food_name_ar"] == CHICKEN_AR


def test_recipe_ingredients_keep_their_arabic_names(client, auth_headers):
    ingredient = {
        "food_name": "Chicken breast, cooked, roasted",
        "food_name_ar": CHICKEN_AR,
        "amount": 200,
        "unit": "g",
        "grams": 200,
        "calories_per_100g": 165,
        "protein_per_100g": 31,
        "carbs_per_100g": 0,
        "fat_per_100g": 3.6,
    }
    body = {"name": "Chicken plate", "servings": 1, "ingredients": [ingredient]}
    response = client.post("/custom-foods", json=body, headers=auth_headers)
    assert response.status_code == 201, response.text
    assert response.json()["ingredients"][0]["food_name_ar"] == CHICKEN_AR


@pytest.mark.parametrize("language", ["ar", "en"])
def test_barcode_foods_get_arabic_names_only_in_arabic(
    client, auth_headers, no_translator, language
):
    response = client.post(
        "/food-log/barcode",
        json={"barcode": "012345678905"},
        headers={**auth_headers, "Accept-Language": language},
    )
    assert response.status_code == 200, response.text
    # The fake barcode food is "Barcode 012345678905": no glossary entry, no model.
    assert response.json()["food_name_ar"] is None


def test_foods_logged_without_an_arabic_name_get_one_in_arabic(
    client, auth_headers, db_session, no_translator
):
    body = {"meal_type": "dinner", "items": [logged_item()]}
    assert client.post("/food-log/submit", json=body, headers=auth_headers).status_code == 200

    today = client.get("/food-log/today", headers={**auth_headers, **ARABIC}).json()
    assert today["dinner"][0]["items"][0]["food_name_ar"] == CHICKEN_AR
    day = today["date"]
    history = client.get(
        "/food-log/history", params={"log_date": day}, headers={**auth_headers, **ARABIC}
    ).json()
    assert history["dinner"][0]["items"][0]["food_name_ar"] == CHICKEN_AR
    saved = db_session.query(FoodLogItem).one()
    db_session.refresh(saved)
    assert saved.food_name_ar == CHICKEN_AR


def test_recent_foods_without_an_arabic_name_get_one_in_arabic(client, auth_headers, no_translator):
    body = {"meal_type": "lunch", "items": [logged_item()]}
    client.post("/food-log/submit", json=body, headers=auth_headers)
    recent = client.get("/food-log/recent", headers={**auth_headers, **ARABIC}).json()
    assert recent[0]["food_name_ar"] == CHICKEN_AR


def test_logged_foods_are_not_translated_in_english(client, auth_headers, fake_translator):
    body = {"meal_type": "lunch", "items": [logged_item()]}
    client.post("/food-log/submit", json=body, headers=auth_headers)
    today = client.get("/food-log/today", headers=auth_headers).json()
    assert today["lunch"][0]["items"][0]["food_name_ar"] is None
    assert fake_translator == []
