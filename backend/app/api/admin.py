"""Espace d'administration.

Rôles : `editor` gère les contenus (expositions, innovations, catégories, quiz,
modération) ; `admin` gère en plus les utilisateurs et consulte le journal d'audit.
Chaque opération d'écriture est journalisée dans `audit_logs`.
"""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy import desc, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import (
    Answer, AuditLog, Category, Exhibition, Innovation, Question, Quiz, Role, User, UserScore, Visit,
    VisitorInvention,
)
from app.schemas import (
    AuditOut, CategoryIn, CategoryOut, ExhibitionOut, ExhibitionUpdate, InnovationIn, InnovationOut,
    ModerateIn, ProposalOut, QuizAdmin, QuizIn, UserAdminUpdate, UserOut,
)
from app.security.deps import audit, require_role
from app.security.rate_limit import rate_limit
from app.security.uploads import save_image
from app.services.serializers import exhibition_out, innovation_out, user_out

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(rate_limit("admin", 300, 60))])
editor = require_role("editor")
admin_only = require_role("admin")


def _commit(db: Session, conflict_msg: str = "Conflit : cet identifiant (slug) existe déjà.") -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, conflict_msg)


# ---------- Statistiques ----------
@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(editor)):
    since = datetime.now(timezone.utc) - timedelta(days=13)
    room_counts = dict(db.execute(select(Visit.exhibition_id, func.count()).where(Visit.kind == "room")
                                  .group_by(Visit.exhibition_id)).all())
    visits_by_room = [(e.name, room_counts.get(e.id, 0))
                      for e in db.execute(select(Exhibition).order_by(Exhibition.order)).scalars()]
    top = db.execute(
        select(Innovation.name, func.count(Visit.id).label("n")).join(Visit, Visit.innovation_id == Innovation.id)
        .group_by(Innovation.id).order_by(desc("n")).limit(5)
    ).all()
    day = func.date(Visit.created_at)
    per_day = db.execute(select(day, func.count()).where(Visit.created_at >= since).group_by(day).order_by(day)).all()
    return {
        "users": db.execute(select(func.count(User.id))).scalar_one(),
        "innovations": db.execute(select(func.count(Innovation.id))).scalar_one(),
        "quizzes": db.execute(select(func.count(Quiz.id))).scalar_one(),
        "quiz_attempts": db.execute(select(func.count(UserScore.id))).scalar_one(),
        "average_score": round(db.execute(select(func.avg(UserScore.percent))).scalar() or 0),
        "visits": db.execute(select(func.count(Visit.id))).scalar_one(),
        "proposals_pending": db.execute(select(func.count(VisitorInvention.id))
                                        .where(VisitorInvention.status == "pending")).scalar_one(),
        "visits_by_room": [{"name": n, "count": c} for n, c in visits_by_room],
        "top_innovations": [{"name": n, "count": c} for n, c in top],
        "visits_per_day": [{"date": str(d), "count": c} for d, c in per_day],
    }


# ---------- Images ----------
@router.post("/uploads")
async def upload(request: Request, file: UploadFile = File(...), db: Session = Depends(get_db),
                 user: User = Depends(editor)):
    url = await save_image(file)
    audit(db, request, user, "upload", "image", url)
    db.commit()
    return {"url": url}


# ---------- Expositions (salles) ----------
@router.put("/exhibitions/{exhibition_id}", response_model=ExhibitionOut)
def update_exhibition(exhibition_id: int, data: ExhibitionUpdate, request: Request,
                      db: Session = Depends(get_db), user: User = Depends(editor)):
    e = db.get(Exhibition, exhibition_id)
    if not e:
        raise HTTPException(404, "Salle introuvable.")
    for k, v in data.model_dump().items():
        setattr(e, k, v)
    audit(db, request, user, "update", "exhibition", e.id, e.name)
    _commit(db)
    return exhibition_out(e, len(e.innovations))


# ---------- Innovations ----------
def _check_refs(db: Session, data: InnovationIn) -> None:
    if not db.get(Exhibition, data.exhibition_id):
        raise HTTPException(422, "Salle inexistante.")
    if data.category_id and not db.get(Category, data.category_id):
        raise HTTPException(422, "Catégorie inexistante.")
    if data.is_fictional and data.year <= 2026:
        raise HTTPException(422, "Une invention fictive doit être datée entre 2027 et 2046.")
    if not data.is_fictional and data.year > 2026:
        raise HTTPException(422, "Une réalisation postérieure à 2026 doit être marquée comme fictive.")


def _payload(data: InnovationIn) -> dict:
    d = data.model_dump(mode="json")
    d["sources"] = [{"label": s["label"], "url": s["url"]} for s in d["sources"]]
    return d


@router.post("/innovations", response_model=InnovationOut, status_code=201)
def create_innovation(data: InnovationIn, request: Request, db: Session = Depends(get_db),
                      user: User = Depends(editor)):
    _check_refs(db, data)
    inv = Innovation(**_payload(data))
    db.add(inv)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Conflit : ce slug existe déjà.")
    audit(db, request, user, "create", "innovation", inv.id, inv.name)
    _commit(db)
    db.refresh(inv)
    return innovation_out(inv)


@router.put("/innovations/{innovation_id}", response_model=InnovationOut)
def update_innovation(innovation_id: int, data: InnovationIn, request: Request, db: Session = Depends(get_db),
                      user: User = Depends(editor)):
    inv = db.get(Innovation, innovation_id)
    if not inv:
        raise HTTPException(404, "Innovation introuvable.")
    _check_refs(db, data)
    for k, v in _payload(data).items():
        setattr(inv, k, v)
    audit(db, request, user, "update", "innovation", inv.id, inv.name)
    _commit(db)
    db.refresh(inv)
    return innovation_out(inv)


@router.delete("/innovations/{innovation_id}", status_code=204)
def delete_innovation(innovation_id: int, request: Request, db: Session = Depends(get_db),
                      user: User = Depends(editor)):
    inv = db.get(Innovation, innovation_id)
    if not inv:
        raise HTTPException(404, "Innovation introuvable.")
    audit(db, request, user, "delete", "innovation", inv.id, inv.name)
    db.delete(inv)
    _commit(db)


# ---------- Catégories ----------
@router.post("/categories", response_model=CategoryOut, status_code=201)
def create_category(data: CategoryIn, request: Request, db: Session = Depends(get_db), user: User = Depends(editor)):
    c = Category(**data.model_dump())
    db.add(c)
    _commit(db)
    audit(db, request, user, "create", "category", c.id, c.name)
    db.commit()
    return c


@router.put("/categories/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, data: CategoryIn, request: Request, db: Session = Depends(get_db),
                    user: User = Depends(editor)):
    c = db.get(Category, category_id)
    if not c:
        raise HTTPException(404, "Catégorie introuvable.")
    for k, v in data.model_dump().items():
        setattr(c, k, v)
    audit(db, request, user, "update", "category", c.id, c.name)
    _commit(db)
    return c


@router.delete("/categories/{category_id}", status_code=204)
def delete_category(category_id: int, request: Request, db: Session = Depends(get_db), user: User = Depends(editor)):
    c = db.get(Category, category_id)
    if not c:
        raise HTTPException(404, "Catégorie introuvable.")
    audit(db, request, user, "delete", "category", c.id, c.name)
    db.delete(c)
    _commit(db)


# ---------- Quiz ----------
@router.get("/quizzes", response_model=list[QuizAdmin])
def admin_quizzes(db: Session = Depends(get_db), _: User = Depends(editor)):
    return db.execute(select(Quiz).order_by(Quiz.id)).scalars().unique().all()


def _fill_quiz(quiz: Quiz, data: QuizIn) -> None:
    for k in ("slug", "title", "description", "difficulty", "exhibition_id", "time_limit_seconds", "is_published"):
        setattr(quiz, k, getattr(data, k))
    quiz.questions.clear()
    for n, q in enumerate(data.questions):
        quiz.questions.append(Question(text=q.text, explanation=q.explanation, order=n,
                                       answers=[Answer(text=a.text, is_correct=a.is_correct) for a in q.answers]))


@router.post("/quizzes", response_model=QuizAdmin, status_code=201)
def create_quiz(data: QuizIn, request: Request, db: Session = Depends(get_db), user: User = Depends(editor)):
    quiz = Quiz()
    _fill_quiz(quiz, data)
    db.add(quiz)
    _commit(db)
    audit(db, request, user, "create", "quiz", quiz.id, quiz.title)
    db.commit()
    return quiz


@router.put("/quizzes/{quiz_id}", response_model=QuizAdmin)
def update_quiz(quiz_id: int, data: QuizIn, request: Request, db: Session = Depends(get_db),
                user: User = Depends(editor)):
    quiz = db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Quiz introuvable.")
    _fill_quiz(quiz, data)
    audit(db, request, user, "update", "quiz", quiz.id, quiz.title)
    _commit(db)
    return quiz


@router.delete("/quizzes/{quiz_id}", status_code=204)
def delete_quiz(quiz_id: int, request: Request, db: Session = Depends(get_db), user: User = Depends(editor)):
    quiz = db.get(Quiz, quiz_id)
    if not quiz:
        raise HTTPException(404, "Quiz introuvable.")
    audit(db, request, user, "delete", "quiz", quiz.id, quiz.title)
    db.delete(quiz)
    _commit(db)


# ---------- Modération des propositions ----------
@router.get("/proposals", response_model=list[ProposalOut])
def all_proposals(status: str | None = None, db: Session = Depends(get_db), _: User = Depends(editor)):
    stmt = select(VisitorInvention).order_by(desc(VisitorInvention.created_at))
    if status in {"pending", "approved", "rejected"}:
        stmt = stmt.where(VisitorInvention.status == status)
    return db.execute(stmt).scalars().all()


@router.put("/proposals/{proposal_id}", response_model=ProposalOut)
def moderate(proposal_id: int, data: ModerateIn, request: Request, db: Session = Depends(get_db),
             user: User = Depends(editor)):
    p = db.get(VisitorInvention, proposal_id)
    if not p:
        raise HTTPException(404, "Proposition introuvable.")
    p.status, p.moderation_note, p.featured = data.status, data.moderation_note, data.featured and data.status == "approved"
    p.moderated_at, p.moderated_by = datetime.now(timezone.utc), user.id
    audit(db, request, user, "moderate", "proposal", p.id, f"{data.status}: {p.name}")
    db.commit()
    return p


@router.delete("/proposals/{proposal_id}", status_code=204)
def delete_proposal(proposal_id: int, request: Request, db: Session = Depends(get_db), user: User = Depends(editor)):
    p = db.get(VisitorInvention, proposal_id)
    if not p:
        raise HTTPException(404, "Proposition introuvable.")
    audit(db, request, user, "delete", "proposal", p.id, p.name)
    db.delete(p)
    db.commit()


# ---------- Utilisateurs (admin uniquement) ----------
@router.get("/users", response_model=list[UserOut])
def users(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    return [user_out(u) for u in db.execute(select(User).order_by(User.id)).scalars().unique()]


@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserAdminUpdate, request: Request, db: Session = Depends(get_db),
                current: User = Depends(admin_only)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(404, "Utilisateur introuvable.")
    if u.id == current.id:
        raise HTTPException(400, "Vous ne pouvez pas modifier votre propre rôle ou statut.")
    if data.role:
        u.role_id = db.execute(select(Role.id).where(Role.name == data.role)).scalar_one()
        u.token_version += 1
    if data.is_active is not None:
        u.is_active = data.is_active
        u.token_version += 1
    audit(db, request, current, "update", "user", u.id, data.model_dump_json(exclude_none=True))
    db.commit()
    db.refresh(u)
    return user_out(u)


@router.get("/audit", response_model=list[AuditOut])
def audit_logs(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    return db.execute(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(200)).scalars().all()
