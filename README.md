# ARM — Axborot Resurs Markazi (Kutubxona Boshqaruv Tizimi)

Kutubxona kirishidagi sensorli katta ekran (**Kiosk**) va masofaviy foydalanuvchilar uchun
**Web portal** ni bitta tizimda birlashtirgan gibrid loyiha. Backend **FastAPI** asosida
qatlamli (Clean) arxitekturada, frontend esa **React + Vite + TypeScript** da yozilgan.

---

## 🏛 Texnologiya Staki

- **Backend:** Python 3.13+, FastAPI, SQLAlchemy 2.0 (async), aiosqlite (SQLite)
- **Validatsiya & sozlamalar:** Pydantic v2, pydantic-settings
- **Xavfsizlik:** JWT (python-jose), bcrypt (passlib)
- **Frontend:** React 19, Vite 6, TypeScript 5, Tailwind CSS 4, framer-motion
- **AI Agent:** gibrid yondashuv — avval qoidaga asoslangan (rule-based) tools, keyin LLM (Gemini / Ollama)
- **Testlash:** Pytest, pytest-asyncio, HTTPX

---

## 🏗 Papkalar Tuzilmasi

```text
ARM/
├── backend/
│   └── app/
│       ├── main.py          # FastAPI ilovasi, SPA va static fayllarni berish
│       ├── core/            # config, security, dependencies, rate_limit
│       ├── db/              # session, migrations, seed
│       ├── models/          # SQLAlchemy modellari
│       ├── schemas/         # Pydantic DTO
│       ├── repositories/    # Data Access qatlami
│       ├── services/        # Biznes-mantiq (+ ai_agent/ moduli)
│       └── api/v1/          # API v1 endpointlari (/auth, /books, /borrows, /agent, ...)
│   └── tests/               # Pytest testlari
│
├── frontend/                # Yagona React + Vite SPA (Kiosk ham, Web portal ham)
│   ├── src/
│   │   ├── pages/           # KioskPage, LoginPage, RouteView
│   │   ├── components/      # kiosk/, layout/, pages/, ui/
│   │   ├── hooks/  contexts/  lib/  constants/  types/
│   │   └── styles/
│   ├── index.html
│   └── vite.config.ts       # base: "/web/", dev proxy: /api → backend
│
├── docs/                    # Loyiha hujjatlari va jamoa hisobotlari
├── .env.example             # Muhit o'zgaruvchilari namunasi
├── requirements.txt         # Backend bog'liqliklari
└── pyproject.toml / uv.lock # Backend paketlari (uv)
```

> **Diqqat:** Eski (framework'siz HTML/JS) frontend va repo ildizida joylashgan dastlabki
> SPA varianti konsolidatsiya qilindi. Hozir **yagona** frontend — `frontend/` papkasidagi
> React + Vite ilovasi.

---

## 🚀 Ishga Tushirish

### 1. Backend

```bash
# Virtual muhit
python3 -m venv .venv && source .venv/bin/activate

# Bog'liqliklar
pip install -r requirements.txt        # yoki: uv sync

# Muhit o'zgaruvchilari
cp .env.example .env

# Serverni ishga tushirish
uvicorn backend.app.main:app --reload --port 8000
```

- Swagger: `http://127.0.0.1:8000/docs`
- Health: `http://127.0.0.1:8000/health`

### 2. Frontend (ishlab chiqish rejimi)

```bash
cd frontend
npm install
npm run dev        # http://127.0.0.1:5273  ( /api so'rovlari backendga proxy qilinadi )
```

Foydali skriptlar:

```bash
npm run typecheck  # tsc --noEmit
npm run build      # tsc --noEmit && vite build  → frontend/dist
```

### 3. Bitta server orqali (production)

```bash
cd frontend && npm run build           # frontend/dist tayyorlanadi
uvicorn backend.app.main:app --port 8000
```

Shundan so'ng backend build qilingan SPA ni o'zi beradi:

- Web portal: `http://127.0.0.1:8000/web/`
- Kiosk: `http://127.0.0.1:8000/kiosk`

### 4. Testlar

```bash
pytest
```

---

## 👥 Jamoa va Hujjatlar

Arxitektura qoidalari, jamoa taqsimoti va hisobotlar `docs/` papkasida:

- 📖 [Umumiy arxitektura va jamoa rejasi](docs/README.md)
- 📊 [Integratsiya hisoboti](docs/INTEGRATION_REPORT.md)
- 👤 Har bir a'zo hisoboti: `docs/*.md` (TOXTAYEV, ERKINOV, OLLABERGANOV, SHAHRIDDINOV, ABDUSALOMOV, NEMATULLAYEV, RAHIMBOYEV)

---

## 📜 Git Qoidalari

1. `main` — barqaror, testdan o'tgan kod.
2. Har bir a'zo o'z feature branchida ishlaydi.
3. Commit xabarlari standart formatda: `feat(books): ...`, `fix(auth): ...`.
