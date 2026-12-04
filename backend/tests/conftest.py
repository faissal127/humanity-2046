import os
import tempfile
import uuid
from pathlib import Path

import pytest

# Base de test isolée : configurée AVANT l'import de l'application
_tmp = Path(tempfile.mkdtemp(prefix="h2046-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_tmp / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(_tmp / "uploads")
os.environ["ENVIRONMENT"] = "test"
os.environ["ANTHROPIC_API_KEY"] = ""
os.environ["ADMIN_INITIAL_PASSWORD"] = "TempAdmin2046!"

from fastapi.testclient import TestClient  # noqa: E402

from app.database.seed import seed  # noqa: E402
from app.database.session import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.security.rate_limit import reset_all  # noqa: E402

HEADERS = {"X-Requested-With": "humanity2046"}
ADMIN_EMAIL = "admin@humanity2046.org"
ADMIN_TEMP = "TempAdmin2046!"
ADMIN_NEW = "NewAdminPass2046"


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    reset_all()
    yield


@pytest.fixture
def client():
    with TestClient(app, headers=HEADERS) as c:
        yield c


@pytest.fixture
def visitor_headers():
    return {**HEADERS, "X-Visitor-Token": str(uuid.uuid4())}


def register(client, email="ada@example.com", username="ada", password="Lovelace2046x"):
    return client.post("/api/auth/register", json={"email": email, "username": username, "password": password})


@pytest.fixture
def admin_client(client):
    r = client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_TEMP})
    assert r.status_code == 200
    r = client.post("/api/auth/change-password", json={"current_password": ADMIN_TEMP, "new_password": ADMIN_NEW})
    assert r.status_code == 200
    return client
