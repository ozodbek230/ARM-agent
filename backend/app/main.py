# [Fayl maqsadi: ARM kutubxona tizimining asosiy kirish nuqtasi]
import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.app.api.v1.router import api_router
from backend.app.core.config import settings
from backend.app.db.seed import seed_admin, seed_books
from backend.app.db.session import create_tables

# StaticFiles MIME jadvalini to'ldirish (ba'zi tizimlarda .js/.mjs bo'sh bo'ladi)
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Ilova ishga tushganda jadvallarni yaratish va dastlabki ma'lumotlarni kiritish."""
    # 1. Baza jadvallarini avtomatik yaratish
    await create_tables()
    # 2. Dastlabki admin hisobini kiritish (idempotent)
    await seed_admin()
    # 3. Dastlabki kitoblarni kiritish (idempotent)
    await seed_books()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="ARM (Axborot Resurs Markazi) — Kutubxona boshqaruv tizimi va Kiosk/Web API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS sozlamalari
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API v1 routerini ulash
app.include_router(api_router, prefix=settings.API_V1_STR)


class SPAStaticFiles(StaticFiles):
    """SPA uchun static fayllar: mavjud bo'lmagan chuqur yo'llarda `index.html` qaytaradi.

    `StaticFiles(html=True)` faqat `index.html` mavjud papkalar uchun fallback qiladi,
    `/web/kiosk` kabi chuqur URL larda esa 404 beradi. Bu klass Vite SPA tarixiy
    (history) routingini to'g'ri qo'llab-quvvatlaydi.
    """

    async def get_response(self, path: str, scope):  # type: ignore[override]
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            # Diqqat: `StaticFiles` starlette'ning HTTPException'ini tashlaydi,
            # FastAPI'niki emas — ikkalasi bir xil sinf emas (fastapi 0.165 / starlette 1.x).
            if exc.status_code != 404:
                raise
            return await super().get_response("index.html", scope)


# Vite (frontend/dist) buildini bitta server orqali berish
frontend_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
web_mounted = False
if frontend_dist.exists():
    # `vite.config.ts` da `base: "/web/"` — assetlar `/web/assets/...` dan so'raladi.
    # Eski buildlar `/assets/...` ishlatgani uchun o'sha yo'l ham qo'llab-quvvatlanadi.
    assets_dir = frontend_dist / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    # SPA: /web va /web/ ostidagi barcha sahifalar index.html ga tushadi.
    app.mount("/web", SPAStaticFiles(directory=frontend_dist, html=True), name="web")
    web_mounted = True


@app.get("/", tags=["Health"])
async def root():
    """Tizim holatini tekshirish uchun boshlang'ich endpoint."""
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "docs": "/docs",
        "api_v1": settings.API_V1_STR,
        "web": "/web/",
    }


@app.get("/health", tags=["Health"])
async def health_check():
    """Salomatlik tekshiruvi (Healthcheck)."""
    return {"status": "healthy"}


# SPA fallback: barcha aniq route'lardan KEYIN qo'shiladi, shuning uchun API, hujjat
# va static yo'llar ustidan yozilmaydi — ular 404 bo'lib qoladi.
_RESERVED_PREFIXES = ("api", "docs", "redoc", "openapi.json", "web", "assets")


@app.get("/{full_path:path}", include_in_schema=False)
async def spa_fallback(full_path: str):
    """Frontend sahifa yo'llari (`/kiosk`, `/kitoblarim` kabi) uchun index.html."""
    birinchi = full_path.split("/", 1)[0]
    if birinchi in _RESERVED_PREFIXES:
        raise HTTPException(status_code=404, detail="Not Found")

    index_file = frontend_dist / "index.html"
    if web_mounted and index_file.exists():
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="Not Found")
