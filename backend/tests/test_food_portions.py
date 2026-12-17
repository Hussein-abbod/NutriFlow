"""The weight of a household unit ("slice", "cup", "oz") of a matched food."""

from app.models.food import Food, FoodPortion
from app.services.food_lookup_service import ParsedFood, _match_in_local_catalog
from app.utils.food_cleaner import extract_clean_portions


def _pizza(name: str, **portions: float) -> Food:
    return Food(
        name=name, search_text=name.lower(), source="usda_sr_legacy", is_verified=True,
        portions=[FoodPortion(unit_name=unit, gram_weight=grams) for unit, grams in portions.items()],
    )


def _matched(db_session, quantity: float, unit: str) -> tuple[str, dict[str, float]]:
    db_session.add_all([
        _pizza("Pizza, cheese topping, frozen, cooked", oz=81.0),
        _pizza("Fast Food, Pizza Chain, 14 inch pizza, cheese topping, regular crust", slice=107.0),
    ])
    db_session.commit()
    [result] = _match_in_local_catalog(db_session, [ParsedFood("pizza, cheese, cooked", quantity, unit)], "en")
    return result.food_name, {portion.unit: portion.gram_weight for portion in result.portions}


def test_a_missing_slice_weight_comes_from_a_similar_food(db_session):
    name, portions = _matched(db_session, 0.5, "slice")
    assert name == "Pizza, cheese topping, frozen, cooked"
    assert portions == {"slice": 107.0}


def test_nothing_is_borrowed_for_grams(db_session):
    assert _matched(db_session, 100, "g")[1] == {}


def test_a_package_weight_is_not_an_ounce(db_session):
    assert "oz" not in _matched(db_session, 2, "oz")[1]


def _cleaned(food_name: str, *portions: tuple[int, str, float]) -> dict[str, float]:
    """The catalog portions made from USDA records of (sequence number, label, grams)."""
    raw = [
        {"sequenceNumber": number, "amount": 1.0, "modifier": label, "gramWeight": grams}
        for number, label, grams in portions
    ]
    cleaned = extract_clean_portions(raw, food_name, is_liquid=False, density=1.0)
    return {portion.unit_name: portion.gram_weight for portion in cleaned}


def test_a_cup_is_the_food_as_it_is_served():
    """Real USDA records: the pureed, dry or melted cup came first in the file."""
    strawberries = _cleaned("Strawberries, raw", (5, "cup, pureed", 232.0), (1, "cup, halves", 152.0))
    couscous = _cleaned("Couscous, cooked", (2, "cup, dry, yields", 528.0), (1, "cup, cooked", 157.0))
    cheddar = _cleaned("Cheese, cheddar", (1, "cup, melted", 244.0), (2, "cup, diced", 132.0))
    assert (strawberries["cup"], couscous["cup"], cheddar["cup"]) == (152.0, 157.0, 132.0)


def test_a_note_in_brackets_does_not_change_the_cup():
    cream = _cleaned(
        "Cream, fluid, heavy whipping",
        (1, "cup, whipped", 120.0), (2, "cup, fluid (yields 2 cups whipped)", 238.0),
    )
    assert cream["cup"] == 238.0


def test_usda_gives_the_usual_slice_first():
    assert _cleaned("Bread, rye", (4, "slice, thin", 7.0), (1, "slice", 32.0)) == {"slice": 32.0}


def test_a_serving_of_several_units_is_not_one_unit():
    assert _cleaned("Syrups, maple", (2, "serving 1/4 cup", 83.0), (3, "cup", 315.0))["cup"] == 315.0
    assert _cleaned("Candies, SKITTLES", (1, "serving 2.17 oz bag", 62.0)) == {"serving": 62.0}
    assert _cleaned("Soup, tomato", (1, "serving 1 cup", 248.0)) == {"cup": 248.0}
