"""
Checks text the AI wrote for the user against the user's allergies, in English and Arabic.

The prompts already ask the model not to suggest allergens, but a prompt is a request, not a
guarantee. This looks for the words themselves, with the foods each common allergen hides in
(`app/data/allergens.json`: milk -> cheese, yogurt, زبادي...).

Warnings such as "avoid peanuts" or "cheese contains milk" are allowed. When the meaning is
unclear the text is treated as a suggestion: a wrong alarm only costs a tip, a miss can harm.
It is a word list, so an ingredient it does not know, or one hidden in a dish, is not seen.
"""

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.services import food_terms
from app.services.food_search import stem
from app.utils.arabic import fold_letters, has_arabic, without_prefix

ALLERGENS_FILE = Path(__file__).resolve().parents[1] / "data" / "allergens.json"

Phrase = tuple[str, ...]

_WORD = re.compile(r"[^\W_]+")
_SENTENCE_END = re.compile(r"[.!?؟\n]+(?=\s|$)|\n")
_APOSTROPHE = re.compile(r"[’'`]")
_PUNCTUATION = str.maketrans({"،": ",", "؛": ";", "؟": "?"})
# Words around the allergy in what the user typed: "allergic to eggs", "حساسية من البيض".
_ALLERGY_FILLER = frozenset({"allergy", "allergic", "allergie", "to", "intolerance", "intolerant", "free", "no",
                             "حساسيه", "من", "ضد"})

# A clause ends where a new idea, often a suggestion, can start.
_CLAUSE_BREAK = re.compile(
    r"[,;:()–—]|\s-\s"
    r"|\b(?:but|try|have|eat|enjoy|choose|pick|opt|go|add|use|include|consider|snack|grab|swap|switch|then|like)\b"
    r"|(?<!\w)(?:لكن|ولكن|جرب|جربي|تناول|تناولي|اختر|اختاري|اضف|اضيفي|كل|بل|ثم|مثل)(?!\w)"
)
# "avoid peanuts", "without cheese", "because of your allergy to milk".
_WARNING_BEFORE = re.compile(
    r"\b(?:avoid|avoiding|skip|skipping|without|allerg(?:y|ic|ies)|free (?:of|from)|stay away from|steer clear of"
    r"|instead of|rather than|no(?! (?:more|less|later|need|problem|worries|doubt)))\b"
    r"|\b(?:dont|do not|never|cannot|cant|should not|shouldnt)\s*$"
    r"|(?<!\w)(?:تجنب|تجنبي|وتجنب|بدون|دون|خال|خالي|خاليه|خاليا|حساسيه|حساسيتك|لحساسيتك|ابتعد عن|بدلا من|لا تحتوي|لا يحتوي|لا(?! (?:تنس|باس|مانع|تتردد|مشكله)))(?!\w)"
)
# "don't skip the eggs" recommends them.
_DOUBLE_NEGATIVE = re.compile(
    r"\b(?:dont|do not|never|no need to|not|without)\s+(?:(?:need|have) to\s+)?(?:avoid|avoiding|skip|skipping)\b|(?<!\w)لا تتجنبي?(?!\w)"
)
# "cheese contains milk", "hummus is not safe for you", "peanut allergy".
_WARNING_AFTER = re.compile(
    r"^\W*(?:allerg(?:y|ies|en|ens)|free)\b"
    r"|\b(?:not safe|isnt safe|arent safe|unsafe|not suitable|off limits|not an option|should be avoided|avoid (?:it|them|that|this|those)"
    r"|which you(?:re| are) allergic)\b"
    r"|(?<!\w)(?:غير امن|غير امنه|غير مناسب|غير مناسبه|تجنبه|تجنبها|فتجنبه|فتجنبها)(?!\w)"
)
# "خبز خالي من" + the allergen: the same as "gluten-free bread".
_FREE_OF_AFTER = re.compile(r"\s+(?:\w+\s+)?خالي?(?:ه|ا)?\s+من\s+")
# "Avoid milk, cheese and yogurt": the rest of a list, once its allergens are taken out.
_AVOID = re.compile(r"\b(?:avoid|skip)\b|(?<!\w)تجنبي?(?!\w)")
_LIST_JOINERS = re.compile(r"(?:[\s,]|\b(?:and|or|any|all)\b|(?<!\w)(?:و|او)(?!\w))*")
_PRONOUN = re.compile(r"^,?\s+(?:it|they|which|that|these)(?=\s)")
_CONTAINS = re.compile(r"\s+(?:contains?|has|is made (?:of|from|with)|(?:ي|ت)حتوي(?: علي)?)\s+(?:\w+\s+){0,2}")


@dataclass(frozen=True)
class _Token:
    forms: frozenset[str]
    start: int
    end: int


@dataclass(frozen=True)
class _Allergen:
    words: frozenset[Phrase]
    exceptions: frozenset[Phrase]


def _word_forms(word: str) -> frozenset[str]:
    """The spellings a word is compared in: singular, and Arabic without "ال", "و", "ب"..."""
    if has_arabic(word):
        forms = without_prefix(word)
        # "تناول جبنًا": the accusative ending is not part of the word.
        return frozenset([*forms, *(form[:-1] for form in forms if len(form) > 3 and form.endswith("ا"))])
    return frozenset({stem(word)})


def _phrase(text: str) -> Phrase:
    """A listed food as comparable words ("Tree Nuts" -> ("tree", "nut"))."""
    return tuple(
        word.removeprefix("ال") if has_arabic(word) else stem(word)
        for word in _WORD.findall(_cleaned(text))
    )


def _cleaned(text: str) -> str:
    """Lower case, no apostrophes, Arabic letters folded and Arabic punctuation made Latin."""
    return fold_letters(_APOSTROPHE.sub("", text.lower()).translate(_PUNCTUATION))


@lru_cache(maxsize=1)
def _known_allergens() -> list[tuple[frozenset[Phrase], _Allergen]]:
    entries = json.loads(ALLERGENS_FILE.read_text(encoding="utf-8"))
    return [
        (
            frozenset(map(_phrase, entry["names"])),
            _Allergen(frozenset(map(_phrase, entry["words"])), frozenset(map(_phrase, entry["except"]))),
        )
        for key, entry in entries.items()
        if not key.startswith("_")
    ]


def _other_language(allergy: str) -> Iterable[str]:
    """An allergy the user typed themselves, in the app's other language when we know it."""
    if has_arabic(allergy):
        return (part.text for part in food_terms.split_query(allergy) if part.known)
    arabic = food_terms.english_to_arabic().get(allergy.strip().lower())
    return (arabic,) if arabic else ()


def _allergens_for(allergies: Iterable[str]) -> list[_Allergen]:
    found: list[_Allergen] = []
    for part in (part for allergy in allergies for part in re.split(r"[/,،&]", allergy)):
        name = tuple(word for word in _phrase(part) if word not in _ALLERGY_FILLER)
        if not name:
            continue
        known = [allergen for names, allergen in _known_allergens() if name in names]
        if not known:  # "cow's milk", "raw eggs": a known allergen with more words
            known = [
                allergen for names, allergen in _known_allergens()
                if any(len(listed) == 1 and listed[0] in name for listed in names)
            ]
        own_words = {name, *filter(None, map(_phrase, _other_language(part)))}
        found.extend(known or [_Allergen(frozenset(own_words), frozenset())])
    return found


def _tokens(sentence: str) -> list[_Token]:
    return [_Token(_word_forms(m.group()), m.start(), m.end()) for m in _WORD.finditer(sentence)]


def _spans(tokens: list[_Token], phrases: frozenset[Phrase]) -> list[tuple[int, int]]:
    """Where the phrases are, as (first, after last) word positions."""
    return [
        (start, start + len(phrase))
        for phrase in phrases
        for start in range(len(tokens) - len(phrase) + 1)
        if all(word in token.forms for word, token in zip(phrase, tokens[start:]))
    ]


def _free_from(tokens: list[_Token], allergen: _Allergen) -> list[tuple[int, int]]:
    """"gluten-free bread", "dairy-free oat yogurt": the free-from food and up to two words."""
    return [
        (end - 1, end + 3)
        for _, end in _spans(tokens, allergen.words)
        if end < len(tokens) and "free" in tokens[end].forms
    ]


def _mentions(tokens: list[_Token], allergen: _Allergen) -> list[tuple[int, int]]:
    """The allergen's foods in the sentence, without look-alikes such as "almond milk"."""
    safe = [*_spans(tokens, allergen.exceptions), *_free_from(tokens, allergen)]
    return [
        span for span in _spans(tokens, allergen.words)
        if not any(start <= span[0] and span[1] <= end for start, end in safe)
    ]


def _in_avoided_list(sentence: str, start: int, other_mentions: list[tuple[int, int]]) -> bool:
    avoided = list(_AVOID.finditer(sentence, 0, start))
    if not avoided or _DOUBLE_NEGATIVE.search(sentence[:start]):
        return False
    offset = avoided[-1].end()
    between = list(sentence[offset:start])
    for other_start, other_end in other_mentions:
        if offset <= other_start and other_end <= start:
            between[other_start - offset:other_end - offset] = " " * (other_end - other_start)
    return bool(_LIST_JOINERS.fullmatch("".join(between)))


def _is_warning(sentence: str, start: int, end: int, other_mentions: list[tuple[int, int]]) -> bool:
    """Whether the food at sentence[start:end] is mentioned to keep the user away from it."""
    before = sentence[:start]
    breaks = [match.end() for match in _CLAUSE_BREAK.finditer(before)]
    # "don't have cheese": the verb that breaks the clause is itself forbidden.
    if re.search(r"\b(?:dont|do not|never|cannot|cant|should not|shouldnt|avoid)\s+(?:have|eat|add|use|include|choose)"
                 r"(?:ing)?\s+(?:any |the |more )?$", before):
        return True
    clause = before[breaks[-1]:] if breaks else before
    if _WARNING_BEFORE.search(clause) and not _DOUBLE_NEGATIVE.search(clause):
        return True
    if _in_avoided_list(sentence, start, other_mentions):
        return True
    after = sentence[end:]
    free_of = _FREE_OF_AFTER.match(after)
    if free_of and any(other_start == end + free_of.end() for other_start, _ in other_mentions):
        return True
    if _WARNING_AFTER.search(after):
        return True
    # "Cheese contains milk": both words are there to explain the allergen. In "try yogurt, it
    # contains milk" only "milk" is; the yogurt is still a suggestion.
    return any(
        _CONTAINS.fullmatch(sentence[end:other_start])
        or _CONTAINS.fullmatch(_PRONOUN.sub("", sentence[other_end:start]))
        for other_start, other_end in other_mentions
    )


def suggested_allergens(text: str, allergies: Iterable[str]) -> list[str]:
    """
    The foods in `text` that the user is allergic to, unless they are only warned about.
    Empty means nothing was found, not that the text is proven safe.
    """
    allergens = _allergens_for(allergies)
    if not allergens:
        return []
    suggested: list[str] = []
    for raw_sentence in _SENTENCE_END.split(text):
        sentence = _cleaned(raw_sentence)
        tokens = _tokens(sentence)
        for allergen in allergens:
            mentions = [(tokens[a].start, tokens[b - 1].end) for a, b in _mentions(tokens, allergen)]
            for mention in mentions:
                others = [other for other in mentions if other != mention]
                food = sentence[slice(*mention)]
                if food not in suggested and not _is_warning(sentence, *mention, others):
                    suggested.append(food)
    return suggested


def food_has_allergen(food_text: str, allergies: Iterable[str]) -> bool:
    """Whether a catalog food's name or search words name one of the user's allergens."""
    tokens = _tokens(_cleaned(food_text))
    return any(_mentions(tokens, allergen) for allergen in _allergens_for(allergies))
