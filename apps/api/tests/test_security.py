from __future__ import annotations

import pytest
from jwt import InvalidTokenError

from meshhawk.core.security import (
    TokenType,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)


def test_password_roundtrip():
    h = hash_password("hunter2hunter2")
    assert verify_password("hunter2hunter2", h)
    assert not verify_password("wrong", h)
    assert not verify_password("hunter2hunter2", "not-a-hash")


def test_access_token_roundtrip():
    token = create_access_token("user-id-123")
    payload = decode_token(token, expected_type=TokenType.ACCESS)
    assert payload.sub == "user-id-123"
    assert payload.type is TokenType.ACCESS


def test_refresh_token_rejected_as_access():
    token = create_refresh_token("user-id-123")
    with pytest.raises(InvalidTokenError):
        decode_token(token, expected_type=TokenType.ACCESS)


def test_tampered_token_rejected():
    token = create_access_token("user-id-123") + "x"
    with pytest.raises(InvalidTokenError):
        decode_token(token, expected_type=TokenType.ACCESS)
