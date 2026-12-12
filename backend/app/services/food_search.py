"""
Plain (non-AI) food search over the local catalog.

How a query is read:
- words are lower-cased, stop words dropped and plurals folded ("tomatoes" -> "tomato");
- preparation words ("cooked", "raw", "fried"...) are modifiers; the other words name the food;
- a food is shown only if it contains every food word, as a whole word; modifiers only change
  the order, so "tomatoes cooked" lists tomatoes (cooked first) and never other cooked foods;
- a food word the catalog has never seen is corrected to the closest known word
  ("brocoli" -> "broccoli");
- when no food has every food word, the foods with the most of them are shown instead;
- foods people nearly always eat cooked (chicken, beef, fish, rice, eggs...) list the cooked
  versions first and the raw ones last, unless the query asks for "raw".
"""

import difflib
import re
from dataclasses import dataclass

from sqlalchemy import and_, func, or_
from sqlalchemy.orm import Session, selectinload

from app.models.food import Food

_WORD = re.compile(r"[a-z0-9%]+")
CANDIDATE_LIMIT = 1500
_TYPO_CUTOFF = 0.8

STOP_WORDS = frozenset(
    {"a", "an", "and", "of", "with", "the", "for", "from", "in", "on", "some",
     "prepared", "commercially", "only"}
)

# How a food is prepared or described, not what it is.
MODIFIERS = frozenset(
    {"cooked", "raw", "boiled", "fried", "grilled", "baked", "roasted", "steamed", "stewed",
     "poached", "scrambled", "broiled", "braised", "sauteed", "toasted", "microwaved", "fresh",
     "frozen", "canned", "dried", "dry", "uncooked", "whole", "plain", "sliced", "chopped",
     "diced", "mashed", "skinless", "boneless", "lean", "unsalted", "salted", "salt", "skin",
     "large", "small", "medium", "hot", "cold", "homemade"}
)

ALIASES: dict[str, str] = {
    "toast": "bread white toasted",
    "eggs": "egg",
    "whites": "egg white",
    "egg whites": "egg white",
    "white rice": "rice white cooked",
    "brown rice": "rice brown cooked",
    "oatmeal": "oats",
    "skim milk": "milk nonfat",
}

# Foods eaten cooked: a plain search for them puts the cooked versions first.
COOKED_BY_DEFAULT = frozenset(
    {"egg", "rice", "pasta", "spaghetti", "noodle", "macaroni", "lentil", "quinoa", "potato",
     "chicken", "beef", "lamb", "mutton", "veal", "goat", "pork", "turkey", "duck", "meat",
     "steak", "liver", "kidney", "sausage", "bacon", "burger", "hamburger", "kebab", "fish",
     "salmon", "tuna", "cod", "tilapia", "haddock", "trout", "mackerel", "sardine", "hamour",
     "shrimp", "prawn", "crab", "lobster", "squid", "octopus", "mussel", "clam", "oyster",
     "scallop", "seafood", "crustacean", "mollusk"}
)
COOKED_WORDS = frozenset(
    {"cooked", "boiled", "fried", "grilled", "baked", "roasted", "steamed", "stewed", "poached",
     "scrambled", "broiled", "braised", "sauteed", "simmered", "microwaved", "heated", "omelet",
     "hardboiled", "panbroiled", "panfried", "barbecued", "smoked"}
)
_UNWANTED = ("dried", "powder", "dehydrated", "imitation", "substitute", "pickled", "canned")
_EVERYDAY = ("cooked", "boiled", "roasted", "toasted", "raw", "whole", "fresh")
_RAW_WORDS = ("raw", "dry", "uncooked", "dried", "powder")
_RAW_NAME_WORDS = frozenset({"raw", "uncooked", "dry"})
# A query with one of these asks for the uncooked food: no cooked-first order then.
_UNCOOKED_REQUEST = frozenset({"raw", "uncooked", "dry", "dried", "frozen", "canned"})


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


def parse_query(query: str) -> ParsedQuery:
    low = query.lower().strip()
    mapped = ALIASES.get(low, low)
    words: list[str] = []
    for raw in _WORD.findall(mapped):
        word = stem(raw)
        if raw in STOP_WORDS or word in STOP_WORDS or (len(word) < 2 and not word.isdigit()):
            continue
        if word not in words:
            words.append(word)
    food = tuple(word for word in words if word not in MODIFIERS)
    modifiers = tuple(word for word in words if word in MODIFIERS)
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


def _quality(food: Food, raw_query: str) -> int:
    """Tie-breaker among equally relevant foods: everyday staples, the usual preparation."""
    name = food.name.lower()
    query = raw_query.lower().strip()
    score = 0
    if name == query or name.split(",")[0].strip() == query:
        score += 400
    elif name.startswith(query):
        score += 250
    if food.is_primary:
        score += 350
    if not any(word in query for word in _RAW_WORDS):
        if any(word in name for word in _UNWANTED):
            score -= 260
        if any(word in name for word in _EVERYDAY):
            score += 60
    return score - min(len(food.name), 120)


def _cooked_preference(parsed: ParsedQuery, food_words: set[str]) -> int:
    """1 cooked, -1 raw, 0 neither: only for foods eaten cooked, unless raw is asked for."""
    if _UNCOOKED_REQUEST.intersection(parsed.modifiers) or not any(word in COOKED_BY_DEFAULT for word in parsed.food_words):
        return 0
    if food_words & COOKED_WORDS:
        return 1
    return -1 if food_words & _RAW_NAME_WORDS else 0


def _ranked(
    foods: list[Food], parsed: ParsedQuery, raw_query: str, require_all: bool
) -> list[Food]:
    scored: list[tuple[tuple, Food]] = []
    for food in foods:
        food_words = words_of(food.search_text or food.name)
        matches = [_match(word, food_words) for word in parsed.food_words]
        hits = sum(1 for match in matches if match)
        if hits == 0 or (require_all and hits < len(matches)):
            continue
        head = words_of(food.name.split(",")[0])
        # USDA names lead with the food itself ("Rice, brown, ..."): that word counts double.
        first = _WORD.findall(food.name.lower())
        leads = 2 if first and stem(first[0]) in parsed.food_words else 0
        # Most important first: food words found, verified data, whole-word matches, the
        # preparation asked for ("cooked") or usual (cooked chicken before raw), named after
        # the food, then everyday staples.
        name_words = words_of(food.name)
        key = (
            hits,
            food.is_verified,
            sum(matches),
            sum(1 for word in parsed.modifiers if word in food_words),
            _cooked_preference(parsed, name_words),
            leads + sum(1 for word in parsed.food_words if word in head),
            _quality(food, raw_query),
        )
        scored.append((key, food))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [food for _, food in scored]


def search_foods(db: Session, query: str, limit: int = 10, offset: int = 0) -> list[Food]:
    """The best catalog matches for a typed query, most relevant first; `offset` skips the
    matches of earlier pages."""
    parsed = parse_query(query)
    if not parsed.food_words:
        return []
    vocabulary = _vocabulary(db)
    parsed = ParsedQuery(
        tuple(correct_typo(word, vocabulary) for word in parsed.food_words), parsed.modifiers
    )

    ranked = _ranked(_candidates(db, parsed.food_words, True), parsed, query, True)
    if not ranked and len(parsed.food_words) > 1:
        ranked = _ranked(_candidates(db, parsed.food_words, False), parsed, query, False)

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
