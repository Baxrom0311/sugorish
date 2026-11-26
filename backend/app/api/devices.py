from datetime import UTC, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlmodel import Session, col, select

from app.core import auth
from app.core.db import get_session
from app.models import Device, Reading, ZoneReading, iso, utcnow
from app.schemas import CommandIn, DeviceConfig
from app.services import ratelimit, store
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


# Nasos tugmalari hamma uchun ochiq (ko'rgazma). Xavfsizlik qurilmaning o'zida: har nasosning ish vaqti cheklangan.
@router.post("/{device_id}/command")
async def command(device_id: str, cmd: CommandIn, request: Request):
    if not ratelimit.command_ok(request.client.host if request.client else "?"):
        raise HTTPException(429, "Juda tez-tez bosildi, biroz kuting")
    cmd_id = await hub.send_command(device_id, cmd.target, cmd.on)
    if cmd_id is None:
        raise HTTPException(503, "Qurilma oflayn")
    return {"id": cmd_id}


HISTORY_MAX_POINTS = 600  # grafik uchun yetarli; 7 kunlik so'rov ham yuz minglab qator qaytarmaydi


@router.get("/{device_id}/history")
def history(device_id: str, minutes: int = 60, session: Session = Depends(get_session)):
    """Zonalar namligi vaqt bo'yicha: [{ts, z1, z2, z3, p1, p2, p3}]. Uzun oraliq o'rtachalanadi."""
    minutes = min(max(minutes, 1), 7 * 24 * 60)
    since = utcnow() - timedelta(minutes=minutes)
    bucket_s = max(1, minutes * 60 // HISTORY_MAX_POINTS)
    rows = session.exec(
        select(ZoneReading)
        .where(ZoneReading.device_id == device_id, ZoneReading.ts >= since)
        .order_by(col(ZoneReading.ts))
    )
    # bucket -> {"ts", "sum": {zone: [yig'indi, soni]}, "pump": {zone: bool}}
    buckets: dict[int, dict] = {}
    for r in rows:
        ts = r.ts.replace(tzinfo=UTC) if r.ts.tzinfo is None else r.ts
        b = buckets.setdefault(int(ts.timestamp()) // bucket_s, {"ts": iso(ts), "sum": {}, "pump": {}})
        if r.moisture is not None:
            acc = b["sum"].setdefault(r.zone, [0.0, 0])
            acc[0] += r.moisture
            acc[1] += 1
        b["pump"][r.zone] = b["pump"].get(r.zone, False) or r.pump_on
    points = []
    for b in buckets.values():
        p = {"ts": b["ts"]}
        for zone, pump in b["pump"].items():
            acc = b["sum"].get(zone)
            p[f"z{zone}"] = round(acc[0] / acc[1], 1) if acc else None
            p[f"p{zone}"] = pump
        points.append(p)
    return points


@router.get("/{device_id}/readings", response_model=list[Reading])
def readings(device_id: str, limit: int = 100, session: Session = Depends(get_session)):
    limit = min(max(limit, 1), 1000)
    q = select(Reading).where(Reading.device_id == device_id).order_by(col(Reading.ts).desc()).limit(limit)
    return session.exec(q).all()


@router.get("/{device_id}/events")
def events(device_id: str):
    return list(hub.events.get(device_id, []))
