"""Owner-only tools (UI_UX_PLAN § 8.1). Everyone else gets 404, as if the tools did not exist.

PRIVATE_TOOLS_OWNER lists who may see them: local account usernames or hosted account ids, comma-separated.
The data lives on the server (backend/private/), never in the public frontend bundle.
"""

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import optional_student
from app.config import BACKEND_DIR, settings
from app.db import get_session
from app.models import LocalAccount

RESUME_FILE = BACKEND_DIR / "private" / "resume_defense.json"

router = APIRouter(prefix="/api/private", tags=["private"])


def is_owner(session: Session, user_id: str | None) -> bool:
    owners = {o.strip().lower() for o in settings.private_tools_owner.split(",") if o.strip()}
    if not owners or not user_id:
        return False
    if user_id.lower() in owners:
        return True
    account = session.get(LocalAccount, user_id)
    return bool(account and account.username.lower() in owners)


def owner_check(session: Session = Depends(get_session), user_id: str | None = Depends(optional_student)) -> bool:
    return is_owner(session, user_id)


@router.get("/status")
def private_status(allowed: bool = Depends(owner_check)):
    return {"resume": allowed}


@router.get("/resume")
def resume_data(allowed: bool = Depends(owner_check)):
    if not allowed:
        raise HTTPException(404, "Not found")
    return json.loads(RESUME_FILE.read_text())
