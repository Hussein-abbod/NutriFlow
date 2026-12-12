"""
Post-meal AI advice agent for NutriFlow.
Uses LangChain + Groq (GROQ_MODEL) to generate
short, personalised feedback about a logged meal, in the user's language.
"""

from langchain_core.messages import HumanMessage, SystemMessage

from app.services.llm_config import get_groq_llm
from app.utils.language import LANGUAGE_INSTRUCTIONS, Language
from app.utils.translations import meal_name


def _fallback_advice(meal_type: str, calories: float, remaining_calories: float, language: Language) -> str:
    """Advice without the model: what was logged and what is left today."""
    if language == "ar":
        return (
            f"سجّلت {meal_name(meal_type, language)} بـ {round(calories)} سعرة. "
            f"تبقّى لك اليوم {round(remaining_calories)} سعرة. استمر في تسجيل وجباتك!"
        )
    return (
        f"You logged {meal_type} with {round(calories)} kcal. "
        f"You have {round(remaining_calories)} kcal remaining today. "
        "Keep tracking your meals to stay on target!"
    )


def generate_meal_advice(
    meal_type: str,
    food_items_summary: str,
    calories: float,
    protein: float,
    carbs: float,
    fat: float,
    remaining_calories: float,
    remaining_protein: float,
    goal_type: str,
    allergies: list[str],
    language: Language = "en",
) -> str:
    """
    Short post-meal advice in `language`.
    Falls back to a static message if the LLM is unavailable.
    """
    llm = get_groq_llm()
    if llm is None:
        return _fallback_advice(meal_type, calories, remaining_calories, language)

    system_prompt = (
        "You are NutriFlow's nutrition advisor. Give quick, friendly, practical feedback on the "
        "meal the user just logged, based on their goal, what is left today and their allergies. "
        "Be encouraging but honest. At most 3 short sentences in plain words: one about this "
        "meal, one idea for the next meal. No markdown, no greetings, no filler. "
        "Never recommend foods the user is allergic to. "
        f"{LANGUAGE_INSTRUCTIONS[language]}"
    )

    allergies_str = ", ".join(allergies) if allergies else "None"
    user_prompt = (
        f"User just logged {meal_type}.\n"
        f"Goal: {goal_type}.\n"
        f"Meal: {food_items_summary}.\n"
        f"Nutritional values: {round(calories)}kcal, {round(protein)}g protein, "
        f"{round(carbs)}g carbs, {round(fat)}g fat.\n"
        f"Remaining today: {round(remaining_calories)}kcal, {round(remaining_protein)}g protein.\n"
        f"Allergies: {allergies_str}.\n"
        "Please give immediate advice about this meal and suggest what to eat for the next meal."
    )

    try:
        response = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ])
        return response.content.strip()
    except Exception:
        return _fallback_advice(meal_type, calories, remaining_calories, language)


async def identify_foods_from_image(image_base64: str, mime_type: str = "image/jpeg") -> list[dict]:
    """
    Use Gemini to identify food items from a base64 image (already validated by the caller).
    Returns a list of dicts: [{food_name, estimated_quantity, unit}]
    """
    from app.services.llm_config import get_gemini_llm
    from langchain_core.messages import HumanMessage
    import json
    import re

    llm = get_gemini_llm()
    if llm is None:
        return []

    prompt = (
        "You are a food identification expert. Carefully analyze this meal image.\n"
        "Identify every distinct food item visible. For each item:\n"
        "1. Give a specific, USDA-style food name that includes the cooking method "
        "(e.g. 'chicken breast, cooked, roasted' — NOT just 'chicken').\n"
        "2. Estimate solid food weight in GRAMS (unit 'g') and drinks/beverages in MILLILITERS (unit 'ml'). "
        "Never use oz, cups, or pieces for photo estimates — use 'g' for solids and 'ml' for liquids.\n"
        "3. Use these visual references for estimates:\n"
        "   - 1 chicken breast \u2248 150g, 1 egg \u2248 50g, 1 apple \u2248 180g\n"
        "   - 1 banana \u2248 120g, 1 cup of rice (cooked) \u2248 160g\n"
        "   - 1 glass/cup of milk or juice \u2248 240ml, 1 slice of bread \u2248 28g\n"
        "   - 1 medium potato \u2248 150g, 1 oz of meat \u2248 28g\n\n"
        "Return ONLY a valid JSON array with no other text:\n"
        '[{"food_name": "chicken breast, cooked, roasted", "estimated_quantity": 150, "unit": "g"}]\n'
        "Do not include any explanation or text outside the JSON array."
    )

    try:
        message = HumanMessage(content=[
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_base64}"}},
        ])
        response = await llm.ainvoke([message])
        text = response.content.strip()

        # Extract JSON from response
        match = re.search(r'\[.*\]', text, re.DOTALL)
        if match:
            return json.loads(match.group())
        return []
    except Exception:
        return []


async def parse_food_text(text: str) -> list[dict]:
    """
    Use Groq to parse a free-text meal description into structured food items.
    Returns: [{food_name, quantity, unit}]  — unit is ALWAYS 'g'.
    """
    import json
    import re

    llm = get_groq_llm()
    if llm is None:
        return [{"food_name": text, "quantity": 100.0, "unit": "g"}]

    from langchain_core.messages import SystemMessage, HumanMessage

    system = (
        "You are a nutrition expert that converts meal descriptions into structured data "
        "for USDA FoodData Central lookup.\n\n"
        "Rules:\n"
        "1. Keep the NATURAL unit the user described. Use these units only:\n"
        "   'g', 'oz', 'lb', 'ml', 'l', 'cup', 'tbsp', 'tsp', 'slice', 'egg', 'piece', 'bowl'\n"
        "2. Use specific, USDA-style food names that include the cooking method:\n"
        "   Good: 'egg, whole, raw' | Bad: 'egg'\n"
        "   Good: 'milk, whole, 3.25% milkfat' | Bad: 'milk'\n"
        "   Good: 'bread, white, commercially prepared, toasted' | Bad: 'toast'\n"
        "   Good: 'chicken breast, cooked, roasted' | Bad: 'chicken'\n"
        "3. Extract the quantity exactly as the user said it:\n"
        "   '5 eggs' → quantity: 5, unit: 'egg'\n"
        "   'a cup of milk' → quantity: 1, unit: 'cup'\n"
        "   '5 toast' → quantity: 5, unit: 'slice'\n"
        "   '200g rice' → quantity: 200, unit: 'g'\n"
        "   '2 tbsp olive oil' → quantity: 2, unit: 'tbsp'\n"
        "4. food_name is ALWAYS in English, also when the description is in Arabic.\n"
        "5. Return ONLY a valid JSON array — no explanation, no markdown.\n\n"
        "Example input: 'I had 2 eggs and a cup of milk with 2 slices of toast'\n"
        'Example output: [{"food_name": "egg, whole, raw", "quantity": 2, "unit": "egg"}, '
        '{"food_name": "milk, whole, 3.25% milkfat", "quantity": 1, "unit": "cup"}, '
        '{"food_name": "bread, white, commercially prepared, toasted", "quantity": 2, "unit": "slice"}]'
    )

    try:
        response = await llm.ainvoke([
            SystemMessage(content=system),
            HumanMessage(content=f"Parse this meal description into USDA food items: {text}"),
        ])
        raw = response.content.strip()
        match = re.search(r'\[.*\]', raw, re.DOTALL)
        if match:
            items = json.loads(match.group())
            # Normalise: ensure unit is always 'g' and quantity is a positive float
            cleaned = []
            for item in items:
                food_name = str(item.get("food_name", "")).strip()
                quantity = float(item.get("quantity", 100))
                unit = str(item.get("unit", "g")).lower().strip()
                if not food_name:
                    continue
                # Reject zero/negative quantities
                if quantity <= 0:
                    quantity = 100.0
                cleaned.append({"food_name": food_name, "quantity": quantity, "unit": unit})
            return cleaned if cleaned else [{"food_name": text, "quantity": 100.0, "unit": "g"}]
        return [{"food_name": text, "quantity": 100.0, "unit": "g"}]
    except Exception:
        return [{"food_name": text, "quantity": 100.0, "unit": "g"}]
