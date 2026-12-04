from fastapi.testclient import TestClient
from sqlalchemy import delete

from app.db import SessionLocal
from app.main import app
from app.models import LocalAccount, LocalSession


def test_local_account_requires_a_session_and_stores_only_a_hash(client):
    # The shared test fixture completes first-time setup, preserving the local learner id.
    with SessionLocal() as session:
        account = session.get(LocalAccount, "local")
        assert account.username == "test-student"
        assert account.password_hash.startswith("scrypt$")
        assert "test-password-for-local-auth" not in account.password_hash

    guest = TestClient(app)
    assert guest.get("/api/local-auth/session").json() == {
        "authenticated": False, "needs_setup": False, "username": None,
    }
    assert guest.patch("/api/questions/two-sum/progress", json={"concept_done": True}).status_code == 401
    assert guest.post("/api/backup/dump").status_code == 401
    assert guest.post("/api/playground/run", json={"code": "pass", "function_name": "f"}).status_code == 401
    assert guest.post("/api/local-auth/setup", json={"username": "other", "password": "another-password-long"}).status_code == 409
    assert guest.post("/api/local-auth/login", json={"username": "test-student", "password": "wrong"}).status_code == 401

    response = guest.post("/api/local-auth/login", json={"username": "test-student", "password": "test-password-for-local-auth"})
    assert response.status_code == 200
    assert "httponly" in response.headers["set-cookie"].lower()
    assert "samesite=strict" in response.headers["set-cookie"].lower()
    assert guest.get("/api/local-auth/session").json()["authenticated"] is True
    assert guest.post("/api/local-auth/logout").status_code == 204
    assert guest.get("/api/local-auth/session").json()["authenticated"] is False
    assert guest.patch("/api/questions/two-sum/progress", json={"concept_done": True}).status_code == 401


def test_local_multi_account_registration_up_to_limit(client):
    extra_usernames = [f"student-{i}" for i in range(2, 11)]
    try:
        guest = TestClient(app)
        # Duplicate of the primary account is rejected
        dup = guest.post("/api/local-auth/register", json={"username": "test-student", "password": "strong-password-123"})
        assert dup.status_code == 409

        # Register 9 additional accounts (bringing total on workstation to 10)
        for uname in extra_usernames:
            res = guest.post("/api/local-auth/register", json={"username": uname, "password": "strong-password-123"})
            assert res.status_code == 201
            assert res.json() == {"username": uname}
            sess = guest.get("/api/local-auth/session").json()
            assert sess == {"authenticated": True, "needs_setup": False, "username": uname}

        # 11th account exceeds MAX_LOCAL_ACCOUNTS (10)
        over = guest.post("/api/local-auth/register", json={"username": "student-11", "password": "strong-password-123"})
        assert over.status_code == 403

        # Existing registered account can log back in
        assert guest.post("/api/local-auth/logout").status_code == 204
        login_res = guest.post("/api/local-auth/login", json={"username": "student-2", "password": "strong-password-123"})
        assert login_res.status_code == 200
        assert guest.get("/api/local-auth/session").json()["username"] == "student-2"
    finally:
        with SessionLocal() as session:
            session.execute(delete(LocalSession).where(LocalSession.user_id != "local"))
            session.execute(delete(LocalAccount).where(LocalAccount.id != "local"))
            session.commit()
