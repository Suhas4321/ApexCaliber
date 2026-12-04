"""Password login and multi-account registration for local installations.

Hosted deployments use Supabase Auth instead. No raw password or session token is stored.
"""

import base64
import hashlib
import hmac
import re
import secrets
from datetime import timedelta
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import LOCAL_COOKIE, LOCAL_USER_ID
from app.db import get_session
from app.models import LocalAccount, LocalSession, utcnow

router = APIRouter(prefix="/api/local-auth", tags=["local-auth"])
SESSION_DAYS = 30
MAX_LOCAL_ACCOUNTS = 10
USERNAME_RE = re.compile(r"^[a-z0-9][a-z0-9_.-]{2,31}$")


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


def _new_session(response: Response, session: Session, user_id: str = LOCAL_USER_ID) -> None:
    raw = secrets.token_urlsafe(32)
    session.add(LocalSession(token_hash=hashlib.sha256(raw.encode()).hexdigest(), user_id=user_id,
                             expires_at=utcnow() + timedelta(days=SESSION_DAYS)))
    session.commit()
    response.set_cookie(LOCAL_COOKIE, raw, max_age=SESSION_DAYS * 86400, httponly=True,
                        secure=False, samesite="strict", path="/")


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
