"""ESP32 simulyatori: qurilmasiz backend va frontendni sinash uchun.

    uv run python scripts/simulate_device.py [ws://localhost:8000] [token]
Namlik asta pasayadi, nasos yoqilsa ko'tariladi. Firmware bilan bir xil protokol (app/services/hub.py).
"""

import asyncio
import json
import sys

import websockets

URL = sys.argv[1] if len(sys.argv) > 1 else "ws://localhost:8000"
TOKEN = sys.argv[2] if len(sys.argv) > 2 else "dev-token"

moisture = [55.0, 40.0, 33.0]
pump = [False, False, False]
fill = False
mode = "auto"
cfg = {"zones": [{"low": 30, "high": 45}] * 3}


async def sender(ws):
    while True:
        for i in range(3):
            moisture[i] = min(100, moisture[i] + 0.8) if pump[i] else max(0, moisture[i] - 0.05)
            if mode == "auto":
                z = cfg["zones"][i]
                if not pump[i] and moisture[i] < z["low"] and not any(pump):
                    pump[i] = True
                    await ws.send(json.dumps({"type": "event", "msg": f"Zona {i + 1} nasosi: avto yoqildi"}))
                elif pump[i] and moisture[i] >= z["high"]:
                    pump[i] = False
                    await ws.send(json.dumps({"type": "event", "msg": f"Zona {i + 1} nasosi: namlik yetarli"}))
        await ws.send(
            json.dumps(
                {
                    "type": "telemetry",
                    "mode": mode,
                    "zones": [
                        {"moisture": round(moisture[i], 1), "raw": int(3000 - moisture[i] * 17), "pump": pump[i]}
                        for i in range(3)
                    ],
                    "fill_on": fill,
                    "level_low": None,
                    "level_high": None,
                    "rssi": -58,
                }
            )
        )
        await asyncio.sleep(0.5)


async def main():
    global fill, mode, cfg
    async with websockets.connect(f"{URL}/ws/device/sim1?token={TOKEN}") as ws:
        await ws.send(json.dumps({"type": "hello", "fw": "sim", "ip": "127.0.0.1"}))
        task = asyncio.create_task(sender(ws))
        async for raw in ws:
            msg = json.loads(raw)
            if msg["type"] == "config":
                mode, cfg = msg["mode"], msg
                print("config:", mode)
            elif msg["type"] == "cmd":
                if msg["target"] == "fill":
                    fill = msg["on"]
                else:
                    pump[int(msg["target"][-1]) - 1] = msg["on"]
                await ws.send(json.dumps({"type": "ack", "id": msg["id"], "ok": True, "error": ""}))
                print("cmd:", msg["target"], msg["on"])
        task.cancel()


asyncio.run(main())
