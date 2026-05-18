from pydantic import BaseModel, ConfigDict
import uuid
from datetime import datetime


class LowConfidenceAlert(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    scan_id: uuid.UUID
    patient_name: str
    prediction: str
    confidence: float
    created_at: datetime


class ActivityItem(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: uuid.UUID
    action: str
    detail: str | None
    timestamp: datetime


class TrendDelta(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    total_scans_pct: float | None
    tumors_pct: float | None
    no_tumor_pct: float | None
    avg_confidence_pct: float | None


class DashboardOverview(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    pending_review_count: int
    low_confidence_alerts: list[LowConfidenceAlert]
    recent_activity: list[ActivityItem]
    trends: TrendDelta
