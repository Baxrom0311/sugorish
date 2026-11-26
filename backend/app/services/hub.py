"""Real-time hub (bitta jarayon / bitta instance uchun, xotirada).

Protokol (JSON, WebSocket) — iot/ firmware bilan bir xil bo'lishi shart:

 qurilma -> backend
   {"type":"hello","fw":"0.1.0","ip":"192.168.1.50"}
   {"type":"telemetry","mode":"auto","zones":[{"moisture":41.2,"raw":2100,"pump":false} x3],
    "fill_on":false,"level_low":null,"level_high":null,"rssi":-60}
   {"type":"ack","id":"ab12","ok":true,"error":""}
   {"type":"event","msg":"Zona 1 nasosi yoqildi (avto)"}
 backend -> qurilma
   {"type":"config", ...DeviceConfig}            ulanishda va o'zgarganda
   {"type":"cmd","id":"ab12","target":"zone1","on":true}
 backend -> brauzer
   snapshot | status | telemetry | ack | event | config | cmd_result

Ko'p instance kerak bo'lsa, shu modulni Redis pub/sub ga almashtirish kifoya.
"""

import asyncio
import logging
import time
import uuid
from collections import deque

from fastapi import WebSocket

from app.core.config import settings

log = logging.getLogger(__name__)


class Hub:
    def __init__(self) -> None:
        self.devices: dict[str, WebSocket] = {}
        self.clients: set[WebSocket] = set()
        self.latest: dict[str, dict] = {}
        self.events: dict[str, deque] = {}
        self._last_persist: dict[str, float] = {}

    # --- brauzer tomoni ---
    async def broadcast(self, message: dict) -> None:
        if not self.clients:
            return
        results = await asyncio.gather(
            *(asyncio.wait_for(ws.send_json(message), timeout=1) for ws in self.clients),
            return_exceptions=True,
        )
        for ws, res in zip(list(self.clients), results, strict=False):
            if isinstance(res, Exception):
                self.clients.discard(ws)

    def snapshot(self) -> dict:
        return {"type": "snapshot", "online": list(self.devices), "latest": self.latest}

    def add_event(self, device_id: str, msg: str, ts: str) -> dict:
        ev = {"type": "event", "device_id": device_id, "msg": msg, "ts": ts}
        self.events.setdefault(device_id, deque(maxlen=100)).appendleft(ev)
        return ev

    # --- qurilma tomoni ---
    def register(self, device_id: str, ws: WebSocket) -> None:
        if device_id in self.devices:
            log.warning("%s: yangi ulanish eskisini almashtirdi (bir xil ID bilan 2 ta qurilma?)", device_id)
        self.devices[device_id] = ws

    def unregister(self, device_id: str, ws: WebSocket) -> bool:
        """True = shu ulanish haqiqatan ro'yxatdan chiqdi (qurilma qayta ulangan bo'lsa, False)."""
        if self.devices.get(device_id) is ws:
            del self.devices[device_id]
            return True
        return False

    def is_online(self, device_id: str) -> bool:
        return device_id in self.devices

    async def send(self, device_id: str, message: dict) -> bool:
        ws = self.devices.get(device_id)
        if ws is None:
            return False
        await ws.send_json(message)
        return True

    async def send_command(self, device_id: str, target: str, on: bool) -> str | None:
        cmd_id = uuid.uuid4().hex[:8]
        sent = await self.send(device_id, {"type": "cmd", "id": cmd_id, "target": target, "on": on})
        return cmd_id if sent else None

    def should_persist(self, device_id: str) -> bool:
        now = time.monotonic()
        if now - self._last_persist.get(device_id, 0) >= settings.persist_interval_s:
            self._last_persist[device_id] = now
            return True
        return False


hub = Hub()
