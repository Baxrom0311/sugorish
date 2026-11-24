import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from app.core.config import settings
from app.models import iso, utcnow
from app.schemas import Telemetry
from app.services import store
from app.services.hub import hub

log = logging.getLogger(__name__)
router = APIRouter()
MAX_VIEWERS = 200  # ommaviy ko'rish: xotira/CPU himoyasi (1 GB server)


@router.websocket("/ws/device/{device_id}")
async def device_ws(ws: WebSocket, device_id: str, token: str = ""):
    if token != settings.device_token:
        await ws.close(code=4401)
        return
    await ws.accept()
    hub.register(device_id, ws)
    store.touch_device(device_id)
    # qurilma ulanishi bilan unga joriy sozlamani yuboramiz
    await ws.send_json({"type": "config", **store.load_config(device_id).model_dump()})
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
                    store.persist_telemetry(device_id, t)
                    store.touch_device(device_id)
            elif kind == "hello":
                store.touch_device(device_id, fw=msg.get("fw"), ip=msg.get("ip"))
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
        hub.unregister(device_id, ws)
        await hub.broadcast({"type": "status", "device_id": device_id, "online": False})


@router.websocket("/ws/live")
async def live_ws(ws: WebSocket):
    if len(hub.clients) >= MAX_VIEWERS:
        await ws.close(code=4429)
        return
    await ws.accept()
    hub.clients.add(ws)
    try:
        await ws.send_json(hub.snapshot())
        while True:
            msg = await ws.receive_json()
            if msg.get("type") == "cmd":
                cmd_id = await hub.send_command(msg.get("device_id", ""), msg.get("target", ""), bool(msg.get("on")))
                await ws.send_json({"type": "cmd_result", "id": cmd_id, "sent": cmd_id is not None})
    except WebSocketDisconnect:
        pass
    finally:
        hub.clients.discard(ws)
