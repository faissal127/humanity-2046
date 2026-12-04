"""Progression du visiteur (passeport temporel) et attribution des badges.

Les badges sont calculés à partir des données réellement enregistrées
(visites, scores) : jamais sur une simple déclaration du navigateur.
"""
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.models import Badge, Exhibition, Innovation, Quiz, UserBadge, UserScore, Visit
from app.security.deps import Identity


def identity_filter(model, ident: Identity):
    if ident.user is not None:
        return model.user_id == ident.user.id
    return model.visitor_token == ident.visitor_token


def rooms_visited(db: Session, ident: Identity) -> list[str]:
    rows = db.execute(
        select(Exhibition.slug).join(Visit, Visit.exhibition_id == Exhibition.id)
        .where(Visit.kind == "room", identity_filter(Visit, ident)).distinct()
    ).scalars().all()
    return sorted(rows)


def innovations_discovered(db: Session, ident: Identity) -> list[str]:
    rows = db.execute(
        select(Innovation.slug).join(Visit, Visit.innovation_id == Innovation.id)
        .where(Visit.kind == "innovation", identity_filter(Visit, ident)).distinct()
    ).scalars().all()
    return sorted(rows)


def best_percent_for_room(db: Session, ident: Identity, exhibition_slug: str) -> int:
    rows = db.execute(
        select(UserScore.percent).join(Quiz, Quiz.id == UserScore.quiz_id)
        .join(Exhibition, Exhibition.id == Quiz.exhibition_id)
        .where(Exhibition.slug == exhibition_slug, identity_filter(UserScore, ident))
    ).scalars().all()
    return max(rows, default=0)


def owned_badge_ids(db: Session, ident: Identity) -> set[int]:
    return set(db.execute(select(UserBadge.badge_id).where(identity_filter(UserBadge, ident))).scalars())


def evaluate_badges(db: Session, ident: Identity) -> list[Badge]:
    """Attribue les badges mérités et retourne ceux nouvellement obtenus."""
    if not ident.is_known:
        return []
    owned = owned_badge_ids(db, ident)
    new: list[Badge] = []
    rooms = None
    discovered = None
    for badge in db.execute(select(Badge)).scalars():
        if badge.id in owned:
            continue
        earned = False
        if badge.rule_type == "rooms_visited":
            rooms = rooms if rooms is not None else rooms_visited(db, ident)
            earned = len(rooms) >= badge.threshold
        elif badge.rule_type == "innovations_discovered":
            discovered = discovered if discovered is not None else innovations_discovered(db, ident)
            earned = len(discovered) >= badge.threshold
        elif badge.rule_type == "quiz_percent" and badge.rule_target:
            earned = best_percent_for_room(db, ident, badge.rule_target) >= badge.threshold
        if earned:
            db.add(UserBadge(badge_id=badge.id,
                             user_id=ident.user.id if ident.user else None,
                             visitor_token=None if ident.user else ident.visitor_token))
            new.append(badge)
    if new:
        db.flush()
    return new


def claim_guest_progress(db: Session, user_id: int, visitor_token: str | None) -> None:
    """À la connexion, rattache au compte la progression faite en mode visiteur."""
    if not visitor_token:
        return
    for model in (Visit, UserScore):
        db.execute(update(model).where(model.visitor_token == visitor_token, model.user_id.is_(None))
                   .values(user_id=user_id, visitor_token=None))
    owned = set(db.execute(select(UserBadge.badge_id).where(UserBadge.user_id == user_id)).scalars())
    for ub in db.execute(select(UserBadge).where(UserBadge.visitor_token == visitor_token)).scalars().all():
        if ub.badge_id in owned:
            db.delete(ub)
        else:
            ub.user_id, ub.visitor_token = user_id, None
    db.flush()


__all__ = ["identity_filter", "rooms_visited", "innovations_discovered", "evaluate_badges",
           "claim_guest_progress", "or_"]
