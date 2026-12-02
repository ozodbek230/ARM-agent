# [Fayl maqsadi: Vaqtni vaqt mintaqasi bilan (timezone-aware) saqlovchi SQLAlchemy tipi]
from datetime import datetime, timezone

from sqlalchemy import DateTime
from sqlalchemy.types import TypeDecorator


class UTCDateTime(TypeDecorator):
    """Har doim UTC vaqt mintaqasi bilan ishlaydigan DateTime tipi.

    Muammo: SQLite vaqt mintaqasini saqlamaydi va `datetime` ni naive (mintaqasiz)
    qilib qaytaradi. Natijada bir xil kodda naive va aware vaqtlar aralashib,
    `TypeError: can't compare offset-naive and offset-aware datetimes` yuzaga keladi.

    Yechim:
      - bazaga yozishda: har qanday vaqt naive UTC ko'rinishida saqlanadi;
      - bazadan o'qishda: har doim aware (UTC) `datetime` qaytariladi.
    Shu tufayli Python tomonidagi barcha solishtirishlar izchil bo'ladi.
    """

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            # Mintaqasiz vaqt UTC deb qabul qilinadi
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
