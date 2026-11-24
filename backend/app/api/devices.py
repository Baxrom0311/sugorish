import time
from collections import deque
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlmodel import Session, col, select

from app.core import auth
from app.core.db import get_session
from app.models import Device, Reading, ZoneReading, iso, utcnow
from app.schemas import CommandIn, DeviceConfig
from app.services import store
from app.services.hub import hub

router = APIRouter(prefix="/devices", tags=["devices"])


def _device_or_404(session: Session, device_id: str) -> Device:
    device = session.get(Device, device_id)
    if not device:
        raise HTTPException(404, "Qurilma topilmadi")
    return device


@router.get("")
def list_devices(request: Request, session: Session = Depends(get_session)):
    admin = auth.valid_token(request.cookies.get(auth.COOKIE))
    return [
        {
            **d.model_dump(exclude={"last_seen", "ip"}),
            "ip": d.ip if admin else None,  # ichki tarmoq manzili faqat adminga
            "last_seen": iso(d.last_seen) if d.last_seen else None,
            "online": hub.is_online(d.id),
        }
        for d in session.exec(select(Device)).all()
    ]


@router.get("/{device_id}/config", response_model=DeviceConfig)
def get_config(device_id: str, session: Session = Depends(get_session)):
    _device_or_404(session, device_id)
    return store.load_config(device_id)


@router.put("/{device_id}/config", response_model=DeviceConfig, dependencies=[auth.UserDep])
async def put_config(device_id: str, cfg: DeviceConfig, session: Session = Depends(get_session)):
    _device_or_404(session, device_id)
    store.save_config(device_id, cfg)
    payload = {"type": "config", **cfg.model_dump()}
    await hub.send(device_id, payload)  # oflayn bo'lsa, keyingi ulanishda yetib boradi
    await hub.broadcast({**payload, "device_id": device_id})
    return cfg


_cmd_times: dict[str, deque[float]] = {}
CMD_LIMIT = (
    20  # bitta manzildan daqiqada ko'pi bilan shuncha buyruq (ommaviy ko'rgazma: nasosni "chaqnatib" yubormaslik uchun)
)


def _rate_ok(ip: str) -> bool:
    now = time.monotonic()
    q = _cmd_times.setdefault(ip, deque())
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= CMD_LIMIT:
        return False
    q.append(now)
    if len(_cmd_times) > 2000:  # xotira himoyasi
        _cmd_times.clear()
    return True


# Nasos tugmalari hamma uchun ochiq (ko'rgazma). Xavfsizlik qurilmaning o'zida: har nasosning ish vaqti cheklangan.
@router.post("/{device_id}/command")
async def command(device_id: str, cmd: CommandIn, request: Request):
    if not _rate_ok(request.client.host if request.client else "?"):
        raise HTTPException(429, "Juda tez-tez bosildi, biroz kuting")
    cmd_id = await hub.send_command(device_id, cmd.target, cmd.on)
    if cmd_id is None:
        raise HTTPException(503, "Qurilma oflayn")
    return {"id": cmd_id}


@router.get("/{device_id}/history")
def history(device_id: str, minutes: int = 60, session: Session = Depends(get_session)):
    """Zonalar namligi vaqt bo'yicha: [{ts, z1, z2, z3}]"""
    since = utcnow() - timedelta(minutes=min(max(minutes, 1), 7 * 24 * 60))
    rows = session.exec(
        select(ZoneReading)
        .where(ZoneReading.device_id == device_id, ZoneReading.ts >= since)
        .order_by(col(ZoneReading.ts))
    ).all()
    points: dict[str, dict] = {}
    for r in rows:
        p = points.setdefault(iso(r.ts), {"ts": iso(r.ts)})
        p[f"z{r.zone}"] = r.moisture
        p[f"p{r.zone}"] = r.pump_on
    return list(points.values())


@router.get("/{device_id}/readings", response_model=list[Reading])
def readings(device_id: str, limit: int = 100, session: Session = Depends(get_session)):
    q = select(Reading).where(Reading.device_id == device_id).order_by(col(Reading.ts).desc()).limit(limit)
    return session.exec(q).all()


@router.get("/{device_id}/events")
def events(device_id: str):
    return list(hub.events.get(device_id, []))
