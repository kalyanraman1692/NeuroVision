import hashlib
from cryptography.fernet import Fernet, MultiFernet
from backend.config import settings


def _build_fernet() -> MultiFernet:
    """
    Build a MultiFernet instance supporting key rotation.
    The primary key (FERNET_KEY) is tried first.
    Legacy keys in FERNET_KEY_ROTATION are tried on decrypt failure.
    """
    primary = Fernet(settings.FERNET_KEY.encode())
    rotation_keys = []
    if settings.FERNET_KEY_ROTATION:
        for k in settings.FERNET_KEY_ROTATION.split(","):
            k = k.strip()
            if k:
                rotation_keys.append(Fernet(k.encode()))
    return MultiFernet([primary, *rotation_keys])


# Module-level singleton — re-created if keys change at import time.
_fernet = _build_fernet()


def encrypt_data(data: bytes) -> bytes:
    """Encrypt bytes using the primary Fernet key."""
    return _fernet.encrypt(data)


def decrypt_data(data: bytes) -> bytes:
    """
    Decrypt bytes, automatically trying rotation keys if the primary fails.
    Raises cryptography.fernet.InvalidToken on complete failure.
    """
    return _fernet.decrypt(data)


def hash_token(token: str) -> str:
    """Return a SHA-256 hex digest of a token for secure DB storage."""
    return hashlib.sha256(token.encode()).hexdigest()
