"""Dépendances d'authentification, de permissions et d'identité visiteur."""
import uuid
from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.models import AuditLog, User
from app.security.rate_limit import client_ip
from app.security.tokens import decode_access_token

# Hiérarchie des rôles : un rôle hérite des droits des rôles inférieurs.
ROLE_LEVEL = {"user": 0, "editor": 1, "admin": 2}


def get_current_user_optional(request: Request, db: Session = Depends(get_db)) -> User | None:
    token = request.cookies.get(get_settings().cookie_name)
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload:
        return None
    try:
        user = db.get(User, int(payload["sub"]))
    except (ValueError, TypeError):
        return None
    if not user or not user.is_active or payload.get("ver") != user.token_version:
        return None
    return user


def require_user(user: User | None = Depends(get_current_user_optional)) -> User:
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentification requise.")
    return user


def require_role(min_role: str):
    """Contrôle d'accès côté serveur. Un administrateur dont le mot de passe
    temporaire n'a pas été changé ne peut pas utiliser l'espace d'administration."""

    def dependency(user: User = Depends(require_user)) -> User:
        if ROLE_LEVEL.get(user.role_name, -1) < ROLE_LEVEL[min_role]:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès refusé.")
        if user.must_change_password:
            raise HTTPException(status.HTTP_403_FORBIDDEN,
                                "Changement du mot de passe temporaire requis.")
        return user

    return dependency


@dataclass
class Identity:
    user: User | None
    visitor_token: str | None

    @property
    def is_known(self) -> bool:
        return self.user is not None or self.visitor_token is not None


def get_identity(request: Request, user: User | None = Depends(get_current_user_optional)) -> Identity:
    raw = request.headers.get("X-Visitor-Token")
    token = None
    if raw:
        try:
            token = str(uuid.UUID(raw, version=4))
        except ValueError:
            token = None
    return Identity(user=user, visitor_token=token)


def audit(db: Session, request: Request, user: User | None, action: str, entity: str,
          entity_id: str | int = "", details: str = "") -> None:
    db.add(AuditLog(
        user_id=user.id if user else None, action=action, entity=entity,
        entity_id=str(entity_id), details=details[:500], ip=client_ip(request),
    ))
