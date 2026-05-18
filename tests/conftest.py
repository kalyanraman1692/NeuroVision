"""Shared pytest fixtures and test environment defaults."""
import os

import pytest
from cryptography.fernet import Fernet
from httpx import ASGITransport, AsyncClient

# Set required env vars before any backend imports
os.environ.setdefault("SECRET_KEY", "test_secret_key_minimum_32_characters_long")
os.environ.setdefault("FERNET_KEY", Fernet.generate_key().decode())
os.environ.setdefault(
    "DATABASE_URL",
    os.environ.get(
        "TEST_DATABASE_URL",
        "postgresql+asyncpg://postgres:postgres@localhost:5432/neurovision_test",
    ),
)
os.environ.setdefault("ENVIRONMENT", "development")
os.environ.setdefault("AUTO_CREATE_TABLES", "false")
os.environ.setdefault("CORS_ORIGINS", '["http://localhost:3000"]')


@pytest.fixture
async def client():
    from backend.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
