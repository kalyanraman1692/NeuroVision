from pydantic import BaseModel, ConfigDict
import uuid
from datetime import datetime


class MRIScanResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    patient_id: uuid.UUID | None = None
    original_image_url: str
    heatmap_image_url: str
    prediction: str
    confidence: float
    uncertainty: float | None = None
    probabilities: dict
    processing_time_ms: int
    model_version: str
    confidence_threshold_at_scan: float
    below_threshold: bool
    doctor_feedback: str | None = None
    created_at: datetime



class PaginatedScanResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    items: list[MRIScanResponse]
    total: int
    page: int
    pages: int
