from datetime import timedelta
from typing import Optional

import jwt
from fastapi import APIRouter, Cookie, Depends, Form, HTTPException, Response, status

from app.core import security
from app.core import config
from app.core.auth import authenticate_user, sign_up_new_user
from app.db.crud import get_user_by_email
from app.db.session import get_db


class OAuth2PasswordRequestFormCompat:
    """FastAPI's OAuth2PasswordRequestForm now requires grant_type='password'.
    This shim defaults grant_type when the client omits it (previous behavior)."""

    def __init__(
        self,
        username: str = Form(...),
        password: str = Form(...),
        scope: str = Form(""),
        grant_type: Optional[str] = Form(None),
        client_id: Optional[str] = Form(None),
        client_secret: Optional[str] = Form(None),
    ):
        self.username = username
        self.password = password
        self.scopes = scope.split()
        self.grant_type = grant_type or "password"
        self.client_id = client_id
        self.client_secret = client_secret


auth_router = r = APIRouter()
REFRESH_COOKIE_NAME = "refresh_token"


def _build_token_response(user):
    access_token = security.create_access_token(
        data={"sub": user.email, "permissions": "user"},
        expires_delta=timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    refresh_token = security.create_refresh_token(
        data={"sub": user.email, "permissions": "user"},
    )
    return access_token, refresh_token


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    max_age = int(timedelta(days=security.REFRESH_TOKEN_EXPIRE_DAYS).total_seconds())
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=config.COOKIE_SECURE,
        samesite="lax",
        max_age=max_age,
        path="/api",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        httponly=True,
        secure=config.COOKIE_SECURE,
        samesite="lax",
        path="/api",
    )


def _decode_refresh_token(refresh_token: str):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate refresh token",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(
            refresh_token,
            security.SECRET_KEY,
            algorithms=[security.ALGORITHM],
        )
    except jwt.PyJWTError as exc:
        raise credentials_exception from exc

    email = payload.get("sub")
    token_type = payload.get("type")
    if not email or token_type != "refresh":
        raise credentials_exception
    return payload


@r.post("/token")
async def login(
    response: Response,
    db=Depends(get_db),
    form_data: OAuth2PasswordRequestFormCompat = Depends(),
):
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token, refresh_token = _build_token_response(user)
    _set_refresh_cookie(response, refresh_token)

    return {"access_token": access_token, "token_type": "bearer"}


@r.post("/signup")
async def signup(
    response: Response,
    db=Depends(get_db),
    form_data: OAuth2PasswordRequestFormCompat = Depends(),
):
    user = sign_up_new_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account already exists",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token, refresh_token = _build_token_response(user)
    _set_refresh_cookie(response, refresh_token)

    return {"access_token": access_token, "token_type": "bearer"}


@r.post("/refresh")
async def refresh_access_token(
    refresh_token: Optional[str] = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
    db=Depends(get_db),
):
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = _decode_refresh_token(refresh_token)
    user = get_user_by_email(db, payload["sub"])
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = security.create_access_token(
        data={"sub": user.email, "permissions": "user"},
        expires_delta=timedelta(minutes=security.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"access_token": access_token, "token_type": "bearer"}


@r.post("/logout")
async def logout(response: Response):
    _clear_refresh_cookie(response)
    return {"message": "Logged out"}
