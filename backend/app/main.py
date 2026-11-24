import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import auth as auth_api
from app.api import devices, ws
from app.core import auth
from app.core.config import settings
from app.core.db import init_db
from app.services import retention

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    if not auth.enabled():
        log.warning("SUG_ADMIN_PASSWORD o'rnatilmagan: panel parolsiz ochiq! Productionda albatta o'rnating.")
    if settings.device_token == "dev-token":
        log.warning("SUG_DEVICE_TOKEN standart qiymatda. Productionda almashtiring.")
    task = asyncio.create_task(retention.run())
    yield
    task.cancel()


app = FastAPI(title="Sug'orish tizimi API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")
api.include_router(auth_api.router)
api.include_router(devices.router)  # o'qish ochiq; yozish endpointlari ichida admin talab qilinadi


@api.get("/health")
def health():
    return {"status": "ok"}


app.include_router(api)
app.include_router(ws.router)  # /ws/device/{id} (token), /ws/live (cookie)

# --- Frontend (Docker'da build qilingan statik fayllar) ---
_index = settings.static_dir / "index.html"
if _index.exists():
    app.mount("/assets", StaticFiles(directory=settings.static_dir / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith(("api/", "ws/")):
            raise HTTPException(404)
        file = (settings.static_dir / path).resolve()
        if path and file.is_file() and settings.static_dir.resolve() in file.parents:
            return FileResponse(file)
        return FileResponse(_index)
