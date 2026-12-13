"""
Arabic food search and Arabic food names, without an LLM.

Search (Arabic -> English): the query is read with the food dictionary first; only words it
does not know go to the offline translation model, inside the sentence "أكلت ..." ("I ate ...")
so the model reads them as food ("خيار" -> cucumber, not "choice"). The English words are then
searched in the catalog like any English query.

Names (English -> Arabic): catalog names are lists of parts ("Rice, white, cooked"). Each part
comes from the glossary or the model, and is translated once: every model translation is kept
in the `translations` table, and a food's Arabic name in `foods.name_ar`.
"""

from collections.abc import Callable, Iterable
import logging
import re

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.food import Food
from app.models.food_log import FoodLogItem
from app.models.translation import SOURCE_TEXT_MAX, TRANSLATED_TEXT_MAX, Translation
from app.services import food_terms, machine_translator
from app.services.machine_translator import Direction

logger = logging.getLogger(__name__)

AR_TO_EN: Direction = "ar-en"
EN_TO_AR: Direction = "en-ar"
ARABIC_NAME_SEPARATOR = "، "

_FOOD_SENTENCE_AR = "أكلت {}"
_ENGLISH_FILLER = re.compile(
    r"^\s*(?:i\s+(?:ate|had|eat)\s+)?(?:(?:a|an|the|some|my|his|her|their|our|your)\s+)?", re.I
)
_TRAILING_PUNCTUATION = " .!?،,"
# Parenthesised notes that are not part of the food ("(Includes foods for USDA's ...)").
_NOTE = re.compile(r"\((?:includes|formerly|hcl|usda)[^)]*\)", re.I)


def _clean_english(text: str) -> str:
    return _ENGLISH_FILLER.sub("", text).strip(_TRAILING_PUNCTUATION).lower()


def _clean_arabic(text: str) -> str:
    return text.strip(_TRAILING_PUNCTUATION)


def _cached(db: Session, direction: Direction, keys: list[str]) -> dict[str, str]:
    if not keys:
        return {}
    rows = (
        db.query(Translation.source_text, Translation.translated_text)
        .filter(Translation.direction == direction, Translation.source_text.in_(keys))
        .all()
    )
    return dict(rows)


def _remember(db: Session, direction: Direction, translations: dict[str, str]) -> None:
    for source, translated in translations.items():
        db.add(Translation(direction=direction, source_text=source, translated_text=translated))
    try:
        db.commit()
    except IntegrityError:  # another request saved the same text first: theirs is as good
        db.rollback()


def _translate(
    db: Session,
    direction: Direction,
    texts: dict[str, str],
    clean: Callable[[str], str],
) -> dict[str, str]:
    """Translations of `texts` ({cache key: text to send}): cached first, then the model."""
    keys = [key for key in texts if len(key) <= SOURCE_TEXT_MAX]
    found = _cached(db, direction, keys)
    missing = [key for key in keys if key not in found]
    if not missing:
        return found
    sent = [texts[key] for key in missing]
    if direction == AR_TO_EN:
        sent = [_FOOD_SENTENCE_AR.format(text) for text in sent]
    translated = machine_translator.translate(sent, direction)
    if translated is None:
        return found
    new = {
        key: clean(text)[:TRANSLATED_TEXT_MAX]
        for key, text in zip(missing, translated)
        if clean(text)
    }
    if new:
        _remember(db, direction, new)
    return {**found, **new}


def english_query(db: Session, query: str) -> str:
    """English search words for an Arabic query ("" when nothing could be understood)."""
    parts = food_terms.split_query(query)
    unknown = {part.key: part.text for part in parts if not part.known}
    translated = _translate(db, AR_TO_EN, unknown, _clean_english) if unknown else {}
    words = [part.text if part.known else translated.get(part.key, "") for part in parts]
    return " ".join(word for word in words if word)


def name_parts(name: str) -> list[str]:
    """The parts of a catalog name, split at commas outside parentheses."""
    parts: list[str] = []
    depth = 0
    current = ""
    for char in _NOTE.sub("", name):
        depth += {"(": 1, ")": -1}.get(char, 0)
        if char == "," and depth <= 0:
            parts.append(current)
            current = ""
        else:
            current += char
    parts.append(current)
    return [part.strip() for part in parts if part.strip()]


def arabic_names(db: Session, names: Iterable[str]) -> dict[str, str]:
    """Arabic names for English food names, leaving out names with an untranslated part."""
    names = list(dict.fromkeys(names))
    glossary = food_terms.english_to_arabic()
    parts_of = {name: [part.lower() for part in name_parts(name)] for name in names}
    unknown = {
        part: part for parts in parts_of.values() for part in parts if part not in glossary
    }
    translated = _translate(db, EN_TO_AR, unknown, _clean_arabic) if unknown else {}

    result: dict[str, str] = {}
    for name, parts in parts_of.items():
        arabic = [glossary.get(part) or translated.get(part) for part in parts]
        if parts and all(arabic):
            result[name] = ARABIC_NAME_SEPARATOR.join(dict.fromkeys(arabic))[:TRANSLATED_TEXT_MAX]
    return result


def _fill(db: Session, records: Iterable[object], name_field: str, arabic_field: str) -> None:
    """Give records without an Arabic name one, saving it so it is translated only once."""
    missing = [record for record in records if not getattr(record, arabic_field)]
    if not missing:
        return
    translated = arabic_names(db, (getattr(record, name_field) for record in missing))
    changed = False
    for record in missing:
        arabic = translated.get(getattr(record, name_field))
        if arabic:
            setattr(record, arabic_field, arabic)
            changed = True
    if changed:
        db.commit()


def fill_arabic_names(db: Session, foods: Iterable[Food]) -> None:
    """Give catalog foods their Arabic name, translating it the first time it is needed."""
    _fill(db, foods, "name", "name_ar")


def fill_logged_arabic_names(db: Session, items: Iterable[FoodLogItem]) -> None:
    """Give logged foods saved without an Arabic name (older logs, typed foods) one."""
    _fill(db, items, "food_name", "food_name_ar")
