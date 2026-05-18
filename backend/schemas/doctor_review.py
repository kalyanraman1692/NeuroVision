from pydantic import BaseModel, ConfigDict
import uuid
from datetime import datetime
from typing import Optional


class DoctorReviewCreate(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    assessment: str  # glioma, meningioma, etc.
    confidence: float
    notes: Optional[str] = None


class DoctorReviewResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    id: uuid.UUID
    scan_id: uuid.UUID
    doctor_id: uuid.UUID
    assessment: str
    confidence: float
    notes: Optional[str]
    created_at: datetime