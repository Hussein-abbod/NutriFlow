"""The word lists behind the food search (`food_search.py` and `food_search_ranking.py`)."""

import re

STOP_WORDS = frozenset(
    {"a", "an", "and", "of", "with", "the", "for", "from", "in", "on", "some",
     "prepared", "commercially", "only"}
)

# Words about the cut, the pan or the description. They are not food names either ("pan-fried
# sausage slices", "asparagus spears", "beef, cut and cooking method unspecified").
DETAILS = frozenset(
    {"or", "pan", "stir", "deep", "oven", "browned", "slice", "piece", "strip", "cube", "cubed",
     "shredded", "shaved", "seasoned", "melted", "chunk", "fillet", "filet", "spear", "floret",
     "creamy", "spicy", "cut", "cooking", "method", "type", "unspecified", "cob", "kernel", "mixed",
     "assorted", "patty", "variety"}
)

# How a food is prepared or described, not what it is.
MODIFIERS = frozenset(
    {"cooked", "raw", "boiled", "fried", "grilled", "baked", "roasted", "steamed", "stewed",
     "poached", "scrambled", "broiled", "braised", "sauteed", "toasted", "microwaved", "fresh",
     "frozen", "canned", "dried", "dry", "uncooked", "whole", "plain", "sliced", "chopped",
     "diced", "mashed", "skinless", "boneless", "lean", "unsalted", "salted", "salt", "skin",
     "large", "small", "medium", "hot", "cold", "homemade"}
)
# The modifiers about the knife: they matter less than the kind of food ("cheese, sliced").
KNIFE_WORDS = frozenset({"sliced", "chopped", "diced"})

ALIASES: dict[str, str] = {
    "toast": "bread white toasted",
    "eggs": "egg",
    "whites": "egg white",
    "egg whites": "egg white",
    "white rice": "rice white cooked",
    "brown rice": "rice brown cooked",
    "oatmeal": "oats regular cooked",
    "oat porridge": "oats regular cooked",
    "skim milk": "milk nonfat",
    "milk chocolate": "candies milk chocolate",
    "hot chocolate": "hot cocoa milk",
    "cocoa": "cocoa dry powder",
    "coriander": "cilantro leaves",
    "whey protein": "protein powder whey based",
    "bacon": "pork cured bacon cooked",
    "berries": "raspberries",  # see "mixed berries" below
    "pepper": "pepper black",  # the spice; the vegetable is "peppers" or "bell pepper"
}

# Salads mixed with mayonnaise, when nothing else is named: a "grilled chicken salad" has leaves.
MAYONNAISE_SALADS: dict[frozenset[str], str] = {
    frozenset({"chicken", "salad"}): "poultry salad sandwich spread",
    frozenset({"turkey", "salad"}): "poultry salad sandwich spread",
}

# Names the catalog does not use, replaced in the query up to "with".
PHRASES: dict[str, str] = {
    "caesar salad dressing": "salad dressing caesar",  # before "caesar salad"
    "wheat berries": "wheat khorasan",  # cooked whole wheat grains
    "wheat berry": "wheat khorasan",
    "farro": "spelt",  # both are old kinds of wheat; the catalog has only dry farro
    "bulgur wheat": "bulgur",
    "string beans": "snap green beans",
    "artichoke hearts": "globe artichoke",
    "corn on the cob": "yellow sweet corn",
    "collard greens": "collards",
    "home fries": "steak fries",
    "sweet potato fries": "steak fries",  # the catalog has only ordinary ones
    "corn bread": "cornbread",
    "brownie": "cookies brownies",
    "marshmallow": "candies marshmallows",
    "jello": "gelatin desserts",
    "jam": "jams and preserves",
    "mint leaves": "spearmint",
    "lemon zest": "lemon peel",
    "whey protein shake": "meal replacement high protein shake",  # a drink, not powder or a milkshake
    "whey shake": "meal replacement high protein shake",
    "protein shake": "meal replacement high protein shake",
    "vegetarian burger": "veggie burger",
    "ramen noodles": "egg noodles",
    "milkshake": "milk shake",
    "dark chocolate bar": "dark chocolate",
    "chocolate bar": "candies milk chocolate",
    "beetroot": "beet",
    "fish finger": "fish sticks",
    "water chestnut": "waterchestnuts",
    "spring roll": "egg rolls",
    "polenta": "corn grits",
    "half and half": "cream half",
    "orange soda": "carbonated orange",
    "chayote squash": "chayote",
    "cauliflower rice": "cauliflower",
    "sweet orange": "orange",
    "black olive": "ripe olive",
    "kalamata olive": "ripe olive",
    "guacamole": "avocado",
    "fish cake": "crab cakes",  # the closest dish the catalog has
    "halloumi": "queso blanco",  # both are white cheeses that do not melt
    "chicken broth": "soup chicken broth",
    "cream sauce": "white sauce",
    "cooking oil": "vegetable oil",
    "mayonnaise": "salad dressing mayonnaise",
    "alfredo sauce": "white sauce",
    "low-fat milk": "milk lowfat",
    "mac and cheese": "macaroni and cheese",
    "donut": "doughnut",
    "prawn": "shrimp",
    "rocket": "arugula",
    "hamburger bun": "hamburger roll",
    "hot dog bun": "hamburger roll",
    "hot dog": "frankfurter",
    "diet coke": "low calorie cola",
    "diet cola": "low calorie cola",
    "coke": "cola",
    # Leaves for a salad, before the salads themselves.
    "mixed salad greens": "lettuce green leaf",
    "salad greens": "lettuce green leaf",
    "salad mix": "lettuce green leaf",
    "green salad mix": "lettuce green leaf",
    "salad leaves": "lettuce green leaf",
    "mixed greens": "lettuce green leaf",
    "spring mix": "lettuce green leaf",
    # The closest dishes the catalog has: a plain salad, and a dressed one with cheese.
    "garden salad": "side salad",
    "green salad": "side salad",
    "tossed salad": "side salad",
    "mixed salad": "side salad",
    "vegetable salad": "side salad",
    "greek salad": "side salad",
    "caesar salad": "bacon ranch salad without chicken",
    "mixed berries": "raspberries",  # no mix in the catalog; their calories are in the middle
    "dried fruit": "raisins",  # nor a dried mix
    "vinaigrette": "salad dressing vinegar oil",
    "fried rice": "restaurant chinese fried rice",
}

# Words of another product than the plain food, anywhere in its name ("granola bar").
OTHER_PRODUCT = frozenset(
    {"dressing", "bar", "nugget", "drink", "beverage", "powder", "mix", "flavor", "flavored",
     "candy", "breaded", "battered", "batter", "canadian", "meatless", "vegetarian", "rendered",
     "substitute", "imitation",
     "leave"}  # "Grape leaves"; stem() makes "leave" of "leaves"
)
# The same, but only where the food is named: "Tomato sauce" is not a tomato, while "Sardines,
# canned in oil" are sardines.
PRODUCT_NAMES = frozenset(
    {"oil", "juice", "nectar", "sauce", "syrup", "vinegar", "soup", "spread", "loaf", "crust",
     "shell", "chip", "flour", "dip", "jam", "pie", "cake", "topping", "spice", "seed",
     "stick", "almond", "cashew", "peanut", "soy", "oat", "coconut",  # "Almond milk" is not milk
     "sweet"}  # "Sweet potato" is not a potato
)

# USDA groups that come before the food's own name ("Fish, salmon, Atlantic, cooked").
GROUP_PREFIXES = frozenset(
    {"fish", "crustaceans", "mollusks", "game meat", "sauce", "melons", "cereals ready-to-eat",
     "nuts", "seeds", "spices", "snacks", "alcoholic beverage"}
)
# Here the second part is a kind of the first ("Cheese, feta", "Pork, cured, bacon").
KIND_FOLLOWS = frozenset({"cheese", "bread", "squash", "lettuce", "carbonated"})

# Diet versions, shown after the regular food unless the query asks for one.
DIET_WORDS = ("fat-free", "fat free", "nonfat", "low calorie", "reduced calorie", "reduced fat", "sugar free",
              "reduced sugar", "reduced sodium", "low sodium")
ASKS_FOR_DIET = ("free", "low", "reduced", "nonfat", "skim", "light", "lite", "diet")

# The last word of these names says what the food is: "chia seed pudding" is a pudding.
DISHES = frozenset({"pudding", "soup", "cake", "pie", "salad", "sandwich", "smoothie"})
# When the catalog does not have the dish, what it is made of comes closest: "kale salad" is
# kale, "lentil curry" is lentils.
MADE_OF_THEIR_NAME = frozenset({"salad", "curry"})
# Not what the food is when another word is there too: "tuna steak" is tuna.
CUTS = frozenset({"steak", "burger", "cutlet", "chop", "rib", "roast", "stick"})

# The usual kind when only these words name the food ("cheese, shredded").
USUAL_KIND: dict[frozenset[str], frozenset[str]] = {
    frozenset({"cheese"}): frozenset({"cheddar"}),
    frozenset({"goat", "cheese"}): frozenset({"soft"}),
    frozenset({"mushroom"}): frozenset({"white"}),
    frozenset({"cooky"}): frozenset({"chocolate", "chip", "soft"}),  # stem() of "cookies"
    frozenset({"steak"}): frozenset({"beef"}),
    frozenset({"avocado"}): frozenset({"commercial"}),
    frozenset({"egg"}): frozenset({"hard", "boiled"}),
    frozenset({"fruit"}): frozenset({"cocktail", "juice"}),
    frozenset({"vegetable"}): frozenset({"mixed"}),
    frozenset({"nut"}): frozenset({"mixed"}),
    frozenset({"salad", "dressing", "mayonnaise"}): frozenset({"regular"}),
    frozenset({"sour", "cream"}): frozenset({"cultured"}),
    frozenset({"cottage", "cheese"}): frozenset({"curd"}),
    frozenset({"chip"}): frozenset({"potato", "plain"}),
    frozenset({"potato", "chip"}): frozenset({"plain"}),
    frozenset({"tortilla", "chip"}): frozenset({"plain"}),
    frozenset({"granola", "bar"}): frozenset({"plain"}),
    frozenset({"popcorn"}): frozenset({"popped"}),
    frozenset({"candy"}): frozenset({"hard"}),
    frozenset({"pizza", "cheese"}): frozenset({"regular"}),  # crust
    frozenset({"pizza", "pepperoni"}): frozenset({"regular"}),
    frozenset({"wine"}): frozenset({"table"}),
    frozenset({"ginger"}): frozenset({"root"}),
    frozenset({"cola"}): frozenset({"regular"}),
    frozenset({"oil"}): frozenset({"vegetable", "soybean"}),
    frozenset({"vegetable", "oil"}): frozenset({"soybean"}),
    frozenset({"flour"}): frozenset({"wheat", "white", "purpose"}),
    frozenset({"beer"}): frozenset({"regular"}),
    frozenset({"salad"}): frozenset({"side"}),
    frozenset({"cereal"}): frozenset({"ready", "eat"}),
    frozenset({"pasta"}): frozenset({"enriched"}),
    frozenset({"bread"}): frozenset({"white"}),
    frozenset({"bagel"}): frozenset({"plain"}),
    frozenset({"waffle"}): frozenset({"plain"}),
    frozenset({"croissant"}): frozenset({"butter"}),
    frozenset({"corn"}): frozenset({"sweet", "yellow"}),
    frozenset({"grape"}): frozenset({"red", "green"}),  # the ordinary table grapes
    frozenset({"salmon"}): frozenset({"atlantic", "farmed"}),
    frozenset({"tuna"}): frozenset({"yellowfin"}),
    frozenset({"pepper"}): frozenset({"bell"}),
    frozenset({"coffee"}): frozenset({"brewed"}),
    # The cut is not named: USDA's average of the cuts sold ("composite of trimmed retail cuts").
    frozenset({"pork"}): frozenset({"composite", "fat", "sparerib"}),
    frozenset({"beef"}): frozenset({"composite", "and", "all"}),
    frozenset({"lamb"}): frozenset({"composite", "and"}),
}

# "Blue berries" are blueberries.
BERRY_KINDS = frozenset({"blue", "black", "straw", "rasp", "cran"})

# Words a food may lack without being another food ("red lentils").
COLOURS = frozenset({"red", "green", "yellow", "brown", "black", "white", "orange", "golden", "pink"})
ANY_MEAT_OR_FISH = frozenset({"meat", "fish", "seafood", "poultry", "crustacean", "mollusk"})
MEAT_AND_FISH = ANY_MEAT_OR_FISH | {
    "chicken", "beef", "lamb", "mutton", "veal", "goat", "pork", "turkey", "duck", "ham", "salami",
    "pepperoni", "steak", "liver", "kidney", "sausage", "bacon", "burger", "hamburger", "kebab",
    "salmon", "tuna", "cod", "tilapia", "haddock", "trout", "mackerel", "sardine", "anchovy",
    "herring", "hamour", "shrimp", "prawn", "crab", "lobster", "squid", "octopus", "mussel", "clam",
    "oyster", "scallop",
}
# Made from meat: "Sausage, chicken and turkey" is not chicken.
PREPARED_MEAT = frozenset(
    {"sausage", "salami", "pepperoni", "bacon", "ham", "burger", "hamburger", "kebab"}
)
# USDA groups of foods eaten cooked, for the fish and game not named above.
GROUPS_EATEN_COOKED = ("fish, ", "crustaceans, ", "mollusks, ", "game meat, ")
# Foods eaten cooked: a plain search for them puts the cooked versions first.
COOKED_BY_DEFAULT = MEAT_AND_FISH | {
    "egg", "rice", "pasta", "spaghetti", "noodle", "macaroni", "potato", "corn", "pilaf", "quinoa",
    "millet", "barley", "bulgur", "couscous", "buckwheat", "khorasan", "spelt", "amaranth",
    "lentil", "chickpea", "bean", "split",
}
COOKED_WORDS = frozenset(
    {"cooked", "boiled", "fried", "grilled", "baked", "roasted", "steamed", "stewed", "poached",
     "scrambled", "broiled", "braised", "sauteed", "simmered", "microwaved", "heated", "omelet",
     "hardboiled", "panbroiled", "panfried", "barbecued", "smoked"}
)
# Ways of cooking with nearly the same result, for when the catalog has only one of them.
SIMILAR_COOKING = {
    "roasted": "baked", "baked": "roasted", "grilled": "broiled", "broiled": "grilled",
    "steamed": "boiled", "poached": "boiled",
}
UNWANTED = ("dried", "powder", "dehydrated", "imitation", "substitute", "pickled", "canned",
            "alaska native", "navajo", "shoshone", "hopi", "apache", "sprouted", "honey roasted",
            "florida", " fried", "toasted", "puffed", "imported", "dry mix", "unheated",
            "unprepared", "fully cooked")
EVERYDAY = ("cooked", "boiled", "roasted", "raw", "whole", "fresh")
RAW_WORDS = ("raw", "dry", "uncooked", "dried", "powder")
# Sold dry, so much heavier in calories than the cooked food. "Dry heat" is a way of cooking.
DRY_PRODUCT = re.compile(
    r"(?<!crumbs, )\b(?:dry|uncooked)\b(?!.?(?:heat|roasted|milk))|\bmix\b.*\bunprepared\b", re.IGNORECASE
)
MADE_READY = re.compile(r"\b(?:cooked|boiled|prepared)\b", re.IGNORECASE)
# Not named dry, but not as it is eaten either: "Soup, canned, condensed", "Instant Oatmeal".
NOT_READY = re.compile(
    r"\b(?:condensed|instant(?!.*\bprepared\b)|unprepared|not prepared|unheated|dough|(?<!from )concentrate)\b(?!.*\bprepared with\b)",
    re.IGNORECASE,
)
WITHOUT = re.compile(r"\bwithout( added)? \w+(,? (or|and) \w+)*", re.IGNORECASE)
RAW_NAME_WORDS = frozenset({"raw", "uncooked"})
# A query with one of these asks for the uncooked food: no cooked-first order then.
UNCOOKED_REQUEST = frozenset({"raw", "uncooked", "dry", "dried", "frozen", "canned"})
# Only a part of the food: the skin of a potato, the fat cut from beef, the liver.
ONLY_A_PART = re.compile(r"\bseparable fat\b|\b(?:giblets|livers?|gizzards?|by-products)\b|, skin(?: only| from| \(|,|$)", re.IGNORECASE)
ASKS_FOR_PART = re.compile(r"^\w+ skins?$|\bskins? only\b|\bseparable fat\b"
                           r"|\b(?:giblet|liver|gizzard|heart|kidney|tongue|tripe|brain)s?\b", re.IGNORECASE)
# USDA writes brands in capitals ("UNCLE BENS", "McDONALD'S").
BRAND = re.compile(r"[A-Z]{4,}")
USDA_NOTE = re.compile(r" \(includes foods for usda's[^)]*\)", re.IGNORECASE)
