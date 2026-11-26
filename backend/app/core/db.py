from collections.abc import Iterator

from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.core.config import settings

_sqlite = settings.database_url.startswith("sqlite")
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False} if _sqlite else {},
    # xotiradagi SQLite (testlar) uchun bitta umumiy ulanish
    poolclass=StaticPool if settings.database_url in ("sqlite://", "sqlite:///:memory:") else None,
)


def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    # create_all mavjud jadvallarga yangi indeks qo'shmaydi: eski bazalar uchun alohida yaratamiz
    for table in SQLModel.metadata.sorted_tables:
        for index in table.indexes:
            index.create(engine, checkfirst=True)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
