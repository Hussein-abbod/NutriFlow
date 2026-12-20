"""
LLM configuration for NutriFlow.

Initializes:
  - OpenRouter (OPENROUTER_MODEL, default openai/gpt-6.2-sol) — foods in a photo, a written meal or
    a chat message, and the coach's answers
  - Groq (GROQ_MODEL, default openai/gpt-oss-120b)            — advice after a logged meal
"""

import logging

from app.config import get_settings

logger = logging.getLogger(__name__)

settings = get_settings()

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
# The settings used for photos and meal text in the test (evaluation/scripts/models.py). The model does not support
# `temperature`, so none is sent. Thinking tokens count towards max_tokens.
OPENROUTER_REQUEST = {"reasoning": {"effort": "low"}, "max_tokens": 4000}
# A call and its retry must fit in the 60 seconds the web app waits.
OPENROUTER_TIMEOUT_SECONDS = 25
OPENROUTER_RETRIES = 1


def get_groq_llm():
    """Return a ChatGroq instance for the configured GROQ_MODEL."""
    if not settings.GROQ_API_KEY:
        return None
    try:
        from langchain_groq import ChatGroq
        return ChatGroq(
            model=settings.GROQ_MODEL,
            api_key=settings.GROQ_API_KEY,
            temperature=0.3,
            # Thinking counts towards this, and adding up a meal's calories takes a lot of it: with
            # 1,024 half of the trial answers came back empty or cut off.
            max_tokens=4000,
        )
    except Exception:
        return None


def get_openrouter_llm():
    """Return a ChatOpenAI instance for the configured OPENROUTER_MODEL."""
    if not settings.OPENROUTER_API_KEY:
        logger.warning("OPENROUTER_API_KEY is not set: photos, meal text and the coach do not work.")
        return None
    try:
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(
            model=settings.OPENROUTER_MODEL,
            api_key=settings.OPENROUTER_API_KEY,
            base_url=OPENROUTER_BASE_URL,
            timeout=OPENROUTER_TIMEOUT_SECONDS,
            max_retries=OPENROUTER_RETRIES,
            # As extra_body: ChatOpenAI would rename max_tokens, and send `reasoning` to another API.
            extra_body=OPENROUTER_REQUEST,
        )
    except Exception as exc:  # a missing package or a setting it rejects
        logger.warning("The OpenRouter model is not available: %s", type(exc).__name__)
        return None
