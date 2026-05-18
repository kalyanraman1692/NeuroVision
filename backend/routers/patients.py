from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_, func
from typing import List, Optional
import uuid, csv, io, os, re
from datetime import date, datetime

from backend.database import get_db
from backend.models.user import User, UserRole
from backend.models.patient import Patient, PatientStatus
from backend.models.clinical_note import ClinicalNote, NoteVisibility
from backend.models.patient_document import PatientDocument
from backend.models.appointment import Appointment, AppointmentType, AppointmentStatus
from backend.core.dependencies import get_current_user, require_role
from backend.core.audit import log_audit
from backend.models.audit_log import AuditAction
from pydantic import BaseModel

router = APIRouter(prefix="/patients", tags=["patients"])

# ── Pydantic Schemas ──────────────────────────────────────────────────────────

class PatientCreate(BaseModel):
    first_name: str
    last_name: str
    date_of_birth: date
    gender: str
    medical_history: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[List[str]] = None
    comorbidities: Optional[List[str]] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_relationship: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    referring_doctor_name: Optional[str] = None
    referring_doctor_contact: Optional[str] = None
    insurance_provider: Optional[str] = None
    insurance_policy_number: Optional[str] = None
    insurance_coverage_type: Optional[str] = None
    status: PatientStatus = PatientStatus.active
    next_scan_due: Optional[date] = None
    email: Optional[str] = None
    password: Optional[str] = None


class PatientUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    medical_history: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[List[str]] = None
    comorbidities: Optional[List[str]] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_relationship: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    referring_doctor_name: Optional[str] = None
    referring_doctor_contact: Optional[str] = None
    insurance_provider: Optional[str] = None
    insurance_policy_number: Optional[str] = None
    insurance_coverage_type: Optional[str] = None
    status: Optional[PatientStatus] = None
    next_scan_due: Optional[date] = None


class PatientResponse(BaseModel):
    id: uuid.UUID
    patient_number: Optional[str] = None
    first_name: str
    last_name: str
    date_of_birth: date
    gender: str
    medical_history: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[List[str]] = None
    comorbidities: Optional[List[str]] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_relationship: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    referring_doctor_name: Optional[str] = None
    referring_doctor_contact: Optional[str] = None
    insurance_provider: Optional[str] = None
    insurance_policy_number: Optional[str] = None
    insurance_coverage_type: Optional[str] = None
    status: PatientStatus = PatientStatus.active
    next_scan_due: Optional[date] = None
    photo_url: Optional[str] = None
    clinic_id: Optional[uuid.UUID] = None
    created_at: Optional[datetime] = None
    class Config:
        from_attributes = True


class NoteCreate(BaseModel):
    content: str
    is_pinned: bool = False
    visibility: NoteVisibility = NoteVisibility.internal


class NoteUpdate(BaseModel):
    content: Optional[str] = None
    is_pinned: Optional[bool] = None
    visibility: Optional[NoteVisibility] = None


class NoteResponse(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    author_id: uuid.UUID
    content: str
    is_pinned: bool
    visibility: NoteVisibility
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True


class AppointmentCreate(BaseModel):
    appointment_date: datetime
    appointment_type: AppointmentType
    notes: Optional[str] = None


class AppointmentResponse(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    doctor_id: uuid.UUID
    appointment_date: datetime
    appointment_type: AppointmentType
    notes: Optional[str] = None
    status: AppointmentStatus
    created_at: datetime
    class Config:
        from_attributes = True


class DocumentResponse(BaseModel):
    id: uuid.UUID
    patient_id: uuid.UUID
    file_name: str
    file_url: str
    file_size: int
    doc_type: str
    expiry_date: Optional[date] = None
    created_at: datetime
    class Config:
        from_attributes = True


class UploadResult(BaseModel):
    success_count: int
    error_count: int
    errors: List[str]


# ── Helper: generate NV patient number ───────────────────────────────────────

async def _generate_patient_number(db: AsyncSession) -> str:
    year = datetime.now().year
    result = await db.execute(
        select(func.count(Patient.id)).where(
            Patient.patient_number.ilike(f"NV-{year}-%")
        )
    )
    count = result.scalar() or 0
    return f"NV-{year}-{count + 1:05d}"


# ── CSV import ────────────────────────────────────────────────────────────────
# NOTE: This route MUST be defined before /{patient_id} wildcard routes,
# otherwise FastAPI will try to parse "upload-csv" as a UUID and return 422.

@router.post("/upload-csv", response_model=UploadResult)
async def upload_patients_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    if not (file.filename or "").endswith(".csv"):
        raise HTTPException(400, "File must be a CSV")
    content = await file.read()
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(400, "CSV must be UTF-8 encoded")

    reader = csv.DictReader(io.StringIO(text))
    success_count = error_count = 0
    errors: List[str] = []
    from backend.core.security import get_password_hash

    for row_num, row in enumerate(reader, start=2):
        try:
            first_name = row.get("first_name", "").strip()
            last_name = row.get("last_name", "").strip()
            dob_str = row.get("date_of_birth", "").strip()
            gender = row.get("gender", "").strip().lower()
            if not (first_name and last_name and dob_str and gender):
                errors.append(f"Row {row_num}: Missing required fields")
                error_count += 1
                continue
            dob = datetime.strptime(dob_str, "%Y-%m-%d").date()
            patient_number = await _generate_patient_number(db)
            patient = Patient(
                first_name=first_name, last_name=last_name, date_of_birth=dob,
                gender=gender, medical_history=row.get("medical_history") or None,
                clinic_id=current_user.clinic_id, patient_number=patient_number,
            )
            db.add(patient)
            await db.flush()
            email = row.get("email", "").strip()
            password = row.get("password", "").strip()
            if email and password:
                existing = await db.execute(select(User).where(User.email == email))
                if existing.scalars().first():
                    errors.append(f"Row {row_num}: Email {email} already exists")
                else:
                    db.add(User(
                        name=f"{first_name} {last_name}", email=email,
                        password_hash=get_password_hash(password),
                        clinic_id=current_user.clinic_id, patient_id=patient.id,
                        role=UserRole.patient,
                    ))
            success_count += 1
        except Exception as e:
            errors.append(f"Row {row_num}: {e}")
            error_count += 1

    await db.commit()
    return UploadResult(success_count=success_count, error_count=error_count, errors=errors)


# ── Patient CRUD ──────────────────────────────────────────────────────────────

@router.post("", response_model=PatientResponse)
async def create_patient(
    patient_in: PatientCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    patient_number = await _generate_patient_number(db)
    data = patient_in.model_dump(exclude={"email", "password"})
    patient = Patient(**data, clinic_id=current_user.clinic_id, patient_number=patient_number)
    db.add(patient)
    await db.flush()

    if patient_in.email and patient_in.password:
        from backend.core.security import get_password_hash
        result = await db.execute(select(User).where(User.email == patient_in.email))
        if result.scalars().first():
            raise HTTPException(400, "A user with this email already exists.")
        db.add(User(
            name=f"{patient.first_name} {patient.last_name}",
            email=patient_in.email,
            password_hash=get_password_hash(patient_in.password),
            clinic_id=current_user.clinic_id,
            patient_id=patient.id,
            role=UserRole.patient,
        ))

    await log_audit(db, AuditAction.CREATE_PATIENT, user_id=current_user.id,
                    resource_id=str(patient.id),
                    ip_address=request.client.host if request.client else None)
    await db.commit()
    await db.refresh(patient)
    return patient


@router.get("", response_model=List[PatientResponse])
async def list_patients(
    search: Optional[str] = None,
    status: Optional[PatientStatus] = None,
    blood_group: Optional[str] = None,
    gender: Optional[str] = None,
    sort: Optional[str] = "newest",
    page: int = 1,
    per_page: int = 25,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy import or_ as sql_or
    # Show patients that either belong to this clinic OR have no clinic assigned
    clinic_filter = sql_or(
        Patient.clinic_id == current_user.clinic_id,
        Patient.clinic_id.is_(None)
    ) if current_user.clinic_id else Patient.clinic_id.is_(None)

    query = select(Patient).where(clinic_filter)
    if search:
        query = query.where(or_(
            Patient.first_name.ilike(f"%{search}%"),
            Patient.last_name.ilike(f"%{search}%"),
            Patient.patient_number.ilike(f"%{search}%"),
        ))
    if status:
        query = query.where(Patient.status == status)
    if blood_group:
        query = query.where(Patient.blood_group == blood_group)
    if gender:
        query = query.where(Patient.gender == gender)

    if sort == "name":
        query = query.order_by(Patient.first_name)
    else:
        query = query.order_by(Patient.created_at.desc())

    query = query.offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/count")
async def count_patients(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from sqlalchemy import or_ as sql_or
    clinic_filter = sql_or(
        Patient.clinic_id == current_user.clinic_id,
        Patient.clinic_id.is_(None)
    ) if current_user.clinic_id else Patient.clinic_id.is_(None)

    result = await db.execute(
        select(func.count(Patient.id)).where(clinic_filter)
    )
    return {"total": result.scalar()}


@router.get("/{patient_id}", response_model=PatientResponse)
async def get_patient(
    patient_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.clinic_id == current_user.clinic_id)
    )
    patient = result.scalars().first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    await log_audit(db, AuditAction.VIEW_PATIENT, user_id=current_user.id,
                    resource_id=str(patient_id),
                    ip_address=request.client.host if request.client else None)
    await db.commit()
    return patient


@router.patch("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: uuid.UUID,
    updates: PatientUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.clinic_id == current_user.clinic_id)
    )
    patient = result.scalars().first()
    if not patient:
        raise HTTPException(404, "Patient not found")
    for field, value in updates.model_dump(exclude_none=True).items():
        setattr(patient, field, value)
    await db.commit()
    await db.refresh(patient)
    return patient


@router.post("/{patient_id}/photo")
async def upload_patient_photo(
    patient_id: uuid.UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.clinic_id == current_user.clinic_id)
    )
    patient = result.scalars().first()
    if not patient:
        raise HTTPException(404, "Patient not found")

    ext = os.path.splitext(file.filename or "photo.jpg")[1].lower()
    if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(400, "Only JPG/PNG/WEBP allowed")

    save_dir = os.path.join("uploads", "patient_photos")
    os.makedirs(save_dir, exist_ok=True)
    fname = f"{patient_id}{ext}"
    fpath = os.path.join(save_dir, fname)
    content = await file.read()
    with open(fpath, "wb") as f:
        f.write(content)

    patient.photo_url = f"/uploads/patient_photos/{fname}"
    await db.commit()
    return {"photo_url": patient.photo_url}


# ── Scans ─────────────────────────────────────────────────────────────────────

@router.get("/{patient_id}/scans")
async def get_patient_scans(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Patient).where(Patient.id == patient_id, Patient.clinic_id == current_user.clinic_id)
    )
    if not result.scalars().first():
        raise HTTPException(404, "Patient not found")
    from backend.models.scan import MRIScan
    scans = await db.execute(
        select(MRIScan).where(MRIScan.patient_id == patient_id).order_by(MRIScan.created_at.desc())
    )
    return scans.scalars().all()


# ── Clinical Notes ────────────────────────────────────────────────────────────

@router.get("/{patient_id}/notes", response_model=List[NoteResponse])
async def list_notes(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ClinicalNote)
        .where(ClinicalNote.patient_id == patient_id)
        .order_by(ClinicalNote.is_pinned.desc(), ClinicalNote.created_at.desc())
    )
    return result.scalars().all()


@router.post("/{patient_id}/notes", response_model=NoteResponse)
async def create_note(
    patient_id: uuid.UUID,
    note_in: NoteCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    note = ClinicalNote(
        patient_id=patient_id,
        author_id=current_user.id,
        **note_in.model_dump(),
    )
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return note


@router.patch("/{patient_id}/notes/{note_id}", response_model=NoteResponse)
async def update_note(
    patient_id: uuid.UUID,
    note_id: uuid.UUID,
    updates: NoteUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    result = await db.execute(
        select(ClinicalNote).where(ClinicalNote.id == note_id, ClinicalNote.patient_id == patient_id)
    )
    note = result.scalars().first()
    if not note:
        raise HTTPException(404, "Note not found")
    for field, value in updates.model_dump(exclude_none=True).items():
        setattr(note, field, value)
    await db.commit()
    await db.refresh(note)
    return note


@router.delete("/{patient_id}/notes/{note_id}")
async def delete_note(
    patient_id: uuid.UUID,
    note_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    result = await db.execute(
        select(ClinicalNote).where(ClinicalNote.id == note_id, ClinicalNote.patient_id == patient_id)
    )
    note = result.scalars().first()
    if not note:
        raise HTTPException(404, "Note not found")
    await db.delete(note)
    await db.commit()
    return {"ok": True}


# ── Appointments ──────────────────────────────────────────────────────────────

@router.get("/{patient_id}/appointments", response_model=List[AppointmentResponse])
async def list_appointments(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Appointment)
        .where(Appointment.patient_id == patient_id)
        .order_by(Appointment.appointment_date)
    )
    appts = result.scalars().all()
    # Explicitly map to response to avoid async lazy-loading of relationships
    return [
        AppointmentResponse(
            id=a.id,
            patient_id=a.patient_id,
            doctor_id=a.doctor_id,
            appointment_date=a.appointment_date,
            appointment_type=a.appointment_type,
            notes=a.notes,
            status=a.status,
            created_at=a.created_at,
        )
        for a in appts
    ]


@router.post("/{patient_id}/appointments", response_model=AppointmentResponse)
async def create_appointment(
    patient_id: uuid.UUID,
    appt_in: AppointmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    appt = Appointment(
        patient_id=patient_id,
        doctor_id=current_user.id,
        **appt_in.model_dump(),
    )
    db.add(appt)
    await db.flush()   # assigns appt.id without committing
    await db.commit()
    # Return manually to avoid async lazy-loading of relationships
    return AppointmentResponse(
        id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        appointment_date=appt.appointment_date,
        appointment_type=appt.appointment_type,
        notes=appt.notes,
        status=appt.status,
        created_at=appt.created_at,
    )


@router.patch("/{patient_id}/appointments/{appt_id}", response_model=AppointmentResponse)
async def update_appointment(
    patient_id: uuid.UUID,
    appt_id: uuid.UUID,
    status: AppointmentStatus,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    result = await db.execute(
        select(Appointment).where(Appointment.id == appt_id, Appointment.patient_id == patient_id)
    )
    appt = result.scalars().first()
    if not appt:
        raise HTTPException(404, "Appointment not found")
    appt.status = status
    await db.commit()
    # Return manually to avoid async lazy-loading of relationships
    return AppointmentResponse(
        id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        appointment_date=appt.appointment_date,
        appointment_type=appt.appointment_type,
        notes=appt.notes,
        status=appt.status,
        created_at=appt.created_at,
    )


# ── Documents ─────────────────────────────────────────────────────────────────

@router.get("/{patient_id}/documents", response_model=List[DocumentResponse])
async def list_documents(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(PatientDocument)
        .where(PatientDocument.patient_id == patient_id)
        .order_by(PatientDocument.created_at.desc())
    )
    return result.scalars().all()


@router.post("/{patient_id}/documents", response_model=DocumentResponse)
async def upload_document(
    patient_id: uuid.UUID,
    doc_type: str = "report",
    expiry_date: Optional[date] = None,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    save_dir = os.path.join("uploads", "patient_docs", str(patient_id))
    os.makedirs(save_dir, exist_ok=True)
    safe_name = re.sub(r"[^\w.\-]", "_", file.filename or "document")
    fpath = os.path.join(save_dir, safe_name)
    content = await file.read()
    with open(fpath, "wb") as f:
        f.write(content)

    doc = PatientDocument(
        patient_id=patient_id,
        uploaded_by=current_user.id,
        file_name=safe_name,
        file_url=f"/uploads/patient_docs/{patient_id}/{safe_name}",
        file_size=len(content),
        doc_type=doc_type,
        expiry_date=expiry_date,
    )
    db.add(doc)
    await db.commit()
    await db.refresh(doc)
    return doc


@router.delete("/{patient_id}/documents/{doc_id}")
async def delete_document(
    patient_id: uuid.UUID,
    doc_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin, UserRole.doctor)),
):
    result = await db.execute(
        select(PatientDocument).where(
            PatientDocument.id == doc_id, PatientDocument.patient_id == patient_id
        )
    )
    doc = result.scalars().first()
    if not doc:
        raise HTTPException(404, "Document not found")
    try:
        os.remove(doc.file_url.lstrip("/"))
    except Exception:
        pass
    await db.delete(doc)
    await db.commit()
    return {"ok": True}


# ── Per-patient analytics ─────────────────────────────────────────────────────

@router.get("/{patient_id}/analytics")
async def patient_analytics(
    patient_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from backend.models.scan import MRIScan
    from backend.models.report import Report

    scans_result = await db.execute(
        select(MRIScan).where(MRIScan.patient_id == patient_id).order_by(MRIScan.created_at)
    )
    scans = scans_result.scalars().all()

    reports_result = await db.execute(
        select(func.count(Report.id)).join(MRIScan).where(MRIScan.patient_id == patient_id)
    )
    report_count = reports_result.scalar() or 0

    if not scans:
        return {"total_scans": 0, "reports_generated": report_count}

    avg_conf = sum(s.confidence for s in scans) / len(scans)
    predictions = [s.prediction for s in scans]
    most_frequent = max(set(predictions), key=predictions.count)

    # Risk trend: compare last 3 confidence scores
    recent = scans[-3:]
    trend = "stable"
    if len(recent) >= 2:
        deltas = [recent[i].confidence - recent[i-1].confidence for i in range(1, len(recent))]
        avg_delta = sum(deltas) / len(deltas)
        if avg_delta > 0.03:
            trend = "worsening"
        elif avg_delta < -0.03:
            trend = "improving"

    return {
        "total_scans": len(scans),
        "first_scan_date": scans[0].created_at,
        "last_scan_date": scans[-1].created_at,
        "most_frequent_prediction": most_frequent,
        "avg_confidence": round(avg_conf * 100, 1),
        "reports_generated": report_count,
        "risk_trend": trend,
        "progression": [
            {"date": s.created_at.isoformat(), "confidence": round(s.confidence * 100, 1), "prediction": s.prediction}
            for s in scans
        ],
    }


# ── QR Code ───────────────────────────────────────────────────────────────────

@router.get("/{patient_id}/qrcode")
async def get_qrcode(
    patient_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        import qrcode
        import io as _io
        from fastapi.responses import StreamingResponse
    except ImportError:
        raise HTTPException(500, "qrcode library not installed. Run: pip install qrcode[pil]")

    base = str(request.base_url).rstrip("/")
    url = f"{base}/patients/{patient_id}"
    img = qrcode.make(url)
    buf = _io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png",
                             headers={"Content-Disposition": f"attachment; filename=patient_{patient_id}.png"})



