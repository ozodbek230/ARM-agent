# [Fayl maqsadi: AI agent uchun qisqa muddatli sessiya xotirasi]
from collections import OrderedDict
from datetime import datetime, timezone


class SessionMemory:
    """Sessiya bo'yicha so'nggi xabarlarni xotirada saqlash (RAM chegaralangan).

    Eslatma: bu xotira jarayon ichida ishlaydi. Bir nechta worker (`--workers > 1`)
    yoki server qayta ishga tushganda suhbat tarixi yo'qoladi. Doimiy saqlash uchun
    `clear()`/`get()`/`add()` metodlarini Redis yoki DB bilan almashtirish kifoya.
    """

    def __init__(self, max_sessions: int = 1000, max_messages: int = 6) -> None:
        self.max_sessions = max_sessions
        self.max_messages = max_messages
        self._sessions: OrderedDict[str, list[dict[str, str]]] = OrderedDict()
        # sessiya -> egasi (foydalanuvchi ID). Anonim (kiosk) sessiyalar egasiz.
        self._owners: OrderedDict[str, str] = OrderedDict()

    def add(self, session_id: str, role: str, content: str) -> None:
        messages = self._sessions.get(session_id, [])
        messages.append(
            {
                "role": role,
                "content": content,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        self._sessions[session_id] = messages[-self.max_messages :]
        self._sessions.move_to_end(session_id)
        while len(self._sessions) > self.max_sessions:
            evicted, _ = self._sessions.popitem(last=False)
            self._owners.pop(evicted, None)

    def get(self, session_id: str) -> list[dict[str, str]]:
        return list(self._sessions.get(session_id, []))

    def bind_owner(self, session_id: str, owner: str) -> None:
        """Sessiyani birinchi marta foydalanuvchiga bog'lash (mavjud bog'lanish o'zgarmaydi)."""
        self._owners.setdefault(session_id, owner)

    def owner_of(self, session_id: str) -> str | None:
        return self._owners.get(session_id)

    def clear(self, session_id: str) -> None:
        self._sessions.pop(session_id, None)
        self._owners.pop(session_id, None)

    def count(self) -> int:
        return len(self._sessions)


memory = SessionMemory()
