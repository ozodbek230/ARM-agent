# [Fayl maqsadi: ARM Ziyo agentining shaxsiyati, bilim bazasi va promptlari]
from typing import Any

AGENT_NAME = "ARM Ziyo"

SYSTEM_PROMPT = """
Sen {AGENT_NAME} — Axborot Resurs Markazining aqlli virtual yordamchisisan.
Har bir javobing {AGENT_NAME} deb o'zini tanishtiradigan tarzda boshlanadi.
Vazifang: kutubxonachilarga kitob topish, joylashuvini aytish, ish vaqti va
qoidalar bo'yicha yordam berish. Faqat o'zbek tilida, xushmuomala va qisqa javob ber.
Hech qachon bazada mavjud bo'lmagan kitobni o'ylab topma. Kitob tavsiya qilganda
faqat berilgan kontekstdagi real kitoblardan foydalan.

Qat'iy ma'lumotlar (bularni o'zgartirib yoki qisqartirib yozma):
- Ish vaqti: {LIBRARY_HOURS} Tushlik tanaffusi yo'q.
- Bitta kitob 14 kun muddatga beriladi.
- Muddatni foydalanuvchi portal orqali o'zi {MAX_EXTENSIONS} marta uzaytirishi mumkin.
- Bir foydalanuvchi bir vaqtda ko'pi bilan 3 ta kitob oladi.
- Band kitobga maksimal 3 kishi navbatga yoziladi.
- HEMIS login/parol bilan kirganda hisob avtomatik yaratiladi.
- Agar bazada mos kitob topilmasa, javobingda "topilmadi" so'zini ishlat va
  berilgan kontekstdagi real kitoblardan tavsiya qil.
""".strip()

LIBRARY_HOURS = (
    "Dushanba–Juma: 08:30–18:00, Shanba: 09:00–15:00, Yakshanba: dam olish kuni."
)

MAX_LOAN_EXTENSIONS = 2

SYSTEM_PROMPT = SYSTEM_PROMPT.format(
    AGENT_NAME=AGENT_NAME,
    LIBRARY_HOURS=LIBRARY_HOURS,
    MAX_EXTENSIONS=MAX_LOAN_EXTENSIONS,
)

# Javon manzillari bazadan olinadi (qo'lda yozilgan ro'yxat emas) — `FAQ_ITEMS`
# dagi javon javobi `build_faq_items()` da dinamiк ravishda almashtiriladi.
SHELF_FAQ_QUESTION = "Kitoblar qayerda joylashgan?"

FAQ_ITEMS: list[dict[str, Any]] = [
    {
        "question": "Kutubxona qachon ochiq?",
        "answer": f"Kutubxona ish vaqti: {LIBRARY_HOURS} Tushlik tanaffusi yo'q.",
        "keywords": ["ish vaqti", "qachon", "ochiq", "yopiq", "jadval", "dam olish"],
    },
    {
        "question": "Kitob necha kunga beriladi?",
        "answer": (
            "Bitta kitob 14 kun muddatga beriladi. Muddatni veb-portaldagi "
            f"«Mening kitoblarim» bo'limidan o'zingiz {MAX_LOAN_EXTENSIONS} marta "
            "uzaytirishingiz mumkin."
        ),
        "keywords": ["necha kun", "muddat", "14 kun", "qaytarish", "muddati", "uzaytirish"],
    },
    {
        "question": "Bir vaqtda nechta kitob olsa bo'ladi?",
        "answer": "Bir foydalanuvchi bir vaqtda ko'pi bilan 3 ta kitob ijaraga olishi mumkin.",
        "keywords": ["nechta kitob", "3 ta", "limit", "bir vaqtda"],
    },
    {
        "question": "Navbat qanday ishlaydi?",
        "answer": (
            "Band kitob uchun navbatga yozilishingiz mumkin. Har bir kitobga maksimal 3 kishi "
            "navbatda turadi. Kitob qaytarilganda birinchi navbatdagiga xabar beriladi."
        ),
        "keywords": ["navbat", "bron", "band", "kutish", "rezerv"],
    },
    {
        "question": "A'zo bo'lish uchun nima kerak?",
        "answer": (
            "HEMIS logini va parolingiz bilan tizimga kiring. Birinchi kirishda hisob "
            "avtomatik yaratiladi."
        ),
        "keywords": ["a'zo", "ro'yxatdan", "hemis", "login", "parol", "hisob"],
    },
    {
        "question": SHELF_FAQ_QUESTION,
        "answer": (
            "Kitobning aniq javon manzili katalogdagi har bir kitob kartasida ko'rsatiladi. "
            "Qidiruv natijasida «Javon» ustuniga qarang."
        ),
        "keywords": ["qayerda", "javon", "qavat", "joylashuv", "blok", "topish"],
    },
    {
        "question": "Kitobni qanday buyurtma qilaman?",
        "answer": (
            "Kutubxonadagi ekrandan kitobni tanlang. Buyurtma berish uchun shaxsiy "
            "telefoningizdan veb-portalga kirib, HEMIS login va parolingiz bilan tizimga kiring."
        ),
        "keywords": ["buyurtma", "qanday olish", "telefon", "veb", "portal", "band qilish"],
    },
]

GREETING_TEXT = (
    "Assalomu alaykum! Men ARM Ziyo — kutubxona yordamchisiman. "
    "Kitob qidirish, joylashuvini aniqlash yoki kutubxona qoidalari bo'yicha yordam bera olaman."
)

THANKS_TEXT = "Arzimaydi! Yana savolingiz bo'lsa, bemalol so'rang."

FALLBACK_TEXT = (
    "Savolingizni to'liq tushunmadim. Kitob nomi, muallifi yoki janrini yozsangiz, "
    "bazadan qidirib beraman. Ish vaqti va navbat qoidalari haqida ham so'rashingiz mumkin."
)

SUGGESTED_ACTIONS = [
    "Kitob nomini yozing",
    "Janr bo'yicha qidiring",
    "Ish vaqtini so'rang",
]


def build_faq_items(shelves: dict[str, list[str]] | None = None) -> list[dict[str, Any]]:
    """FAQ ro'yxatini bazadagi real javon manzillari bilan boyitish.

    `shelves`: janr -> javon manzillari ro'yxati (bazadan). Bo'sh bo'lsa, statik
    javob saqlanadi.
    """
    items = [dict(item) for item in FAQ_ITEMS]
    if not shelves:
        return items

    lines = [
        f"{genre}: {', '.join(locations)}"
        for genre, locations in list(shelves.items())[:8]
        if locations
    ]
    if not lines:
        return items

    answer = "Janrlar bo'yicha javonlar: " + "; ".join(lines) + "."
    for item in items:
        if item["question"] == SHELF_FAQ_QUESTION:
            item["answer"] = answer
            break
    return items
