from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from jwt import InvalidTokenError
from sqlalchemy.exc import IntegrityError

from meshhawk.api.deps import CurrentUser, UserRepoDep
from meshhawk.core.exceptions import (
    ConflictError,
    InvalidCredentialsError,
    NotFoundError,
    TokenError,
)
from meshhawk.core.security import (
    TokenType,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    needs_rehash,
    verify_password,
)
from meshhawk.db import SessionDep
from meshhawk.schemas import (
    LoginRequest,
    RefreshRequest,
    SignupRequest,
    TokenPair,
    UserOut,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _issue_tokens(user_id: uuid.UUID) -> TokenPair:
    return TokenPair(
        access_token=create_access_token(str(user_id)),
        refresh_token=create_refresh_token(str(user_id)),
    )


def _normalize_email(raw: str) -> str:
    return raw.strip().lower()


@router.post("/signup", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def signup(
    payload: SignupRequest,
    users: UserRepoDep,
    session: SessionDep,
) -> UserOut:
    email = _normalize_email(payload.email)
    if await users.get_by_email(email):
        raise ConflictError("An account with this email already exists.")
    try:
        user = await users.create(
            email=email,
            hashed_password=hash_password(payload.password),
            display_name=payload.display_name,
        )
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise ConflictError("An account with this email already exists.") from exc
    await session.refresh(user)
    return UserOut.model_validate(user)


async def _authenticate(
    email: str, password: str, users: UserRepoDep, session: SessionDep
) -> TokenPair:
    user = await users.get_by_email(_normalize_email(email))
    if not user or not user.is_active or not verify_password(password, user.hashed_password):
        raise InvalidCredentialsError()
    if needs_rehash(user.hashed_password):
        await users.update_password(user, hashed_password=hash_password(password))
    user.last_login_at = datetime.now(UTC)
    await session.commit()
    return _issue_tokens(user.id)


@router.post("/login", response_model=TokenPair)
async def login(
    payload: LoginRequest,
    users: UserRepoDep,
    session: SessionDep,
) -> TokenPair:
    return await _authenticate(payload.email, payload.password, users, session)


@router.post("/token", response_model=TokenPair, include_in_schema=False)
async def login_form(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    users: UserRepoDep,
    session: SessionDep,
) -> TokenPair:
    return await _authenticate(form.username, form.password, users, session)


@router.post("/refresh", response_model=TokenPair)
async def refresh(payload: RefreshRequest, users: UserRepoDep) -> TokenPair:
    try:
        decoded = decode_token(payload.refresh_token, expected_type=TokenType.REFRESH)
        user_id = uuid.UUID(decoded.sub)
    except (InvalidTokenError, ValueError) as exc:
        raise TokenError(str(exc)) from exc

    user = await users.get(user_id)
    if user is None or not user.is_active:
        raise NotFoundError("User no longer exists.")
    return _issue_tokens(user.id)


@router.get("/me", response_model=UserOut)
async def me(current_user: CurrentUser) -> UserOut:
    return UserOut.model_validate(current_user)
