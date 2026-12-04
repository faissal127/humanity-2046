"""Limitation de débit en mémoire (fenêtre glissante) et verrouillage des connexions.

Suffisant pour une instance unique. En production multi-instances, remplacer
le stockage par Redis (même interface).
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request, status

from app.core.config import get_settings

_lock = threading.Lock()
_hits: dict[str, deque] = defaultdict(deque)
_login_failures: dict[str, deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def reset_all() -> None:
    with _lock:
        _hits.clear()
        _login_failures.clear()


def rate_limit(bucket: str, limit: int, window_seconds: int):
    """Dépendance FastAPI : `Depends(rate_limit("auth", 10, 60))`."""

    def dependency(request: Request) -> None:
        if not get_settings().rate_limit_enabled:
            return
        key = f"{bucket}:{client_ip(request)}"
        now = time.monotonic()
        with _lock:
            q = _hits[key]
            while q and now - q[0] > window_seconds:
                q.popleft()
            if len(q) >= limit:
                retry = int(window_seconds - (now - q[0])) + 1
                raise HTTPException(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    "Trop de requêtes. Merci de patienter quelques instants.",
                    headers={"Retry-After": str(retry)},
                )
            q.append(now)

    return dependency


def _login_key(ip: str, email: str) -> str:
    return f"{ip}|{email.lower()}"


def check_login_allowed(ip: str, email: str) -> None:
    s = get_settings()
    window = s.login_lock_minutes * 60
    now = time.monotonic()
    with _lock:
        q = _login_failures[_login_key(ip, email)]
        while q and now - q[0] > window:
            q.popleft()
        if len(q) >= s.login_max_attempts:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                f"Trop de tentatives de connexion. Réessayez dans {s.login_lock_minutes} minutes.",
            )


def record_login_failure(ip: str, email: str) -> None:
    with _lock:
        _login_failures[_login_key(ip, email)].append(time.monotonic())


def clear_login_failures(ip: str, email: str) -> None:
    with _lock:
        _login_failures.pop(_login_key(ip, email), None)
