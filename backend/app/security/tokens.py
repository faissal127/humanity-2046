"""Jetons JWT signés (HS256), transportés dans un cookie httpOnly."""
from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import get_settings


def create_access_token(user_id: int, token_version: int) -> str:
    s = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "ver": token_version,
        "iat": now,
        "exp": now + timedelta(minutes=s.access_token_minutes),
        "iss": "humanity2046",
    }
    return jwt.encode(payload, s.secret_key, algorithm="HS256")


def decode_access_token(token: str) -> dict | None:
    try:
        return jwt.decode(
            token, get_settings().secret_key, algorithms=["HS256"], issuer="humanity2046",
            options={"require": ["exp", "sub", "iss"]},
        )
    except jwt.PyJWTError:
        return None
