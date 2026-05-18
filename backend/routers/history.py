from typing import Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func
from backend.database import get_db
from backend.models.user import User
from backend.models.scan import MRIScan, PredictionEnum
from backend.models.patient import Patient
from backend.schemas.scan import MRIScanResponse, PaginatedScanResponse
from backend.core.dependencies import get_current_user

router = APIRouter(prefix="/history", tags=["history"])

@router.get("", response_model=PaginatedScanResponse)
async def get_history(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=500),
    prediction: Optional[PredictionEnum] = None,
    min_confidence: Optional[float] = None,
    max_confidence: Optional[float] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(MRIScan).where(MRIScan.user_id == current_user.id)
    
    if prediction:
        query = query.where(MRIScan.prediction == prediction)
    if min_confidence is not None:
        query = query.where(MRIScan.confidence >= min_confidence)
    if max_confidence is not None:
        query = query.where(MRIScan.confidence <= max_confidence)
        
    total_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(total_query)
    total = total_result.scalar()
    
    query = query.order_by(MRIScan.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(query)
    items = result.scalars().all()
    
    pages = (total + limit - 1) // limit if limit else 0
    
    return {
        "items": items,
        "total": total,
        "page": page,
        "pages": pages
    }

@router.get("/{scan_id}", response_model=MRIScanResponse)
async def get_scan(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id, MRIScan.user_id == current_user.id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan

@router.patch("/{scan_id}/feedback")
async def submit_feedback(
    scan_id: str,
    feedback: str,  # "correct", "incorrect", "uncertain"
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Submit doctor feedback on AI prediction."""
    if feedback not in ["correct", "incorrect", "uncertain"]:
        raise HTTPException(status_code=400, detail="Invalid feedback value")
    
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id, MRIScan.user_id == current_user.id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    scan.doctor_feedback = feedback
    await db.commit()
    
    return {"status": "feedback recorded"}


@router.get("/patient/{patient_id}/timeline")
async def get_patient_timeline(
    patient_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get longitudinal scan history for a patient."""
    # Verify patient belongs to user
    result = await db.execute(select(Patient).where(Patient.id == patient_id, Patient.user_id == current_user.id))
    patient = result.scalars().first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    # Get all scans for this patient
    result = await db.execute(
        select(MRIScan).where(MRIScan.patient_id == patient_id).order_by(MRIScan.created_at.asc())
    )
    scans = result.scalars().all()
    
    # Format for timeline
    timeline = []
    for scan in scans:
        timeline.append({
            "date": scan.created_at.isoformat(),
            "prediction": scan.prediction.value,
            "confidence": scan.confidence,
            "uncertainty": scan.uncertainty,
            "model_version": scan.model_version,
            "scan_id": str(scan.id)
        })
    
    return {
        "patient_id": patient_id,
        "patient_name": patient.name,
        "timeline": timeline
    }
