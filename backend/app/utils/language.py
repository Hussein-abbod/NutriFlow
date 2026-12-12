"""
The language the user reads the app in. The frontend sends it as `Accept-Language` on every
request; the API answers its error messages, coach replies and meal advice in it.
"""

import re
from typing import Literal

from fastapi import Request

Language = Literal["en", "ar"]
DEFAULT_LANGUAGE: Language = "en"

_ARABIC_LETTER = re.compile(r"[\u0600-\u06FF]")
_LATIN_LETTER = re.compile(r"[A-Za-z]")


def parse_accept_language(header: str | None) -> Language:
    """The first supported language in an `Accept-Language` header (q-values in order), else English."""
    if not header:
        return DEFAULT_LANGUAGE
    ranked: list[tuple[float, int, str]] = []
    for position, part in enumerate(header.split(",")):
        tag, _, params = part.strip().partition(";")
        quality = 1.0
        if params.strip().startswith("q="):
            try:
                quality = float(params.strip()[2:])
            except ValueError:
                quality = 0.0
        ranked.append((-quality, position, tag.strip().lower().split("-")[0]))
    for _, _, code in sorted(ranked):
        if code == "ar":
            return "ar"
        if code == "en":
            return "en"
    return DEFAULT_LANGUAGE


def request_language(request: Request) -> Language:
    """FastAPI dependency: the language of the current request."""
    return parse_accept_language(request.headers.get("accept-language"))


def message_language(text: str, fallback: Language) -> Language:
    """
    The language a chat message is written in, so the coach answers in it: Arabic letters ->
    Arabic, only Latin letters -> English, neither (e.g. "2") -> the app's language.
    """
    if _ARABIC_LETTER.search(text):
        return "ar"
    if _LATIN_LETTER.search(text):
        return "en"
    return fallback


# Added to every AI prompt that writes text the user reads.
LANGUAGE_INSTRUCTIONS: dict[Language, str] = {
    "en": "Write in English.",
    "ar": (
        "Write in simple Modern Standard Arabic, with Western digits (1, 2, 3) for numbers. "
        "Write units in Arabic words, never kcal or g: سعرة حرارية (or سعرة), غرام, مل."
    ),
}
