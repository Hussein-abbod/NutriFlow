"""Arabic food search words and Arabic food names (dictionaries, translation cache, model)."""

import json

import pytest

from app.models.food import Food
from app.models.translation import Translation
from app.services import food_terms, food_translation, machine_translator
from app.utils.arabic import has_arabic, normalize, without_prefix


# ---------- Arabic text ----------


@pytest.mark.parametrize(
    ("typed", "expected"),
    [
        ("الأرزّ", "الارز"),
        ("مَكْرُونَة", "مكرونه"),
        ("حلـــيب", "حليب"),
        ("مشويّ، طازج!", "مشوي طازج"),
        ("٢ بيضة", "2 بيضه"),
        ("إفطار", "افطار"),
        ("مستشفى", "مستشفي"),
    ],
)
def test_normalize_folds_spelling_variants(typed, expected):
    assert normalize(typed) == expected


def test_has_arabic():
    assert has_arabic("rice أرز") and not has_arabic("rice 2%")


def test_prefixes_are_tried_after_the_word_itself():
    assert without_prefix("والرز") == ["والرز", "رز", "الرز"]
    assert without_prefix("بيض") == ["بيض", "يض"]
    assert without_prefix("ال") == ["ال"]


# ---------- Dictionaries ----------


@pytest.mark.parametrize("file_name", ["food_terms_ar_en.json", "food_terms_en_ar.json"])
def test_dictionaries_have_no_duplicate_or_empty_entries(file_name):
    pairs = json.loads(
        (food_terms.DATA_DIR / file_name).read_text(encoding="utf-8"),
        object_pairs_hook=lambda items: items,
    )
    fold = normalize if file_name.startswith("food_terms_ar") else str.lower
    keys = [fold(key) for key, _ in pairs if not key.startswith("_")]
    assert len(keys) == len(set(keys))
    assert all(value.strip() for _, value in pairs)


def test_the_arabic_dictionary_gives_english_words():
    assert not any(has_arabic(english) for english in food_terms.arabic_to_english().values())


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("دجاج مشوي", [("chicken", True), ("roasted cooked", True)]),
        ("الدجاج المشوي", [("chicken", True), ("roasted cooked", True)]),
        ("صدر دجاج", [("chicken breast", True)]),
        ("والرز", [("rice", True)]),
        ("بندورة", [("tomato", True)]),
        ("خيار", [("cucumber", True)]),
        ("حليب 2%", [("milk", True), ("2%", True)]),
        ("كبسة دجاج", [("rice", True), ("chicken", True)]),
        ("ملوخية بالثوم", [("jute", True), ("garlic", True)]),
        ("رقائق الذرة الطازجة", [("chips", True), ("corn", True), ("fresh", True)]),
    ],
)
def test_queries_are_read_with_the_longest_known_phrase(query, expected):
    parts = food_terms.split_query(query)
    assert [(part.text, part.known) for part in parts] == expected


def test_unknown_words_keep_their_spelling_and_a_normalized_key():
    parts = food_terms.split_query("كشري، دجاج")
    assert parts[0] == food_terms.QueryPart("كشري", known=False, key="كشري")
    assert parts[1].text == "chicken"


# ---------- Arabic queries ----------


def test_known_words_never_reach_the_model(db_session, fake_translator):
    assert food_translation.english_query(db_session, "صدر دجاج مشوي") == "chicken breast roasted cooked"
    assert fake_translator == []


def test_unknown_words_are_translated_as_food_and_cached(db_session, fake_translator):
    assert food_translation.english_query(db_session, "كشري مسلوق") == "koshari boiled cooked"
    assert fake_translator == [("ar-en", ["أكلت كشري"])]

    assert food_translation.english_query(db_session, "الكشري") == "koshari"
    assert len(fake_translator) == 1  # the second time comes from the translations table
    saved = db_session.query(Translation).filter_by(direction="ar-en", source_text="كشري").one()
    assert saved.translated_text == "koshari"


def test_without_a_model_unknown_words_are_left_out(db_session, no_translator):
    assert food_translation.english_query(db_session, "كشري دجاج") == "chicken"
    assert food_translation.english_query(db_session, "كشري") == ""
    assert db_session.query(Translation).count() == 0


# ---------- Arabic names ----------


@pytest.mark.parametrize(
    ("name", "parts"),
    [
        ("Rice, white, cooked", ["Rice", "white", "cooked"]),
        (
            "Chickpeas (garbanzo beans, bengal gram), mature seeds, raw",
            ["Chickpeas (garbanzo beans, bengal gram)", "mature seeds", "raw"],
        ),
        (
            "Apples, raw, gala, with skin (Includes foods for USDA's Food Distribution Program)",
            ["Apples", "raw", "gala", "with skin"],
        ),
        ("Milk,, whole ", ["Milk", "whole"]),
    ],
)
def test_names_split_at_commas_outside_parentheses(name, parts):
    assert food_translation.name_parts(name) == parts


def test_names_come_from_the_glossary_and_the_model(db_session, fake_translator):
    names = food_translation.arabic_names(
        db_session, ["Rice, white, basmati, cooked", "Chicken breast, roll, roasted"]
    )
    assert names == {
        "Rice, white, basmati, cooked": "أرز، أبيض، بسمتي، مطبوخ",
        "Chicken breast, roll, roasted": "صدر دجاج، لفة، مشوي",
    }
    assert fake_translator == [("en-ar", ["basmati", "roll"])]


def test_a_name_with_an_untranslated_part_is_left_out(db_session, no_translator):
    names = food_translation.arabic_names(db_session, ["Rice, white, cooked", "Rice, basmati"])
    assert names == {"Rice, white, cooked": "أرز، أبيض، مطبوخ"}


def test_repeated_parts_appear_once(db_session, no_translator):
    names = food_translation.arabic_names(db_session, ["Egg, whole, egg whole"])
    assert names == {"Egg, whole, egg whole": "بيض، كامل، بيضة كاملة"}
    assert food_translation.arabic_names(db_session, ["Eggs, egg"]) == {"Eggs, egg": "بيض"}


def test_foods_keep_their_arabic_name(db_session, fake_translator):
    rice = db_session.query(Food).filter_by(name="Rice, white, long-grain, cooked").one()
    food_translation.fill_arabic_names(db_session, [rice])
    assert rice.name_ar == "أرز، أبيض، حبة طويلة، مطبوخ"

    fake_translator.clear()
    food_translation.fill_arabic_names(db_session, [rice])
    assert fake_translator == []


def test_the_model_is_missing_in_tests():
    machine_translator.reset()
    assert not machine_translator.available("ar-en")
    assert machine_translator.translate(["أكلت رز"], "ar-en") is None
