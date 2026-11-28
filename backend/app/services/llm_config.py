"""
LLM configuration for NutriFlow.

Initializes:
  - Groq (GROQ_MODEL, default openai/gpt-oss-120b) — coach chat, text parsing, meal advice
  - Gemini 2.5 Flash                               — image / vision analysis
"""

from app.config import get_settings

settings = get_settings()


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
            # Reasoning models spend part of this on thinking; too low leaves an empty reply.
            max_tokens=1024,
        )
    except Exception:
        return None


def get_gemini_llm():
    """Return a ChatGoogleGenerativeAI instance (gemini-2.5-flash)."""
    if not settings.GEMINI_API_KEY:
        return None
    try:
        from langchain_google_genai import ChatGoogleGenerativeAI
        return ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=settings.GEMINI_API_KEY,
            temperature=0.1,
        )
    except Exception:
        return None
