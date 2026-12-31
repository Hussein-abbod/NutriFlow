"""The AI functions behind meal advice, photo recognition and meal text (models faked)."""

import asyncio

import pytest
from langchain_core.messages import AIMessage

from app.services import advice_agent, food_recognition


class FakeLLM:
    """Answers every prompt with the same content, or fails."""

    def __init__(self, content="", error: Exception | None = None):
        self.content = content
        self.error = error

    def invoke(self, messages):
        if self.error:
            raise self.error
        return AIMessage(content=self.content)

    async def ainvoke(self, messages):
        return self.invoke(messages)


def advice(monkeypatch, llm, allergies=(), language="en") -> str:
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: llm)
    return advice_agent.generate_meal_advice(
        meal_type="lunch", food_items_summary="Rice (200g)", calories=260, protein=5, carbs=56, fat=1,
        remaining_calories=1740, remaining_protein=45, goal_type="lose_weight",
        allergies=list(allergies), language=language,
    )


# ---------- Meal advice ----------


def test_safe_advice_is_returned(monkeypatch):
    text = "Good meal. Try grilled chicken next."
    assert advice(monkeypatch, FakeLLM(f"  {text} "), ["Milk/Dairy"]) == text


@pytest.mark.parametrize(
    "unsafe, allergies, language, expected",
    [
        ("Nice! Add yogurt to dinner.", ["Milk/Dairy"], "en", "You logged lunch with 260 kcal."),
        ("وجبة جيدة. أضف الجبن إلى العشاء.", ["Milk/Dairy"], "ar", "260 سعرة"),
    ],
)
def test_advice_with_an_allergen_is_replaced(monkeypatch, unsafe, allergies, language, expected):
    result = advice(monkeypatch, FakeLLM(unsafe), allergies, language)
    assert expected in result
    assert unsafe not in result


@pytest.mark.parametrize("llm", [None, FakeLLM("  "), FakeLLM(error=RuntimeError("down"))])
def test_advice_falls_back_when_the_model_fails(monkeypatch, llm):
    assert advice(monkeypatch, llm).startswith("You logged lunch with 260 kcal.")


def advice_request(**changes) -> tuple[str, str]:
    """(system prompt, user prompt) for a logged meal."""
    meal = {"meal_type": "lunch", "food_items_summary": "Rice (200g)", "calories": 260, "protein": 5, "carbs": 56,
            "fat": 1, "remaining_calories": 740.4, "remaining_protein": 45, "goal_type": "lose_weight", "allergies": []}
    system, user = advice_agent.meal_advice_messages(**(meal | changes))
    return system.content, user.content


def test_the_model_is_told_what_is_left_and_the_allergies():
    _, request = advice_request(allergies=["Eggs", "Soy"])
    assert "Remaining today: 740kcal, 45g protein." in request
    assert "Allergies: Eggs, Soy." in request


@pytest.mark.parametrize(
    "meal_type, left, expected",
    [
        ("breakfast", 1500, "about half of the calories left"),
        ("lunch", 700, "dinner, the last main meal"),
        ("dinner", 300, "no other big meal"),
        ("snack", 700, "the next meal"),
        ("lunch", 0, "used up"),
        ("dinner", 49, "used up"),
    ],
)
def test_the_suggestion_depends_on_the_meal_and_the_room_left(meal_type, left, expected):
    system, _ = advice_request(meal_type=meal_type, remaining_calories=left)
    assert expected in system


def test_earlier_tips_are_shown_only_when_there_are_some():
    assert "last tips" not in advice_request()[1]
    _, request = advice_request(recent_advice=["Try\nsoup.", "x" * 1000])
    assert "- Try soup.\n" in request
    assert "x" * advice_agent.RECENT_TIP_MAX_LENGTH in request
    assert "x" * (advice_agent.RECENT_TIP_MAX_LENGTH + 1) not in request


# ---------- Photo ----------


@pytest.mark.parametrize(
    "content, expected",
    [
        ('```json\n[{"food_name": "rice", "estimated_quantity": 100, "unit": "g"}]\n```',
         [{"food_name": "rice", "estimated_quantity": 100, "unit": "g"}]),
        ([{"type": "text", "text": '[{"food_name": "rice"}]'}], [{"food_name": "rice"}]),
        ("I see no food.", []),
        ('[{"food_name": "rice", ]', []),
    ],
)
def test_photo_answers(monkeypatch, content, expected):
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: FakeLLM(content))
    assert asyncio.run(advice_agent.identify_foods_from_image("aaaa")) == expected


def test_a_failed_photo_call_gives_no_foods(monkeypatch):
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: FakeLLM(error=RuntimeError("down")))
    assert asyncio.run(advice_agent.identify_foods_from_image("aaaa")) == []


# ---------- Meal text ----------


def test_text_answer(monkeypatch):
    answer = '[{"food_name": "egg, whole", "quantity": 2, "unit": "EGG"}, {"food_name": "rice", "quantity": -5}, {"food_name": ""}]'
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: FakeLLM(answer))
    assert asyncio.run(advice_agent.parse_food_text("2 eggs and rice")) == [
        {"food_name": "egg, whole", "quantity": 2.0, "unit": "egg"},
        {"food_name": "rice", "quantity": 100.0, "unit": "g"},
    ]


@pytest.mark.parametrize("amount", ['"quantity": null, "unit": null', '"quantity": null, "unit": "piece"', '"unit": "piece"',
                                    '"quantity": 0, "unit": "cup"'])
def test_a_food_without_an_amount_is_100_g(amount):
    answer = f'[{{"food_name": "chicken, cooked", {amount}}}]'
    assert food_recognition.read_text_answer(answer) == [
        {"food_name": "chicken, cooked", "quantity": 100.0, "unit": "g"}
    ]


@pytest.mark.parametrize("llm", [None, FakeLLM("sorry"), FakeLLM("[]"), FakeLLM(error=RuntimeError("down"))])
def test_unreadable_text_becomes_one_food(monkeypatch, llm):
    monkeypatch.setattr(advice_agent, "get_openrouter_llm", lambda: llm)
    assert asyncio.run(advice_agent.parse_food_text("my lunch")) == [
        {"food_name": "my lunch", "quantity": 100.0, "unit": "g"}
    ]


@pytest.mark.parametrize("answer", ["none", "[1, 2]", '[{"food_name": "x", "quantity": "two"}]', "[broken]"])
def test_invalid_text_answers_are_reported(answer):
    with pytest.raises(food_recognition.InvalidAnswerError):
        food_recognition.read_text_answer(answer)
