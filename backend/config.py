import os
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    PROJECT_NAME: str = "NeuroVision"
    API_V1_STR: str = "/api/v1"

    # --- Authentication ---
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # --- Encryption ---
    # Must be a valid Fernet key: base64url-encoded 32-byte key.
    # Generate with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
    FERNET_KEY: str
    # Optional: comma-separated list of older Fernet keys for rotation
    FERNET_KEY_ROTATION: str = ""

    # --- Database ---
    DATABASE_URL: str

    # --- AI Model ---
    MODEL_PATH: str = "./best_model.pth"
    MODEL_VERSION: str = "resnet18_v1.0.0"
    CONFIDENCE_THRESHOLD: float = 0.85

    # --- LLM AI Features ---
    GROQ_API_KEY: str = ""

    # --- Storage ---
    STORAGE_PATH: str = "./storage"
    MAX_FILE_SIZE_MB: int = 10

    # --- CORS ---
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # --- Runtime ---
    # development | production — controls auto table creation on startup
    ENVIRONMENT: str = "development"
    AUTO_CREATE_TABLES: bool = True

    # --- Clinic / Multi-tenancy ---
    DEFAULT_CLINIC_NAME: str = "Default Clinic"

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    class Config:
        env_file = "backend/.env"
        env_file_encoding = "utf-8"


settings = Settings()
