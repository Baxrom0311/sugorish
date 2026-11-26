import os

os.environ["SUG_DATABASE_URL"] = "sqlite://"
os.environ["SUG_PERSIST_INTERVAL_S"] = "0"
os.environ["SUG_ADMIN_PASSWORD"] = "secret"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from starlette.websockets import WebSocketDisconnect  # noqa: E402

from app.main import app  # noqa: E402

TELEMETRY = {
    "type": "telemetry",
    "mode": "auto",
    "zones": [{"moisture": 42.0, "raw": 2000, "pump": False}] * 3,
    "fill_on": False,
    "level_low": None,
    "level_high": None,
    "rssi": -60,
}


def login(c: TestClient) -> None:
    assert c.post("/api/auth/login", json={"password": "secret"}).status_code == 200


def test_viewing_and_pump_buttons_are_public_but_settings_need_admin():
    with TestClient(app) as c:
        assert c.get("/api/health").json() == {"status": "ok"}
        # mehmon: ko'ra oladi
        assert c.get("/api/devices").status_code == 200
        # nasos tugmalari hamma uchun ochiq (qurilma yo'q bo'lsa 503), sozlamalar esa faqat admin
        assert c.post("/api/devices/x/command", json={"target": "fill", "on": True}).status_code == 503
        assert c.put("/api/devices/x/config", json={}).status_code == 401
        assert c.post("/api/auth/login", json={"password": "wrong"}).status_code == 401
        assert c.get("/api/auth/me").json() == {"auth_required": True, "authenticated": False}
        login(c)
        assert c.get("/api/auth/me").json()["authenticated"] is True


def test_guest_ws_can_command():
    with TestClient(app) as c, c.websocket_connect("/ws/live") as live:
        assert live.receive_json()["type"] == "snapshot"
        live.send_json({"type": "cmd", "device_id": "nodev", "target": "fill", "on": True})
        assert live.receive_json() == {"type": "cmd_result", "id": None, "sent": False}


def test_command_rate_limit():
    from app.services import ratelimit

    ratelimit.reset()
    with TestClient(app) as c:
        codes = [
            c.post("/api/devices/nodev/command", json={"target": "fill", "on": True}).status_code for _ in range(25)
        ]
        assert 429 in codes
    ratelimit.reset()  # boshqa testlarga ta'sir qilmasin


def test_guest_does_not_see_device_ip():
    with TestClient(app) as c:
        with c.websocket_connect("/ws/device/ipdev?token=dev-token") as dev:
            dev.receive_json()
            dev.send_json({"type": "hello", "fw": "1", "ip": "192.168.0.50"})
            dev.send_json(TELEMETRY)  # hello qayta ishlanganini kutish uchun
            d = next(x for x in c.get("/api/devices").json() if x["id"] == "ipdev")
            assert d["ip"] is None
            login(c)
            d = next(x for x in c.get("/api/devices").json() if x["id"] == "ipdev")
            assert d["ip"] == "192.168.0.50"


def test_device_gets_config_on_connect_and_telemetry_reaches_browser():
    with TestClient(app) as c:
        login(c)
        with c.websocket_connect("/ws/live") as live:
            assert live.receive_json()["type"] == "snapshot"
            with c.websocket_connect("/ws/device/esp1?token=dev-token") as dev:
                cfg = dev.receive_json()
                assert cfg["type"] == "config" and len(cfg["zones"]) == 3 and cfg["mode"] == "auto"
                assert live.receive_json() == {"type": "status", "device_id": "esp1", "online": True}
                dev.send_json(TELEMETRY)
                msg = live.receive_json()
                assert msg["type"] == "telemetry" and msg["zones"][0]["moisture"] == 42.0
        hist = c.get("/api/devices/esp1/history").json()  # DB ga yozilgan
        assert hist and hist[0]["z1"] == 42.0 and hist[0]["ts"].endswith("Z")


def test_command_routing_and_offline():
    with TestClient(app) as c:
        login(c)
        assert c.post("/api/devices/esp2/command", json={"target": "fill", "on": True}).status_code == 503
        with c.websocket_connect("/ws/device/esp2?token=dev-token") as dev:
            dev.receive_json()  # config
            r = c.post("/api/devices/esp2/command", json={"target": "zone2", "on": True})
            assert r.status_code == 200
            assert dev.receive_json() == {"type": "cmd", "id": r.json()["id"], "target": "zone2", "on": True}
        assert c.post("/api/devices/esp2/command", json={"target": "bad", "on": True}).status_code == 422


def test_config_update_is_pushed_and_validated():
    with TestClient(app) as c:
        login(c)
        with c.websocket_connect("/ws/device/esp3?token=dev-token") as dev:
            dev.receive_json()
            cfg = c.get("/api/devices/esp3/config").json()
            cfg["zones"][1]["low"] = 20
            cfg["mode"] = "manual"
            assert c.put("/api/devices/esp3/config", json=cfg).status_code == 200
            pushed = dev.receive_json()
            assert pushed["type"] == "config" and pushed["mode"] == "manual" and pushed["zones"][1]["low"] == 20
            cfg["zones"][0]["low"], cfg["zones"][0]["high"] = 80, 10
            assert c.put("/api/devices/esp3/config", json=cfg).status_code == 422


def test_bad_device_token_rejected():
    with TestClient(app) as c, pytest.raises(WebSocketDisconnect), c.websocket_connect("/ws/device/x?token=bad"):
        pass


def test_postgres_url_is_normalized():
    from app.core.config import Settings

    assert Settings(database_url="postgres://u:p@h/db").database_url == "postgresql+psycopg://u:p@h/db"


def test_ws_command_is_rate_limited_and_target_checked():
    from app.services import ratelimit

    ratelimit.reset()
    with TestClient(app) as c, c.websocket_connect("/ws/live") as live:
        live.receive_json()
        live.send_json({"type": "cmd", "device_id": "nodev", "target": "bad", "on": True})
        r = live.receive_json()
        assert r["sent"] is False and r["error"] == "noma'lum nasos"
        results = []
        for _ in range(25):
            live.send_json({"type": "cmd", "device_id": "nodev", "target": "fill", "on": True})
            results.append(live.receive_json().get("error"))
        assert "juda tez-tez" in results
    ratelimit.reset()


def test_reconnected_device_does_not_flip_offline():
    with TestClient(app) as c, c.websocket_connect("/ws/live") as live:
        live.receive_json()
        with c.websocket_connect("/ws/device/dup?token=dev-token") as old:
            old.receive_json()
            assert live.receive_json()["online"] is True
            with c.websocket_connect("/ws/device/dup?token=dev-token") as new:
                new.receive_json()
                assert live.receive_json()["online"] is True
                old.close()
                new.send_json(TELEMETRY)
                # eski ulanish yopilgani "oflayn" xabarini bermasligi kerak: keyingi xabar telemetriya
                assert live.receive_json()["type"] == "telemetry"


def test_history_is_downsampled():
    from datetime import timedelta

    from sqlmodel import Session

    from app.core.db import engine
    from app.models import Device, ZoneReading, utcnow

    with TestClient(app) as c:
        now = utcnow()
        with Session(engine) as s:
            s.add(Device(id="hist", name="hist"))
            s.flush()
            for i in range(3000):  # 5 s oralig'ida ~4 soat
                s.add(ZoneReading(device_id="hist", zone=1, ts=now - timedelta(seconds=5 * i), moisture=float(i % 10)))
            s.commit()
        pts = c.get("/api/devices/hist/history?minutes=300").json()
        assert 0 < len(pts) <= 600 + 1
        assert all(0 <= p["z1"] <= 9 for p in pts)
