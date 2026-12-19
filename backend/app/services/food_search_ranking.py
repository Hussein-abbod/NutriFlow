"""
The order of the foods found by `food_search`.

Most important first:
- USDA foods before scanned products;
- the dish asked for, and no meat or fish in a salad unless it was asked for;
- the food itself. "Faults" put a food after the others: another product made from it ("salmon
  nuggets", "apple juice"), only a part of it (skin, fat), raw or dry although people eat it
  cooked or ready (chicken, rice, a soup powder), or named after something else;
- when some food words are missing: those that name the food, then the one that says what it is
  ("wheat noodles" are noodles), then all;
- no brand nobody asked for: its portions can be unusual (a frozen pizza's slice of 183 g);
- the preparation asked for ("roasted", or "baked", which is nearly the same), and the usual
  kind of the food (cheddar for "cheese");
- no diet version, the food named first, then everyday staples.

Only the order changes: the foods further down stay visible in the app's search box.
"""

import re

from app.models.food import Food
from app.services.food_search_text import ParsedQuery, main_segment, stem, words_in_order, words_of
from app.services.food_search_words import (
    ANY_MEAT_OR_FISH,
    ASKS_FOR_DIET,
    ASKS_FOR_PART,
    BRAND,
    COOKED_BY_DEFAULT,
    COOKED_WORDS,
    CUTS,
    DETAILS,
    DIET_WORDS,
    DISHES,
    DRY_PRODUCT,
    EVERYDAY,
    GROUPS_EATEN_COOKED,
    GROUP_PREFIXES,
    KIND_FOLLOWS,
    KNIFE_WORDS,
    MADE_READY,
    MEAT_AND_FISH,
    NOT_READY,
    ONLY_A_PART,
    OTHER_PRODUCT,
    PREPARED_MEAT,
    PRODUCT_NAMES,
    RAW_NAME_WORDS,
    RAW_WORDS,
    SIMILAR_COOKING,
    STOP_WORDS,
    UNCOOKED_REQUEST,
    UNWANTED,
    USDA_NOTE,
    USUAL_KIND,
    WITHOUT,
)

# How USDA starts the names of restaurant dishes; they say nothing about the food.
_RESTAURANT_GROUP = re.compile(r"^(?:restaurant|fast foods?)(?:, (?:family style|chinese|italian|latino|mexican))?, ")

# "Rice bowl with chicken (includes fried, teriyaki...)" is not fried rice.
_IN_BRACKETS = re.compile(r"\([^)]*\)")

# "McDONALD'S, Side Salad"
_BRAND_GROUP = re.compile(r"^(?:Mc)?[A-Z][A-Z'&. -]{2,}, ")


# First words of a name that only say the animal or the group.
_GROUPS = (MEAT_AND_FISH - PREPARED_MEAT) | KIND_FOLLOWS


class Request:
    """What a query asks for."""

    def __init__(self, raw_query: str, catalog_text: str, parsed: ParsedQuery):
        self.parsed = parsed
        self.raw = raw_query.lower().strip()
        self.raw_words = words_of(self.raw)
        self.asked_words = self.raw_words | words_of(catalog_text)
        self.wants_without = "without" in parsed.food_words
        name = main_segment(_RESTAURANT_GROUP.sub("", catalog_text))
        self.naming_words = words_of(name)
        self.main_word = self._main_word(name)
        modifiers = set(parsed.modifiers)
        self.cooked = bool(modifiers & COOKED_WORDS)  # "cooked, dry heat" is cooked
        self.uncooked = bool(modifiers & UNCOOKED_REQUEST) and not self.cooked
        self.battered = "fried" in modifiers and not modifiers & {"pan", "stir"}  # "fried fish"
        self.eaten_cooked = any(word in COOKED_BY_DEFAULT or word in DISHES for word in parsed.food_words)
        self.diet = any(word in self.raw for word in ASKS_FOR_DIET)
        self.part = bool(ASKS_FOR_PART.search(self.raw))
        # A salad itself, not its dressing: "Caesar salad with dressing", "noodles, cold salad".
        before_with = words_of(self.raw.partition(" with ")[0])
        self.served_with = self.raw_words - before_with
        self.salad = "salad" in self.raw_words and not before_with & {"dressing", "oil", "vinaigrette"}
        naming = frozenset(word for word in parsed.food_words if word in self.naming_words)
        self.usual_kind = next(
            (USUAL_KIND[words] for words in (
                frozenset(parsed.food_words), naming, frozenset(parsed.food_words) - ANY_MEAT_OR_FISH,
            ) if words in USUAL_KIND),  # the last for "fish, salmon"
            frozenset(),
        )
        self.head_words = naming or frozenset(parsed.food_words)
        self.details = {word for word in modifiers if word in DETAILS or word in KNIFE_WORDS}
        self.preparation = modifiers - self.details

    def _main_word(self, name: str) -> str | None:
        """The word that says what the food is: the last one, but "pear" for "pear or apple"
        and "tuna" for "tuna steak". A dish keeps its name: "ham and cheese sandwich"."""
        words = words_in_order(name.partition("(")[0])
        if words[-1:] and words[-1] in DISHES:
            return words[-1]
        words = words_in_order(re.split(r"\(|\b(?:or|and)\b", name)[0])
        named = [word for word in words if word in self.parsed.food_words and word != "mix"]
        uncut = [word for word in named if word not in CUTS]
        return (uncut or named or [None])[-1]

    def faults(self, food: Food) -> int:
        """How many things make it another food than the one asked for."""
        own_head = words_of(main_segment(_own_name(food.name)))
        return (
            self._is_other_product(own_head, words_of(_own_name(food.name)))
            + (not self.part and bool(ONLY_A_PART.search(food.name)))
            + (self.readiness(food.name) < 0)
            + (not self.head_words & (own_head | _first_words(food.name)))
            + self._is_another_compound(_own_name(food.name))
            + bool(words_of(main_segment(food.name)) & self.served_with)  # "pancakes with syrup"
        )

    def _is_another_compound(self, own_name: str) -> bool:
        """"Custard-apple" is neither custard nor an apple."""
        compound = re.match(r"[a-z]+-[a-z]+", own_name)
        return bool(compound) and not (
            set(words_in_order(compound[0])) <= self.asked_words
            or stem(compound[0].replace("-", "")) in self.asked_words
        )

    def is_complete_match(self, food: Food) -> bool:
        """Whether the food has every food word whole, not just the start of a longer word."""
        return set(self.parsed.food_words) <= words_of(food.search_text or food.name)

    def _is_other_product(self, own_head: set[str], name_words: set[str]) -> bool:
        """A product made from the food, unless the query names it ("granola bar")."""
        products = (name_words & OTHER_PRODUCT | own_head & PRODUCT_NAMES) - self.asked_words
        if self.battered:
            products -= {"breaded", "battered", "batter"}
        return bool(products)

    def readiness(self, name: str) -> int:
        """1 cooked, 0 as it is, -1 raw or dry although it is eaten cooked or ready."""
        if self.uncooked:
            return 0
        name_words = words_of(name)
        if is_dry_product(name) and not self.asked_words & {"mix", "powder", "concentrate"}:
            return -1
        if name_words & COOKED_WORDS and (self.cooked or self.eaten_cooked):
            is_deep_fried = "fried" in name_words and "panfried" not in name_words
            return 0 if is_deep_fried and "fried" not in self.raw_words else 1
        eaten_cooked = self.eaten_cooked or name.lower().startswith(GROUPS_EATEN_COOKED)
        if NOT_READY.search(name) or (eaten_cooked and name_words & RAW_NAME_WORDS):
            return -1
        return 0

    def preparation_score(self, food_words: set[str]) -> float:
        """The preparation words found; a similar way of cooking counts for half. A food cooked in
        the way asked for is "cooked" too, also when its name leaves that word out: "potatoes,
        cooked, roasted" are roasted ones before "boiled, cooked" ones."""
        score = sum(
            1 if word in food_words else 0.5 if SIMILAR_COOKING.get(word) in food_words else 0
            for word in self.preparation
        )
        ways = self.preparation & COOKED_WORDS - {"cooked"}
        if "cooked" in self.preparation - food_words and ways & food_words:
            score += 0.9
        return score


def is_dry_product(name: str) -> bool:
    return bool(DRY_PRODUCT.search(name)) and not MADE_READY.search(name)


def _own_name(name: str) -> str:
    """The catalog name without the USDA group or the brand in front of it."""
    name = _RESTAURANT_GROUP.sub("", _BRAND_GROUP.sub("", name).lower())
    group, separator, rest = name.partition(",")
    return rest.strip() if separator and group.strip() in GROUP_PREFIXES else name


def _first_words(name: str) -> set[str]:
    """The words of the first part of a name, and of every part when that is only the animal or
    the group: "Pork, cured, bacon", "Cheese, feta"."""
    first = words_of(main_segment(name))
    return words_of(name.partition(" with ")[0]) if first <= _GROUPS else first


def _has_unasked_brand(name: str, query: str) -> bool:
    """A brand, or a restaurant's version, that the query does not name."""
    if "restaurant" in name.lower() and "restaurant" not in query:
        return True
    return any(brand.lower() not in query for brand in BRAND.findall(USDA_NOTE.sub("", name)))


def _quality(food: Food, request: Request) -> int:
    """Tie-breaker among equally relevant foods: everyday staples, the usual preparation."""
    full_name = USDA_NOTE.sub("", food.name)
    name = _own_name(full_name)
    query = request.raw
    score = 0
    if name == query or main_segment(name).strip() == query:
        score += 400
    elif name.startswith(query):
        score += 250
    if food.is_primary:
        score += 350
    if _RESTAURANT_GROUP.match(full_name.lower()):
        score -= 150
    if any(word in name and word not in query for word in UNWANTED):
        score -= 260
    if not any(word in query for word in RAW_WORDS) and any(word in name for word in EVERYDAY):
        score += 60
    unasked = words_of(main_segment(name)) - request.asked_words - MEAT_AND_FISH - COOKED_WORDS - STOP_WORDS
    return score - 40 * len(unasked) - min(len(name), 120)


def _match(word: str, food_words: set[str]) -> int:
    """2 for the whole word, 1 for the start of a longer word ("chick" -> "chicken")."""
    if word in food_words:
        return 2
    if len(word) >= 4 and any(food_word.startswith(word) for food_word in food_words):
        return 1
    return 0


def ranked(foods: list[Food], request: Request, require_all: bool) -> list[Food]:
    """The foods with the food words asked for (all of them, or at least one), best first."""
    scored: list[tuple[tuple, Food]] = []
    wanted = request.parsed.food_words
    for food in foods:
        if request.cooked and is_dry_product(food.name):
            continue
        text = food.search_text or food.name
        food_words = words_of(text if request.wants_without else WITHOUT.sub("", text))
        name_words = words_of(food.name)
        if request.salad and name_words & {"dressing", "oil"}:
            continue
        matches = [_match(word, food_words) for word in wanted]
        hits = sum(1 for match in matches if match)
        if hits == 0 or (require_all and hits < len(matches)):
            continue
        own_name = _own_name(food.name)
        head = words_of(main_segment(own_name)) | _first_words(food.name)
        # USDA names lead with the food itself ("Rice, brown, ..."): that word counts double.
        leads = 2 if words_in_order(own_name)[:1] and words_in_order(own_name)[0] in wanted else 0
        unasked_meat = name_words & MEAT_AND_FISH - ANY_MEAT_OR_FISH - request.asked_words
        is_usual_kind = bool(request.usual_kind) and request.usual_kind <= name_words
        key = (
            food.is_verified,
            request.main_word not in DISHES or request.main_word in food_words,
            not (request.salad and unasked_meat),
            require_all and 1 not in matches,  # "pepper" before "pepperoni"
            -request.faults(food),
            sum(1 for word, match in zip(wanted, matches) if match and word in request.naming_words),
            request.main_word in (food_words if require_all else head),
            hits,
            sum(matches),
            is_usual_kind or not _has_unasked_brand(food.name, request.raw),
            request.preparation_score(food_words & words_of(_IN_BRACKETS.sub("", food.name))),
            is_usual_kind,
            request.readiness(food.name),
            request.diet or not any(word in own_name for word in DIET_WORDS),
            len(request.details & food_words),
            leads + sum(1 for word in wanted if word in head),
            _quality(food, request),
        )
        scored.append((key, food))
    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [food for _, food in scored]
