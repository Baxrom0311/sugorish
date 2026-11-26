import asyncio
import logging
from typing import get_args

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.core.config import settings
from app.models import iso, utcnow
from app.schemas import Target, Telemetry
from app.services import ratelimit, store
from app.services.hub import hub

log = logging.getLogger(__name__)
router = APIRouter()
TARGETS = set(get_args(Target))
MAX_VIEWERS = 200  # ommaviy ko'rish: xotira/CPU himoyasi (1 GB server)


@router.websocket("/ws/device/{device_id}")
async def device_ws(ws: WebSocket, device_id: str, token: str = ""):
    if token != settings.device_token:
        await ws.close(code=4401)
        return
    await ws.accept()
    hub.register(device_id, ws)
    await asyncio.to_thread(store.touch_device, device_id)
    # qurilma ulanishi bilan unga joriy sozlamani yuboramiz
    cfg = await asyncio.to_thread(store.load_config, device_id)
    await ws.send_json({"type": "config", **cfg.model_dump()})
    await hub.broadcast({"type": "status", "device_id": device_id, "online": True})
    try:
        while True:
            msg = await ws.receive_json()
            kind = msg.get("type")
            ts = iso(utcnow())
            if kind == "telemetry":
                try:
                    t = Telemetry.model_validate(msg)
                except ValidationError:
                    log.warning("noto'g'ri telemetry: %s", msg)
                    continue
                hub.latest[device_id] = {**t.model_dump(), "ts": ts}
                # avval jonli yuboramiz (tez), keyin DB ga siyraklashtirib yozamiz
                await hub.broadcast({"type": "telemetry", "device_id": device_id, **hub.latest[device_id]})
                if hub.should_persist(device_id):
                    await asyncio.to_thread(store.persist_telemetry, device_id, t)
                    await asyncio.to_thread(store.touch_device, device_id)
            elif kind == "hello":
                await asyncio.to_thread(store.touch_device, device_id, fw=msg.get("fw"), ip=msg.get("ip"))
                await hub.broadcast({"type": "hello", "device_id": device_id, "fw": msg.get("fw"), "ip": msg.get("ip")})
            elif kind == "ack":
                await hub.broadcast({"type": "ack", "device_id": device_id, **msg})
            elif kind == "event":
                await hub.broadcast(hub.add_event(device_id, str(msg.get("msg", ""))[:200], ts))
    except WebSocketDisconnect:
        pass
    except Exception:
        log.exception("device ws xato")
    finally:
        # qurilma allaqachon yangi ulanish bilan qaytgan bo'lsa, "oflayn" yubormaymiz
        if hub.unregister(device_id, ws):
            await hub.broadcast({"type": "status", "device_id": device_id, "online": False})


@router.websocket("/ws/live")
async def live_ws(ws: WebSocket):
    if len(hub.clients) >= MAX_VIEWERS:
        await ws.close(code=4429)
        return
    await ws.accept()
    ip = ws.client.host if ws.client else "?"
    hub.clients.add(ws)
    try:
        await ws.send_json(hub.snapshot())
        while True:
            msg = await ws.receive_json()
            if msg.get("type") == "cmd":
                if msg.get("target") not in TARGETS:
                    await ws.send_json({"type": "cmd_result", "id": None, "sent": False, "error": "noma'lum nasos"})
                elif not ratelimit.command_ok(ip):
                    await ws.send_json({"type": "cmd_result", "id": None, "sent": False, "error": "juda tez-tez"})
                else:
                    cmd_id = await hub.send_command(msg.get("device_id", ""), msg["target"], bool(msg.get("on")))
                    await ws.send_json({"type": "cmd_result", "id": cmd_id, "sent": cmd_id is not None})
    except WebSocketDisconnect:
        pass
    finally:
        hub.clients.discard(ws)
