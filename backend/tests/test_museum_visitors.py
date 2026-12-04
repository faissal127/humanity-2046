from app.database import seed_data
from tests.conftest import register


def test_seed_content_rules(client):
    rooms = client.get("/api/exhibitions").json()
    assert len(rooms) == 6
    assert all(r["innovation_count"] >= 5 for r in rooms)
    items = client.get("/api/innovations?limit=200").json()["items"]
    for i in items:
        # règle éditoriale : fiction ⇔ année > 2026, et sources uniquement pour le réel
        assert i["is_fictional"] == (i["year"] > 2026), i["slug"]
        if i["is_fictional"]:
            assert i["sources"] == []
        else:
            assert len(i["sources"]) >= 1, i["slug"]


def test_search_and_filters(client):
    r = client.get("/api/innovations", params={"q": "CRISPR"}).json()
    assert any(i["slug"] == "crispr-cas9" for i in r["items"])
    r = client.get("/api/innovations", params={"kind": "fiction"}).json()
    assert r["total"] > 0 and all(i["is_fictional"] for i in r["items"])
    r = client.get("/api/innovations", params={"year_from": 2015, "year_to": 2015}).json()
    assert all(i["year"] == 2015 for i in r["items"])
    r = client.get("/api/innovations", params={"q": "' OR 1=1 --"}).json()
    assert r["total"] == 0  # pas d'injection SQL
    assert client.get("/api/innovations/inconnue").status_code == 404


def test_timeline_covers_40_years(client):
    tl = client.get("/api/timeline").json()
    assert tl[0]["year"] == 2006 and tl[-1]["year"] == 2046
    assert all(y["is_fiction_period"] == (y["year"] > 2026) for y in tl)


def test_quiz_never_leaks_answers_and_scores(client, visitor_headers):
    quiz = client.get("/api/quizzes/quiz-technologies-ia").json()
    assert "is_correct" not in str(quiz)
    # Réponses correctes d'après les données
    src = next(q for q in seed_data.QUIZZES if q["slug"] == "quiz-technologies-ia")
    answers = {}
    for q_api, q_src in zip(quiz["questions"], src["questions"]):
        correct_text = next(a["text"] for a in q_src["answers"] if a["is_correct"])
        answers[q_api["id"]] = next(a["id"] for a in q_api["answers"] if a["text"] == correct_text)
    r = client.post("/api/quizzes/quiz-technologies-ia/submit", headers=visitor_headers,
                    json={"answers": answers, "duration_seconds": 42, "display_name": "Testeur"})
    res = r.json()
    assert res["percent"] == 100 and res["score"] == res["total"]
    assert [b["code"] for b in res["new_badges"]] == ["expert-technologique"]
    board = client.get("/api/leaderboard").json()
    assert board[0]["display_name"] == "Testeur"


def test_quiz_wrong_answers(client, visitor_headers):
    quiz = client.get("/api/quizzes/quiz-espace-sciences").json()
    r = client.post("/api/quizzes/quiz-espace-sciences/submit", headers=visitor_headers,
                    json={"answers": {quiz["questions"][0]["id"]: 999999}}).json()
    assert r["score"] == 0 and r["new_badges"] == []
    assert r["results"][0]["chosen_answer_id"] is None
    assert r["results"][0]["explanation"]


def test_passport_and_explorer_badge(client, visitor_headers):
    rooms = [r["slug"] for r in client.get("/api/exhibitions").json()]
    for slug in rooms[:-1]:
        assert client.post("/api/passport/visit", headers=visitor_headers, json={"kind": "room", "slug": slug}).json()["new_badges"] == []
    r = client.post("/api/passport/visit", headers=visitor_headers, json={"kind": "room", "slug": rooms[-1]}).json()
    assert r["new_badges"][0]["code"] == "explorateur-du-futur"
    client.post("/api/passport/visit", headers=visitor_headers, json={"kind": "innovation", "slug": "crispr-cas9"})
    p = client.get("/api/passport", headers=visitor_headers).json()
    assert p["mode"] == "guest" and len(p["rooms_visited"]) == 6
    assert p["innovations_discovered"] == ["crispr-cas9"]
    assert p["badges"][0]["code"] == "explorateur-du-futur"
    assert client.post("/api/passport/visit", json={"kind": "room", "slug": "inconnu"}).status_code == 400


def test_guest_progress_claimed_on_register(client, visitor_headers):
    client.post("/api/passport/visit", headers=visitor_headers, json={"kind": "room", "slug": "medecine-sante"})
    r = client.post("/api/auth/register", headers=visitor_headers,
                    json={"email": "g@example.com", "username": "guest2", "password": "Lovelace2046x"})
    assert r.status_code == 201
    p = client.get("/api/passport").json()
    assert p["mode"] == "account" and p["rooms_visited"] == ["medecine-sante"]


def test_assistant_local_mode(client, visitor_headers):
    assert client.get("/api/assistant/status").json()["mode"] == "local"
    r = client.post("/api/assistant/chat", headers=visitor_headers, json={"message": "Explique-moi CRISPR"}).json()
    assert r["mode"] == "local" and "CRISPR" in r["reply"]
    assert any(l["to"] == "/innovations/crispr-cas9" for l in r["links"])
    r = client.post("/api/assistant/chat", headers=visitor_headers, json={"message": "Que s'est-il passé en 2039 ?"}).json()
    assert "fiction" in r["reply"].lower()
    r = client.post("/api/assistant/chat", headers=visitor_headers, json={"message": "Propose-moi un parcours"}).json()
    assert "Parcours" in r["reply"]
    r = client.post("/api/assistant/chat", headers=visitor_headers, json={"message": "Parle-moi de la salle espace"}).json()
    assert "Espace" in r["reply"]
    assert client.post("/api/assistant/chat", json={"message": ""}).status_code == 422


def test_proposals_moderation_flow(admin_client, client):
    admin_client.cookies.clear()
    r = client.post("/api/proposals", data={
        "name": "Ma super idée", "domain": "medecine-sante", "problem": "Un problème important à résoudre.",
        "solution": "Une solution détaillée et créative.", "impact": "Un impact positif mesurable.",
        "author_name": "<script>alert(1)</script>"})
    assert r.status_code == 201 and r.json()["status"] == "pending"
    pid = r.json()["id"]
    assert all(p["id"] != pid for p in client.get("/api/proposals").json())  # pas publié avant modération
    bad = client.post("/api/proposals", data={"name": "x", "domain": "inconnu", "problem": "p", "solution": "s", "impact": "i"})
    assert bad.status_code == 422
    client.post("/api/auth/login", json={"email": "admin@humanity2046.org", "password": "NewAdminPass2046"})
    assert client.put(f"/api/admin/proposals/{pid}", json={"status": "approved"}).status_code == 200
    assert any(p["id"] == pid for p in client.get("/api/proposals").json())


def test_rate_limit_on_assistant(client, visitor_headers):
    codes = [client.post("/api/assistant/chat", headers=visitor_headers, json={"message": "bonjour"}).status_code
             for _ in range(32)]
    assert 429 in codes


def test_register_user_role_cannot_be_injected(client):
    r = client.post("/api/auth/register", json={"email": "x@example.com", "username": "xx1", "password": "Lovelace2046x",
                                                "role": "admin"})
    assert r.json()["role"] == "user"
    assert register(client, email="y@example.com", username="yy1").status_code == 201


def test_aura_local_answers_the_right_intent(client, visitor_headers):
    def ask(q):
        r = client.post("/api/assistant/chat", json={"message": q}, headers=visitor_headers)
        assert r.status_code == 200
        body = r.json()
        assert body["mode"] == "local"
        return body["reply"]

    first_line = ask("Qui a inventé CRISPR ?").splitlines()[0]
    assert "CRISPR-Cas9" in first_line and "2012" in first_line
    assert "Fiction 2027-2046" in ask("Quelle est la différence entre réel et fiction ?")
    assert "2040" in ask("Que s'est-il passé en 2040 ?")
    assert "6 bâtiments" in ask("Quelles sont les salles du musée ?")
