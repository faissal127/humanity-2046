"""Routes visiteurs : quiz, classement, passeport temporel, AURA, propositions 2050."""
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import Badge, Exhibition, Innovation, Quiz, UserScore, Visit, VisitorInvention
from app.schemas import (
    BadgeOut, ChatIn, ChatOut, LeaderboardEntry, PassportOut, ProposalOut, QuestionPublic,
    QuestionResult, QuizPublic, QuizResult, QuizSubmitIn, QuizSummary, VisitIn, _clean,
)
from app.security.deps import Identity, get_identity
from app.security.rate_limit import rate_limit
from app.security.uploads import save_image
from app.services import assistant
from app.services.progress import evaluate_badges, identity_filter, innovations_discovered, rooms_visited
from app.services.serializers import quiz_summary

router = APIRouter(tags=["visitors"])


# ---------------- Quiz ----------------
@router.get("/quizzes", response_model=list[QuizSummary])
def list_quizzes(db: Session = Depends(get_db)):
    rows = db.execute(select(Quiz).where(Quiz.is_published.is_(True)).order_by(Quiz.id)).scalars().unique().all()
    return [quiz_summary(q) for q in rows]


def _get_quiz(db: Session, slug: str) -> Quiz:
    quiz = db.execute(select(Quiz).where(Quiz.slug == slug, Quiz.is_published.is_(True))).scalar_one_or_none()
    if not quiz:
        raise HTTPException(404, "Quiz introuvable.")
    return quiz


@router.get("/quizzes/{slug}", response_model=QuizPublic)
def get_quiz(slug: str, db: Session = Depends(get_db)):
    """Les bonnes réponses ne sont JAMAIS envoyées avant la soumission."""
    quiz = _get_quiz(db, slug)
    return QuizPublic(**quiz_summary(quiz).model_dump(),
                      questions=[QuestionPublic.model_validate(q) for q in quiz.questions])


@router.post("/quizzes/{slug}/submit", response_model=QuizResult,
             dependencies=[Depends(rate_limit("quiz", 30, 60))])
def submit_quiz(slug: str, data: QuizSubmitIn, ident: Identity = Depends(get_identity),
                db: Session = Depends(get_db)):
    quiz = _get_quiz(db, slug)
    results: list[QuestionResult] = []
    score = 0
    for q in quiz.questions:
        correct = next(a for a in q.answers if a.is_correct)
        chosen = data.answers.get(q.id)
        valid_choice = chosen in {a.id for a in q.answers}
        ok = valid_choice and chosen == correct.id
        score += int(ok)
        results.append(QuestionResult(
            question_id=q.id, question=q.text, chosen_answer_id=chosen if valid_choice else None,
            correct_answer_id=correct.id, correct_answer=correct.text, is_correct=ok, explanation=q.explanation,
        ))
    total = len(quiz.questions)
    percent = round(100 * score / total) if total else 0
    new_badges = []
    if ident.is_known:
        name = ident.user.username if ident.user else (data.display_name or "Visiteur anonyme")
        db.add(UserScore(quiz_id=quiz.id, user_id=ident.user.id if ident.user else None,
                         visitor_token=None if ident.user else ident.visitor_token,
                         display_name=name[:40], score=score, total=total, percent=percent,
                         duration_seconds=data.duration_seconds))
        db.flush()
        new_badges = evaluate_badges(db, ident)
        db.commit()
    return QuizResult(score=score, total=total, percent=percent, results=results,
                      new_badges=[BadgeOut.model_validate(b) for b in new_badges])


def _leaderboard(db: Session, quiz_id: int | None, limit: int) -> list[LeaderboardEntry]:
    stmt = select(UserScore)
    if quiz_id:
        stmt = stmt.where(UserScore.quiz_id == quiz_id)
    stmt = stmt.order_by(desc(UserScore.percent), UserScore.duration_seconds.is_(None),
                         UserScore.duration_seconds, UserScore.created_at).limit(limit)
    return [LeaderboardEntry(display_name=s.display_name, quiz_title=s.quiz.title, percent=s.percent,
                             score=s.score, total=s.total, duration_seconds=s.duration_seconds,
                             created_at=s.created_at)
            for s in db.execute(stmt).scalars().unique()]


@router.get("/leaderboard", response_model=list[LeaderboardEntry])
def leaderboard(quiz: str | None = Query(None, max_length=96), limit: int = Query(20, ge=1, le=100),
                db: Session = Depends(get_db)):
    quiz_id = _get_quiz(db, quiz).id if quiz else None
    return _leaderboard(db, quiz_id, limit)


@router.get("/badges", response_model=list[BadgeOut])
def list_badges(db: Session = Depends(get_db)):
    return db.execute(select(Badge).order_by(Badge.id)).scalars().all()


# ---------------- Passeport temporel ----------------
@router.post("/passport/visit", dependencies=[Depends(rate_limit("visit", 240, 60))])
def record_visit(data: VisitIn, ident: Identity = Depends(get_identity), db: Session = Depends(get_db)):
    if not ident.is_known:
        raise HTTPException(400, "Identité visiteur manquante (en-tête X-Visitor-Token).")
    visit = Visit(kind=data.kind, user_id=ident.user.id if ident.user else None,
                  visitor_token=None if ident.user else ident.visitor_token)
    if data.kind == "room":
        e = db.execute(select(Exhibition).where(Exhibition.slug == data.slug)).scalar_one_or_none()
        if not e:
            raise HTTPException(404, "Salle introuvable.")
        visit.exhibition_id = e.id
    else:
        i = db.execute(select(Innovation).where(Innovation.slug == data.slug)).scalar_one_or_none()
        if not i:
            raise HTTPException(404, "Innovation introuvable.")
        visit.innovation_id, visit.exhibition_id = i.id, i.exhibition_id
    db.add(visit)
    db.flush()
    new = evaluate_badges(db, ident)
    db.commit()
    return {"ok": True, "new_badges": [BadgeOut.model_validate(b).model_dump() for b in new]}


@router.get("/passport", response_model=PassportOut)
def passport(ident: Identity = Depends(get_identity), db: Session = Depends(get_db)):
    all_badges = [BadgeOut.model_validate(b) for b in db.execute(select(Badge).order_by(Badge.id)).scalars()]
    total_rooms = len(db.execute(select(Exhibition.id)).all())
    total_inv = len(db.execute(select(Innovation.id)).all())
    if not ident.is_known:
        return PassportOut(mode="guest", username=None, rooms_visited=[], innovations_discovered=[],
                           total_rooms=total_rooms, total_innovations=total_inv, progress_percent=0,
                           scores=[], badges=[], all_badges=all_badges, history=[])
    rooms = rooms_visited(db, ident)
    invs = innovations_discovered(db, ident)
    scores = db.execute(select(UserScore).where(identity_filter(UserScore, ident))
                        .order_by(desc(UserScore.created_at)).limit(50)).scalars().unique().all()
    from app.models import UserBadge
    owned = db.execute(select(UserBadge).where(identity_filter(UserBadge, ident))).scalars().unique().all()
    visits = db.execute(select(Visit).where(identity_filter(Visit, ident))
                        .order_by(desc(Visit.created_at)).limit(30)).scalars().all()
    names_e = dict(db.execute(select(Exhibition.id, Exhibition.name)).all())
    names_i = dict(db.execute(select(Innovation.id, Innovation.name)).all())
    history = [{"kind": v.kind, "label": names_i.get(v.innovation_id) if v.kind == "innovation" else names_e.get(v.exhibition_id),
                "at": v.created_at.isoformat()} for v in visits]
    progress = round(100 * (len(rooms) + len(invs)) / max(1, total_rooms + total_inv))
    return PassportOut(
        mode="account" if ident.user else "guest", username=ident.user.username if ident.user else None,
        rooms_visited=rooms, innovations_discovered=invs, total_rooms=total_rooms, total_innovations=total_inv,
        progress_percent=progress,
        scores=[LeaderboardEntry(display_name=s.display_name, quiz_title=s.quiz.title, percent=s.percent,
                                 score=s.score, total=s.total, duration_seconds=s.duration_seconds,
                                 created_at=s.created_at) for s in scores],
        badges=[BadgeOut.model_validate(ub.badge) for ub in owned], all_badges=all_badges, history=history,
    )


# ---------------- AURA ----------------
@router.get("/assistant/status")
def assistant_status():
    mode = assistant.assistant_mode()
    return {"mode": mode, "label": "Modèle Claude connecté (côté serveur)" if mode == "claude"
            else "Mode local : base de connaissances du musée, aucun modèle d'IA connecté"}


@router.post("/assistant/chat", response_model=ChatOut, dependencies=[Depends(rate_limit("assistant", 30, 60))])
async def chat(data: ChatIn, ident: Identity = Depends(get_identity), db: Session = Depends(get_db)):
    return await assistant.answer(db, ident, data)


# ---------------- Et si nous inventions 2050 ? ----------------
@router.get("/proposals", response_model=list[ProposalOut])
def gallery(db: Session = Depends(get_db)):
    """Seules les propositions approuvées par un modérateur sont publiques."""
    return db.execute(select(VisitorInvention).where(VisitorInvention.status == "approved")
                      .order_by(desc(VisitorInvention.featured), desc(VisitorInvention.created_at))).scalars().all()


def _field(value: str, name: str, min_len: int, max_len: int) -> str:
    v = _clean(value)
    if not (min_len <= len(v) <= max_len):
        raise HTTPException(422, f"Le champ « {name} » doit contenir entre {min_len} et {max_len} caractères.")
    return v


DOMAINS = {"technologies-ia", "medecine-sante", "environnement-climat", "transports-mobilite",
           "espace-sciences", "reussites-humaines"}


@router.post("/proposals", response_model=ProposalOut, status_code=201,
             dependencies=[Depends(rate_limit("proposal", 5, 600))])
async def submit_proposal(
    name: str = Form(...), domain: str = Form(...), problem: str = Form(...), solution: str = Form(...),
    impact: str = Form(...), author_name: str = Form(""), image: UploadFile | None = File(None),
    ident: Identity = Depends(get_identity), db: Session = Depends(get_db),
):
    if domain not in DOMAINS:
        raise HTTPException(422, "Domaine invalide.")
    proposal = VisitorInvention(
        name=_field(name, "Nom", 3, 120), domain=domain,
        problem=_field(problem, "Problème", 10, 2000), solution=_field(solution, "Solution", 10, 3000),
        impact=_field(impact, "Impact", 10, 2000),
        author_name=(ident.user.username if ident.user else _field(author_name or "Anonyme", "Auteur", 2, 40)),
        user_id=ident.user.id if ident.user else None,
        visitor_token=None if ident.user else ident.visitor_token, status="pending",
    )
    if image is not None and image.filename:
        proposal.image_url = await save_image(image)
    db.add(proposal)
    db.commit()
    return proposal
