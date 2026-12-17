"""Words of food names and queries, shared by the food search and its ranking."""

from dataclasses import dataclass
import re

_WORD = re.compile(r"[a-z0-9%]+")


@dataclass(frozen=True)
class ParsedQuery:
    food_words: tuple[str, ...]
    modifiers: tuple[str, ...]


def stem(word: str) -> str:
    """Fold plurals so the query and the catalog compare the same form."""
    if len(word) > 4 and word.endswith("ies"):
        return word[:-3] + "y"  # berries -> berry
    if len(word) > 4 and word.endswith("oes"):
        return word[:-2]  # tomatoes -> tomato
    if len(word) > 4 and word.endswith(("ches", "shes", "sses", "xes", "zes")):
        return word[:-2]  # peaches -> peach
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us", "is")):
        return word[:-1]  # eggs -> egg, olives -> olive
    return word


def words_of(text: str) -> set[str]:
    """Stemmed words of catalog text; "chick-peas" also gives "chickpea"."""
    words: set[str] = set()
    for chunk in text.lower().split():
        parts = _WORD.findall(chunk)
        words.update(stem(part) for part in parts)
        if len(parts) > 1:
            words.add(stem("".join(parts)))
    return words


def main_segment(text: str) -> str:
    """The part that names the food ("salsa, red"). Brackets can hold another name for it:
    "Tangerines, (mandarin oranges), raw"."""
    return re.split(r",(?! \()|\b(?:with|without|in|on)\b", text)[0]


def words_in_order(text: str) -> list[str]:
    return [stem(word) for word in _WORD.findall(text.lower())]
