"""Hachage des mots de passe avec Argon2id."""
import re

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

_hasher = PasswordHasher()  # Argon2id, paramètres recommandés par argon2-cffi

# Hash factice : permet de garder un temps de réponse constant quand l'email n'existe pas
_DUMMY_HASH = _hasher.hash("dummy-password-for-timing")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and password_hash is not None
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def password_policy_errors(password: str) -> list[str]:
    errors = []
    if len(password) < 10:
        errors.append("au moins 10 caractères")
    if len(password) > 128:
        errors.append("au plus 128 caractères")
    if not re.search(r"[a-z]", password):
        errors.append("une minuscule")
    if not re.search(r"[A-Z]", password):
        errors.append("une majuscule")
    if not re.search(r"\d", password):
        errors.append("un chiffre")
    return errors
