"""
English + Arabic: the API reads `Accept-Language` and answers errors, goal messages, meal
advice and the coach in that language. Language models are faked.
"""

import json

import pytest
from langchain_core.messages import AIMessage

from app.services import advice_agent, coach_agent, coach_food_service, food_report_parser
from app.services.coach_replies import draft_reply
from app.services.food_report_parser import FoodReport, ReportedFood
from app.utils.language import message_language, parse_accept_language
from app.utils.translations import translate
from tests.helpers import VALID_PROFILE, submit

ARABIC = {"Accept-Language": "ar"}


class ScriptedLLM:
    """Records the prompts and answers every one with the same text."""

    def __init__(self, reply: str):
        self.reply = reply
        self.prompts: list[list] = []

    async def ainvoke(self, messages):
        self.prompts.append(messages)
        return AIMessage(content=self.reply)


@pytest.fixture
def coach(monkeypatch) -> ScriptedLLM:
    fake = ScriptedLLM("جواب المدرب")
    monkeypatch.setattr(coach_agent, "get_openrouter_llm", lambda: fake)
    return fake


@pytest.fixture
def parser(monkeypatch):
    def use(answer: dict) -> ScriptedLLM:
        fake = ScriptedLLM(json.dumps(answer, ensure_ascii=False))
        monkeypatch.setattr(food_report_parser, "get_openrouter_llm", lambda: fake)
        return fake

    return use


def ask(client, headers, message, language="ar"):
    return client.post(
        "/coach/message",
        json={"message": message, "local_hour": 8},
        headers={**headers, "Accept-Language": language},
    )


# ---------- Reading the language ----------


@pytest.mark.parametrize("header,expected", [
    (None, "en"), ("", "en"), ("ar", "ar"), ("ar-SA,en;q=0.8", "ar"), ("en-US,ar;q=0.5", "en"),
    ("fr-FR,ar;q=0.7,en;q=0.5", "ar"), ("en;q=0.2,ar;q=0.9", "ar"), ("de", "en"), ("ar;q=oops,en", "en"),
])
def test_the_first_supported_language_wins(header, expected):
    assert parse_accept_language(header) == expected


@pytest.mark.parametrize("text,expected", [
    ("أكلت بيضتين", "ar"), ("I ate 2 eggs", "en"), ("2", "ar"), ("Ok شكرا", "ar"),
])
def test_a_message_is_answered_in_its_own_language(text, expected):
    assert message_language(text, fallback="ar") == expected


# ---------- Errors ----------


def test_errors_come_back_in_arabic(client):
    body = {"email": "nobody@example.com", "password": "wrong-pass-1"}
    response = client.post("/auth/login", json=body, headers=ARABIC)
    assert response.status_code == 401
    assert response.json()["detail"] == "البريد الإلكتروني أو كلمة المرور غير صحيحة."


def test_errors_stay_english_by_default(client):
    response = client.post("/auth/login", json={"email": "nobody@example.com", "password": "wrong-pass-1"})
    assert response.json()["detail"] == "Invalid email or password."


def test_our_validation_messages_come_back_in_arabic(client, auth_headers):
    response = client.post("/coach/message", json={}, headers={**auth_headers, **ARABIC})
    assert response.status_code == 422
    assert response.json()["detail"][0]["msg"] == "أرسل رسالة أو اختر وجبة لمناقشتها."


@pytest.mark.parametrize("english,arabic", [
    ('You already have a food called "Soup".', 'لديك بالفعل طعام باسم "Soup".'),
    ("No food found for barcode: 123", "لم يتم العثور على طعام بالباركود: 123"),
    (
        "To lose weight, your target must be below your current weight (80 kg).",
        "لخسارة الوزن، يجب أن يكون هدفك أقل من وزنك الحالي (80 كغ).",
    ),
])
def test_messages_with_values_keep_their_values(english, arabic):
    assert translate(english, "ar") == arabic


def test_unknown_messages_are_left_as_they_are():
    assert translate("Brand new message", "ar") == "Brand new message"


def test_the_goal_check_answers_in_arabic(client, auth_headers):
    assert client.post("/onboarding/profile", json=VALID_PROFILE, headers=auth_headers).status_code == 200
    goal = {"goal_type": "lose_weight", "target_weight_kg": 50, "goal_period_weeks": 4}
    response = client.post("/onboarding/goal", json=goal, headers={**auth_headers, **ARABIC})
    assert response.status_code == 200
    assert response.json()["is_feasible"] is False
    assert response.json()["message"].startswith("خسارة 20.0 كغ في 4 أسابيع")


# ---------- Meal advice ----------


def test_meal_advice_is_asked_for_in_arabic(client, onboarded_headers, monkeypatch):
    advice_args = {}

    def fake_advice(**kwargs):
        advice_args.update(kwargs)
        return "وجبة جيدة!"

    monkeypatch.setattr(advice_agent, "generate_meal_advice", fake_advice)
    response = submit(client, {**onboarded_headers, **ARABIC})
    assert response.json()["ai_advice"] == "وجبة جيدة!"
    assert advice_args["language"] == "ar"


def test_advice_without_a_model_is_in_arabic(client, onboarded_headers):
    advice = submit(client, {**onboarded_headers, **ARABIC}).json()["ai_advice"]
    assert advice.startswith("سجّلت الفطور بـ 260 سعرة.")


# ---------- Coach ----------


def test_the_coach_is_told_to_answer_short_and_in_arabic(client, auth_headers, coach):
    response = ask(client, auth_headers, "ماذا آكل على العشاء؟")
    assert response.json()["content"] == "جواب المدرب"
    system_prompt = coach.prompts[0][0].content
    assert "Modern Standard Arabic" in system_prompt
    assert "never kcal or g: سعرة حرارية" in system_prompt
    assert "1-3 short sentences" in system_prompt
    assert "ask ONE short question" in system_prompt


def test_an_english_message_gets_english_in_the_arabic_app(client, auth_headers, coach):
    ask(client, auth_headers, "What should I eat for dinner?")
    assert "Write in English." in coach.prompts[0][0].content


def test_an_arabic_food_report_becomes_a_draft_with_an_arabic_reply(client, auth_headers, parser, coach):
    parser({"is_food_log": True, "meal": None, "question": None, "items": [
        {"food_name": "egg, whole, cooked", "said_as": "بيض", "quantity": 2, "unit": "egg"},
        {"food_name": "moon cake", "said_as": "كعكة القمر", "quantity": 1, "unit": "piece"},
    ]})
    reply = ask(client, auth_headers, "أكلت بيضتين وكعكة القمر").json()

    assert [item["food_name"] for item in reply["food_draft"]["items"]] == ["Egg, whole, cooked, hard-boiled"]
    assert reply["content"] == 'وجدت عنصرًا واحدًا لـالفطور. راجع الكميات ثم أضفها. لم أجد "كعكة القمر"، لذلك لم أضفه.'
    assert not coach.prompts


def test_a_vague_food_report_gets_one_question_back(client, auth_headers, parser, coach):
    parser({"is_food_log": True, "meal": None, "items": [], "question": "ماذا أكلت بالضبط؟"})
    reply = ask(client, auth_headers, "أكلت شي").json()
    assert (reply["content"], reply["food_draft"]) == ("ماذا أكلت بالضبط؟", None)
    assert not coach.prompts


def test_the_question_follows_the_foods_it_found(db_session):
    report = FoodReport(
        meal="lunch", foods=[ReportedFood("egg, whole, cooked", 2, "egg")], question="What else did you have?"
    )
    reply = coach_food_service.build_draft(db_session, report, local_hour=None).reply
    assert reply == "Found 1 item for lunch. Check the amounts, then add them. What else did you have?"


def test_a_food_that_is_not_found_is_asked_about_again():
    assert draft_reply(0, None, ["dragonfruit"], "en").endswith("Can you describe it another way?")
    assert draft_reply(0, None, ["فاكهة التنين", "كعكة"], "ar") == (
        'لم أجد "فاكهة التنين" و"كعكة" في قاعدة الأطعمة. هل يمكنك وصفه بطريقة أخرى؟'
    )


@pytest.mark.parametrize("message", ["أكلت بيضتين", "وتغديت رز", "شربت حليب", "٢ بيض"])
def test_arabic_food_reports_reach_the_parser(message):
    assert food_report_parser.might_report_food(message)


def test_a_question_alone_is_a_report_and_a_long_one_is_cut():
    report = food_report_parser.to_report({"is_food_log": True, "items": [], "question": "x" * 500}, 10)
    assert report is not None and report.foods == [] and len(report.question) == 300
