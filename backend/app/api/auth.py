"""Inscription, connexion, déconnexion, profil et changement de mot de passe."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_db
from app.models import Role, User
from app.schemas import ChangePasswordIn, LoginIn, RegisterIn, UserOut
from app.security.deps import get_identity, Identity, require_user
from app.security.passwords import hash_password, password_policy_errors, verify_password
from app.security.rate_limit import (
    check_login_allowed, clear_login_failures, client_ip, rate_limit, record_login_failure,
)
from app.security.tokens import create_access_token
from app.services.progress import claim_guest_progress
from app.services.serializers import user_out

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, user: User) -> None:
    s = get_settings()
    response.set_cookie(
        s.cookie_name, create_access_token(user.id, user.token_version),
        max_age=s.access_token_minutes * 60, httponly=True, secure=s.cookie_secure,
        samesite="lax", path="/",
    )


@router.post("/register", response_model=UserOut, status_code=201,
             dependencies=[Depends(rate_limit("register", 5, 600))])
def register(data: RegisterIn, response: Response, ident: Identity = Depends(get_identity),
             db: Session = Depends(get_db)):
    errors = password_policy_errors(data.password)
    if errors:
        raise HTTPException(422, "Mot de passe trop faible : il faut " + ", ".join(errors) + ".")
    email = data.email.lower()
    exists = db.execute(select(User).where(
        (func.lower(User.email) == email) | (func.lower(User.username) == data.username.lower())
    )).scalar_one_or_none()
    if exists:
        raise HTTPException(409, "Cet email ou ce pseudonyme est déjà utilisé.")
    role = db.execute(select(Role).where(Role.name == "user")).scalar_one()
    user = User(email=email, username=data.username, password_hash=hash_password(data.password), role_id=role.id)
    db.add(user)
    db.flush()
    claim_guest_progress(db, user.id, ident.visitor_token)
    db.commit()
    db.refresh(user)
    _set_session_cookie(response, user)
    return user_out(user)


@router.post("/login", response_model=UserOut, dependencies=[Depends(rate_limit("login", 20, 60))])
def login(data: LoginIn, request: Request, response: Response, ident: Identity = Depends(get_identity),
          db: Session = Depends(get_db)):
    ip = client_ip(request)
    email = data.email.lower()
    check_login_allowed(ip, email)
    user = db.execute(select(User).where(func.lower(User.email) == email)).scalar_one_or_none()
    if not verify_password(data.password, user.password_hash if user else None) or not user or not user.is_active:
        record_login_failure(ip, email)
        # Message volontairement générique : ne révèle pas si le compte existe
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Identifiants invalides.")
    clear_login_failures(ip, email)
    user.last_login_at = datetime.now(timezone.utc)
    claim_guest_progress(db, user.id, ident.visitor_token)
    db.commit()
    _set_session_cookie(response, user)
    return user_out(user)


@router.post("/logout", status_code=204)
def logout(response: Response):
    s = get_settings()
    response.delete_cookie(s.cookie_name, path="/", httponly=True, secure=s.cookie_secure, samesite="lax")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(require_user)):
    return user_out(user)


@router.post("/change-password", response_model=UserOut,
             dependencies=[Depends(rate_limit("password", 10, 600))])
def change_password(data: ChangePasswordIn, response: Response, user: User = Depends(require_user),
                    db: Session = Depends(get_db)):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(400, "Mot de passe actuel incorrect.")
    errors = password_policy_errors(data.new_password)
    if errors:
        raise HTTPException(422, "Mot de passe trop faible : il faut " + ", ".join(errors) + ".")
    if data.new_password == data.current_password:
        raise HTTPException(422, "Le nouveau mot de passe doit être différent.")
    user.password_hash = hash_password(data.new_password)
    user.must_change_password = False
    user.token_version += 1  # invalide les autres sessions
    db.commit()
    _set_session_cookie(response, user)
    return user_out(user)
