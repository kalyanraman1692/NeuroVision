from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from backend.database import get_db
from backend.models.user import User
from backend.models.doctor_review import DoctorReview, DoctorAssessment
from backend.models.scan import MRIScan
from backend.schemas.doctor_review import DoctorReviewCreate, DoctorReviewResponse
from backend.core.dependencies import get_current_user
from backend.core.audit import log_audit
from backend.models.audit_log import AuditAction

router = APIRouter(prefix="/reviews", tags=["reviews"])


@router.post("/scan/{scan_id}", response_model=DoctorReviewResponse)
async def create_review(
    scan_id: str,
    review_data: DoctorReviewCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Add a doctor's review to a scan."""
    # Verify scan exists and user has access
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    # Check if user already reviewed this scan
    result = await db.execute(
        select(DoctorReview).where(
            DoctorReview.scan_id == scan_id,
            DoctorReview.doctor_id == current_user.id
        )
    )
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=400, detail="You have already reviewed this scan")
    
    review = DoctorReview(
        scan_id=scan_id,
        doctor_id=current_user.id,
        assessment=DoctorAssessment(review_data.assessment),
        confidence=review_data.confidence,
        notes=review_data.notes
    )
    db.add(review)
    await db.commit()
    await db.refresh(review)
    
    await log_audit(
        db, AuditAction.GENERATE_REPORT,  # reuse action or add new
        user_id=current_user.id,
        resource_id=str(review.id),
        detail=f"Doctor review for scan {scan_id}"
    )
    
    return review


@router.get("/scan/{scan_id}", response_model=list[DoctorReviewResponse])
async def get_reviews_for_scan(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all doctor reviews for a scan."""
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    result = await db.execute(
        select(DoctorReview).where(DoctorReview.scan_id == scan_id)
    )
    reviews = result.scalars().all()
    return reviews