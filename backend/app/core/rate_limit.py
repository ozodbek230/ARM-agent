# [Fayl maqsadi: Sodda, jarayon ichidagi IP-asosidagi rate limiter (tashqi kutubxonasiz)]
import time
from collections import deque
from threading import Lock

from fastapi import Request

from backend.app.core.config import settings
from backend.app.core.exceptions import HTTPException, status


class _SlidingWindowLimiter:
    """Har bir kalit (IP) uchun sirpanchiq oyna (sliding window) hisoblagichi.

    Cheklov jarayon ichida ishlaydi: bir nechta worker bo'lsa, har worker o'z
    hisobini yuritadi. Kichik o'rnatish uchun yetarli; kattaroq yuklamada Redis
    asosidagi limiter kerak bo'ladi.
    """

    def __init__(self, limit: int, window_seconds: float = 60.0, max_keys: int = 10_000) -> None:
        self.limit = limit
        self.window = window_seconds
        self.max_keys = max_keys
        self._hits: dict[str, deque[float]] = {}
        self._lock = Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        with self._lock:
            hits = self._hits.get(key)
            if hits is None:
                if len(self._hits) >= self.max_keys:
                    # Eng eski kalitlarni tozalash (xotira cheksiz o'smasligi uchun)
                    for stale_key in list(self._hits)[: self.max_keys // 10 or 1]:
                        self._hits.pop(stale_key, None)
                hits = deque()
                self._hits[key] = hits

            cutoff = now - self.window
            while hits and hits[0] < cutoff:
                hits.popleft()

            if len(hits) >= self.limit:
                return False
            hits.append(now)
            return True


_ai_limiter = _SlidingWindowLimiter(limit=max(settings.AI_RATE_LIMIT_PER_MINUTE, 1))


async def ai_rate_limit(request: Request) -> None:
    """AI endpointlari uchun IP bo'yicha daqiqalik limit (429 qaytaradi)."""
    if settings.AI_RATE_LIMIT_PER_MINUTE <= 0:
        return
    client = request.client
    key = client.host if client else "unknown"
    if not _ai_limiter.allow(key):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Juda ko'p so'rov yuborildi. Iltimos, bir daqiqadan so'ng qayta urinib ko'ring.",
            headers={"Retry-After": "60"},
        )
