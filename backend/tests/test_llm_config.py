"""Which model each AI function uses, and exactly what is sent to it (no real calls)."""

import asyncio
import json

import httpx
import pytest
from langchain_core.messages import AIMessage

from app.models.coach_message import CoachMessage, MessageRole
from app.services import advice_agent, coach_agent, food_recognition, food_report_parser, llm_config

# conftest replaces these in every test; keep the real ones. Building a client makes no network call.
real_get_groq_llm = llm_config.get_groq_llm
real_get_openrouter_llm = llm_config.get_openrouter_llm

TESTED_SETTINGS = {"model": "openai/gpt-6.2-sol", "reasoning": {"effort": "low"}, "max_tokens": 4000}
FOODS = '[{"food_name": "rice, cooked", "estimated_quantity": 150, "quantity": 150, "unit": "g"}]'


class FakeOpenRouter:
    """Records the requests the app's real client sends, and gives every one the same answer."""

    def __init__(self):
        self.requests: list[httpx.Request] = []
        self.say(FOODS)

    def say(self, text: str) -> None:
        message = {"role": "assistant", "content": text}
        self.answer = httpx.Response(200, json={
            "id": "1", "object": "chat.completion", "created": 1, "model": "openai/gpt-6.2-sol",
            "choices": [{"index": 0, "finish_reason": "stop", "message": message}],
        })

    async def handle(self, request: httpx.Request) -> httpx.Response:
        await request.aread()
        self.requests.append(request)
        return self.answer


def sent(request: httpx.Request) -> tuple[dict, list[dict]]:
    """(model and settings, messages) of a request."""
    body = json.loads(request.content)
    body.pop("stream", None)
    return body, body.pop("messages")


@pytest.fixture
def openrouter(monkeypatch) -> FakeOpenRouter:
    server = FakeOpenRouter()
    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", lambda _, request: server.handle(request))
    monkeypatch.setattr(llm_config.settings, "OPENROUTER_API_KEY", "sk-or-test")
    for module in (advice_agent, coach_agent, food_report_parser):
        monkeypatch.setattr(module, "get_openrouter_llm", real_get_openrouter_llm)
    return server


def test_groq_llm_uses_the_configured_model(monkeypatch):
    monkeypatch.setattr(llm_config.settings, "GROQ_API_KEY", "gsk_test")
    monkeypatch.setattr(llm_config.settings, "GROQ_MODEL", "openai/gpt-oss-20b")

    llm = real_get_groq_llm()

    assert llm is not None
    assert llm.model_name == "openai/gpt-oss-20b"


def test_groq_llm_is_off_without_a_key(monkeypatch):
    monkeypatch.setattr(llm_config.settings, "GROQ_API_KEY", "")

    assert real_get_groq_llm() is None


def test_openrouter_is_off_without_a_key(monkeypatch):
    monkeypatch.setattr(llm_config.settings, "OPENROUTER_API_KEY", "")

    assert real_get_openrouter_llm() is None


def test_a_photo_is_sent_with_the_tested_settings(openrouter):
    foods = asyncio.run(advice_agent.identify_foods_from_image("aaaa", "image/png"))

    assert foods == json.loads(FOODS)
    (request,) = openrouter.requests
    assert str(request.url) == "https://openrouter.ai/api/v1/chat/completions"
    assert request.headers["authorization"] == "Bearer sk-or-test"
    settings, (message,) = sent(request)
    assert message["content"][0] == {"type": "text", "text": food_recognition.PHOTO_PROMPT}
    assert message["content"][1]["image_url"]["url"] == "data:image/png;base64,aaaa"
    # Nothing else: no temperature, and max_tokens under the name used in the evaluation.
    assert settings == TESTED_SETTINGS


def test_meal_text_goes_to_the_same_model(openrouter):
    foods = asyncio.run(advice_agent.parse_food_text("150 g rice"))

    assert foods == [{"food_name": "rice, cooked", "quantity": 150.0, "unit": "g"}]
    settings, messages = sent(openrouter.requests[0])
    assert settings == TESTED_SETTINGS
    assert messages[0] == {"role": "system", "content": food_recognition.TEXT_PROMPT}


def test_food_in_a_coach_message_is_read_with_the_same_settings(openrouter):
    openrouter.say('{"is_food_log": true, "items": [{"food_name": "egg, whole, cooked", "quantity": 2, "unit": "egg"}]}')

    report = asyncio.run(food_report_parser.parse_food_report("I ate 2 eggs", max_items=5))

    assert [(food.name, food.quantity, food.unit) for food in report.foods] == [("egg, whole, cooked", 2, "egg")]
    settings, messages = sent(openrouter.requests[0])
    assert settings == TESTED_SETTINGS
    assert messages == [
        {"role": "system", "content": food_report_parser.SYSTEM_PROMPT},
        {"role": "user", "content": "I ate 2 eggs"},
    ]


def test_coach_answers_use_the_same_model(openrouter):
    openrouter.say("Try grilled fish.")
    earlier = [
        CoachMessage(role=MessageRole.USER, content="Hi"),
        CoachMessage(role=MessageRole.ASSISTANT, content="Hello!"),
    ]

    assert asyncio.run(coach_agent.generate_reply("CONTEXT", earlier, "Dinner?")) == "Try grilled fish."
    settings, messages = sent(openrouter.requests[0])
    assert settings == TESTED_SETTINGS
    assert [message["role"] for message in messages] == ["system", "user", "assistant", "user"]


def test_meal_advice_stays_on_groq(openrouter, monkeypatch):
    class Groq:
        def invoke(self, messages):
            return AIMessage(content="Good lunch. Try fish for dinner.")

    monkeypatch.setattr(advice_agent, "get_groq_llm", Groq)
    advice = advice_agent.generate_meal_advice(
        meal_type="lunch", food_items_summary="Rice (200g)", calories=260, protein=5, carbs=56, fat=1,
        remaining_calories=1740, remaining_protein=45, goal_type="lose_weight", allergies=[],
    )

    assert advice == "Good lunch. Try fish for dinner."
    assert openrouter.requests == []


@pytest.mark.parametrize(
    "answer",
    [
        httpx.Response(401, json={"error": {"message": "bad key"}}),
        httpx.Response(402, json={"error": {"message": "no credit"}}),
        # OpenRouter can report a provider error inside a 200 response.
        httpx.Response(200, json={"error": {"message": "provider down", "code": 502}}),
    ],
)
def test_openrouter_errors_use_the_fallback_and_hide_the_key(openrouter, caplog, answer):
    openrouter.answer = answer

    assert asyncio.run(advice_agent.identify_foods_from_image("aaaa")) == []
    assert asyncio.run(advice_agent.parse_food_text("my lunch")) == [
        {"food_name": "my lunch", "quantity": 100.0, "unit": "g"}
    ]
    assert asyncio.run(food_report_parser.parse_food_report("I ate 2 eggs", max_items=5)) is None
    with pytest.raises(coach_agent.CoachUnavailableError):
        asyncio.run(coach_agent.generate_reply("CONTEXT", [], "Dinner?"))
    assert "recognition failed" in caplog.text
    assert "sk-or-test" not in caplog.text
