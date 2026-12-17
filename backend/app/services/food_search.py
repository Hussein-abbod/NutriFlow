"""
Plain (non-AI) food search over the local catalog.

How a query is read:
- words are lower-cased, stop words dropped and plurals folded ("tomatoes" -> "tomato");
- preparation words ("cooked", "raw", "fried"...) are modifiers; the other words name the food;
- a food is shown only if it contains every food word, as a whole word; modifiers only change
  the order, so "tomatoes cooked" lists tomatoes (cooked first) and never other cooked foods;
- a food word the catalog has never seen is corrected to the closest known word
  ("brocoli" -> "broccoli");
- when no food has every food word, the foods with the most of them are shown instead, first
  those with the word that says what it is ("wheat noodles" are noodles, "salsa, red" is a salsa);
- a cooked food is never a dry product ("yellow rice, cooked" is not a dry rice mix);
- products made from a food ("salmon nuggets", "salad dressing") come after the food itself,
  unless the query names the product;
- foods people nearly always eat cooked (chicken, beef, fish, rice, eggs...) list the cooked
  versions first and the raw ones last, unless the query asks for "raw".
"""

import difflib
import re
import unicodedata
from dataclasses import dataclass

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session, selectinload

from app.models.food import Food
from app.services.food_search_words import (
    ALIASES,
    ASKS_FOR_DIET,
    COOKED_BY_DEFAULT,
    COOKED_WORDS,
    DETAILS,
    DIET_WORDS,
    DRY_PRODUCT,
    EVERYDAY,
    GROUP_PREFIXES,
    MADE_READY,
    MODIFIERS,
    OTHER_PRODUCT,
    PHRASES,
    RAW_NAME_WORDS,
    RAW_WORDS,
    STOP_WORDS,
    UNCOOKED_REQUEST,
    UNWANTED,
    WITHOUT,
)

_WORD = re.compile(r"[a-z0-9%]+")
# How USDA starts the names of restaurant dishes; they say nothing about the food.
_RESTAURANT_GROUP = re.compile(r"^(?:restaurant|fast foods?)(?:, family style)?, ")
CANDIDATE_LIMIT = 1500
_TYPO_CUTOFF = 0.8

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


@dataclass(frozen=True)
class ParsedQuery:
    food_words: tuple[str, ...]
    modifiers: tuple[str, ...]


def _catalog_text(query: str) -> str:
    """The query in catalog words: ALIASES and PHRASES apply to the part before "with".
    Phrases may be turned round as USDA does ("salad, caesar")."""
    low = query.lower().strip()
    main, with_word, extras = ALIASES.get(low, low).partition(" with ")
    main = ALIASES.get(main, main)
    for phrase, catalog_words in PHRASES.items():
        turned = ", ".join(reversed(phrase.split()))
        main = main.replace(phrase, catalog_words).replace(turned, catalog_words)
    return main + with_word + extras


def _without_accents(text: str) -> str:
    """"sautéed" -> "sauteed"."""
    letters = unicodedata.normalize("NFKD", text)
    return "".join(letter for letter in letters if not unicodedata.combining(letter))


def parse_query(query: str) -> ParsedQuery:
    mapped = _catalog_text(query)
    words: list[str] = []
    for raw in _WORD.findall(mapped):
        word = stem(raw)
        if raw in STOP_WORDS or word in STOP_WORDS or (len(word) < 2 and not word.isdigit()):
            continue
        if word not in words:
            words.append(word)
    descriptions = MODIFIERS | DETAILS
    food = tuple(word for word in words if word not in descriptions)
    modifiers = tuple(word for word in words if word in descriptions)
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


def _sql_root(word: str) -> str:
    """A substring every spelling contains ("berry" -> "berr" finds "berries")."""
    return word[:-1] if word.endswith("y") and len(word) > 3 else word


def _candidates(db: Session, words: tuple[str, ...], require_all: bool) -> list[Food]:
    conditions = [Food.search_text.contains(_sql_root(word)) for word in words]
    combined = and_(*conditions) if require_all else or_(*conditions)
    return (
        db.query(Food)
        .filter(combined)
        .order_by(Food.is_primary.desc(), Food.is_verified.desc(), Food.id.asc())
        .limit(CANDIDATE_LIMIT)
        .all()
    )


def _match(word: str, food_words: set[str]) -> int:
    """2 for the whole word, 1 for the start of a longer word ("chick" -> "chicken")."""
    if word in food_words:
        return 2
    if len(word) >= 4 and any(food_word.startswith(word) for food_word in food_words):
        return 1
    return 0


def _naming_words(catalog_text: str) -> set[str]:
    """The words that name the food; details follow a comma or "with" ("salsa, red")."""
    name = _RESTAURANT_GROUP.sub("", catalog_text)
    return words_of(re.split(r",|\bwith\b", name)[0])


def _main_word(catalog_text: str, food_words: tuple[str, ...]) -> str | None:
    """The word that says what the food is: the last one before a comma or "with"."""
    name = _RESTAURANT_GROUP.sub("", catalog_text)
    words = [stem(word) for word in _WORD.findall(re.split(r",|\(|\bwith(?:out)?\b", name)[0])]
    return next((word for word in reversed(words) if word in food_words and word != "mix"), None)


def _asks_for_cooked(parsed: ParsedQuery) -> bool:
    return bool(COOKED_WORDS.intersection(parsed.modifiers)) and not UNCOOKED_REQUEST.intersection(parsed.modifiers)


def _is_dry_product(name: str) -> bool:
    return bool(DRY_PRODUCT.search(name)) and not MADE_READY.search(name)


def _is_other_product(own_head: set[str], name_words: set[str], asked_words: set[str]) -> bool:
    """A product made from the food, unless the query names it ("granola bar")."""
    return bool(name_words & OTHER_PRODUCT - asked_words) and not own_head <= asked_words


def _asks_for_a_salad(raw_query: str) -> bool:
    """A salad itself, not its dressing: "Caesar salad with dressing", "noodles, cold salad"."""
    main = words_of(re.split(r"\bwith\b", raw_query.lower())[0])
    return "salad" in words_of(raw_query) and not main & {"dressing", "oil", "vinaigrette"}


def _own_name(name: str) -> str:
    """The catalog name without a USDA group in front of it."""
    group, separator, rest = name.lower().partition(",")
    return rest.strip() if separator and group.strip() in GROUP_PREFIXES else name.lower()


def _quality(food: Food, raw_query: str) -> int:
    """Tie-breaker among equally relevant foods: everyday staples, the usual preparation."""
    name = _own_name(food.name)
    query = raw_query.lower().strip()
    score = 0
    if name == query or name.split(",")[0].strip() == query:
        score += 400
    elif name.startswith(query):
        score += 250
    if food.is_primary:
        score += 350
    if not any(word in query for word in RAW_WORDS):
        if any(word in name for word in UNWANTED):
            score -= 260
        if any(word in name for word in EVERYDAY):
            score += 60
    return score - min(len(name), 120)


def _cooked_preference(parsed: ParsedQuery, food_words: set[str]) -> int:
    """1 cooked, -1 raw, 0 neither: only for foods eaten cooked, unless raw is asked for."""
    if UNCOOKED_REQUEST.intersection(parsed.modifiers) or not any(word in COOKED_BY_DEFAULT for word in parsed.food_words):
        return 0
    if food_words & COOKED_WORDS:
        return 1
    return -1 if food_words & RAW_NAME_WORDS else 0


def _ranked(
    foods: list[Food], parsed: ParsedQuery, raw_query: str, require_all: bool
) -> list[Food]:
    scored: list[tuple[tuple, Food]] = []
    asked_words = words_of(raw_query)
    catalog_text = _catalog_text(raw_query)
    naming_words = _naming_words(catalog_text)
    main_word = _main_word(catalog_text, parsed.food_words)
    asks_for_cooked = _asks_for_cooked(parsed)
    asks_for_a_salad = _asks_for_a_salad(raw_query)
    asks_for_diet = any(word in raw_query.lower() for word in ASKS_FOR_DIET)
    asks_without = "without" in parsed.food_words
    for food in foods:
        if asks_for_cooked and _is_dry_product(food.name):
            continue
        text = food.search_text or food.name
        food_words = words_of(text if asks_without else WITHOUT.sub("", text))
        name_words = words_of(food.name)
        if asks_for_a_salad and name_words & {"dressing", "oil"}:
            continue
        matches = [_match(word, food_words) for word in parsed.food_words]
        hits = sum(1 for match in matches if match)
        if hits == 0 or (require_all and hits < len(matches)):
            continue
        own_name = _own_name(food.name)
        head = words_of(own_name.split(",")[0])
        # USDA names lead with the food itself ("Rice, brown, ..."): that word counts double.
        first = _WORD.findall(own_name)
        leads = 2 if first and stem(first[0]) in parsed.food_words else 0
        # Most important first: food words found (when some are missing: those that name the
        # food, then the one that says what it is, then all), verified data, whole-word
        # matches, the food itself before products, the preparation asked for ("cooked") or
        # usual (cooked chicken before raw), no diet version, named after the food, then
        # everyday staples.
        key = (
            sum(1 for word, match in zip(parsed.food_words, matches) if match and word in naming_words),
            main_word is not None and main_word in food_words,
            hits,
            food.is_verified,
            sum(matches),
            not _is_other_product(head, name_words, asked_words),
            sum(1 for word in parsed.modifiers if word in food_words),
            _cooked_preference(parsed, name_words),
            asks_for_diet or not any(word in own_name for word in DIET_WORDS),
            leads + sum(1 for word in parsed.food_words if word in head),
            _quality(food, raw_query),
        )
        scored.append((key, food))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [food for _, food in scored]


def search_foods(db: Session, query: str, limit: int = 10, offset: int = 0) -> list[Food]:
    """The best catalog matches for a typed query, most relevant first; `offset` skips the
    matches of earlier pages."""
    query = _without_accents(query)
    parsed = parse_query(query)
    if not parsed.food_words:
        return []
    vocabulary = _vocabulary(db)
    parsed = ParsedQuery(
        tuple(correct_typo(word, vocabulary) for word in parsed.food_words), parsed.modifiers
    )

    ranked = _ranked(_candidates(db, parsed.food_words, True), parsed, query, True)
    if not ranked and len(parsed.food_words) > 1:
        # Only foods with a naming word when there are any: a long list of parts ("with cheese,
        # lettuce...") would fill the candidates with other foods.
        naming_words = _naming_words(_catalog_text(query))
        naming = tuple(word for word in parsed.food_words if word in naming_words)
        for words in (naming, parsed.food_words):
            ranked = ranked or (_ranked(_candidates(db, words, False), parsed, query, False) if words else [])

    unique: list[Food] = []
    seen: set[tuple[str, str]] = set()
    for food in ranked:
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
