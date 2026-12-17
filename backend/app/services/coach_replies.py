"""
The coach's fixed replies, in English and Arabic: the answers to a food report ("Found 3 items
for lunch...") and the one sent instead of an unsafe model answer. Short on purpose: the draft card under the reply shows the details.
"""

from app.utils.language import Language
from app.utils.translations import meal_name


def _quoted(names: list[str], language: Language) -> str:
    quoted = [f'"{name}"' for name in names]
    if len(quoted) == 1:
        return quoted[0]
    if language == "ar":
        return "، ".join(quoted[:-1]) + " و" + quoted[-1]
    return ", ".join(quoted[:-1]) + " and " + quoted[-1]


def _found_ar(found: int, meal: str | None) -> str:
    items = "عنصرًا واحدًا" if found == 1 else "عنصرين" if found == 2 else f"{found} عناصر"
    if meal:
        return f"وجدت {items} لـ{meal_name(meal, "ar")}. راجع الكميات ثم أضفها."
    return f"وجدت {items}. لأي وجبة؟ اخترها بالأسفل ثم أضفها."


def _found_en(found: int, meal: str | None) -> str:
    items = "1 item" if found == 1 else f"{found} items"
    if meal:
        return f"Found {items} for {meal}. Check the amounts, then add them."
    return f"Found {items}. Which meal was this? Pick it below, then add them."


def allergy_reply(language: Language) -> str:
    """Sent when the model keeps naming foods the user is allergic to."""
    if language == "ar":
        return "لم أتمكن من إعداد إجابة آمنة تناسب الحساسية المسجّلة لديك. جرّب السؤال عن طعام محدد."
    return "I couldn't give an answer that is safe for your allergies. Try asking about a specific food."


def draft_reply(found: int, meal: str | None, missing: list[str], language: Language) -> str:
    """
    The reply above a food draft. Foods that are not in the catalog are named so the user can
    say them another way, instead of the coach guessing.
    """
    arabic = language == "ar"
    if found == 0:
        if arabic:
            return f"لم أجد {_quoted(missing, language)} في قاعدة الأطعمة. هل يمكنك وصفه بطريقة أخرى؟"
        return f"I couldn't find {_quoted(missing, language)} in the food database. Can you describe it another way?"
    text = _found_ar(found, meal) if arabic else _found_en(found, meal)
    if missing:
        if arabic:
            text += f" لم أجد {_quoted(missing, language)}، لذلك لم أضفه."
        else:
            left_out = "it" if len(missing) == 1 else "them"
            text += f" I couldn't find {_quoted(missing, language)} in the food database, so I left {left_out} out."
    return text
