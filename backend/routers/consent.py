from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from backend.database import get_db
from backend.models.user import User
from backend.models.patient import Patient
from backend.models.consent import PatientConsent
from backend.schemas.consent import PatientConsentCreate, PatientConsentResponse
from backend.core.dependencies import get_current_user
from backend.core.audit import log_audit
from backend.models.audit_log import AuditAction

router = APIRouter(prefix="/consent", tags=["consent"])


@router.post("/", response_model=PatientConsentResponse)
async def create_consent(
    consent_data: PatientConsentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Record patient consent for AI analysis (GDPR Article 9)."""
    # Verify patient exists and belongs to user's clinic
    result = await db.execute(select(Patient).where(Patient.id == consent_data.patient_id))
    patient = result.scalars().first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    if patient.clinic_id != current_user.clinic_id:
        raise HTTPException(status_code=403, detail="Not authorized to manage this patient")
    
    consent = PatientConsent(
        patient_id=consent_data.patient_id,
        user_id=current_user.id,
        consent_type=consent_data.consent_type,
        agreed=consent_data.agreed,
        version=1
    )
    db.add(consent)
    await db.commit()
    await db.refresh(consent)
    
    await log_audit(
        db, AuditAction.GENERATE_REPORT,  # reuse or create new action
        user_id=current_user.id,
        resource_id=str(consent.id),
        detail=f"Patient consent recorded: {consent_data.consent_type}"
    )
    
    return consent


@router.get("/patient/{patient_id}", response_model=list[PatientConsentResponse])
async def get_patient_consents(
    patient_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all consent records for a patient."""
    result = await db.execute(select(Patient).where(Patient.id == patient_id))
    patient = result.scalars().first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    if patient.clinic_id != current_user.clinic_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    result = await db.execute(
        select(PatientConsent).where(PatientConsent.patient_id == patient_id)
    )
    consents = result.scalars().all()
    return consents


@router.get("/patient/{patient_id}/{consent_type}")
async def check_consent(
    patient_id: str,
    consent_type: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Check if patient has given specific consent."""
    result = await db.execute(
        select(PatientConsent).where(
            PatientConsent.patient_id == patient_id,
            PatientConsent.consent_type == consent_type
        ).order_by(PatientConsent.created_at.desc())
    )
    consent = result.scalars().first()
    
    if not consent:
        return {"has_consent": False, "message": f"No {consent_type} consent found"}
    
    return {"has_consent": consent.agreed, "consent_date": consent.created_at.isoformat()}