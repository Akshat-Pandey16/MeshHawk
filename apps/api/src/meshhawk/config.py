from __future__ import annotations

from enum import StrEnum
from pathlib import Path
from typing import Annotated

from pydantic import BeforeValidator, Field, SecretStr
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Environment(StrEnum):
    DEVELOPMENT = "development"
    PRODUCTION = "production"
    TEST = "test"


def _split_csv(v: str | list[str] | None) -> list[str]:
    if v is None:
        return []
    if isinstance(v, list):
        return v
    return [item.strip() for item in v.split(",") if item.strip()]


CSVList = Annotated[list[str], NoDecode, BeforeValidator(_split_csv)]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_prefix="MESHHAWK_",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    env: Environment = Environment.DEVELOPMENT
    host: str = "127.0.0.1"
    port: int = 8000

    database_url: str = "postgresql+asyncpg://meshhawk:meshhawk@localhost:5432/meshhawk"
    redis_url: str = "redis://localhost:6379/0"

    jwt_secret: SecretStr = SecretStr("change-me-in-production")
    jwt_algorithm: str = "HS256"
    access_token_ttl_min: int = 60
    refresh_token_ttl_days: int = 14

    cors_origins: CSVList = Field(default_factory=lambda: ["http://localhost:5173"])

    upload_dir: Path = Path("./.data/uploads")
    max_upload_mb: int = 200

    demo_user_email: str = "demo@meshhawk.dev"
    demo_user_password: SecretStr = SecretStr("meshhawk")

    @property
    def is_dev(self) -> bool:
        return self.env is Environment.DEVELOPMENT

    @property
    def is_test(self) -> bool:
        return self.env is Environment.TEST

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


settings = Settings()
settings.upload_dir.mkdir(parents=True, exist_ok=True)
