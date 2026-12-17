"""Which food comes first for everyday names, among the real catalog names that were once
shown in its place. Foods that do not come first must stay further down the list."""

import pytest

from app.models.food import Food
from app.services import food_search

CATALOG = (
    "Alcoholic beverage, beer, regular, all",
    "Alcoholic beverage, wine, table, red",
    "Amaranth grain, cooked",
    "APPLEBEE'S, mozzarella sticks",
    "Apples, raw, with skin",
    "Apple juice, canned or bottled, unsweetened",
    "Artichokes, (globe or french), cooked, boiled, drained, with salt",
    "Balsam-pear (bitter gourd), pods, cooked, boiled, drained, with salt",
    "Barley, pearled, cooked",
    "Barley, pearled, raw",
    "Beans, chili, barbecue, ranch style, cooked",
    "Beans, snap, green, cooked, boiled, drained, with salt",
    "Beef, composite of trimmed retail cuts, separable lean and fat, trimmed to 0\" fat, all grades, cooked",
    "Beef, flank, steak, separable lean only, trimmed to 0\" fat, choice, cooked, broiled",
    "Beef, retail cuts, separable fat, cooked",
    "Beets, cooked, boiled, drained",
    "Bread, pita, white, enriched",
    "Candies, milk chocolate",
    "Carbonated, cola, regular",
    "Carbonated, root beer",
    "Cereals ready-to-eat, RALSTON Corn Flakes",
    "Cereals, oats, regular and quick, unenriched, cooked with water, without salt",
    "Cereals, WHEATENA, dry",
    "Cereals, corn grits, yellow, regular, quick, enriched, cooked with water, with salt",
    "Cheese, cheddar",
    "Chocolate almond milk, unsweetened, shelf-stable",
    "Milk, chocolate, fluid, commercial, whole",
    "SMART SOUP, Thai Coconut Curry",
    "Spices, curry powder",
    "Cheese, cream",
    "Cheese, goat, soft type",
    "Cheese, mozzarella, whole milk",
    "Cheese, parmesan, shredded",
    "Chicken breast, cooked, roasted",
    "Chicken, drumstick, meat and skin, cooked, roasted",
    "Chicken, liver, all classes, cooked, pan-fried",
    "Chicken, meat only, cooked, fried",
    "Chicken, skin (drumsticks and thighs), cooked, roasted",
    "Egg, whole, cooked, fried",
    "Egg, whole, cooked, hard-boiled",
    "Egg, whole, raw, fresh",
    "Fish, grouper, mixed species, cooked, dry heat",
    "Fish, grouper, mixed species, raw",
    "Fish, roughy, orange, cooked, dry heat",
    "Fish, tuna salad",
    "Fish, tuna, yellowfin, fresh, cooked, dry heat",
    "Frankfurter, meat and poultry, cooked, boiled",
    "Fruit cocktail, canned, juice pack, solids and liquids",
    "Fruit syrup",
    "Guava sauce, cooked",
    "Ham salad spread",
    "Juice, apple, grape and pear blend",
    "Kale, raw",
    "LEAN POCKETS, Ham N Cheddar",
    "Lentils, mature seeds, cooked, boiled, with salt",
    "Lentils, pink or red, raw",
    "McDONALD'S, Bacon Ranch Salad with Grilled Chicken",
    "McDONALD'S, Side Salad",
    "Mushrooms, morel, raw",
    "Mushrooms, white, raw",
    "Nuts, almonds, honey roasted, unblanched",
    "Nuts, almonds, oil roasted, lightly salted",
    "Olive oil",
    "Olives, pickled, canned or bottled, green",
    "Olives, ripe, canned (small-extra large)",
    "Oranges, raw, navels",
    "Pancakes, plain, prepared from recipe",
    "Pancakes, whole wheat, dry mix, incomplete",
    "Pasta, cooked, enriched, without added salt",
    "Pears, raw",
    "Peas, split, mature seeds, cooked, boiled, with salt",
    "Peas, split, mature seeds, raw",
    "Pepperoni, beef and pork, sliced",
    "Peppers, bell, red, raw",
    "Pie crust, standard-type, frozen, ready-to-bake, unenriched",
    "Pie, apple, commercially prepared",
    "Pork loin, fresh, cooked, roasted",
    "Pork sausage rice links, brown and serve, cooked",
    "Pork sausage, link/patty, cooked, pan-fried",
    "Pork, cured, ham with natural juices, spiral slice, cooked, roasted",
    "Potatoes, baked, flesh, with salt",
    "Potatoes, french fried, steak fries, salt added in processing, frozen, oven-heated",
    "Puddings, rice, ready-to-eat",
    "Raspberries, raw",
    "Blueberries, raw",
    "Goji berries, dried",
    "DIGIORNO Pizza, cheese topping, rising crust, frozen, baked",
    "Pizza, cheese topping, regular crust, frozen, cooked",
    "Puddings, coconut cream, dry mix, instant",
    "Restaurant, Chinese, fried rice, without meat",
    "Rice, brown, long-grain, cooked",
    "Rice, white, long-grain, cooked",
    "Rice, white, long-grain, regular, raw, enriched",
    "Rolls, hamburger or hot dog, whole wheat",
    "Salad dressing, home recipe, vinegar and oil",
    "Salad dressing, caesar dressing, regular",
    "Sauce, pasta, spaghetti/marinara, ready-to-serve",
    "Sausage, chicken or turkey, Italian style, lower sodium",
    "Seeds, chia seeds, dried",
    "Soup, onion, dry, mix",
    "Soup, tomato, canned, prepared with equal volume water",
    "Spices, pepper, black",
    "Spelt, cooked",
    "Spinach, raw",
    "SUBWAY, oven roasted chicken sub on white bread with lettuce and tomato",
    "Sweet potato, cooked, baked in skin, flesh, with salt",
    "Syrups, maple",
    "Tomatoes, red, ripe, cooked",
    "Wine, non-alcoholic",
)


@pytest.fixture
def catalog(db_session):
    for food in db_session.query(Food):
        db_session.delete(food)
    for name in CATALOG:
        db_session.add(Food(name=name, search_text=name.lower(), source="usda_sr_legacy", is_verified=True,
                            is_primary=name == "Chicken breast, cooked, roasted"))
    db_session.commit()
    return db_session


def names(db_session, query: str, limit: int = 10) -> list[str]:
    return [food.name for food in food_search.search_foods(db_session, query, limit)]


SIDE_SALAD = "McDONALD'S, Side Salad"
RIPE_OLIVES = "Olives, ripe, canned (small-extra large)"
BOILED_EGG = "Egg, whole, cooked, hard-boiled"
CHIA_PUDDING = "Puddings, rice, ready-to-eat"


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        # Other names for a food, also turned round as USDA writes them.
        ("black olives", RIPE_OLIVES),
        ("olives, black, pitted", RIPE_OLIVES),
        ("Kalamata olives, brine-cured, pitted", RIPE_OLIVES),
        ("hot dog", "Frankfurter, meat and poultry, cooked, boiled"),
        ("artichoke hearts, cooked", "Artichokes, (globe or french), cooked, boiled, drained, with salt"),
        ("polenta", "Cereals, corn grits, yellow, regular, quick, enriched, cooked with water, with salt"),
        ("farro, cooked", "Spelt, cooked"),
        ("string beans, cooked", "Beans, snap, green, cooked, boiled, drained, with salt"),
        ("oatmeal, cooked", "Cereals, oats, regular and quick, unenriched, cooked with water, without salt"),
        ("milk chocolate", "Candies, milk chocolate"),
        # Salads: no meat that was not asked for, else the food the salad is made of.
        ("salad", SIDE_SALAD),
        ("greek salad", SIDE_SALAD),
        ("salad with vinaigrette", SIDE_SALAD),
        ("tuna salad", "Fish, tuna salad"),
        ("tuna salad with mayonnaise and celery", "Fish, tuna salad"),
        ("kale salad, with dressing", "Kale, raw"),
        ("spinach salad", "Spinach, raw"),
        ("pasta salad", "Pasta, cooked, enriched, without added salt"),
        ("beet salad with goat cheese", "Beets, cooked, boiled, drained"),
        ("lentil and grain salad, cooked", "Lentils, mature seeds, cooked, boiled, with salt"),
        # The food itself, not a product made from it or served with it.
        ("chia seed pudding, chilled, no-cook", CHIA_PUDDING),
        ("pie", "Pie, apple, commercially prepared"),
        ("fruit", "Fruit cocktail, canned, juice pack, solids and liquids"),
        ("cherry tomatoes, roasted", "Tomatoes, red, ripe, cooked"),
        ("pancakes with maple syrup", "Pancakes, plain, prepared from recipe"),
        ("pasta with sauce", "Pasta, cooked, enriched, without added salt"),
        ("chocolate milk", "Milk, chocolate, fluid, commercial, whole"),
        ("curry, chicken", "Chicken breast, cooked, roasted"),
        ("cheddar", "Cheese, cheddar"),
        ("mozzarella", "Cheese, mozzarella, whole milk"),
        ("beer", "Alcoholic beverage, beer, regular, all"),
        ("red wine", "Alcoholic beverage, wine, table, red"),
        ("pita", "Bread, pita, white, enriched"),
        ("fried chicken", "Chicken, meat only, cooked, fried"),
        ("chicken drumstick with thigh, cooked, roasted, with skin",
         "Chicken, drumstick, meat and skin, cooked, roasted"),
        ("chicken or turkey, roasted", "Chicken breast, cooked, roasted"),
        ("pear, poached", "Pears, raw"),
        # Ready to eat, not dry or raw.
        ("cereal", "Cereals ready-to-eat, RALSTON Corn Flakes"),
        ("soup", "Soup, tomato, canned, prepared with equal volume water"),
        ("split peas", "Peas, split, mature seeds, cooked, boiled, with salt"),
        ("red lentils", "Lentils, mature seeds, cooked, boiled, with salt"),
        ("grouper", "Fish, grouper, mixed species, cooked, dry heat"),
        ("barley", "Barley, pearled, cooked"),
        ("brown rice", "Rice, brown, long-grain, cooked"),
        ("barley, raw", "Barley, pearled, raw"),
        # The usual kind when only the food is named.
        ("eggs", BOILED_EGG),
        ("cheese, shredded", "Cheese, cheddar"),
        ("goat cheese", "Cheese, goat, soft type"),
        ("mushrooms", "Mushrooms, white, raw"),
        ("pepper", "Spices, pepper, black"),
        ("black pepper", "Spices, pepper, black"),
        ("peppers", "Peppers, bell, red, raw"),
        ("beans", "Beans, chili, barbecue, ranch style, cooked"),
        ("cola", "Carbonated, cola, regular"),
        ("beef, cooked, cut and cooking method unspecified",
         "Beef, composite of trimmed retail cuts, separable lean and fat, trimmed to 0\" fat, all grades, cooked"),
        ("steak", "Beef, flank, steak, separable lean only, trimmed to 0\" fat, choice, cooked, broiled"),
        # The preparation asked for, or nearly the same one.
        ("sausage, pork, cooked", "Pork sausage, link/patty, cooked, pan-fried"),
        ("almonds, roasted", "Nuts, almonds, oil roasted, lightly salted"),
        ("potatoes, roasted", "Potatoes, baked, flesh, with salt"),
        ("sweet potato, roasted", "Sweet potato, cooked, baked in skin, flesh, with salt"),
        ("sweet potato fries",
         "Potatoes, french fried, steak fries, salt added in processing, frozen, oven-heated"),
        # "A or B": the first one.
        ("pear or apple, raw", "Pears, raw"),
        ("apple or pear, raw", "Apples, raw, with skin"),
        ("pork loin or roast meat, cooked", "Pork loin, fresh, cooked, roasted"),
        ("orange, raw, sweet orange", "Oranges, raw, navels"),
        # No brand nobody asked for.
        ("pizza, cheese, baked", "Pizza, cheese topping, regular crust, frozen, cooked"),
        ("digiorno cheese pizza", "DIGIORNO Pizza, cheese topping, rising crust, frozen, baked"),
        # Other ways to write berries.
        ("berries, raw, variety unspecified", "Raspberries, raw"),
        ("berries, blue, raw", "Blueberries, raw"),
    ],
)
def test_the_food_meant_comes_first(catalog, query, expected):
    assert names(catalog, query, 1) == [expected]


@pytest.mark.parametrize(
    ("query", "others"),
    [
        ("cheese", {"Cheese, mozzarella, whole milk", "Cheese, parmesan, shredded", "Cheese, cream"}),
        ("mushrooms", {"Mushrooms, morel, raw"}),
        ("pepper", {"Peppers, bell, red, raw", "Pepperoni, beef and pork, sliced"}),
        ("rice", {"Rice, brown, long-grain, cooked", "Rice, white, long-grain, regular, raw, enriched"}),
        ("olives", {RIPE_OLIVES, "Olives, pickled, canned or bottled, green"}),
        ("egg", {"Egg, whole, cooked, fried", "Egg, whole, raw, fresh"}),
        ("pancakes", {"Pancakes, whole wheat, dry mix, incomplete"}),
    ],
)
def test_the_other_kinds_stay_in_the_search_box(catalog, query, others):
    assert others <= set(names(catalog, query, 30))


def test_a_stuffed_pepper_is_not_a_pepperoni_pizza(catalog):
    name = "DIGIORNO Pizza, pepperoni topping, cheese stuffed crust, frozen, baked"
    catalog.add(Food(name=name, search_text=name.lower(), source="usda_sr_legacy", is_verified=True))
    catalog.commit()
    found = names(catalog, "stuffed pepper", 30)
    assert found[0] == "Peppers, bell, red, raw"
    assert name in found
