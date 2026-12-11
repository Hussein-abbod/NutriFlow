"""/custom-foods recipes: foods built from catalog ingredients; the server works out the totals."""

import pytest

from app.models.custom_food import CustomFoodIngredient

TOMATO = {
    "food_name": "Tomato, raw",
    "fdc_id": 170457,
    "amount": 100,
    "unit": "g",
    "grams": 100,
    "calories_per_100g": 18,
    "protein_per_100g": 0.9,
    "carbs_per_100g": 4,
    "fat_per_100g": 0.2,
}
CHICKEN = {
    "food_name": "Chicken breast, cooked",
    "brand_name": None,
    "amount": 200,
    "unit": "g",
    "grams": 200,
    "calories_per_100g": 165,
    "protein_per_100g": 31,
    "carbs_per_100g": 0,
    "fat_per_100g": 3.6,
}
PASTA = {"name": "Chicken pasta", "servings": 2, "ingredients": [TOMATO, CHICKEN]}


def create(client, headers, body=None):
    return client.post("/custom-foods", json=body or PASTA, headers=headers)


def test_works_out_one_serving_from_the_ingredients(client, auth_headers):
    response = create(client, auth_headers)

    assert response.status_code == 201
    food = response.json()
    assert food["servings"] == 2
    # (100 g + 200 g) / 2 servings; (18 + 330) kcal / 2; (0.9 + 62) g protein / 2 ...
    assert food["serving_grams"] == 150
    assert (food["calories"], food["protein"], food["carbs"], food["fat"]) == (174, 31.4, 2, 3.7)
    assert food["is_liquid"] is False
    assert [item["food_name"] for item in food["ingredients"]] == [
        "Tomato, raw",
        "Chicken breast, cooked",
    ]
    assert food["ingredients"][0]["fdc_id"] == 170457
    assert client.get("/custom-foods", headers=auth_headers).json() == [food]


def test_ignores_nutrition_values_sent_for_a_recipe(client, auth_headers):
    body = {**PASTA, "calories": 1, "protein": 999, "serving_grams": 1, "is_liquid": True}
    food = create(client, auth_headers, body).json()
    assert (food["calories"], food["serving_grams"], food["is_liquid"]) == (174, 150, False)


def test_weighs_a_gram_amount_as_typed(client, auth_headers):
    body = {**PASTA, "servings": 1, "ingredients": [{**TOMATO, "amount": 50, "grams": 999}]}
    food = create(client, auth_headers, body).json()
    assert food["ingredients"][0]["grams"] == 50
    assert food["serving_grams"] == 50


def test_keeps_the_weight_of_a_millilitre_amount(client, auth_headers):
    milk = {**TOMATO, "food_name": "Milk", "amount": 200, "unit": "ml", "grams": 206}
    food = create(client, auth_headers, {**PASTA, "servings": 1, "ingredients": [milk]}).json()
    assert (food["ingredients"][0]["amount"], food["ingredients"][0]["grams"]) == (200, 206)
    assert food["serving_grams"] == 206


def test_replaces_the_ingredients_when_changed(client, auth_headers, db_session):
    food_id = create(client, auth_headers).json()["id"]
    body = {**PASTA, "servings": 1, "ingredients": [{**CHICKEN, "amount": 100, "grams": 100}]}

    response = client.put(f"/custom-foods/{food_id}", json=body, headers=auth_headers)

    assert response.status_code == 200
    food = response.json()
    assert [item["food_name"] for item in food["ingredients"]] == ["Chicken breast, cooked"]
    assert (food["servings"], food["calories"], food["serving_grams"]) == (1, 165, 100)
    assert db_session.query(CustomFoodIngredient).count() == 1


def test_deleting_a_recipe_deletes_its_ingredients(client, auth_headers, db_session):
    food_id = create(client, auth_headers).json()["id"]
    assert client.delete(f"/custom-foods/{food_id}", headers=auth_headers).status_code == 204
    assert db_session.query(CustomFoodIngredient).count() == 0


def test_a_food_without_ingredients_is_one_serving(client, auth_headers):
    body = {"name": "Shake", "calories": 180, "servings": 4}
    food = create(client, auth_headers, body).json()
    assert (food["servings"], food["ingredients"], food["calories"]) == (1, [], 180)


@pytest.mark.parametrize(
    "change",
    [
        {"ingredients": []},
        {"ingredients": [TOMATO] * 31},
        {"servings": 0},
        {"servings": 51},
        {"ingredients": [{**TOMATO, "food_name": " "}]},
        {"ingredients": [{**TOMATO, "amount": 0}]},
        {"ingredients": [{**TOMATO, "amount": 5001, "grams": 5001}]},
        {"ingredients": [{**TOMATO, "unit": "cup"}]},
        {"ingredients": [{**TOMATO, "calories_per_100g": -1}]},
        {"ingredients": [{**TOMATO, "protein_per_100g": 101}]},
        {"ingredients": [{**TOMATO, "calories_per_100g": "lots"}]},
        # Two 5 kg ingredients in one serving weigh more than the 5 kg serving limit.
        {"servings": 1, "ingredients": [{**TOMATO, "amount": 5000, "grams": 5000}] * 2},
        # 2 kg of pure fat in one serving: over the 1,000 g macro limit.
        {"servings": 1, "ingredients": [{**TOMATO, "amount": 2000, "fat_per_100g": 100}]},
    ],
)
def test_rejects_invalid_recipes(client, auth_headers, change):
    assert create(client, auth_headers, {**PASTA, **change}).status_code == 422


def test_other_users_cannot_change_a_recipe(client, auth_headers, other_auth_headers):
    food_id = create(client, auth_headers).json()["id"]
    put = client.put(f"/custom-foods/{food_id}", json=PASTA, headers=other_auth_headers)
    assert put.status_code == 404
    assert client.get("/custom-foods", headers=other_auth_headers).json() == []


def test_requires_a_login(client):
    assert client.post("/custom-foods", json=PASTA).status_code == 401
