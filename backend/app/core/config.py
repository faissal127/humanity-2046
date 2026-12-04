"""Configuration centralisée, lue depuis les variables d'environnement (.env)."""
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]  # dossier backend/


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BASE_DIR / ".env", BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "HUMANITY 2046 API"
    environment: str = "development"  # development | production | test

    # Base de données : SQLite par défaut, PostgreSQL possible
    database_url: str = f"sqlite:///{(BASE_DIR / 'humanity2046.db').as_posix()}"

    # Sécurité
    secret_key: str = Field(default="dev-only-change-me-please-0123456789abcdef", min_length=32)
    access_token_minutes: int = 60 * 8
    cookie_name: str = "h2046_session"
    cookie_secure: bool = False  # True en production (HTTPS)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Compte administrateur de développement (créé par le seed)
    admin_email: str = "admin@humanity2046.org"
    admin_initial_password: str = "Humanity2046!Temp"

    # Téléversements
    upload_dir: Path = BASE_DIR / "uploads"
    max_upload_bytes: int = 2 * 1024 * 1024  # 2 Mo

    # Limites
    login_max_attempts: int = 5
    login_lock_minutes: int = 15
    rate_limit_enabled: bool = True

    # IA facultative (côté serveur uniquement)
    anthropic_api_key: str | None = None
    anthropic_model: str = "claude-opus-5-5"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
