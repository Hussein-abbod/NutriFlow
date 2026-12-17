"""The check of AI text against the user's allergies (English and Arabic)."""

import pytest

from app.services.allergy_guard import food_has_allergen, suggested_allergens


@pytest.mark.parametrize(
    "allergy, text",
    [
        ("Milk/Dairy", "For dinner, try grilled chicken with a yogurt sauce."),
        ("Milk/Dairy", "A slice of cheese is a good snack."),
        ("milk", "Great meal! Next time add a glass of milk."),
        ("Eggs", "Try two boiled eggs tomorrow morning."),
        ("Eggs", "An omelette would give you 20 g of protein."),
        ("Peanuts", "Spread some peanut butter on an apple."),
        ("Tree Nuts", "Snack on a handful of almonds."),
        ("Wheat/Gluten", "Have whole-grain toast with avocado."),
        ("Soy", "Stir-fried tofu fits your calories."),
        ("Fish", "Grilled salmon has plenty of protein."),
        ("Shellfish", "Try shrimp with rice."),
        ("Sesame", "Carrots with hummus are a light snack."),
        ("Milk/Dairy", "جرّب الزبادي مع الفواكه في وجبتك القادمة."),
        ("Milk/Dairy", "أضف قطعة من الجُبن إلى السلطة."),
        ("Eggs", "تناول بيضتين مسلوقتين على الفطور."),
        ("Peanuts", "ملعقة من زبدة الفول السوداني خيار جيد."),
        ("Tree Nuts", "تناول حفنة من اللوز والجوز."),
        ("Wheat/Gluten", "دجاج مشوي مع خبز أسمر."),
        ("Soy", "جرب التوفو مع الخضار."),
        ("Fish", "سلمون مشوي مع الخضار خيار ممتاز."),
        ("Shellfish", "جرب الروبيان مع الأرز."),
        ("Sesame", "الحمص بالطحينة وجبة خفيفة."),
    ],
)
def test_a_suggested_allergen_is_found(allergy, text):
    assert suggested_allergens(text, [allergy])


@pytest.mark.parametrize(
    "allergy, text",
    [
        ("Peanuts", "Avoid peanuts and try some fruit."),
        ("Peanuts", "Because of your peanut allergy, choose an apple."),
        ("Milk/Dairy", "Since you are allergic to milk, pick grilled chicken."),
        ("Milk/Dairy", "Have a salad without cheese."),
        ("Milk/Dairy", "Cheese contains milk, so choose avocado."),
        ("Milk/Dairy", "Yogurt is not safe for you."),
        ("Milk/Dairy", "الجبن يحتوي على الحليب، تجنبه."),
        ("Milk/Dairy", "Pizza usually has cheese, so it isn't safe for you."),
        ("Milk/Dairy", "Don't eat cheese tonight."),
        ("Milk/Dairy", "Choose beans instead of cheese."),
        ("Milk/Dairy", "Avoid milk, cheese and yogurt."),
        ("Milk/Dairy", "It has milk, which you are allergic to."),
        ("Peanuts", "تجنب الفول السوداني وتناول تفاحة."),
        ("Milk/Dairy", "تناول سلطة بدون جبن."),
        ("Wheat/Gluten", "اختر خبزًا خاليًا من الغلوتين"),
    ],
)
def test_a_warning_is_not_a_suggestion(allergy, text):
    assert suggested_allergens(text, [allergy]) == []


@pytest.mark.parametrize(
    "allergy, text",
    [
        ("Milk/Dairy", "Try oats with almond milk and peanut butter."),
        ("Milk/Dairy", "جرب الشوفان مع حليب اللوز."),
        ("Eggs", "Roasted eggplant with rice is filling."),
        ("Tree Nuts", "Add coconut and a pinch of nutmeg."),
        ("Tree Nuts", "أضف جوز الهند إلى الشوفان."),
        ("Wheat/Gluten", "Have a corn tortilla or gluten-free bread."),
        ("Wheat/Gluten", "Buckwheat porridge is a good breakfast."),
        ("Fish", "Grilled chicken with vegetables."),
    ],
)
def test_foods_that_only_sound_like_the_allergen_pass(allergy, text):
    assert suggested_allergens(text, [allergy]) == []


@pytest.mark.parametrize(
    "text",
    [
        "Avoid peanuts, but cheese is a great choice.",
        "Since you are allergic to milk, yogurt with berries is great.",
        "Don't skip the yogurt!",
        "You don't need to avoid cheese.",
        "No need to skip milk today.",
        "Instead of cheese, have yogurt.",
        "Try yogurt, it contains milk protein.",
        "Because of your milk allergy, skip the cheese; try a whey shake.",
        "No more than one slice of cheese.",
        "Avoid soda and have some cheese.",
        "Yogurt without sugar is ideal.",
        "No problem, cheese fits your plan.",
        "A wrap contains cheese and 20 g of protein.",
        "لا تأكل الحلوى، تناول الزبادي.",
        "لا تنسَ الجبن.",
        "تناول جبنًا قليل الدسم.",
        "Avoid soda. Cheese is better.",
    ],
)
def test_a_warning_elsewhere_does_not_hide_a_suggestion(text):
    assert suggested_allergens(text, ["Milk/Dairy"])


@pytest.mark.parametrize(
    "allergy, text",
    [
        ("Strawberries", "Add a few strawberries."),
        ("strawberry", "أضف بعض الفراولة."),
        ("فراولة", "Add a few strawberries."),
        ("حساسية من البيض", "Try two boiled eggs."),
        ("allergic to cow's milk", "Try some yogurt."),
        ("Red meat", "Red meat is rich in iron."),
        ("nuts", "Add some walnuts."),
        ("seafood", "Try shrimp."),
    ],
)
def test_allergies_the_user_typed(allergy, text):
    assert suggested_allergens(text, [allergy])


@pytest.mark.parametrize("allergies", [[], ["  "], ["/"], ["Peanuts"]])
def test_safe_text_passes(allergies):
    assert suggested_allergens("Try grilled chicken with rice.", allergies) == []


def test_a_catalog_food_with_the_allergen():
    assert food_has_allergen("cheese, cheddar", ["Milk/Dairy"])
    assert food_has_allergen("bread, white, toasted", ["Wheat/Gluten"])
    assert not food_has_allergen("eggplant, cooked", ["Eggs"])
