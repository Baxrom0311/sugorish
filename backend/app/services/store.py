"""Ma'lumotlar bazasi bilan ishlash (sinxron, qisqa)."""

from sqlmodel import Session

from app.core.db import engine
from app.models import Device, DeviceConfigRow, Reading, ZoneReading, utcnow
from app.schemas import DeviceConfig, Telemetry


def touch_device(device_id: str, **fields) -> None:
    with Session(engine) as s:
        device = s.get(Device, device_id) or Device(id=device_id, name=device_id)
        device.last_seen = utcnow()
        for k, v in fields.items():
            setattr(device, k, v)
        s.add(device)
        s.commit()


def load_config(device_id: str) -> DeviceConfig:
    with Session(engine) as s:
        row = s.get(DeviceConfigRow, device_id)
        return DeviceConfig.model_validate(row.data) if row and row.data else DeviceConfig()


def save_config(device_id: str, cfg: DeviceConfig) -> None:
    with Session(engine) as s:
        if not s.get(Device, device_id):
            s.add(Device(id=device_id, name=device_id))
            s.flush()
        row = s.get(DeviceConfigRow, device_id) or DeviceConfigRow(device_id=device_id)
        row.data = cfg.model_dump()
        s.add(row)
        s.commit()


def persist_telemetry(device_id: str, t: Telemetry) -> None:
    now = utcnow()
    with Session(engine) as s:
        s.add(
            Reading(
                device_id=device_id,
                ts=now,
                fill_on=t.fill_on,
                level_low=t.level_low,
                level_high=t.level_high,
                rssi=t.rssi,
            )
        )
        for i, z in enumerate(t.zones, start=1):
            s.add(ZoneReading(device_id=device_id, zone=i, ts=now, moisture=z.moisture, raw=z.raw, pump_on=z.pump))
        s.commit()
