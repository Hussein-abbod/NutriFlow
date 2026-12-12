"""
The hand-written food dictionaries in `app/data/` (each file explains itself in "_about"):

- `food_terms_ar_en.json`: Arabic food words, standard and dialect, to English catalog words.
  Searches use it before the translation model, because a model alone guesses wrong on single
  words ("خيار" is "cucumber" here, not "choice").
- `food_terms_en_ar.json`: parts of catalog food names to Arabic, for the names people see.
"""

from dataclasses import dataclass
from functools import lru_cache
import json
from pathlib import Path

from app.utils.arabic import has_arabic, normalize, without_prefix

DATA_DIR = Path(__file__).resolve().parents[1] / "data"
MAX_PHRASE_WORDS = 4
_ARTICLE = "ال"
_PUNCTUATION = "،,.؟?!؛;:()\"'"


def _load(file_name: str) -> dict[str, str]:
    entries = json.loads((DATA_DIR / file_name).read_text(encoding="utf-8"))
    return {key: value for key, value in entries.items() if not key.startswith("_")}


@lru_cache(maxsize=1)
def arabic_to_english() -> dict[str, str]:
    terms = _load("food_terms_ar_en.json")
    return {normalize(arabic): english for arabic, english in terms.items()}


@lru_cache(maxsize=1)
def english_to_arabic() -> dict[str, str]:
    terms = _load("food_terms_en_ar.json")
    return {english.strip().lower(): arabic for english, arabic in terms.items()}


@dataclass(frozen=True)
class QueryPart:
    """English words the dictionary gave, or Arabic words it does not know.

    `key` is the normalized form of unknown words, without "ال", for the translations cache;
    `text` keeps them as typed, which the translation model reads better.
    """
    text: str
    known: bool
    key: str = ""


def _without_article(word: str) -> str:
    return word[len(_ARTICLE):] if word.startswith(_ARTICLE) and len(word) > 3 else word


def _lookup(words: list[str]) -> str | None:
    terms = arabic_to_english()
    if len(words) == 1:
        return next((terms[form] for form in without_prefix(words[0]) if form in terms), None)
    phrase = " ".join(words)
    if phrase in terms:
        return terms[phrase]
    # "الدجاج المشوي" / "والرز الابيض": the phrase without "ال" on each word, "و" on the first.
    first = words[0][1:] if words[0].startswith("و") and len(words[0]) > 3 else words[0]
    bare = " ".join(_without_article(word) for word in [first, *words[1:]])
    return terms.get(bare)


def _words(query: str) -> list[tuple[str, str]]:
    """(normalized, as typed) for each word of the query."""
    pairs: list[tuple[str, str]] = []
    for token in query.split():
        normalized = normalize(token).split()
        if len(normalized) == 1:
            pairs.append((normalized[0], token.strip(_PUNCTUATION)))
        else:  # punctuation inside the token ("رز،دجاج") split it
            pairs.extend((word, word) for word in normalized)
    return pairs


def _longest_match(words: list[str], start: int) -> tuple[str | None, int]:
    if not has_arabic(words[start]):  # numbers and English words stay as they are
        return words[start], 1
    for size in range(min(MAX_PHRASE_WORDS, len(words) - start), 0, -1):
        match = _lookup(words[start:start + size])
        if match is not None:
            return match, size
    return None, 1


def split_query(query: str) -> list[QueryPart]:
    """Read a query left to right, taking the longest phrase the dictionary knows each time."""
    pairs = _words(query)
    words = [normalized for normalized, _ in pairs]
    parts: list[QueryPart] = []
    unknown: list[tuple[str, str]] = []

    def flush_unknown() -> None:
        if unknown:
            parts.append(QueryPart(
                " ".join(typed for _, typed in unknown),
                known=False,
                key=" ".join(_without_article(normalized) for normalized, _ in unknown),
            ))
            unknown.clear()

    index = 0
    while index < len(words):
        match, length = _longest_match(words, index)
        if match is None:
            unknown.append(pairs[index])
        else:
            flush_unknown()
            parts.append(QueryPart(match, known=True))
        index += length
    flush_unknown()
    return parts
