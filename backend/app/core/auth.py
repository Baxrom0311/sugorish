"""Oddiy parolli kirish: HMAC bilan imzolangan cookie. Bitta admin uchun prototip darajasi."""

import base64
import hashlib
import hmac
import secrets
import time

from fastapi import Depends, HTTPException, Request, WebSocket

from app.core.config import settings

COOKIE = "sug_session"
_secret = (settings.session_secret or secrets.token_hex(32)).encode()
_attempts: dict[str, list[float]] = {}


def enabled() -> bool:
    return bool(settings.admin_password)


def _sign(payload: str) -> str:
    return hmac.new(_secret, payload.encode(), hashlib.sha256).hexdigest()


def make_token() -> str:
    exp = str(int(time.time()) + settings.session_hours * 3600)
    return base64.urlsafe_b64encode(f"{exp}.{_sign(exp)}".encode()).decode()


def valid_token(token: str | None) -> bool:
    if not enabled():
        return True
    if not token:
        return False
    try:
        exp, sig = base64.urlsafe_b64decode(token.encode()).decode().split(".")
    except Exception:
        return False
    return hmac.compare_digest(sig, _sign(exp)) and int(exp) > time.time()


def check_password(password: str) -> bool:
    return hmac.compare_digest(password.encode(), settings.admin_password.encode())


def rate_limited(ip: str, limit: int = 8, window: int = 60) -> bool:
    now = time.time()
    hits = [t for t in _attempts.get(ip, []) if now - t < window]
    hits.append(now)
    _attempts[ip] = hits
    return len(hits) > limit


def require_user(request: Request) -> None:
    if not valid_token(request.cookies.get(COOKIE)):
        raise HTTPException(401, "Kirish talab qilinadi")


def ws_allowed(ws: WebSocket) -> bool:
    return valid_token(ws.cookies.get(COOKIE))


UserDep = Depends(require_user)
