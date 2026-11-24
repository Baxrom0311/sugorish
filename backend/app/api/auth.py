from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel

from app.core import auth

router = APIRouter(prefix="/auth", tags=["auth"])


class Login(BaseModel):
    password: str


@router.post("/login")
def login(body: Login, request: Request, response: Response):
    ip = request.client.host if request.client else "?"
    if auth.rate_limited(ip):
        raise HTTPException(429, "Juda ko'p urinish, bir oz kuting")
    if auth.enabled() and not auth.check_password(body.password):
        raise HTTPException(401, "Parol noto'g'ri")
    response.set_cookie(
        auth.COOKIE,
        auth.make_token(),
        httponly=True,
        samesite="lax",
        secure=request.headers.get("x-forwarded-proto", request.url.scheme) == "https",
        max_age=14 * 24 * 3600,
    )
    return {"ok": True}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(auth.COOKIE)
    return {"ok": True}


@router.get("/me")
def me(request: Request):
    return {"auth_required": auth.enabled(), "authenticated": auth.valid_token(request.cookies.get(auth.COOKIE))}
