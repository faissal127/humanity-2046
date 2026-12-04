"""Initialise la base avec les données de démonstration.

Usage :  python -m app.database.seed          (idempotent : n'insère que ce qui manque)
         python -m app.database.seed --reset  (vide le contenu du musée puis réinsère)
         python -m app.database.seed --reset-admin  (remet le mot de passe temporaire du compte ADMIN_EMAIL)
"""
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database import seed_data as D
from app.database.session import SessionLocal
from app.models import (
    Answer, Badge, Category, Exhibition, Innovation, Question, Quiz, Role, User, VisitorInvention,
)
from app.security.passwords import hash_password


def seed(db: Session, reset: bool = False) -> dict:
    if reset:
        for model in (Answer, Question, Quiz, Innovation, Category, Badge, VisitorInvention):
            db.query(model).delete()
        db.commit()

    roles = {}
    for name, desc in (("user", "Visiteur inscrit"), ("editor", "Gestion des contenus et modération"),
                       ("admin", "Administration complète")):
        role = db.execute(select(Role).where(Role.name == name)).scalar_one_or_none()
        if not role:
            role = Role(name=name, description=desc)
            db.add(role)
            db.flush()
        roles[name] = role

    rooms = {}
    for r in D.ROOMS:
        e = db.execute(select(Exhibition).where(Exhibition.slug == r["slug"])).scalar_one_or_none()
        if not e:
            e = Exhibition(**r)
            db.add(e)
            db.flush()
        rooms[r["slug"]] = e

    cats = {}
    for slug, name, room in D.CATEGORIES:
        c = db.execute(select(Category).where(Category.slug == slug)).scalar_one_or_none()
        if not c:
            c = Category(slug=slug, name=name, exhibition_id=rooms[room].id)
            db.add(c)
            db.flush()
        cats[slug] = c

    added = 0
    for item in D.INNOVATIONS:
        if db.execute(select(Innovation.id).where(Innovation.slug == item["slug"])).first():
            continue
        data = {k: v for k, v in item.items() if k not in ("room", "cat")}
        db.add(Innovation(**data, exhibition_id=rooms[item["room"]].id, category_id=cats[item["cat"]].id))
        added += 1

    for qz in D.QUIZZES:
        if db.execute(select(Quiz.id).where(Quiz.slug == qz["slug"])).first():
            continue
        quiz = Quiz(slug=qz["slug"], title=qz["title"], description=qz["description"], difficulty=qz["difficulty"],
                    time_limit_seconds=qz["time_limit_seconds"],
                    exhibition_id=rooms[qz["room"]].id if qz["room"] else None)
        for n, qu in enumerate(qz["questions"]):
            quiz.questions.append(Question(text=qu["text"], explanation=qu["explanation"], order=n,
                                           answers=[Answer(**a) for a in qu["answers"]]))
        db.add(quiz)

    for b in D.BADGES:
        if not db.execute(select(Badge.id).where(Badge.code == b["code"])).first():
            db.add(Badge(**b))

    if not db.execute(select(VisitorInvention.id)).first():
        for p in D.DEMO_PROPOSALS:
            db.add(VisitorInvention(**p))

    s = get_settings()
    admin_created = False
    if not db.execute(select(User).where(User.email == s.admin_email)).scalar_one_or_none():
        # Nom d'utilisateur unique même si ADMIN_EMAIL a changé depuis un seed précédent.
        username, n = "admin", 1
        while db.execute(select(User).where(User.username == username)).scalar_one_or_none():
            n += 1
            username = f"admin{n}"
        db.add(User(email=s.admin_email, username=username, password_hash=hash_password(s.admin_initial_password),
                    role_id=roles["admin"].id, must_change_password=True))
        admin_created = True

    db.commit()
    return {"innovations_added": added, "admin_created": admin_created}


def reset_admin(db: Session) -> bool:
    """Remet le mot de passe temporaire du compte ADMIN_EMAIL et invalide ses sessions."""
    s = get_settings()
    user = db.execute(select(User).where(User.email == s.admin_email)).scalar_one_or_none()
    if not user:
        return False
    user.password_hash = hash_password(s.admin_initial_password)
    user.must_change_password = True
    user.is_active = True
    user.token_version += 1
    db.commit()
    return True


if __name__ == "__main__":
    if "--reset-admin" in sys.argv:
        with SessionLocal() as session:
            ok = reset_admin(session)
        print("Mot de passe administrateur réinitialisé (ADMIN_INITIAL_PASSWORD), à changer à la connexion."
              if ok else "Aucun compte ne correspond à ADMIN_EMAIL : lancez d'abord le seed.")
        sys.exit(0 if ok else 1)
    with SessionLocal() as session:
        result = seed(session, reset="--reset" in sys.argv)
    print(f"Seed terminé : {result['innovations_added']} innovations ajoutées.")
    if result["admin_created"]:
        print(f"Compte administrateur créé : {get_settings().admin_email} "
              "(mot de passe temporaire défini par ADMIN_INITIAL_PASSWORD, à changer à la première connexion).")
