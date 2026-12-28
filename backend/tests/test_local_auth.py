from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, inspect, text
from sqlalchemy.exc import IntegrityError

import reset_local_password
from app import migrations
from app.config import settings
from app.db import SessionLocal, make_engine
from app.main import app
from app.models import LocalAccount, LocalSession
from app.routers import local_auth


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


def test_local_google_oauth_loopback_and_callback_flow(client, monkeypatch):
    guest = TestClient(app)
    assert guest.get("/api/local-auth/google/status").json() == {"enabled": False}
    assert guest.get("/api/local-auth/google/login").status_code == 400

    monkeypatch.setattr(settings, "google_client_id", "test-google-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "test-google-client-secret")
    monkeypatch.setattr(settings, "google_redirect_uri", "http://localhost:8010/api/local-auth/google/callback")
    assert guest.get("/api/local-auth/google/status").json() == {"enabled": True}

    # Request arriving on 127.0.0.1 redirects to localhost first so OAuth cookies stay on one origin.
    cross_host = guest.get("/api/local-auth/google/login?next=%2Fworld%2F1", headers={"host": "127.0.0.1:8010"}, follow_redirects=False)
    assert cross_host.status_code == 302
    assert cross_host.headers["location"] == "http://localhost:8010/api/local-auth/google/login?next=%2Fworld%2F1"

    # Request on matching loopback host sets state cookie and redirects to Google OAuth consent screen.
    auth_start = guest.get("/api/local-auth/google/login?next=%2Fworld%2F1", headers={"host": "localhost:8010"}, follow_redirects=False)
    assert auth_start.status_code == 302
    loc = auth_start.headers["location"]
    assert loc.startswith("https://accounts.google.com/o/oauth2/v2/auth?")
    assert "redirect_uri=http%3A%2F%2Flocalhost%3A8010%2Fapi%2Flocal-auth%2Fgoogle%2Fcallback" in loc
    state_cookie = guest.cookies.get("apex_google_oauth_state")
    assert state_cookie and "." in state_cookie and not state_cookie.startswith('"')
    state_token = parse_qs(urlparse(loc).query)["state"][0]

    # Bad state preserves next and redirects cleanly with google_state error code.
    bad_state = guest.get("/api/local-auth/google/callback?code=abc&state=wrong", follow_redirects=False)
    assert bad_state.status_code == 302
    assert bad_state.headers["location"] == "/sign-in?error=google_state&next=%2Fworld%2F1"

    # Re-seed state cookie and mock successful Google token + userinfo exchange.
    auth_start = guest.get("/api/local-auth/google/login?next=%2Fworld%2F1", headers={"host": "localhost:8010"}, follow_redirects=False)
    state_token = parse_qs(urlparse(auth_start.headers["location"]).query)["state"][0]

    class FakeResp:
        def __init__(self, payload):
            self._payload = payload

        def raise_for_status(self):
            return None

        def json(self):
            return self._payload

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, data=None):
            assert data["redirect_uri"] == "http://localhost:8010/api/local-auth/google/callback"
            return FakeResp({"access_token": "fake-google-token"})

        def get(self, url, headers=None):
            return FakeResp({"sub": "google-sub-1", "email": "Google.User@example.com", "email_verified": True})

    import app.routers.local_auth as local_auth_mod
    monkeypatch.setattr(local_auth_mod.httpx, "Client", FakeClient)

    try:
        cb = guest.get(f"/api/local-auth/google/callback?code=ok&state={state_token}", follow_redirects=False)
        assert cb.status_code == 302
        assert cb.headers["location"] == "/world/1"
        sess = guest.get("/api/local-auth/session").json()
        assert sess == {"authenticated": True, "needs_setup": False, "username": "google.user"}
    finally:
        with SessionLocal() as session:
            session.execute(delete(LocalSession).where(LocalSession.user_id != "local"))
            session.execute(delete(LocalAccount).where(LocalAccount.id != "local"))
            session.commit()


class _GoogleResp:
    def __init__(self, payload):
        self._payload = payload

    def raise_for_status(self):
        return None

    def json(self):
        return self._payload


@pytest.fixture
def google_login(client, monkeypatch):
    """Complete a Google sign-in with a faked Google; removes the accounts it made afterwards."""
    monkeypatch.setattr(settings, "google_client_id", "test-google-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "test-google-client-secret")
    monkeypatch.setattr(settings, "google_redirect_uri", "http://localhost:8010/api/local-auth/google/callback")
    profile: dict[str, object] = {}

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, data=None):
            return _GoogleResp({"access_token": "fake-google-token"})

        def get(self, url, headers=None):
            return _GoogleResp(profile)

    monkeypatch.setattr(local_auth.httpx, "Client", FakeClient)

    def complete(**claims) -> tuple[str, str | None]:
        """Returns (where the callback redirects, signed-in username or None)."""
        profile.clear()
        profile.update(claims)
        guest = TestClient(app)
        start = guest.get("/api/local-auth/google/login?next=%2Fhome", headers={"host": "localhost:8010"}, follow_redirects=False)
        state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
        res = guest.get(f"/api/local-auth/google/callback?code=ok&state={state}", follow_redirects=False)
        assert res.status_code == 302
        return res.headers["location"], guest.get("/api/local-auth/session").json()["username"]

    yield complete
    with SessionLocal() as session:
        session.execute(delete(LocalSession).where(LocalSession.user_id != "local"))
        session.execute(delete(LocalAccount).where(LocalAccount.id != "local"))
        session.commit()


def test_google_login_never_enters_a_password_account_with_the_same_name(google_login):
    where, username = google_login(sub="sub-stranger", email="test-student@example.com", email_verified=True)
    assert where == "/home"
    assert username != "test-student"
    assert username.startswith("test-student_")
    with SessionLocal() as session:
        assert session.get(LocalAccount, "local").google_sub is None


def test_google_login_follows_the_google_id_not_the_email(google_login):
    assert google_login(sub="sub-alice-1", email="alice@gmail.com", email_verified=True) == ("/home", "alice")
    # Same person with a new email address: same account.
    assert google_login(sub="sub-alice-1", email="alice.new@company.com", email_verified=True) == ("/home", "alice")
    # Another person with the same name before the @: their own account, and the same one next time.
    _, other = google_login(sub="sub-alice-2", email="alice@otherdomain.com", email_verified=True)
    assert other.startswith("alice_")
    assert google_login(sub="sub-alice-2", email="alice@otherdomain.com", email_verified=True) == ("/home", other)


@pytest.mark.parametrize("claims", [
    {"email": "no-sub@example.com", "email_verified": True},
    {"sub": "", "email": "blank-sub@example.com", "email_verified": True},
    {"sub": "sub-x", "email": "unverified@example.com"},
    {"sub": "sub-x", "email": "unverified@example.com", "email_verified": False},
])
def test_google_login_needs_a_google_id_and_a_verified_email(google_login, claims):
    assert google_login(**claims) == ("/sign-in?error=google_email&next=%2Fhome", None)


def test_account_made_by_google_before_google_sub_is_kept_but_not_entered(google_login, monkeypatch):
    """No google_sub was saved for it, so no Google login can prove it owns it. A password set on this computer opens it."""
    with SessionLocal() as session:
        session.add(LocalAccount(id="local_old_google", username="bob", password_hash=local_auth._hash_password("unknown-random-value")))
        session.commit()
    _, username = google_login(sub="sub-bob", email="bob@gmail.com", email_verified=True)
    assert username.startswith("bob_")

    monkeypatch.setattr(reset_local_password, "getpass", lambda _prompt: "bobs-new-password")
    reset_local_password.main(["bob"])
    guest = TestClient(app)
    assert guest.post("/api/local-auth/login", json={"username": "bob", "password": "bobs-new-password"}).status_code == 200
    # Only bob's password changed.
    assert guest.post("/api/local-auth/login", json={"username": "test-student", "password": "test-password-for-local-auth"}).status_code == 200


def test_google_sub_migration_upgrades_an_old_table_and_back(tmp_path):
    eng = make_engine(f"sqlite:///{tmp_path / 'old.db'}")
    with eng.begin() as conn:
        conn.execute(text("CREATE TABLE local_account (id VARCHAR(64) NOT NULL PRIMARY KEY, username VARCHAR(32) NOT NULL UNIQUE,"
                          " password_hash VARCHAR(256) NOT NULL, created_at DATETIME NOT NULL)"))
        conn.execute(text("INSERT INTO local_account VALUES ('local', 'owner', 'hash', '2026-11-11 00:00:00')"))

    def columns():
        return {c["name"] for c in inspect(eng).get_columns("local_account")}

    assert "0004_google_sub" in migrations.upgrade(eng)
    assert migrations.upgrade(eng) == []
    assert "google_sub" in columns()
    with eng.begin() as conn:
        assert conn.execute(text("SELECT id, username, google_sub FROM local_account")).all() == [("local", "owner", None)]
        conn.execute(text("UPDATE local_account SET google_sub = 'one'"))
        with pytest.raises(IntegrityError):
            conn.execute(text("INSERT INTO local_account VALUES ('b', 'b', 'hash', '2026-11-11 00:00:00', 'one')"))

    migrations.downgrade(eng, "0004_google_sub")
    assert "google_sub" not in columns()
    eng.dispose()


def test_google_sub_migration_on_a_new_database(tmp_path):
    """create_all already made the column there: the step must not fail, and must undo cleanly."""
    eng = make_engine(f"sqlite:///{tmp_path / 'new.db'}")
    LocalAccount.__table__.create(eng)
    assert "0004_google_sub" in migrations.upgrade(eng)
    migrations.downgrade(eng, "0004_google_sub")
    assert "google_sub" not in {c["name"] for c in inspect(eng).get_columns("local_account")}
    eng.dispose()
