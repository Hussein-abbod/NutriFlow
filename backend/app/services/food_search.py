"""
Plain (non-AI) food search over the local catalog.

How a query is read:
- words are lower-cased, stop words dropped and plurals folded ("tomatoes" -> "tomato");
- preparation words ("cooked", "raw", "fried"...) are modifiers; the other words name the food;
- a food is shown only if it contains every food word, as a whole word; modifiers only change
  the order, so "tomatoes cooked" lists tomatoes (cooked first) and never other cooked foods;
- a food word the catalog has never seen is corrected to the closest known word
  ("brocoli" -> "broccoli");
- when no food has every food word, or only another kind of product does ("pancakes with syrup"
  is not a syrup), the foods with the most of them are shown first;
- a salad or curry the catalog does not have is shown as the food it is made of ("kale salad").

`food_search_ranking` puts the foods in order.
"""

import difflib
import re
import unicodedata

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session, selectinload

from app.models.food import Food
from app.services.food_search_ranking import Request, ranked
from app.services.food_search_text import ParsedQuery, main_segment, stem, words_of
from app.services.food_search_words import (
    ALIASES,
    BERRY_KINDS,
    COLOURS,
    DETAILS,
    DISHES,
    MADE_OF_THEIR_NAME,
    MAYONNAISE_SALADS,
    MODIFIERS,
    PHRASES,
    STOP_WORDS,
    UNCOOKED_REQUEST,
)

_WORD = re.compile(r"[a-z0-9%]+")
# How a drink is made, not a food it is served with ("protein shake, mixed with water").
_MADE_WITH_WATER = re.compile(r",?\s*\b(?:prepared|mixed|made|blended)\s+with\s+water\b")
CANDIDATE_LIMIT = 1500
_TYPO_CUTOFF = 0.8


# Each phrase with the words in its place. It may be turned round as USDA does: "olives, black".
_PHRASES = [
    (re.compile(rf"\b(?:{phrase}s?|{r's?, '.join(phrase.rsplit(' ', 1)[::-1])})\b"), words)
    for phrase, words in PHRASES.items()
]


def _catalog_text(query: str) -> str:
    """The query in catalog words: ALIASES and PHRASES apply to the part before "with"."""
    low = _MADE_WITH_WATER.sub("", query.lower()).strip()
    main, with_word, extras = ALIASES.get(low, low).partition(" with ")
    main = ALIASES.get(main, main)
    words = _WORD.findall(main)
    main = MAYONNAISE_SALADS.get(frozenset(words) - STOP_WORDS, main)
    plain = " ".join(word for word in words if word not in MODIFIERS)
    if plain in ALIASES and not UNCOOKED_REQUEST.intersection(words):  # "oatmeal, cooked"
        main = " ".join([ALIASES[plain], *(word for word in words if word in MODIFIERS)])
    for phrase, catalog_words in _PHRASES:
        main = phrase.sub(catalog_words, main)
    return main + with_word + extras


def _without_accents(text: str) -> str:
    """"sautéed" -> "sauteed"."""
    letters = unicodedata.normalize("NFKD", text)
    return "".join(letter for letter in letters if not unicodedata.combining(letter))


def parse_query(query: str) -> ParsedQuery:
    return _parsed(_catalog_text(query))


def _parsed(text: str) -> ParsedQuery:
    words: list[str] = []
    for raw in _WORD.findall(text):
        word = stem(raw)
        if raw in STOP_WORDS or word in STOP_WORDS or (len(word) < 2 and not word.isdigit()):
            continue
        if word not in words:
            words.append(word)
    descriptions = MODIFIERS | DETAILS
    food = tuple(word for word in words if word not in descriptions)
    modifiers = tuple(word for word in words if word in descriptions)
    if "berry" in food:  # "blue berries", "berries, black"
        food = tuple(f"{word}berry" if word in BERRY_KINDS else word for word in food)
    if food == ("berry",):
        food = ("raspberry",)  # the catalog has no mixed berries; these are in the middle
    elif any(word != "berry" and word.endswith("berry") for word in food):
        food = tuple(word for word in food if word != "berry")  # "berries, blueberry"
    if not food:  # "cooked" alone: search for it as the food
        return ParsedQuery(modifiers, ())
    return ParsedQuery(food, modifiers)


_vocabulary_cache: dict[tuple, frozenset[str]] = {}


def _vocabulary(db: Session) -> frozenset[str]:
    """Every word in the catalog, rebuilt only when the catalog changes."""
    count, last_id, size = db.query(
        func.count(Food.id), func.max(Food.id), func.sum(func.length(Food.search_text))
    ).one()
    key = (str(db.get_bind().url), count, last_id, size)
    if key not in _vocabulary_cache:
        words: set[str] = set()
        for (text,) in db.query(Food.search_text):
            words |= words_of(text or "")
        _vocabulary_cache.clear()
        _vocabulary_cache[key] = frozenset(words)
    return _vocabulary_cache[key]


def correct_typo(word: str, vocabulary: frozenset[str]) -> str:
    if word in vocabulary or len(word) < 4 or word.isdigit():
        return word
    close = difflib.get_close_matches(word, vocabulary, n=1, cutoff=_TYPO_CUTOFF)
    return close[0] if close else word


def _contains(word: str):
    """The foods with a word or its plural ("berry" also finds "berries")."""
    found = Food.search_text.contains(word)
    return or_(found, Food.search_text.contains(word[:-1] + "ies")) if word.endswith("y") else found


def _candidates(db: Session, words: tuple[str, ...], require_all: bool) -> list[Food]:
    conditions = [_contains(word) for word in words]
    combined = and_(*conditions) if require_all else or_(*conditions)
    return (
        db.query(Food)
        .filter(combined)
        .order_by(Food.is_primary.desc(), Food.is_verified.desc(), Food.id.asc())
        .limit(CANDIDATE_LIMIT)
        .all()
    )


def _made_of(parsed: ParsedQuery, request: Request, foods: list[Food]) -> ParsedQuery | None:
    """"kale salad" -> "kale", when none of the foods is that salad."""
    dish = request.main_word
    if dish not in MADE_OF_THEIR_NAME or dish not in request.raw_words:
        return None
    named = {word for word in parsed.food_words if word in request.naming_words}
    if named == {dish} and dish != "salad":  # "curry, chicken"; "salad" alone is a side salad
        named = set(parsed.food_words)
    if named == {dish} or any(named <= words_of(food.search_text or food.name) for food in foods):
        return None
    return ParsedQuery(tuple(word for word in parsed.food_words if word != dish), parsed.modifiers)


def _is_better(partial: Food, full: Food, request: Request) -> bool:
    """Whether a food without some of the words is closer than one with all of them: raw "red
    lentils" for cooked ones, a juice for "apple or pear", or a "pepperoni" for "stuffed pepper"."""
    if not request.is_complete_match(full):
        return True
    missing = request.head_words - words_of(partial.search_text or partial.name)
    return request.faults(partial) < request.faults(full) and (
        missing <= COLOURS or (" or " in request.raw and request.main_word not in missing)
    )


def _matches(db: Session, parsed: ParsedQuery, query: str) -> list[Food]:
    """The foods for a query, best first."""
    request = Request(query, _catalog_text(query), parsed)
    words = parsed.food_words
    foods = ranked(_candidates(db, words, True), request, require_all=True)
    is_right = bool(foods) and request.is_complete_match(foods[0]) and (
        request.main_word in DISHES or not request.faults(foods[0])
    )
    if len(words) == 1 or is_right:
        return foods
    # Only foods with a naming word when there are any: a long list of parts ("with cheese,
    # lettuce...") would fill the candidates with other foods.
    naming = tuple(word for word in words if word in request.naming_words)
    partial: list[Food] = []
    for some_words in (naming, words):
        if some_words and not partial:
            partial = ranked(_candidates(db, some_words, False), request, require_all=False)
    if foods:
        if partial and _is_better(partial[0], foods[0], request):
            return partial + [food for food in foods if food not in partial]
        return foods
    made_of = _made_of(parsed, request, partial)
    main_foods = _matches(db, made_of, query.lower().replace(request.main_word, "")) if made_of else []
    return main_foods + [food for food in partial if food not in main_foods]


def _as_typed(db: Session, parsed: ParsedQuery, query: str) -> list[Food]:
    """The foods with the words as typed, when the catalog words are others: "pepper" shows black
    pepper first, then the vegetable."""
    typed = _parsed(query.lower())
    if typed.food_words == parsed.food_words or not typed.food_words:
        return []
    request = Request(query, query.lower(), typed)
    return ranked(_candidates(db, typed.food_words, True), request, require_all=True)


def search_foods(db: Session, query: str, limit: int = 10, offset: int = 0) -> list[Food]:
    """The best catalog matches for a typed query, most relevant first; `offset` skips the
    matches of earlier pages."""
    query = _without_accents(query)
    parsed = parse_query(query)
    if not parsed.food_words:
        return []
    typed = _as_typed(db, parsed, query)
    vocabulary = _vocabulary(db)
    parsed = ParsedQuery(
        tuple(correct_typo(word, vocabulary) for word in parsed.food_words), parsed.modifiers
    )

    unique: list[Food] = []
    seen: set[tuple[str, str]] = set()
    for food in _matches(db, parsed, query) + typed:
        label = (food.name.lower(), (food.brand_name or "").lower())
        if label in seen:
            continue
        seen.add(label)
        unique.append(food)
        if len(unique) >= offset + limit:
            break
    results = unique[offset:]

    if results:  # load the portions of the few foods shown, in one query
        db.query(Food).options(selectinload(Food.portions)).filter(
            Food.id.in_([food.id for food in results])
        ).all()
    return results
