# ARM — Axborot Resurs Markazi (Kutubxona Yordamchi Agenti)

Avtomatlashtirilgan Axborot-Kutubxona Tizimi — Kutubxona kirishidagi sensorli katta ekran (**Kiosk**) hamda masofaviy foydalanuvchilar (**Web**) uchun gibrid tizim.

Loyiha sanoat standarti bo'lgan **Qatlamli Arxitektura (Layered / Clean Architecture)** asosida ishlab chiqilgan.

---

## 🚀 Loyihani Ishga Tushirish

### 1. Virtual muhitni faollashtirish va kutubxonalarni o'rnatish:

```bash
# Virtual muhit yaratish
python3 -m venv venv

# Faollashtirish (Linux/macOS)
source venv/bin/activate
# Windows uchun:
# venv\Scripts\activate

# Kerakli paketlarni o'rnatish
pip install -r requirements.txt
```

### 2. Muhit o'zgaruvchilari sozlamalari:

```bash
cp .env.example .env
```

### 3. Serverni ishga tushirish:

```bash
uvicorn backend.app.main:app --reload --port 8000
```

* **Swagger API Hujjatlari:** `http://127.0.0.1:8000/docs`
* **Kiosk Interfeysi:** `http://127.0.0.1:8000/kiosk/`
* **Veb Portal:** `http://127.0.0.1:8000/web/`

Kiosk va veb-portal FastAPI tomonidan bir xil serverdan beriladi, alohida frontend server shart emas.

### 4. Demo hisoblar:

| Login | Parol | Rol |
| --- | --- | --- |
| `admin` | `admin123` | Administrator |
| `talaba` | `talaba123` | Talaba |
| `librarian` | `librarian123` | Kutubxonachi |

Veb-portalda **HEMIS login/parol** orqali kiriladi. Demo rejimida mavjud bo'lmagan login birinchi marta kirilganda `user` roli bilan avtomatik yaratiladi
(`HEMIS_AUTO_REGISTER=True`). Bu demo integratsiya bo'lib, haqiqiy HEMIS API ga ulanmagan.

### 5. Testlarni ishga tushirish:

```bash
pytest -q
```

Testlar alohida `test_arm.db` bazasida ishlaydi va asosiy `arm.db` ga tegmaydi.

### AI Agent

AI yordamchi `POST /api/v1/agent/chat` orqali ishlaydi. `GEMINI_API_KEY` bo'sh bo'lsa, tizim qoidalarga asoslangan (rule-based) rejimda javob beradi:
kitob qidiruvi, mavjudligi, javon joylashuvi, ish vaqti va navbat qoidalari. Kalit kiritilsa, Gemini orqali boyitilgan javob ishlatiladi.

---

## 📚 Loyiha Hujjatlari va Jamoa Taqsimoti

Barcha texnik topshiriqlar, arxitektura qoidalari va har bir a'zoning vazifalari `docs/` papkasida joylashgan:

* 📖 [Umumiy Arxitektura va Jamoa Rejasi](docs/README.md)
* 👤 [To'xtayev Ozodbek (Team Lead & Core Arxitektor)](docs/TOXTAYEV_OZODBEK_ABROR.md)
* 👤 [Erkinov G'olib (Backend - Kitoblar)](docs/ERKINOV_GOLIB_SHERZOD.md)
* 👤 [Ollaberganov Sarvarbek (Backend - Qidiruv & Filtr)](docs/OLLABERGANOV_SARVARBEK_DAVRONBEK.md)
* 👤 [Shahriddinov Navro'zbek (Backend - Ijara & Bron)](docs/SHAHRIDDINOV_NAVROZBEK_OTKIRBEK.md)
* 👤 [Abdusalomov Azimbek (AI Agent Muhandisi)](docs/ABDUSALOMOV_AZIMBEK_TOIR.md)
* 👤 [Ne'matullayev Ozod (Frontend Muhandisi)](docs/NEMATULLAYEV_OZOD_AZIMJON.md)
* 👤 [Rahimboyev A'zamjon (QA & Hujjatlashtirish)](docs/RAHIMBOYEV_AZAMJON_OLIMJON.md)
