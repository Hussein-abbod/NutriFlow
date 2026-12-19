"""
Logging food from the coach chat: "I ate ..." -> a food draft from the verified catalog ->
POST /coach/messages/{id}/log. Both language models are faked.
"""

import json

import pytest
from langchain_core.messages import AIMessage

from app.services import coach_agent, coach_food_service, food_report_parser
from app.services.food_report_parser import FoodReport, ReportedFood

EGGS_MILK_TOAST = {
    "is_food_log": True,
    "meal": None,
    "items": [
        {"food_name": "egg, whole, cooked", "quantity": 2, "unit": "egg"},
        {"food_name": "milk, whole", "quantity": 1, "unit": "cup"},
        {"food_name": "bread, white, toasted", "quantity": 1, "unit": "slice"},
    ],
}
NOT_A_REPORT = {"is_food_log": False, "meal": None, "items": []}


class ScriptedLLM:
    """Answers every prompt with the same text and counts the calls."""

    def __init__(self, reply: str):
        self.reply = reply
        self.calls = 0

    async def ainvoke(self, messages):
        self.calls += 1
        return AIMessage(content=self.reply)


@pytest.fixture
def parser(monkeypatch):
    def use(answer) -> ScriptedLLM:
        fake = ScriptedLLM(answer if isinstance(answer, str) else json.dumps(answer))
        monkeypatch.setattr(food_report_parser, "get_openrouter_llm", lambda: fake)
        return fake

    return use


@pytest.fixture
def coach(monkeypatch) -> ScriptedLLM:
    fake = ScriptedLLM("Coach answer")
    monkeypatch.setattr(coach_agent, "get_openrouter_llm", lambda: fake)
    return fake


def say(client, headers, message="I ate 2 eggs, a cup of milk and a slice of toast", hour=8):
    body = {"message": message}
    if hour is not None:
        body["local_hour"] = hour
    return client.post("/coach/message", json=body, headers=headers)


def log_body(meal="breakfast", **extra):
    item = {"food_name": "Egg, whole, cooked, hard-boiled", "quantity": 2, "unit": "large egg",
            "calories": 155, "protein": 12.6, "carbs": 1.1, "fat": 10.6}
    return {"meal_type": meal, "log_method": "text", "items": [item], **extra}


def draft_message(client, headers, parser) -> dict:
    parser(EGGS_MILK_TOAST)
    response = say(client, headers)
    assert response.status_code == 200, response.text
    return response.json()


# ---------- Drafts ----------


def test_a_food_report_becomes_a_draft_from_the_verified_catalog(client, auth_headers, parser, coach):
    parser(EGGS_MILK_TOAST)
    response = say(client, auth_headers, hour=8)

    assert response.status_code == 200
    reply = response.json()
    assert reply["role"] == "assistant"
    assert reply["content"] == "Found 3 items for breakfast. Check the amounts, then add them."
    assert reply["food_log"] is None
    draft = reply["food_draft"]
    assert draft["meal_type"] == "breakfast"
    eggs, milk, toast = draft["items"]
    assert (eggs["food_name"], eggs["serving_size"], eggs["serving_unit"]) == (
        "Egg, whole, cooked, hard-boiled", 2, "large egg"
    )
    assert {"unit": "large egg", "gram_weight": 50.0} in eggs["portions"]
    assert eggs["calories"] == 155.0  # per 100 g, from the catalog
    assert (milk["food_name"], milk["serving_size"], milk["serving_unit"]) == (
        "Milk, whole, 3.25% milkfat", 1, "cup"
    )
    assert milk["is_liquid"] is True
    assert (toast["serving_size"], toast["serving_unit"]) == (1, "slice")
    assert coach.calls == 0  # the coach model is not asked


def test_the_draft_and_the_question_are_stored_in_the_history(client, auth_headers, parser):
    reply = draft_message(client, auth_headers, parser)
    stored = client.get("/coach/history", headers=auth_headers).json()
    assert [message["role"] for message in stored] == ["user", "assistant"]
    assert stored[0]["content"] == "I ate 2 eggs, a cup of milk and a slice of toast"
    assert stored[0]["food_draft"] is None
    assert stored[1]["food_draft"] == reply["food_draft"]


@pytest.mark.parametrize("hour,meal", [(5, "breakfast"), (10, "breakfast"), (11, "lunch"), (14, "lunch"),
                                       (18, "dinner"), (21, "dinner")])
def test_the_meal_follows_the_local_hour(client, auth_headers, parser, hour, meal):
    parser(EGGS_MILK_TOAST)
    assert say(client, auth_headers, hour=hour).json()["food_draft"]["meal_type"] == meal


@pytest.mark.parametrize("hour", [15, 17, 22, 2, None])
def test_between_meals_the_coach_asks_which_meal(client, auth_headers, parser, hour):
    parser(EGGS_MILK_TOAST)
    reply = say(client, auth_headers, hour=hour).json()
    assert reply["food_draft"]["meal_type"] is None
    assert reply["content"] == "Found 3 items. Which meal was this? Pick it below, then add them."


def test_a_meal_the_user_names_wins_over_the_hour(client, auth_headers, parser):
    parser({**EGGS_MILK_TOAST, "meal": "dinner"})
    assert say(client, auth_headers, hour=8).json()["food_draft"]["meal_type"] == "dinner"


def test_foods_missing_from_the_catalog_are_left_out_and_named(client, auth_headers, parser):
    parser({"is_food_log": True, "meal": None, "items": [
        {"food_name": "egg, whole, cooked", "quantity": 1, "unit": "egg"},
        {"food_name": "dragonfruit smoothie", "quantity": 1, "unit": "cup"},
    ]})
    reply = say(client, auth_headers).json()
    assert [item["food_name"] for item in reply["food_draft"]["items"]] == ["Egg, whole, cooked, hard-boiled"]
    assert reply["content"].endswith(
        'I couldn\'t find "dragonfruit smoothie" in the food database, so I left it out.'
    )


def test_no_food_found_means_no_draft(client, auth_headers, parser, coach):
    parser({"is_food_log": True, "meal": None, "items": [
        {"food_name": "dragonfruit smoothie", "quantity": 1, "unit": "cup"},
        {"food_name": "moon cake", "quantity": 2, "unit": "piece"},
    ]})
    reply = say(client, auth_headers).json()
    assert reply["food_draft"] is None
    assert reply["content"].startswith('I couldn\'t find "dragonfruit smoothie" and "moon cake"')
    assert coach.calls == 0


@pytest.mark.parametrize("answer", [
    NOT_A_REPORT, "no json here", "{not json}", '["a", {"b": 1}]', {"is_food_log": True, "items": []}
])
def test_questions_and_bad_parser_answers_get_a_normal_coach_reply(client, auth_headers, parser, coach, answer):
    parser(answer)
    reply = say(client, auth_headers, "What should I have for dinner?").json()
    assert reply["content"] == "Coach answer"
    assert reply["food_draft"] is None


class FailingLLM:
    async def ainvoke(self, messages):
        raise TimeoutError("provider down")


@pytest.mark.parametrize("llm", [None, FailingLLM()])
def test_a_missing_or_failing_parser_falls_back_to_the_coach(client, auth_headers, coach, monkeypatch, llm):
    monkeypatch.setattr(food_report_parser, "get_openrouter_llm", lambda: llm)
    reply = say(client, auth_headers).json()
    assert (reply["content"], reply["food_draft"]) == ("Coach answer", None)


def test_messages_without_food_words_skip_the_parser(client, auth_headers, parser, coach):
    fake = parser(EGGS_MILK_TOAST)
    assert say(client, auth_headers, "Why is fiber good for me?").json()["content"] == "Coach answer"
    assert fake.calls == 0


@pytest.mark.parametrize("hour", [-1, 24, "8am"])
def test_local_hour_is_validated(client, auth_headers, hour):
    response = client.post("/coach/message", json={"message": "I ate an egg", "local_hour": hour},
                           headers=auth_headers)
    assert response.status_code == 422


# ---------- POST /coach/messages/{id}/log ----------


def test_logging_a_draft_saves_the_meal_and_links_it(client, auth_headers, parser):
    message = draft_message(client, auth_headers, parser)
    response = client.post(f"/coach/messages/{message['id']}/log", json=log_body("lunch"),
                           headers=auth_headers)

    assert response.status_code == 200, response.text
    logged = response.json()["food_log"]
    assert logged["meal_type"] == "lunch"
    assert logged["total_calories"] == 155
    day = client.get("/food-log/today", headers=auth_headers).json()
    assert [item["food_name"] for log in day["lunch"] for item in log["items"]] == [
        "Egg, whole, cooked, hard-boiled"
    ]
    history = client.get("/coach/history", headers=auth_headers).json()
    assert history[-1]["food_log"]["id"] == logged["id"]


def test_a_draft_is_logged_only_once(client, auth_headers, parser):
    message = draft_message(client, auth_headers, parser)
    url = f"/coach/messages/{message['id']}/log"
    assert client.post(url, json=log_body(), headers=auth_headers).status_code == 200
    second = client.post(url, json=log_body(), headers=auth_headers)
    assert second.status_code == 409
    assert second.json() == {"detail": "This food is already logged."}


def test_another_users_draft_cannot_be_logged(client, auth_headers, other_auth_headers, parser):
    message = draft_message(client, auth_headers, parser)
    response = client.post(f"/coach/messages/{message['id']}/log", json=log_body(),
                           headers=other_auth_headers)
    assert response.status_code == 404
    assert client.get("/food-log/today", headers=other_auth_headers).json()["total_calories"] == 0


def test_messages_without_a_draft_cannot_be_logged(client, auth_headers, coach):
    reply = say(client, auth_headers, "Why is fiber good for me?").json()
    history = client.get("/coach/history", headers=auth_headers).json()
    for message_id in (reply["id"], history[0]["id"], 99999):
        response = client.post(f"/coach/messages/{message_id}/log", json=log_body(), headers=auth_headers)
        assert response.status_code == 404


@pytest.mark.parametrize("body", [
    log_body(meal="brunch"),
    log_body(items=[]),
    {"meal_type": "breakfast", "items": [{"food_name": "Egg", "quantity": 0}]},
    {"meal_type": "breakfast", "items": [{"food_name": "Egg", "calories": -5}]},
])
def test_log_body_is_validated(client, auth_headers, parser, body):
    message = draft_message(client, auth_headers, parser)
    response = client.post(f"/coach/messages/{message['id']}/log", json=body, headers=auth_headers)
    assert response.status_code == 422


def test_logging_requires_auth(client):
    assert client.post("/coach/messages/1/log", json=log_body()).status_code == 401


# ---------- Units ----------


def test_count_units_become_verified_portions(db_session):
    report = FoodReport(meal=None, foods=[
        ReportedFood("egg, whole, cooked", 3, "piece"),
        ReportedFood("chicken breast, cooked, roasted", 1, "piece"),
        ReportedFood("rice, white, cooked", 150, "g"),
        ReportedFood("milk, whole", 0.5, "l"),
    ])
    items = coach_food_service.build_draft(db_session, report, local_hour=13).draft["items"]
    assert [(item["serving_size"], item["serving_unit"]) for item in items] == [
        (3, "large egg"), (1, "breast"), (150, "g"), (0.5, "L")
    ]


@pytest.mark.parametrize("message,expected", [
    ("I ate 2 eggs", True), ("had a banana", True), ("2 slices of toast", True),
    ("breakfast was oats", True), ("Why is fiber good?", False), ("hello coach", False),
])
def test_only_likely_food_reports_reach_the_parser(message, expected):
    assert food_report_parser.might_report_food(message) is expected


def test_parser_output_is_cleaned():
    report = food_report_parser.to_report({"is_food_log": True, "meal": "Brunch", "items": [
        {"food_name": "  egg  ", "quantity": "2", "unit": " EGG "},
        {"food_name": "", "quantity": 1, "unit": "g"},
        {"food_name": "rice", "quantity": -1, "unit": "g"},
        {"food_name": "milk", "quantity": "lots", "unit": "cup"},
        "junk",
    ]}, max_items=10)
    assert report == FoodReport(meal=None, foods=[ReportedFood("egg", 2.0, "egg")])
