"""Reset a local account password from the machine that owns the database.

    python reset_local_password.py              # the first account
    python reset_local_password.py <username>   # any other account, also one first made with Google
"""

import sys
from getpass import getpass

from sqlalchemy import delete, select

from app.auth import LOCAL_USER_ID
from app.db import SessionLocal
from app.models import LocalAccount, LocalSession
from app.routers.local_auth import _hash_password


def main(argv: list[str]) -> None:
    with SessionLocal() as session:
        if argv:
            account = session.scalar(select(LocalAccount).where(LocalAccount.username == argv[0].strip().lower()))
            if account is None:
                raise SystemExit(f"No local account is named {argv[0]!r}.")
        else:
            account = session.get(LocalAccount, LOCAL_USER_ID)
            if account is None:
                raise SystemExit("No local account exists yet. Open the sign-in page to create one.")
        print(f"Account: {account.username}")
        password = getpass("New password (12–128 characters): ")
        if not 12 <= len(password) <= 128:
            raise SystemExit("Password must be 12–128 characters.")
        if password != getpass("Confirm new password: "):
            raise SystemExit("Passwords do not match.")
        account.password_hash = _hash_password(password)
        session.execute(delete(LocalSession).where(LocalSession.user_id == account.id))
        session.commit()
    print("Password changed. All previous sessions of this account were signed out.")


if __name__ == "__main__":
    main(sys.argv[1:])
