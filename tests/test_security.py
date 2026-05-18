"""Unit tests for auth helpers — no database required."""
from datetime import timedelta

from jose import jwt

from backend.config import settings
from backend.core.security import (
    create_access_token,
    create_refresh_token,
    get_password_hash,
    hash_token,
    verify_password,
)


def test_password_hash_roundtrip():
    hashed = get_password_hash("secure-password-123")
    assert verify_password("secure-password-123", hashed)
    assert not verify_password("wrong-password", hashed)


def test_access_token_contains_subject_and_type():
    token = create_access_token({"sub": "doctor@clinic.com"})
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    assert payload["sub"] == "doctor@clinic.com"
    assert payload["type"] == "access"
    assert "exp" in payload


def test_refresh_token_has_jti():
    token = create_refresh_token({"sub": "doctor@clinic.com"})
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    assert payload["type"] == "refresh"
    assert payload.get("jti")
    assert hash_token(token) != token


def test_access_token_custom_expiry():
    token = create_access_token(
        {"sub": "x@y.com"},
        expires_delta=timedelta(minutes=5),
    )
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    assert payload["sub"] == "x@y.com"
