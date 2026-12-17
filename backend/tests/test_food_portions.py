"""The weight of a household unit ("slice", "cup", "oz") of a matched food."""

from app.models.food import Food, FoodPortion
from app.services.food_lookup_service import ParsedFood, _match_in_local_catalog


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
