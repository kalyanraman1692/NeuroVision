from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime
import uuid


class PatientConsentCreate(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    patient_id: uuid.UUID
    consent_type: str  # "ai_analysis", "data_storage", "research"
    agreed: bool


class PatientConsentResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    id: uuid.UUID
    patient_id: uuid.UUID
    user_id: uuid.UUID
    consent_type: str
    agreed: bool
    version: int
    created_at: datetime