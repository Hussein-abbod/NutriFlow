"""GET /food-log/recent: the user's distinct logged foods, most recently logged first."""

import pytest

from tests.helpers import RICE, submit

EGG = {"food_name": "Egg, boiled", "quantity": 2, "unit": "large egg", "grams": 100,
       "portions": [{"unit": "large egg", "gram_weight": 50}], "calories": 155, "protein": 12.6}
COLA = {"food_name": "Cola", "brand_name": "Fizz Co", "quantity": 330, "unit": "ml",
        "grams": 330, "is_liquid": True, "calories": 139}


def recent(client, headers, **params):
    response = client.get("/food-log/recent", params=params, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


def test_is_empty_before_anything_is_logged(client, auth_headers):
    assert recent(client, auth_headers) == []


def test_lists_each_food_once_newest_first_with_its_last_amount(client, auth_headers):
    submit(client, auth_headers, items=[RICE, EGG])
    submit(client, auth_headers, items=[COLA], meal_type="snack")
    submit(client, auth_headers, items=[{**RICE, "food_name": "rice, WHITE, cooked ",
                                         "quantity": 150, "calories": 195}])

    foods = recent(client, auth_headers)

    assert [food["food_name"] for food in foods] == ["rice, WHITE, cooked", "Cola", "Egg, boiled"]
    assert (foods[0]["quantity"], foods[0]["calories"]) == (150, 195)
    assert foods[1]["brand_name"] == "Fizz Co"
    assert foods[1]["is_liquid"] is True
    assert foods[2]["portions"] == [{"unit": "large egg", "gram_weight": 50}]


def test_keeps_the_same_name_from_another_brand_apart(client, auth_headers):
    submit(client, auth_headers, items=[COLA, {**COLA, "brand_name": "Other"}, {**COLA, "brand_name": None}])
    assert len(recent(client, auth_headers)) == 3


def test_returns_at_most_the_limit(client, auth_headers):
    submit(client, auth_headers, items=[{**RICE, "food_name": f"Food {index}"} for index in range(5)])
    names = [food["food_name"] for food in recent(client, auth_headers, limit=2)]
    assert names == ["Food 4", "Food 3"]


@pytest.mark.parametrize("limit", [0, 51, "many"])
def test_rejects_an_invalid_limit(client, auth_headers, limit):
    response = client.get("/food-log/recent", params={"limit": limit}, headers=auth_headers)
    assert response.status_code == 422


def test_only_lists_the_users_own_foods(client, auth_headers, other_auth_headers):
    submit(client, auth_headers)
    assert recent(client, other_auth_headers) == []


def test_requires_a_login(client):
    assert client.get("/food-log/recent").status_code == 401
