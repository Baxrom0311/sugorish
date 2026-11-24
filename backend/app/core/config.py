from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="SUG_")

    database_url: str = "sqlite:///./sugorish.db"
    device_token: str = "dev-token"  # ESP32 shu token bilan ulanadi (productionda albatta almashtiring)
    cors_origins: list[str] = ["http://localhost:5173"]
    persist_interval_s: float = 5.0  # DB ga yozish chastotasi (jonli oqim bunga bog'liq emas)
    retention_days: int = 30  # eski o'lchovlarni o'chirish

    # Panelga kirish. Bo'sh qoldirilsa autentifikatsiya O'CHIQ (faqat lokal ishlab chiqish uchun!)
    admin_password: str = ""
    session_secret: str = ""  # bo'sh bo'lsa har ishga tushishda tasodifiy (sessiyalar tugaydi)
    session_hours: int = 24 * 14

    static_dir: Path = Path("static")  # frontend build shu yerga joylanadi (Docker)

    @field_validator("database_url")
    @classmethod
    def fix_postgres_scheme(cls, v: str) -> str:
        # Northflank/Heroku uslubidagi postgres:// ni SQLAlchemy + psycopg3 formatiga o'tkazamiz
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                return "postgresql+psycopg://" + v[len(prefix) :]
        return v


settings = Settings()
