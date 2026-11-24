import asyncio
import logging
from datetime import timedelta

from sqlmodel import Session, delete

from app.core.config import settings
from app.core.db import engine
from app.models import Reading, ZoneReading, utcnow

log = logging.getLogger(__name__)


def purge_old() -> None:
    cutoff = utcnow() - timedelta(days=settings.retention_days)
    with Session(engine) as s:
        s.exec(delete(ZoneReading).where(ZoneReading.ts < cutoff))  # type: ignore[arg-type]
        s.exec(delete(Reading).where(Reading.ts < cutoff))  # type: ignore[arg-type]
        s.commit()


async def run() -> None:
    while True:
        try:
            await asyncio.to_thread(purge_old)
        except Exception:
            log.exception("retention xato")
        await asyncio.sleep(6 * 3600)
