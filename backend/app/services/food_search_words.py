"""The word lists behind the food search (`food_search.py`)."""

import re

STOP_WORDS = frozenset(
    {"a", "an", "and", "of", "with", "the", "for", "from", "in", "on", "some",
     "prepared", "commercially", "only"}
)

# Words about the cut or the pan. They are not food names either ("pan-fried sausage slices").
DETAILS = frozenset(
    {"or", "pan", "stir", "deep", "oven", "browned", "slice", "piece", "strip", "cube", "cubed",
     "shredded", "shaved", "seasoned", "melted", "chunk", "fillet", "filet"}
)

# How a food is prepared or described, not what it is.
MODIFIERS = frozenset(
    {"cooked", "raw", "boiled", "fried", "grilled", "baked", "roasted", "steamed", "stewed",
     "poached", "scrambled", "broiled", "braised", "sauteed", "toasted", "microwaved", "fresh",
     "frozen", "canned", "dried", "dry", "uncooked", "whole", "plain", "sliced", "chopped",
     "diced", "mashed", "skinless", "boneless", "lean", "unsalted", "salted", "salt", "skin",
     "large", "small", "medium", "hot", "cold", "homemade"}
)

ALIASES: dict[str, str] = {
    "toast": "bread white toasted",
    "eggs": "egg",
    "whites": "egg white",
    "egg whites": "egg white",
    "white rice": "rice white cooked",
    "brown rice": "rice brown cooked",
    "oatmeal": "oats",
    "skim milk": "milk nonfat",
    "mayonnaise": "salad dressing mayonnaise regular",
    "coriander": "cilantro leaves",
    "bacon": "pork cured bacon cooked",
    "berries": "raspberries",  # see "mixed berries" below
}

# Names the catalog does not use, replaced in the query up to "with".
PHRASES: dict[str, str] = {
    "salad greens": "lettuce green leaf",
    "mixed greens": "lettuce green leaf",
    "spring mix": "lettuce green leaf",
    # The closest dishes the catalog has: a plain salad, and a dressed one with cheese.
    "garden salad": "side salad",
    "green salad": "side salad",
    "tossed salad": "side salad",
    "caesar salad": "bacon ranch salad without chicken",
    "mixed berries": "raspberries",  # no mix in the catalog; their calories are in the middle
    "vinaigrette": "salad dressing vinegar oil",
    "fried rice": "restaurant chinese fried rice",
}

# Words of another product than the plain food ("granola bar", "Canadian bacon").
OTHER_PRODUCT = frozenset(
    {"dressing", "bar", "nugget", "drink", "beverage", "snack", "powder", "mix", "flavor", "flavored",
     "candy", "breaded", "battered", "canadian", "meatless", "rendered", "substitute", "imitation",
     "leave"}  # "Grape leaves"; stem() makes "leave" of "leaves"
)

# USDA groups that come before the food's own name ("Fish, salmon, Atlantic, cooked").
GROUP_PREFIXES = frozenset(
    {"fish", "crustaceans", "mollusks", "sauce", "melons", "cereals ready-to-eat", "nuts", "seeds"}
)

# Diet versions, shown after the regular food unless the query asks for one.
DIET_WORDS = ("fat-free", "fat free", "low calorie", "reduced calorie", "reduced fat", "sugar free")
ASKS_FOR_DIET = ("free", "low", "reduced", "nonfat", "skim", "light", "lite", "diet")

# Foods eaten cooked: a plain search for them puts the cooked versions first.
COOKED_BY_DEFAULT = frozenset(
    {"egg", "rice", "pasta", "spaghetti", "noodle", "macaroni", "lentil", "quinoa", "potato",
     "chicken", "beef", "lamb", "mutton", "veal", "goat", "pork", "turkey", "duck", "meat",
     "steak", "liver", "kidney", "sausage", "bacon", "burger", "hamburger", "kebab", "fish",
     "salmon", "tuna", "cod", "tilapia", "haddock", "trout", "mackerel", "sardine", "hamour",
     "shrimp", "prawn", "crab", "lobster", "squid", "octopus", "mussel", "clam", "oyster",
     "scallop", "seafood", "crustacean", "mollusk"}
)
COOKED_WORDS = frozenset(
    {"cooked", "boiled", "fried", "grilled", "baked", "roasted", "steamed", "stewed", "poached",
     "scrambled", "broiled", "braised", "sauteed", "simmered", "microwaved", "heated", "omelet",
     "hardboiled", "panbroiled", "panfried", "barbecued", "smoked"}
)
UNWANTED = ("dried", "powder", "dehydrated", "imitation", "substitute", "pickled", "canned",
             "alaska native")
EVERYDAY = ("cooked", "boiled", "roasted", "toasted", "raw", "whole", "fresh")
RAW_WORDS = ("raw", "dry", "uncooked", "dried", "powder")
# Sold dry, so much heavier in calories than the cooked food. "Dry heat" is a way of cooking.
DRY_PRODUCT = re.compile(
    r"\b(?:dry|uncooked)\b(?!.?(?:heat|roasted|milk))|\bmix\b.*\bunprepared\b", re.IGNORECASE
)
MADE_READY = re.compile(r"\b(?:cooked|boiled|prepared)\b", re.IGNORECASE)
WITHOUT = re.compile(r"\bwithout( added)? \w+(,? (or|and) \w+)*", re.IGNORECASE)
RAW_NAME_WORDS = frozenset({"raw", "uncooked", "dry"})
# A query with one of these asks for the uncooked food: no cooked-first order then.
UNCOOKED_REQUEST = frozenset({"raw", "uncooked", "dry", "dried", "frozen", "canned"})
