"""Plain food search: whole words, plurals, preparation words, typos and the fallback."""

import pytest

from app.models.food import Food
from app.services import food_search
from app.services.food_catalog_service import search_local_foods


def _food(name: str, fdc_id: int, is_primary: bool = False) -> Food:
    return Food(
        fdc_id=fdc_id,
        name=name,
        search_text=name.lower().replace(",", ""),
        source="usda_sr_legacy",
        is_verified=True,
        is_primary=is_primary,
        calories_per_100g=50,
    )


@pytest.fixture
def produce(db_session):
    """Cooked eggs and rice come from conftest; these add tomatoes, berries and soups."""
    db_session.add_all(
        [
            _food("Tomatoes, red, ripe, raw", 700001),
            _food("Tomatoes, red, ripe, cooked", 700002),
            _food("Soup, tomato, canned, prepared with water", 700003),
            _food("Strawberries, raw", 700004, is_primary=True),
            _food("Broccoli, raw", 700005, is_primary=True),
            _food("Chicken, broiler, breast, meat only, cooked, grilled", 700006),
        ]
    )
    db_session.commit()


def names(db_session, query: str, limit: int = 10) -> list[str]:
    return [food.name for food in search_local_foods(db_session, query, limit=limit)]


@pytest.mark.parametrize(
    ("word", "stemmed"),
    [
        ("tomatoes", "tomato"),
        ("potatoes", "potato"),
        ("berries", "berry"),
        ("peaches", "peach"),
        ("eggs", "egg"),
        ("olives", "olive"),
        ("hummus", "hummus"),
        ("glass", "glass"),
        ("rice", "rice"),
    ],
)
def test_stem_folds_plurals(word, stemmed):
    assert food_search.stem(word) == stemmed


def test_parse_query_splits_food_words_from_preparation_words():
    parsed = food_search.parse_query("Cooked tomatoes with salt")
    assert parsed.food_words == ("tomato",)
    assert parsed.modifiers == ("cooked", "salt")
    assert food_search.parse_query("cooked").food_words == ("cooked",)
    assert food_search.parse_query("brown rice").modifiers == ("cooked",)  # alias


def test_words_of_joins_hyphenated_words():
    assert {"chick", "pea", "chickpea"} <= food_search.words_of("chick-peas garbanzo")


def test_a_preparation_word_alone_never_brings_other_foods(db_session, produce):
    """The bug: "tomatoes cooked" listed cooked eggs and rice."""
    results = names(db_session, "tomatoes cooked")
    assert results[0] == "Tomatoes, red, ripe, cooked"
    assert all("tomato" in name.lower() for name in results)


def test_word_order_does_not_matter(db_session, produce):
    assert names(db_session, "cooked tomatoes") == names(db_session, "tomatoes cooked")


def test_the_food_itself_comes_before_dishes_that_contain_it(db_session, produce):
    results = names(db_session, "tomato")
    assert results.index("Tomatoes, red, ripe, raw") < results.index(
        "Soup, tomato, canned, prepared with water"
    )


def test_plural_queries_find_singular_and_plural_names(db_session, produce):
    assert names(db_session, "strawberry")[0] == "Strawberries, raw"
    assert names(db_session, "eggs")[0].startswith("Egg, whole")


def test_typos_are_corrected_to_a_catalog_word(db_session, produce):
    assert names(db_session, "brocoli")[0] == "Broccoli, raw"
    assert names(db_session, "strawbery")[0] == "Strawberries, raw"


def test_preparation_words_reorder_but_do_not_filter(db_session, produce):
    assert names(db_session, "grilled chicken")[0] == (
        "Chicken, broiler, breast, meat only, cooked, grilled"
    )
    raw_first = names(db_session, "raw tomatoes")
    assert raw_first[0] == "Tomatoes, red, ripe, raw"
    assert "Tomatoes, red, ripe, cooked" in raw_first


def test_falls_back_to_the_best_partial_match(db_session, produce):
    assert names(db_session, "tomato pizza")[0].startswith("Tomatoes")


def test_unknown_food_finds_nothing(db_session, produce):
    assert names(db_session, "zzqx") == []
    assert names(db_session, "the and of") == []


def test_text_search_endpoint_uses_the_new_ranking(client, auth_headers, produce):
    response = client.post(
        "/food-log/text",
        json={"query": "tomatoes cooked", "meal_type": "lunch"},
        headers=auth_headers,
    )
    assert response.status_code == 200
    foods = [item["food_name"] for item in response.json()]
    assert foods[0] == "Tomatoes, red, ripe, cooked"
    assert not any(name.startswith(("Egg", "Rice")) for name in foods)


@pytest.fixture
def meats(db_session):
    """Raw first by id and by name length: the order a plain search used to show."""
    db_session.add_all(
        [
            _food("Chicken, meat only, raw", 710001),
            _food("Chicken, leg, meat only, raw", 710002),
            _food("Chicken, meat only, cooked, roasted", 710003),
            _food("Fish, cod, raw", 710004),
            _food("Fish, cod, cooked, dry heat", 710005),
            _food("Fish, tuna, light, canned in water", 710006),
        ]
    )
    db_session.commit()



def _cooked_before_raw(results: list[str]) -> bool:
    kinds = ["raw" if "raw" in name else "cooked" for name in results if "canned" not in name]
    return kinds == sorted(kinds)  # every "cooked" before every "raw"


def test_foods_eaten_cooked_list_cooked_versions_before_raw(db_session, meats):
    chicken = names(db_session, "chicken")
    assert "cooked" in chicken[0]
    assert _cooked_before_raw(chicken)
    fish = names(db_session, "fish")
    assert fish[0] == "Fish, cod, cooked, dry heat"
    assert fish[-1] == "Fish, cod, raw"  # neither cooked nor raw (canned) sits between


def test_cooked_first_also_applies_with_other_descriptive_words(db_session, meats):
    results = names(db_session, "boneless chicken")
    assert "cooked" in results[0]
    assert _cooked_before_raw(results)


def test_asking_for_raw_still_lists_raw_first(db_session, meats):
    assert names(db_session, "raw chicken")[0].endswith("raw")
    assert names(db_session, "fish cod raw")[0] == "Fish, cod, raw"


def test_foods_not_eaten_cooked_keep_their_order(db_session, produce):
    assert names(db_session, "tomato")[0] == "Tomatoes, red, ripe, raw"


def test_offset_pages_through_the_same_ranking(db_session, meats):
    every = names(db_session, "chicken")
    assert len(every) >= 4
    first = [food.name for food in search_local_foods(db_session, "chicken", limit=2)]
    second = [
        food.name for food in search_local_foods(db_session, "chicken", limit=2, offset=2)
    ]
    assert first + second == every[:4]
    assert search_local_foods(db_session, "chicken", limit=2, offset=40) == []


def test_text_search_endpoint_pages_with_offset(client, auth_headers, meats):
    def page(offset: int) -> list[str]:
        response = client.post(
            "/food-log/text",
            json={"query": "fish", "meal_type": "lunch", "offset": offset},
            headers=auth_headers,
        )
        assert response.status_code == 200
        return [item["food_name"] for item in response.json()]

    everything = page(0)
    assert everything[0] == "Fish, cod, cooked, dry heat"
    assert page(1) == everything[1:]
    assert page(10) == []
