"""PUT /food-log/item/{id}: change the amount of a logged food; meal totals follow."""

from datetime import date

import pytest

from app.models.food_log import FoodLog, FoodLogItem, LogMethod, MealType
from tests.helpers import RICE, submit

PORTIONED_EGG = {
    "food_name": "Egg, whole, cooked, hard-boiled",
    "quantity": 2,
    "unit": "large egg",
    "grams": 100,
    "portions": [{"unit": "large egg", "gram_weight": 50}, {"unit": "small egg", "gram_weight": 38}],
    "is_liquid": False,
    "calories": 155,
    "protein": 12.6,
    "carbs": 1.1,
    "fat": 10.6,
}

THREE_SMALL_EGGS = {
    "quantity": 3,
    "unit": "small egg",
    "grams": 114,
    "calories": 176.7,
    "protein": 14.36,
    "carbs": 1.25,
    "fat": 12.08,
}


def put(client, headers, item_id, body):
    return client.put(f"/food-log/item/{item_id}", json=body, headers=headers)


def breakfast(client, headers) -> dict:
    [meal] = client.get("/food-log/today", headers=headers).json()["breakfast"]
    return meal


def test_a_logged_item_keeps_what_its_amount_is_converted_with(client, auth_headers):
    submit(client, auth_headers, items=[PORTIONED_EGG])
    [item] = breakfast(client, auth_headers)["items"]
    assert item["grams"] == 100
    assert item["is_liquid"] is False
    assert item["portions"] == [
        {"unit": "large egg", "gram_weight": 50},
        {"unit": "small egg", "gram_weight": 38},
    ]


def test_changing_the_amount_updates_the_item_and_the_meal_totals(client, auth_headers):
    log = submit(client, auth_headers, items=[RICE, PORTIONED_EGG]).json()
    egg_id = log["items"][1]["id"]

    response = put(client, auth_headers, egg_id, THREE_SMALL_EGGS)

    assert response.status_code == 200
    updated = response.json()
    assert updated["id"] == egg_id
    assert updated["food_name"] == "Egg, whole, cooked, hard-boiled"  # the food stays the same
    assert (updated["quantity"], updated["unit"], updated["grams"]) == (3, "small egg", 114)
    assert updated["calories"] == 176.7
    assert updated["portions"][1] == {"unit": "small egg", "gram_weight": 38}

    meal = breakfast(client, auth_headers)
    assert meal["total_calories"] == round(260 + 176.7, 2)
    assert meal["total_protein"] == round(5.4 + 14.36, 2)
    assert meal["ai_advice"] == log["ai_advice"]  # no new AI call for an edit


def test_the_change_shows_on_the_dashboard(client, onboarded_headers):
    log = submit(client, onboarded_headers).json()
    put(client, onboarded_headers, log["items"][0]["id"], {**RICE, "quantity": 100, "calories": 130})
    today = client.get("/dashboard/today", headers=onboarded_headers).json()
    assert today["calories_consumed"] == 130


def test_items_logged_before_grams_were_kept_can_still_be_changed(client, auth_headers, db_session):
    log = submit(client, auth_headers).json()
    item = db_session.get(FoodLogItem, log["items"][0]["id"])
    item.grams = None
    item.portions = None
    db_session.commit()

    response = put(client, auth_headers, item.id, {"quantity": 100, "unit": "g", "calories": 130})

    assert response.status_code == 200
    assert response.json()["grams"] is None
    assert breakfast(client, auth_headers)["total_calories"] == 130


@pytest.mark.parametrize(
    "override",
    [
        {"quantity": 0},
        {"quantity": -1},
        {"quantity": 10_001},
        {"unit": ""},
        {"calories": -5},
        {"protein": 20_000},
        {"grams": 0},
    ],
)
def test_update_validation(client, auth_headers, override):
    log = submit(client, auth_headers).json()
    body = {**THREE_SMALL_EGGS, **override}
    assert put(client, auth_headers, log["items"][0]["id"], body).status_code == 422


def test_update_needs_an_amount(client, auth_headers):
    log = submit(client, auth_headers).json()
    assert put(client, auth_headers, log["items"][0]["id"], {"calories": 10}).status_code == 422


@pytest.mark.parametrize("item_id", [0, -1, "abc"])
def test_update_validates_the_item_id(client, auth_headers, item_id):
    assert put(client, auth_headers, item_id, THREE_SMALL_EGGS).status_code == 422


def test_update_requires_auth(client):
    assert client.put("/food-log/item/1", json=THREE_SMALL_EGGS).status_code == 401


def test_a_missing_item_is_404(client, auth_headers):
    assert put(client, auth_headers, 999_999, THREE_SMALL_EGGS).status_code == 404


def test_someone_elses_item_is_not_found_and_unchanged(
    client, auth_headers, other_auth_headers, db_session
):
    owner_id = client.get("/auth/me", headers=auth_headers).json()["id"]
    log = FoodLog(
        user_id=owner_id,
        meal_type=MealType.LUNCH,
        log_date=date.today(),
        log_method=LogMethod.TEXT,
        total_calories=130,
    )
    log.items.append(FoodLogItem(food_name="Rice", quantity=100, unit="g", calories=130))
    db_session.add(log)
    db_session.commit()
    item_id = log.items[0].id

    response = put(client, other_auth_headers, item_id, THREE_SMALL_EGGS)

    assert response.status_code == 404
    assert response.json() == {"detail": "Item not found."}
    db_session.expire_all()
    kept = db_session.get(FoodLogItem, item_id)
    assert (kept.quantity, kept.calories) == (100, 130)
