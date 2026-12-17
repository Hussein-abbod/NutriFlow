"""
Coach AI chat: send a message, read and clear the history. Every query is scoped to the
authenticated user.
"""

from fastapi import HTTPException, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from app.models.coach_message import CoachMessage, MessageRole
from app.models.food_log import FoodLog
from app.models.user import User
from app.schemas.coach import CoachMessageRequest
from app.services import allergy_guard, coach_agent, coach_food_service, coach_replies
from app.utils.language import Language, message_language

# Earlier messages the model sees (10 exchanges), like the old window memory.
MEMORY_WINDOW = 20
COACH_UNAVAILABLE = "Coach AI is unavailable right now. Please try again in a moment."


def recent_messages(db: Session, user: User, limit: int) -> list[CoachMessage]:
    """The user's last `limit` messages, oldest first."""
    newest_first = (
        db.query(CoachMessage)
        .filter(CoachMessage.user_id == user.id)
        .order_by(CoachMessage.created_at.desc(), CoachMessage.id.desc())
        .limit(limit)
        .all()
    )
    return list(reversed(newest_first))


def _advice_to_discuss(db: Session, user: User, food_log_id: int) -> str:
    log = db.query(FoodLog).filter(FoodLog.id == food_log_id, FoodLog.user_id == user.id).first()
    if log is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Food log not found")
    if not log.ai_advice:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This meal has no advice to discuss.")
    return log.ai_advice


def _prepare(db: Session, user: User, data: CoachMessageRequest):
    """The model's input: (user context, earlier messages, prompt, message to store first)."""
    history = recent_messages(db, user, MEMORY_WINDOW)
    if data.food_log_id is not None:
        advice = _advice_to_discuss(db, user, data.food_log_id)
        prompt = (
            f"The user wants to discuss this meal advice: {advice}. "
            "Acknowledge it briefly and wait for the user's question or feedback."
        )
        opening = CoachMessage(user_id=user.id, role=MessageRole.ASSISTANT, content=advice)
        history = [*history, opening]
    else:
        prompt = data.message
        opening = CoachMessage(user_id=user.id, role=MessageRole.USER, content=data.message)
    return coach_agent.build_user_context(db, user, query_hint=prompt), history, prompt, opening


def _store(
    db: Session, user: User, opening: CoachMessage, reply_text: str, food_draft: dict | None = None
) -> CoachMessage:
    reply = CoachMessage(
        user_id=user.id, role=MessageRole.ASSISTANT, content=reply_text, food_draft=food_draft
    )
    db.add(opening)
    db.flush()  # the opening gets the lower id, so it sorts first within the same second
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return reply


async def _safe_reply(
    user: User, context: str, history: list[CoachMessage], prompt: str, language: Language
) -> str:
    """
    The model's answer, checked against the user's allergies: an answer that suggests an
    allergen is asked for once more, then replaced by a fixed reply.
    """
    allergies = coach_agent.allergy_list(user.food_allergies)
    reply = await coach_agent.generate_reply(context, history, prompt, language)
    unsafe = allergy_guard.suggested_allergens(reply, allergies)
    if not unsafe:
        return reply
    correction = (
        f"\nIMPORTANT: your first answer suggested {', '.join(unsafe)}, but the user is allergic to "
        f"{', '.join(allergies)}. Answer again without any food that contains these allergens."
    )
    reply = await coach_agent.generate_reply(context + correction, history, prompt, language)
    if allergy_guard.suggested_allergens(reply, allergies):
        return coach_replies.allergy_reply(language)
    return reply


async def send_message(
    db: Session, user: User, data: CoachMessageRequest, app_language: Language = "en"
) -> CoachMessage:
    """
    Ask the coach and store the exchange. Nothing is stored when the model fails (503), so
    a retry does not duplicate the question.

    With `food_log_id` the meal's advice is added to the chat as a coach message and the
    coach acknowledges it; the instruction sent to the model is not stored. Database work
    runs in the threadpool (sync session), so it never blocks the event loop.

    A message that reports food the user ate ("I had 2 eggs") is answered with a food draft
    for the user to confirm (coach_food_service) instead of a model reply.

    The coach answers in the language the message is written in; a message without words
    (or a meal to discuss) gets the app's language.
    """
    if data.message is not None:
        found = await coach_food_service.find_food_draft(db, data.message, data.local_hour, app_language)
        if found is not None:
            opening = CoachMessage(user_id=user.id, role=MessageRole.USER, content=data.message)
            return await run_in_threadpool(_store, db, user, opening, found.reply, found.draft)
    context, history, prompt, opening = await run_in_threadpool(_prepare, db, user, data)
    try:
        language = message_language(data.message, app_language) if data.message else app_language
        reply_text = await _safe_reply(user, context, history, prompt, language)
    except coach_agent.CoachUnavailableError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=COACH_UNAVAILABLE) from exc
    return await run_in_threadpool(_store, db, user, opening, reply_text)


def clear_history(db: Session, user: User) -> None:
    db.query(CoachMessage).filter(CoachMessage.user_id == user.id).delete()
    db.commit()
