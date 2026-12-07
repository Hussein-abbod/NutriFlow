"""/custom-foods: the user's own foods with their own nutrition values (per serving)."""

import pytest

from app.models.custom_food import CustomFood
from app.schemas.custom_food import MAX_CUSTOM_FOODS

LASAGNA = {
    "name": "Mum's lasagna",
    "serving_grams": 350,
    "calories": 520,
    "protein": 28,
    "carbs": 45,
    "fat": 24,
}


def create(client, headers, body=None):
    return client.post("/custom-foods", json=body or LASAGNA, headers=headers)


def test_creates_a_food_and_lists_it(client, auth_headers):
    response = create(client, auth_headers)

    assert response.status_code == 201
    food = response.json()
    assert food["id"] >= 1
    assert food["name"] == "Mum's lasagna"
    assert (food["serving_grams"], food["is_liquid"]) == (350, False)
    assert (food["calories"], food["protein"], food["carbs"], food["fat"]) == (520, 28, 45, 24)
    assert client.get("/custom-foods", headers=auth_headers).json() == [food]


def test_defaults_to_a_100_g_serving_and_zero_macros(client, auth_headers):
    food = create(client, auth_headers, {"name": "Protein shake", "calories": 180}).json()
    assert food["serving_grams"] == 100
    assert (food["protein"], food["carbs"], food["fat"]) == (0, 0, 0)


def test_lists_foods_a_to_z_ignoring_case(client, auth_headers):
    for name in ("zaatar wrap", "Apple pie", "banana bread"):
        create(client, auth_headers, {**LASAGNA, "name": name})
    names = [food["name"] for food in client.get("/custom-foods", headers=auth_headers).json()]
    assert names == ["Apple pie", "banana bread", "zaatar wrap"]


def test_changes_a_food(client, auth_headers):
    food_id = create(client, auth_headers).json()["id"]
    body = {**LASAGNA, "name": "Lasagna (small)", "serving_grams": 250, "calories": 370}

    response = client.put(f"/custom-foods/{food_id}", json=body, headers=auth_headers)

    assert response.status_code == 200
    assert response.json()["name"] == "Lasagna (small)"
    assert response.json()["calories"] == 370
    [listed] = client.get("/custom-foods", headers=auth_headers).json()
    assert listed["serving_grams"] == 250


def test_keeps_its_own_name_when_changed(client, auth_headers):
    food_id = create(client, auth_headers).json()["id"]
    response = client.put(
        f"/custom-foods/{food_id}", json={**LASAGNA, "calories": 500}, headers=auth_headers
    )
    assert response.status_code == 200


def test_deletes_a_food(client, auth_headers):
    food_id = create(client, auth_headers).json()["id"]
    assert client.delete(f"/custom-foods/{food_id}", headers=auth_headers).status_code == 204
    assert client.get("/custom-foods", headers=auth_headers).json() == []
    assert client.delete(f"/custom-foods/{food_id}", headers=auth_headers).status_code == 404


def test_rejects_a_second_food_with_the_same_name(client, auth_headers):
    create(client, auth_headers)
    response = create(client, auth_headers, {**LASAGNA, "name": "  MUM'S LASAGNA "})
    assert response.status_code == 409
    assert response.json()["detail"] == 'You already have a food called "MUM\'S LASAGNA".'


def test_rejects_renaming_to_another_foods_name(client, auth_headers):
    create(client, auth_headers)
    other_id = create(client, auth_headers, {**LASAGNA, "name": "Pasta"}).json()["id"]
    response = client.put(f"/custom-foods/{other_id}", json=LASAGNA, headers=auth_headers)
    assert response.status_code == 409


def test_limits_how_many_foods_a_user_can_save(client, auth_headers, db_session):
    user_id = client.get("/users/profile", headers=auth_headers).json()["id"]
    db_session.add_all(
        CustomFood(user_id=user_id, name=f"Food {index}", calories=100)
        for index in range(MAX_CUSTOM_FOODS)
    )
    db_session.commit()

    response = create(client, auth_headers)

    assert response.status_code == 409
    assert "up to 200 foods" in response.json()["detail"]


@pytest.mark.parametrize(
    "change",
    [
        {"name": "   "},
        {"name": "x" * 101},
        {"serving_grams": 0},
        {"serving_grams": 5001},
        {"calories": -1},
        {"calories": 10_001},
        {"protein": 1001},
        {"fat": -0.5},
        {"carbs": "lots"},
    ],
)
def test_rejects_invalid_values(client, auth_headers, change):
    response = create(client, auth_headers, {**LASAGNA, **change})
    assert response.status_code == 422


def test_requires_the_calories(client, auth_headers):
    body = {key: value for key, value in LASAGNA.items() if key != "calories"}
    assert create(client, auth_headers, body).status_code == 422


def test_users_only_see_and_change_their_own_foods(client, auth_headers, other_auth_headers):
    food_id = create(client, auth_headers).json()["id"]

    assert client.get("/custom-foods", headers=other_auth_headers).json() == []
    put = client.put(f"/custom-foods/{food_id}", json=LASAGNA, headers=other_auth_headers)
    assert put.status_code == 404
    assert client.delete(f"/custom-foods/{food_id}", headers=other_auth_headers).status_code == 404
    # The same name is fine for another user.
    assert create(client, other_auth_headers).status_code == 201
    assert len(client.get("/custom-foods", headers=auth_headers).json()) == 1


def test_requires_a_login(client):
    assert client.get("/custom-foods").status_code == 401
    assert client.post("/custom-foods", json=LASAGNA).status_code == 401
