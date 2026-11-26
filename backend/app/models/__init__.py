from datetime import UTC, datetime

from sqlalchemy import JSON, Column, Index
from sqlmodel import Field, SQLModel


def utcnow() -> datetime:
    return datetime.now(UTC)


def iso(dt: datetime) -> str:
    """Brauzerga doim UTC va 'Z' bilan beramiz (bazadan tz-siz kelsa, UTC deb hisoblaymiz)."""
    dt = dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)
    return dt.isoformat().replace("+00:00", "Z")


class Device(SQLModel, table=True):
    id: str = Field(primary_key=True)
    name: str
    last_seen: datetime | None = None
    fw: str | None = None
    ip: str | None = None


class DeviceConfigRow(SQLModel, table=True):
    device_id: str = Field(primary_key=True, foreign_key="device.id")
    data: dict = Field(default_factory=dict, sa_column=Column(JSON))


class Reading(SQLModel, table=True):
    """Rezervuar / umumiy holat."""

    id: int | None = Field(default=None, primary_key=True)
    device_id: str = Field(foreign_key="device.id", index=True)
    ts: datetime = Field(default_factory=utcnow, index=True)
    fill_on: bool = False
    level_low: bool | None = None
    level_high: bool | None = None
    rssi: int | None = None

    __table_args__ = (Index("ix_reading_device_ts", "device_id", "ts"),)


class ZoneReading(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    device_id: str = Field(foreign_key="device.id", index=True)
    zone: int  # 1..3
    ts: datetime = Field(default_factory=utcnow, index=True)
    moisture: float | None = None
    raw: int | None = None
    pump_on: bool = False

    __table_args__ = (Index("ix_zonereading_device_ts", "device_id", "ts"),)
