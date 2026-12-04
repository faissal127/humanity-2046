import io

from tests.conftest import ADMIN_EMAIL, ADMIN_TEMP, register

NEW_INV = {
    "slug": "test-invention", "name": "Invention de test", "year": 2030, "exhibition_id": 1,
    "summary": "Un résumé suffisamment long.", "description": "Une description suffisamment longue.",
    "is_fictional": True, "sources": [], "model_shape": "cube",
}


def test_anonymous_and_user_cannot_access_admin(client):
    assert client.get("/api/admin/stats").status_code == 401
    register(client)
    assert client.get("/api/admin/stats").status_code == 403
    assert client.post("/api/admin/innovations", json=NEW_INV).status_code == 403
    assert client.get("/api/admin/users").status_code == 403


def test_admin_must_change_temporary_password(client):
    client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_TEMP})
    r = client.get("/api/admin/stats")
    assert r.status_code == 403 and "temporaire" in r.json()["detail"]


def test_admin_crud_innovation_with_audit(admin_client):
    r = admin_client.post("/api/admin/innovations", json=NEW_INV)
    assert r.status_code == 201, r.text
    inv_id = r.json()["id"]
    assert admin_client.post("/api/admin/innovations", json=NEW_INV).status_code == 409
    upd = {**NEW_INV, "name": "Invention modifiée"}
    assert admin_client.put(f"/api/admin/innovations/{inv_id}", json=upd).json()["name"] == "Invention modifiée"
    assert admin_client.get("/api/innovations/test-invention").status_code == 200
    assert admin_client.delete(f"/api/admin/innovations/{inv_id}").status_code == 204
    assert admin_client.get("/api/innovations/test-invention").status_code == 404
    actions = [a["action"] for a in admin_client.get("/api/admin/audit").json()]
    assert {"create", "update", "delete"} <= set(actions)


def test_fiction_rule_enforced(admin_client):
    bad = {**NEW_INV, "year": 2020}  # fictif mais daté avant 2027
    assert admin_client.post("/api/admin/innovations", json=bad).status_code == 422
    bad2 = {**NEW_INV, "is_fictional": False}  # réel mais daté après 2026
    assert admin_client.post("/api/admin/innovations", json=bad2).status_code == 422


def test_editor_cannot_manage_users(admin_client, client):
    # crée un utilisateur et le promeut éditeur
    admin_client.cookies.clear()
    register(client, email="ed@example.com", username="editor1")
    client.cookies.clear()
    client.post("/api/auth/login", json={"email": ADMIN_EMAIL, "password": "NewAdminPass2046"})
    users = client.get("/api/admin/users").json()
    ed = next(u for u in users if u["username"] == "editor1")
    assert client.put(f"/api/admin/users/{ed['id']}", json={"role": "editor"}).json()["role"] == "editor"
    client.cookies.clear()
    client.post("/api/auth/login", json={"email": "ed@example.com", "password": "Lovelace2046x"})
    assert client.get("/api/admin/stats").status_code == 200
    assert client.get("/api/admin/users").status_code == 403
    assert client.get("/api/admin/audit").status_code == 403


def test_upload_validation(admin_client):
    png = b"\x89PNG\r\n\x1a\n" + b"0" * 100
    r = admin_client.post("/api/admin/uploads", files={"file": ("a.png", io.BytesIO(png), "image/png")})
    assert r.status_code == 200 and r.json()["url"].startswith("/uploads/")
    svg = b"<svg onload=alert(1)></svg>"
    r = admin_client.post("/api/admin/uploads", files={"file": ("a.png", io.BytesIO(svg), "image/png")})
    assert r.status_code == 415
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (3 * 1024 * 1024)
    r = admin_client.post("/api/admin/uploads", files={"file": ("big.png", io.BytesIO(big), "image/png")})
    assert r.status_code == 413


def test_quiz_admin_validation(admin_client):
    bad = {"slug": "qz", "title": "Quiz test", "questions": [
        {"text": "Question ?", "answers": [{"text": "a", "is_correct": True}, {"text": "b", "is_correct": True}]}]}
    assert admin_client.post("/api/admin/quizzes", json=bad).status_code == 422
    bad["questions"][0]["answers"][1]["is_correct"] = False
    r = admin_client.post("/api/admin/quizzes", json=bad)
    assert r.status_code == 201
    assert admin_client.get("/api/quizzes/qz").status_code == 200
