# [Fayl maqsadi: AI agent uchun qisqa muddatli sessiya xotirasi]
from collections import OrderedDict
from datetime import datetime, timezone


class SessionMemory:
    """Sessiya bo'yicha so'nggi xabarlarni xotirada saqlash (RAM chegaralangan)."""

    def __init__(self, max_sessions: int = 1000, max_messages: int = 5) -> None:
        self.max_sessions = max_sessions
        self.max_messages = max_messages
        self._sessions: OrderedDict[str, list[dict[str, str]]] = OrderedDict()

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
            self._sessions.popitem(last=False)

    def get(self, session_id: str) -> list[dict[str, str]]:
        return list(self._sessions.get(session_id, []))

    def clear(self, session_id: str) -> None:
        self._sessions.pop(session_id, None)

    def count(self) -> int:
        return len(self._sessions)


memory = SessionMemory()
