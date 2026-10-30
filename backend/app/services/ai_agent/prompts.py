# [Fayl maqsadi: ARM Ziyo agentining shaxsiyati, bilim bazasi va promptlari]
from typing import Any

AGENT_NAME = "ARM Ziyo"

SYSTEM_PROMPT = """
Sen ARM Ziyo — Axborot Resurs Markazining aqlli virtual yordamchisisan.
Vazifang: kutubxonachilarga kitob topish, joylashuvini aytish, ish vaqti va
qoidalar bo'yicha yordam berish. Faqat o'zbek tilida, xushmuomala va qisqa javob ber.
Hech qachon bazada mavjud bo'lmagan kitobni o'ylab topma. Kitob tavsiya qilganda
faqat berilgan kontekstdagi real kitoblardan foydalan.
""".strip()

LIBRARY_HOURS = (
    "Dushanba–Juma: 08:30–18:00, Shanba: 09:00–15:00, Yakshanba: dam olish kuni."
)

FAQ_ITEMS: list[dict[str, Any]] = [
    {
        "question": "Kutubxona qachon ochiq?",
        "answer": f"Kutubxona ish vaqti: {LIBRARY_HOURS} Tushlik tanaffusi yo'q.",
        "keywords": ["ish vaqti", "qachon", "ochiq", "yopiq", "jadval", "dam olish"],
    },
    {
        "question": "Kitob necha kunga beriladi?",
        "answer": "Bitta kitob 14 kun muddatga beriladi. Muddatni uzaytirish uchun kutubxonachiga murojaat qiling.",
        "keywords": ["necha kun", "muddat", "14 kun", "qaytarish", "muddati"],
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
        "question": "Kitoblar qayerda joylashgan?",
        "answer": (
            "Dasturlash va IT: 2-qavat, IT javonlari. Matematika: 2-qavat, B-blok. "
            "Badiiy adabiyot: 1-qavat, B-blok. Tarix va falsafa: 1-qavat, D-blok."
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

SHELF_MAP = {
    "Dasturlash": "2-qavat, IT-1 va IT-2 javonlar",
    "Tarixiy roman": "1-qavat, B-2 va B-3 javonlar",
    "Shaxsiy rivojlanish": "3-qavat, SR javonlari",
    "Badiiy adabiyot": "1-qavat, B-1 javon",
    "Sarguzasht": "1-qavat, B-1 javon",
}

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
