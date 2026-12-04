from tests.conftest import ADMIN_EMAIL, ADMIN_TEMP, register


def test_register_login_me_logout(client):
    r = register(client)
    assert r.status_code == 201
    assert r.json()["role"] == "user"
    assert "password_hash" not in r.text and "argon2" not in r.text
    assert "httponly" in r.headers["set-cookie"].lower()
    assert client.get("/api/auth/me").json()["username"] == "ada"
    assert client.post("/api/auth/logout").status_code == 204
    client.cookies.clear()
    assert client.get("/api/auth/me").status_code == 401
    r = client.post("/api/auth/login", json={"email": "ADA@example.com", "password": "Lovelace2046x"})
    assert r.status_code == 200


def test_weak_password_and_duplicates_rejected(client):
    assert register(client, password="faible").status_code == 422
    assert register(client, password="sansmajuscule123").status_code == 422
    assert register(client).status_code == 201
    assert register(client, username="other").status_code == 409


def test_invalid_email_rejected(client):
    r = client.post("/api/auth/register", json={"email": "pas-un-email", "username": "bob", "password": "Lovelace2046x"})
    assert r.status_code == 422
    assert r.json()["detail"] == "Données invalides."


def test_generic_login_error_and_lockout(client):
    r = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "x"})
    assert r.status_code == 401 and r.json()["detail"] == "Identifiants invalides."
    for _ in range(5):
        client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": "mauvais"})
    r = client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_TEMP})
    assert r.status_code == 429  # verrouillé même avec le bon mot de passe


def test_csrf_header_required(client):
    r = client.post("/api/auth/login", json={"email": "a@b.co", "password": "x"},
                    headers={"X-Requested-With": ""})
    assert r.status_code == 403


def test_security_headers(client):
    r = client.get("/api/health")
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert "default-src 'none'" in r.headers["content-security-policy"]


def test_tampered_token_rejected(client):
    register(client)
    tampered = client.cookies.get("h2046_session") + "x"
    client.cookies.clear()
    client.cookies.set("h2046_session", tampered)
    assert client.get("/api/auth/me").status_code == 401


def test_password_change_invalidates_old_sessions(client):
    register(client)
    old = client.cookies.get("h2046_session")
    r = client.post("/api/auth/change-password", json={"current_password": "Lovelace2046x", "new_password": "Babbage2046yz"})
    assert r.status_code == 200
    client.cookies.clear()
    client.cookies.set("h2046_session", old)
    assert client.get("/api/auth/me").status_code == 401


def test_reset_admin_restores_temp_password_and_seed_survives_email_change(client, monkeypatch):
    from app.core.config import get_settings
    from app.database.seed import reset_admin, seed
    from app.database.session import SessionLocal

    with SessionLocal() as db:
        assert reset_admin(db) is True
    r = client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_TEMP})
    assert r.status_code == 200 and r.json()["must_change_password"] is True

    # Un nouvel ADMIN_EMAIL ne doit pas faire échouer le seed (nom « admin » déjà pris).
    monkeypatch.setattr(get_settings(), "admin_email", "autre.admin@humanity2046.org")
    with SessionLocal() as db:
        assert seed(db)["admin_created"] is True
