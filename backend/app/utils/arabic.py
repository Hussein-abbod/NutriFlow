"""
Arabic text helpers for matching what people type against known words.

Arabic is written in many ways for the same word: with or without short vowels (harakat),
with different alef forms (أ إ آ ا), ى or ي at the end, ة or ه, and a stretched letter
(tatweel). `normalize` folds all of these, so "الأرزّ" and "الارز" compare equal.
"""

import re

_ARABIC_LETTER = re.compile(r"[ء-ي]")
_DIACRITICS = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭ]")
_TATWEEL = "ـ"
_FOLD = str.maketrans(
    {
        "أ": "ا",
        "إ": "ا",
        "آ": "ا",
        "ٱ": "ا",
        "ى": "ي",
        "ة": "ه",
        "ؤ": "و",
        "ئ": "ي",
        "،": " ",
        "؛": " ",
        "؟": " ",
    }
)
_ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_NOT_WORD = re.compile(r"[^\w%]+")

# A word that starts with one of these may be "the X" / "and X" / "with X" (والرز -> رز).
_PREFIXES = ("وال", "بال", "فال", "كال", "لل", "ال", "و", "ب")
_MIN_STEM = 2


def has_arabic(text: str) -> bool:
    return bool(_ARABIC_LETTER.search(text))


def fold_letters(text: str) -> str:
    """Fold spelling variants of the letters; Latin punctuation and spacing stay as they are."""
    return _DIACRITICS.sub("", text.replace(_TATWEEL, "")).translate(_FOLD)


def normalize(text: str) -> str:
    """Lower-case, fold spelling variants and keep only words, separated by single spaces."""
    folded = fold_letters(text)
    folded = folded.translate(_ARABIC_DIGITS).lower()
    return " ".join(_NOT_WORD.sub(" ", folded).split())


def without_prefix(word: str) -> list[str]:
    """The word without "ال", "و", "ب"... in the order to try them, the word itself first."""
    forms = [word]
    for prefix in _PREFIXES:
        if word.startswith(prefix) and len(word) - len(prefix) >= _MIN_STEM:
            stem = word[len(prefix):]
            if stem not in forms:
                forms.append(stem)
    return forms
