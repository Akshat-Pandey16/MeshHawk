from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from jwt import InvalidTokenError
from pydantic import BaseModel

from meshhawk.config import settings


class TokenType(StrEnum):
    ACCESS = "access"
    REFRESH = "refresh"


class TokenPayload(BaseModel):
    sub: str
    type: TokenType
    exp: int
    iat: int
    jti: str


_hasher = PasswordHasher()


def hash_password(plain: str) -> str:
    return _hasher.hash(plain)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        _hasher.verify(hashed, plain)
    except (VerifyMismatchError, InvalidHashError):
        return False
    return True


def needs_rehash(hashed: str) -> bool:
    return _hasher.check_needs_rehash(hashed)


def _encode(
    subject: str,
    *,
    token_type: TokenType,
    ttl: timedelta,
    extra: dict[str, Any] | None = None,
) -> str:
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type.value,
        "exp": int((now + ttl).timestamp()),
        "iat": int(now.timestamp()),
        "jti": uuid.uuid4().hex,
    }
    if extra:
        payload.update(extra)
    return jwt.encode(
        payload,
        settings.jwt_secret.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )


def create_access_token(subject: str, extra: dict[str, Any] | None = None) -> str:
    return _encode(
        subject,
        token_type=TokenType.ACCESS,
        ttl=timedelta(minutes=settings.access_token_ttl_min),
        extra=extra,
    )


def create_refresh_token(subject: str) -> str:
    return _encode(
        subject,
        token_type=TokenType.REFRESH,
        ttl=timedelta(days=settings.refresh_token_ttl_days),
    )


def decode_token(token: str, *, expected_type: TokenType) -> TokenPayload:
    raw = jwt.decode(
        token,
        settings.jwt_secret.get_secret_value(),
        algorithms=[settings.jwt_algorithm],
    )
    payload = TokenPayload.model_validate(raw)
    if payload.type is not expected_type:
        raise InvalidTokenError(f"expected token type {expected_type}, got {payload.type}")
    return payload
