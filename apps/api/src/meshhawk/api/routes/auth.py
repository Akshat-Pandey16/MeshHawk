from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from jwt import InvalidTokenError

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


@router.post("/signup", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def signup(payload: SignupRequest, users: UserRepoDep) -> UserOut:
    if await users.get_by_email(payload.email):
        raise ConflictError("An account with this email already exists.")
    user = await users.create(
        email=payload.email,
        hashed_password=hash_password(payload.password),
        display_name=payload.display_name,
    )
    return UserOut.model_validate(user)


@router.post("/login", response_model=TokenPair)
async def login(payload: LoginRequest, users: UserRepoDep) -> TokenPair:
    user = await users.get_by_email(payload.email)
    if not user or not user.is_active or not verify_password(payload.password, user.hashed_password):
        raise InvalidCredentialsError()
    if needs_rehash(user.hashed_password):
        await users.update_password(user, hashed_password=hash_password(payload.password))
    user.last_login_at = datetime.now(UTC)
    return _issue_tokens(user.id)


@router.post("/token", response_model=TokenPair, include_in_schema=False)
async def login_form(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    users: UserRepoDep,
) -> TokenPair:
    return await login(LoginRequest(email=form.username, password=form.password), users)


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
