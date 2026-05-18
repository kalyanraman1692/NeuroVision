from pydantic import BaseModel, ConfigDict
from datetime import datetime
import uuid

class ScanSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    prediction: str
    patient_id: uuid.UUID | None

class ReportResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    id: uuid.UUID
    scan_id: uuid.UUID
    pdf_url: str
    report_number: str
    created_at: datetime
    scan: ScanSummary | None = None


class PaginatedReportResponse(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True, from_attributes=True)
    items: list[ReportResponse]
    total: int
    page: int
    pages: int
