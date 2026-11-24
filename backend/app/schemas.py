from typing import Literal

from pydantic import BaseModel, Field, model_validator

ZONES = 3
Target = Literal["fill", "zone1", "zone2", "zone3"]


class ZoneConfig(BaseModel):
    name: str = "Zona"
    enabled: bool = True
    low: float = Field(30, ge=0, le=100)  # shundan quruq bo'lsa nasos yoqiladi (%)
    high: float = Field(45, ge=0, le=100)  # shunga yetsa nasos o'chadi (%)
    max_run_s: int = Field(120, ge=5, le=3600)  # bir martalik maksimal ishlash vaqti
    dry_raw: int = Field(3000, ge=0, le=4095)  # sensor kalibrovkasi: havoda
    wet_raw: int = Field(1300, ge=0, le=4095)  # sensor kalibrovkasi: suvda

    @model_validator(mode="after")
    def check(self):
        if self.low >= self.high:
            raise ValueError("low < high bo'lishi kerak")
        if self.dry_raw <= self.wet_raw:
            raise ValueError("dry_raw > wet_raw bo'lishi kerak")
        return self


class DeviceConfig(BaseModel):
    mode: Literal["auto", "manual"] = "auto"
    level_sensors: bool = False  # rezervuarda sath sensori (float switch) bormi
    fill_max_run_s: int = Field(600, ge=10, le=7200)
    cooldown_s: int = Field(600, ge=0, le=86400)  # zona nasosi qayta yoqilishidan oldin kutish
    max_parallel: int = Field(1, ge=1, le=ZONES)  # bir vaqtda nechta zona nasosi ishlashi mumkin
    zones: list[ZoneConfig] = Field(
        default_factory=lambda: [ZoneConfig(name=f"Zona {i + 1}") for i in range(ZONES)],
        min_length=ZONES,
        max_length=ZONES,
    )


class ZoneTelemetry(BaseModel):
    moisture: float | None = None  # None = sensor ishlamayapti
    raw: int | None = None
    pump: bool = False


class Telemetry(BaseModel):
    mode: Literal["auto", "manual"] = "auto"
    zones: list[ZoneTelemetry] = Field(min_length=ZONES, max_length=ZONES)
    fill_on: bool = False
    level_low: bool | None = None  # True = rezervuar bo'sh; None = sensor yo'q
    level_high: bool | None = None  # True = rezervuar to'la
    rssi: int | None = None


class CommandIn(BaseModel):
    target: Target
    on: bool
