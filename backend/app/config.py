from __future__ import annotations

from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

LOCAL_SQLITE_URL = "sqlite+aiosqlite:///./puffless.db"
LOCAL_CORS_ORIGINS = (
    "http://localhost:8081,http://127.0.0.1:8081,"
    "http://localhost:8082,http://127.0.0.1:8082,"
    "http://localhost:19006,http://127.0.0.1:19006,"
    "http://localhost:5173,http://127.0.0.1:5173"
)
KNOWN_DEV_SECRET_VALUES = {
    "dev-only-change-me",
    "change-me",
    "changeme",
    "example-secret",
    "test-secret",
}
LOCAL_ENVS = {"development", "dev", "local", "test"}


class Settings(BaseSettings):
    app_name: str = "QuitKind API"
    app_env: str = "development"
    database_url: str | None = None
    secret_key: str | None = None
    access_token_ttl_minutes: int = 60 * 24 * 7
    auto_create_tables: bool | None = None
    backend_cors_origins: str | None = None

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def normalized_env(self) -> str:
        return self.app_env.lower().strip()

    @property
    def is_local_env(self) -> bool:
        return self.normalized_env in LOCAL_ENVS

    @property
    def is_production(self) -> bool:
        return self.normalized_env == "production"

    @property
    def cors_origins(self) -> list[str]:
        if not self.backend_cors_origins:
            return []
        return [origin.strip() for origin in self.backend_cors_origins.split(",") if origin.strip()]

    @model_validator(mode="after")
    def validate_launch_settings(self) -> "Settings":
        if not self.database_url:
            if self.is_local_env:
                self.database_url = LOCAL_SQLITE_URL
            else:
                raise ValueError("DATABASE_URL is required outside local development.")

        if not self.secret_key:
            if self.is_local_env:
                self.secret_key = "dev-only-change-me"
            else:
                raise ValueError("SECRET_KEY is required outside local development.")

        if self.auto_create_tables is None:
            self.auto_create_tables = self.is_local_env

        if not self.backend_cors_origins:
            if self.is_local_env:
                self.backend_cors_origins = LOCAL_CORS_ORIGINS
            else:
                raise ValueError("BACKEND_CORS_ORIGINS is required outside local development.")

        if "*" in self.cors_origins:
            raise ValueError("Wildcard CORS origins are not allowed.")

        if self.is_production and self.secret_key in KNOWN_DEV_SECRET_VALUES:
            raise ValueError("SECRET_KEY must not use a known development value in production.")

        if self.is_production and self.database_url.startswith("sqlite"):
            raise ValueError("DATABASE_URL must not point to SQLite in production.")

        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
