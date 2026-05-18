from pydantic import BaseModel, ConfigDict, EmailStr
import uuid


class Token(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    access_token: str
    token_type: str = "bearer"
    refresh_token: str | None = None
    expires_in: int | None = None


class RefreshRequest(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    refresh_token: str


class TokenData(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    email: str | None = None
    user_id: str | None = None


class UserCreate(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    name: str
    email: EmailStr
    password: str
    role: str = "doctor"


class UserResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    id: uuid.UUID
    name: str
    email: EmailStr
    role: str
    clinic_id: uuid.UUID | None = None
    patient_id: uuid.UUID | None = None
    tfa_enabled: bool = False



class LoginRequest(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    username: str  # email
    password: str
    tfa_code: str | None = None
