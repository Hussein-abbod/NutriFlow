"""
Arabic versions of the messages the API sends to users (errors and goal checks). The code
keeps raising English messages; `translate` turns them into Arabic for Arabic requests, so
there is one place to read and review every Arabic text.
"""

import re
from collections.abc import Callable

from app.utils.language import Language

_EXACT: dict[str, str] = {
    # auth & account
    "A user with this email already exists.": "يوجد حساب بهذا البريد الإلكتروني بالفعل.",
    "Invalid email or password.": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    "Refresh token missing.": "انتهت الجلسة. سجّل الدخول مرة أخرى.",
    "Could not validate credentials": "انتهت الجلسة. سجّل الدخول مرة أخرى.",
    "Invalid token type.": "انتهت الجلسة. سجّل الدخول مرة أخرى.",
    "Origin not allowed.": "مصدر الطلب غير مسموح.",
    "Incorrect current password": "كلمة المرور الحالية غير صحيحة.",
    "Password must contain at least one letter and one number.": "يجب أن تحتوي كلمة المرور على حرف ورقم على الأقل.",
    "Password cannot start or end with a space.": "لا يمكن أن تبدأ كلمة المرور أو تنتهي بمسافة.",
    "New password must be different from the current one.": "يجب أن تختلف كلمة المرور الجديدة عن الحالية.",
    "Too many requests. Please try again later.": "طلبات كثيرة جدًا. حاول مرة أخرى لاحقًا.",
    # onboarding & goals
    "Please complete your profile information first.": "أكمل معلومات ملفك الشخصي أولًا.",
    "Target weight and goal period are required for gain/lose goals.": "حدّد الوزن المستهدف ومدة الهدف لأهداف زيادة الوزن أو خسارته.",
    "Please complete all onboarding steps before finishing.": "أكمل جميع خطوات الإعداد قبل الإنهاء.",
    "Goal period must be at least 1 week.": "يجب أن تكون مدة الهدف أسبوعًا واحدًا على الأقل.",
    "Your goal is realistic and safe. Let's do this!": "هدفك واقعي وآمن. لنبدأ!",
    "Maintain your current weight — great choice!": "الحفاظ على وزنك الحالي — اختيار رائع!",
    "No active goal found": "لا يوجد هدف نشط.",
    # food log & foods
    "Item not found.": "العنصر غير موجود.",
    "Food not found.": "الطعام غير موجود.",
    "Food log not found": "الوجبة غير موجودة.",
    "Food draft not found.": "لم يتم العثور على الأطعمة المقترحة.",
    "This food is already logged.": "تمت إضافة هذا الطعام بالفعل.",
    "Enter the calories, or add ingredients.": "أدخل السعرات، أو أضف المكونات.",
    "One serving is too large. Use smaller amounts.": "الحصة الواحدة كبيرة جدًا. استخدم كميات أصغر.",
    "Meals can be logged at most one year back.": "يمكن تسجيل الوجبات حتى سنة واحدة للخلف فقط.",
    "The food database is not available right now. Please try again.": "قاعدة بيانات الأطعمة غير متاحة الآن. حاول مرة أخرى.",
    "Could not identify food items in the image.": "لم نتمكن من التعرف على أطعمة في الصورة.",
    "Image exceeds the 5 MB limit.": "حجم الصورة أكبر من 5 ميغابايت.",
    "Invalid base64 image.": "الصورة غير صالحة.",
    "Only JPEG, PNG or WebP images are supported.": "الصيغ المدعومة فقط: JPEG أو PNG أو WebP.",
    # coach
    "Send either a message or the food log to discuss.": "أرسل رسالة أو اختر وجبة لمناقشتها.",
    "This meal has no advice to discuss.": "لا توجد نصيحة لهذه الوجبة لمناقشتها.",
    "Coach AI is unavailable right now. Please try again in a moment.": "المدرب الذكي غير متاح الآن. حاول مرة أخرى بعد قليل.",
}

Renderer = Callable[[re.Match[str]], str]


def _fill(template: str) -> Renderer:
    return lambda match: template.format(**match.groupdict())


def _goal_direction(match: re.Match[str]) -> str:
    kg = match["kg"]
    if match["verb"] == "lose":
        return f"لخسارة الوزن، يجب أن يكون هدفك أقل من وزنك الحالي ({kg} كغ)."
    return f"لزيادة الوزن، يجب أن يكون هدفك أعلى من وزنك الحالي ({kg} كغ)."


def _too_fast(match: re.Match[str]) -> str:
    change = "خسارة" if match["verb"] == "Losing" else "زيادة"
    return (
        f"{change} {match['diff']} كغ في {match['weeks']} أسابيع تعني {match['rate']} كغ في الأسبوع، "
        f"وهذا أكثر من الحد الآمن ({match['max']} كغ في الأسبوع). "
        f"المدة الواقعية {match['suggested']} أسبوعًا على الأقل (نحو {match['months']} أشهر)."
    )


# Messages with values in them: the pattern of the English text -> its Arabic version.
_PATTERNS: list[tuple[re.Pattern[str], Renderer]] = [
    (re.compile(r'^You already have a food called "(?P<name>.+)"\.$'), _fill('لديك بالفعل طعام باسم "{name}".')),
    (
        re.compile(r"^You can save up to (?P<count>[\d,]+) foods\. Delete one to add another\.$"),
        _fill("يمكنك حفظ {count} طعامًا كحد أقصى. احذف واحدًا لإضافة آخر."),
    ),
    (re.compile(r"^No food found for barcode: (?P<code>.+)$"), _fill("لم يتم العثور على طعام بالباركود: {code}")),
    (
        re.compile(r"^Password must be at most (?P<count>\d+) bytes\.$"),
        _fill("كلمة المرور طويلة جدًا (الحد {count} بايت)."),
    ),
    (
        re.compile(r"^One serving must weigh up to (?P<grams>[\d,]+) g\.$"),
        _fill("يجب ألا يزيد وزن الحصة عن {grams} غ."),
    ),
    (
        re.compile(r"^Meals can be logged at most (?P<days>\d+) days ahead\.$"),
        _fill("يمكن تسجيل الوجبات حتى {days} أيام مقدمًا فقط."),
    ),
    (
        re.compile(
            r"^To (?P<verb>lose|gain) weight, your target must be (?:below|above) "
            r"your current weight \((?P<kg>[\d.]+) kg\)\.$"
        ),
        _goal_direction,
    ),
    (
        re.compile(
            r"^(?P<verb>Losing|Gaining) (?P<diff>[\d.]+) kg in (?P<weeks>\d+) weeks requires \w+ "
            r"(?P<rate>[\d.]+) kg/week, which exceeds the safe maximum of (?P<max>[\d.]+) kg/week\. "
            r"A realistic timeline would be at least (?P<suggested>\d+) weeks \((?P<months>\d+) months\)\.$"
        ),
        _too_fast,
    ),
]


_MEALS_AR = {"breakfast": "الفطور", "lunch": "الغداء", "dinner": "العشاء", "snack": "وجبة خفيفة"}


def meal_name(meal: str, language: Language) -> str:
    """A meal type ("lunch") as the user reads it."""
    return _MEALS_AR.get(meal, meal) if language == "ar" else meal


def translate(text: str, language: Language) -> str:
    """`text` in `language`; English, and any message without a translation, stay as they are."""
    if language != "ar":
        return text
    if text in _EXACT:
        return _EXACT[text]
    for pattern, render in _PATTERNS:
        match = pattern.match(text)
        if match is not None:
            return render(match)
    return text
