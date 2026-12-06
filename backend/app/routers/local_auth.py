"""Password login and multi-account registration for local installations.

Hosted deployments use Supabase Auth instead. No raw password or session token is stored.
"""

import base64
import hashlib
import hmac
import re
import secrets
from datetime import timedelta
from urllib.parse import urlencode
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import LOCAL_COOKIE, LOCAL_USER_ID
from app.config import settings
from app.db import get_session
from app.models import LocalAccount, LocalSession, utcnow

router = APIRouter(prefix="/api/local-auth", tags=["local-auth"])
SESSION_DAYS = 30
MAX_LOCAL_ACCOUNTS = 10
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9_.-]{2,31}$")
GOOGLE_STATE_COOKIE = "apex_google_oauth_state"


class Credentials(BaseModel):
    username: str
    password: str


def _hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
    return "scrypt$16384$" + base64.urlsafe_b64encode(salt).decode() + "$" + base64.urlsafe_b64encode(digest).decode()


def _verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, cost, encoded_salt, encoded_digest = stored.split("$")
        if algorithm != "scrypt" or cost != "16384":
            return False
        expected = base64.urlsafe_b64decode(encoded_digest)
        actual = hashlib.scrypt(password.encode(), salt=base64.urlsafe_b64decode(encoded_salt), n=16384, r=8, p=1)
        return hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def _validate_credentials(body: Credentials) -> str:
    username = body.username.strip().lower()
    if not USERNAME_RE.fullmatch(username):
        raise HTTPException(422, "Username must be 3–32 characters: lowercase letters, numbers, dots, dashes or underscores.")
    if not 12 <= len(body.password) <= 128:
        raise HTTPException(422, "Use a password between 12 and 128 characters.")
    return username


def _new_session(response: Response, session: Session, user_id: str = LOCAL_USER_ID, samesite: str = "strict") -> None:
    raw = secrets.token_urlsafe(32)
    session.add(LocalSession(token_hash=hashlib.sha256(raw.encode()).hexdigest(), user_id=user_id,
                             expires_at=utcnow() + timedelta(days=SESSION_DAYS)))
    session.commit()
    response.set_cookie(LOCAL_COOKIE, raw, max_age=SESSION_DAYS * 86400, httponly=True,
                        secure=False, samesite=samesite, path="/")


def _safe_next_path(next_path: str | None) -> str:
    if not next_path or not next_path.startswith("/") or next_path.startswith("//"):
        return "/app"
    return next_path


def _google_configured() -> bool:
    return bool(settings.google_client_id.strip() and settings.google_client_secret.strip())


@router.get("/session")
def status(request: Request, session: Session = Depends(get_session)):
    total_accounts = session.scalar(select(func.count()).select_from(LocalAccount)) or 0
    raw = request.cookies.get(LOCAL_COOKIE)
    saved = session.get(LocalSession, hashlib.sha256(raw.encode()).hexdigest()) if raw else None
    account = session.get(LocalAccount, saved.user_id) if saved and saved.expires_at > utcnow() else None
    signed_in = bool(account is not None)
    return {
        "authenticated": signed_in,
        "needs_setup": total_accounts == 0,
        "username": account.username if account else None,
    }


@router.get("/google/status")
def google_status():
    return {"enabled": _google_configured()}


@router.post("/setup", status_code=201)
def setup(body: Credentials, response: Response, session: Session = Depends(get_session)):
    if (session.scalar(select(func.count()).select_from(LocalAccount)) or 0) > 0:
        raise HTTPException(409, "This local account is already set up. Sign in instead.")
    username = _validate_credentials(body)
    try:
        session.add(LocalAccount(id=LOCAL_USER_ID, username=username, password_hash=_hash_password(body.password)))
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(409, "This local account is already set up. Sign in instead.") from exc
    _new_session(response, session, LOCAL_USER_ID)
    return {"username": username}


@router.post("/register", status_code=201)
def register(body: Credentials, response: Response, session: Session = Depends(get_session)):
    username = _validate_credentials(body)
    total_accounts = session.scalar(select(func.count()).select_from(LocalAccount)) or 0
    if total_accounts >= MAX_LOCAL_ACCOUNTS:
        raise HTTPException(403, f"Maximum limit of {MAX_LOCAL_ACCOUNTS} local accounts reached on this computer.")
    if session.scalar(select(LocalAccount).where(LocalAccount.username == username)) is not None:
        raise HTTPException(409, "An account with that username already exists. Sign in instead.")
    user_id = LOCAL_USER_ID if total_accounts == 0 else f"local_{uuid4().hex[:16]}"
    try:
        session.add(LocalAccount(id=user_id, username=username, password_hash=_hash_password(body.password)))
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(409, "An account with that username already exists. Sign in instead.") from exc
    _new_session(response, session, user_id)
    return {"username": username}


@router.post("/login")
def login(body: Credentials, response: Response, session: Session = Depends(get_session)):
    username = body.username.strip().lower()
    account = session.scalar(select(LocalAccount).where(LocalAccount.username == username))
    if not account or len(body.password) > 128 or not _verify_password(body.password, account.password_hash):
        raise HTTPException(401, "Incorrect username or password.")
    session.execute(delete(LocalSession).where(LocalSession.expires_at <= utcnow()))
    _new_session(response, session, account.id)
    return {"username": account.username}


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, session: Session = Depends(get_session)):
    raw = request.cookies.get(LOCAL_COOKIE)
    if raw:
        session.execute(delete(LocalSession).where(LocalSession.token_hash == hashlib.sha256(raw.encode()).hexdigest()))
        session.commit()
    response.delete_cookie(LOCAL_COOKIE, path="/", samesite="strict")


@router.get("/google/login")
def google_login(request: Request, next: str | None = "/app"):
    if not _google_configured():
        raise HTTPException(
            400,
            "Google OAuth is not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.",
        )
    safe_next = _safe_next_path(next)
    state_token = secrets.token_urlsafe(24)
    callback_url = str(request.url_for("google_callback"))
    params = urlencode(
        {
            "client_id": settings.google_client_id.strip(),
            "redirect_uri": callback_url,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state_token,
            "prompt": "select_account",
        }
    )
    redirect = RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{params}", status_code=302)
    redirect.set_cookie(
        GOOGLE_STATE_COOKIE,
        f"{state_token}:{safe_next}",
        max_age=600,
        httponly=True,
        samesite="lax",
        path="/",
    )
    return redirect


@router.get("/google/callback", name="google_callback")
def google_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    session: Session = Depends(get_session),
):
    if error or not code or not state:
        return RedirectResponse("/sign-in?error=google_denied", status_code=302)
    cookie_val = request.cookies.get(GOOGLE_STATE_COOKIE, "")
    if ":" not in cookie_val:
        return RedirectResponse("/sign-in?error=google_state", status_code=302)
    expected_state, saved_next = cookie_val.split(":", 1)
    if not hmac.compare_digest(state, expected_state):
        return RedirectResponse("/sign-in?error=google_state", status_code=302)
    if not _google_configured():
        return RedirectResponse("/sign-in?error=google_unconfigured", status_code=302)

    callback_url = str(request.url_for("google_callback"))
    try:
        with httpx.Client(timeout=10.0) as client:
            token_res = client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": settings.google_client_id.strip(),
                    "client_secret": settings.google_client_secret.strip(),
                    "redirect_uri": callback_url,
                    "grant_type": "authorization_code",
                },
            )
            token_res.raise_for_status()
            access_token = token_res.json().get("access_token")
            if not access_token:
                raise ValueError("missing access_token")
            user_res = client.get(
                "https://openidconnect.googleapis.com/v1/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_res.raise_for_status()
            profile = user_res.json()
    except Exception:
        return RedirectResponse("/sign-in?error=google_exchange", status_code=302)

    email = (profile.get("email") or "").strip().lower()
    if not email or not profile.get("email_verified", True):
        return RedirectResponse("/sign-in?error=google_email", status_code=302)

    # Derive a valid LocalAccount username from the Google email local part
    raw_prefix = re.sub(r"[^a-z0-9_.-]", "", email.split("@")[0])
    if len(raw_prefix) < 3 or not raw_prefix[0].isalnum():
        raw_prefix = f"g_{raw_prefix or 'user'}"
    candidate = raw_prefix[:32]

    account = session.scalar(select(LocalAccount).where(LocalAccount.username == candidate))
    if account is None:
        total_accounts = session.scalar(select(func.count()).select_from(LocalAccount)) or 0
        if total_accounts >= MAX_LOCAL_ACCOUNTS:
            return RedirectResponse("/sign-in?error=max_accounts", status_code=302)
        user_id = LOCAL_USER_ID if total_accounts == 0 else f"local_{uuid4().hex[:16]}"
        account = LocalAccount(
            id=user_id,
            username=candidate,
            password_hash=_hash_password(secrets.token_urlsafe(32)),
        )
        session.add(account)
        session.commit()

    resp = RedirectResponse(_safe_next_path(saved_next), status_code=302)
    resp.delete_cookie(GOOGLE_STATE_COOKIE, path="/", samesite="lax")
    _new_session(resp, session, account.id, samesite="lax")
    return resp
