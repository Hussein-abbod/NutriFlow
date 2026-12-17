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


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("salmon, baked", "Fish, salmon, Atlantic, wild, cooked, dry heat"),
        ("salmon nuggets", "Salmon nuggets, cooked as purchased, unheated"),
        ("salsa, red, cooked", "Sauce, salsa, ready-to-serve"),
        ("salad greens, mixed, raw", "Lettuce, green leaf, raw"),
        ("bacon, cooked", "Pork, cured, bacon, cooked, baked"),
        ("granola", "Cereals ready-to-eat, granola, homemade"),
        ("cherry tomatoes", "Tomatoes, grape, raw"),
        ("Caesar salad with dressing", "McDONALD'S, Bacon Ranch Salad without chicken"),
        ("skim milk", "Milk, nonfat, fluid (fat free or skim)"),
        ("garden salad", "McDONALD'S, Side Salad"),
        ("salad dressing, caesar", "Salad dressing, caesar dressing, regular"),
        ("salad dressing, caesar, fat-free", "Salad dressing, caesar, fat-free"),
        ("mayonnaise", "Salad dressing, mayonnaise, regular"),
    ],
)
def test_the_food_itself_comes_before_products_made_from_it(db_session, query, expected):
    for name in (
        "Salmon nuggets, cooked as purchased, unheated",
        "Salmon, red (sockeye), filets with skin, smoked (Alaska Native)",
        "Fish, salmon, Atlantic, wild, cooked, dry heat",
        "Pigeon peas (red gram), mature seeds, cooked, boiled, with salt",
        "Sauce, salsa, ready-to-serve",
        "Salad dressing, green goddess, regular",
        "Lettuce, green leaf, raw",
        "Canadian bacon, cooked, pan-fried",
        "Pork, cured, bacon, cooked, baked",
        "McDONALD'S, Bacon Ranch Salad without chicken",
        "Milk, nonfat, fluid (fat free or skim)",
        "Milk, lowfat, fluid, 1% milkfat, with added nonfat milk solids",
        "McDONALD'S, Side Salad",
        "Salad dressing, caesar, fat-free",
        "Salad dressing, caesar dressing, regular",
        "Tomatoes, grape, raw",
        "Cherries, sweet, raw",
        "Salad dressing, mayonnaise, regular",
        "Mayonnaise, made with tofu, imitation",
        "Granola bar, soft, milk chocolate coated, peanut butter",
        "Cereals ready-to-eat, granola, homemade",
    ):
        db_session.add(Food(name=name, search_text=name.lower(), source="usda_sr_legacy", is_verified=True))
    db_session.commit()
    assert food_search.search_foods(db_session, query, 1)[0].name == expected


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("yellow rice, cooked", "Rice, white, long-grain, cooked"),
        ("yellow rice", "Rice, white, long-grain, cooked"),  # eaten cooked; the dry mix comes below
        ("sausage slices, pan-fried", "Pork sausage, link/patty, cooked, pan-fried"),
        ("chicken sausage, sliced, pan-browned", "Sausage, chicken, beef, pork, skinless, smoked"),
        ("wheat noodles, cooked", "Noodles, egg, enriched, cooked"),
        ("vegetable noodles", "Noodles, egg, enriched, cooked"),
        ("noodles, cooked, cold salad", "Noodles, egg, enriched, cooked"),
        ("salad dressing, vinaigrette", "Salad dressing, home recipe, vinegar and oil"),
        ("lettuce with vinaigrette", "Lettuce, green leaf, raw"),
        ("fried rice", "Restaurant, Chinese, fried rice, without meat"),
        ("salmon, cooked", "Fish, salmon, cooked, dry heat"),
        ("salad, caesar, with croutons and cheese", "McDONALD'S, Bacon Ranch Salad without chicken"),
        ("restaurant, family style, caesar salad", "McDONALD'S, Bacon Ranch Salad without chicken"),
        ("fish fillet, baked", "Fish, salmon, cooked, dry heat"),
        ("grapes, raw", "Grapes, red, seedless, raw"),
        ("grape leaves", "Grape leaves, raw"),
        ("parmesan cheese, shaved", "Cheese, parmesan, hard"),
        ("zucchini, saut\u00e9ed", "Squash, zucchini, baby, raw"),
    ],
)
def test_descriptions_do_not_change_the_food(db_session, query, expected):
    for name in (
        "Yellow rice with seasoning, dry packet mix, unprepared",
        "Restaurant, Chinese, fried rice, without meat",
        "Oscar Mayer, Braunschweiger Liver Sausage (sliced)",
        "Pork sausage, link/patty, cooked, pan-fried",
        "Chicken, ground, crumbles, cooked, pan-browned",
        "Sausage, chicken, beef, pork, skinless, smoked",
        "Wheat, khorasan, cooked",
        "Noodles, egg, enriched, cooked",
        "Restaurant, Chinese, vegetable chow mein, without meat or noodles",
        "Salad dressing, coleslaw",
        "Salad dressing, home recipe, vinegar and oil",
        "Lettuce, green leaf, raw",
        "Fish, salmon, cooked, dry heat",
        "DENNY'S, fish fillet, battered or breaded, fried",
        "McDONALD'S, Bacon Ranch Salad without chicken",
        "Fish, tuna salad",
        "Frostings, cream cheese-flavor, ready-to-eat",
        "Grape leaves, raw",
        "Grapes, red, seedless, raw",
        "Parmesan cheese topping, fat free",
        "Cheese, parmesan, hard",
        "Squash, zucchini, baby, raw",
    ):
        db_session.add(Food(name=name, search_text=name.lower(), source="usda_sr_legacy", is_verified=True))
    db_session.commit()
    assert food_search.search_foods(db_session, query, 1)[0].name == expected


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
