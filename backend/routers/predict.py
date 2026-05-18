import asyncio
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from sqlalchemy.ext.asyncio import AsyncSession
from backend.database import get_db
from backend.models.user import User
from backend.models.scan import MRIScan, PredictionEnum
from backend.schemas.scan import MRIScanResponse
from backend.core.dependencies import get_current_user
from backend.core.rate_limit import limiter
from backend.core.audit import log_audit
from backend.models.audit_log import AuditAction
from backend.services.storage_service import storage_service
from backend.services.ai_service import ai_service
from backend.config import settings
import uuid
import os
import pydicom
from PIL import Image
import io
import numpy as np
from twilio.rest import Client

router = APIRouter(prefix="/predict", tags=["predict"])

def process_dicom(file_bytes: bytes) -> bytes:
    """Extract image from DICOM file and return as JPEG bytes."""
    try:
        ds = pydicom.dcmread(io.BytesIO(file_bytes))
        if 'PixelData' not in ds:
            raise ValueError("No pixel data in DICOM file")
        
        # Get pixel array
        pixel_array = ds.pixel_array
        
        # Normalize to 0-255 if needed
        if pixel_array.dtype != np.uint8:
            pixel_array = ((pixel_array - pixel_array.min()) / (pixel_array.max() - pixel_array.min()) * 255).astype(np.uint8)
        
        # Convert to PIL Image
        if len(pixel_array.shape) == 2:
            # Grayscale
            img = Image.fromarray(pixel_array, mode='L')
        else:
            # RGB or other
            img = Image.fromarray(pixel_array)
        
        # Convert to RGB JPEG
        img = img.convert('RGB')
        output = io.BytesIO()
        img.save(output, format='JPEG')
        return output.getvalue()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid DICOM file: {str(e)}")


@router.post("", response_model=MRIScanResponse)
@limiter.limit("20/minute")  # raised from 10/minute — old limit caused scan queue to fail after scan 10
async def predict_mri(
    request: Request,
    file: UploadFile = File(...),
    patient_id: str | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ["image/jpeg", "image/png", "application/dicom"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Only JPEG, PNG, and DICOM are allowed.",
        )

    orig_url, orig_path = await storage_service.save_upload_file(file)

    # Decrypt for AI inference
    content = await storage_service.read_encrypted_file(os.path.basename(orig_path))
    
    # Process DICOM if needed
    if file.content_type == "application/dicom":
        content = process_dicom(content)

    loop = asyncio.get_event_loop()
    try:
        result = await loop.run_in_executor(None, ai_service.predict, content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI-assisted analysis failed: {str(e)}")

    heatmap_bytes = result["heatmap_bytes"]
    heatmap_url, _ = storage_service.save_sync(heatmap_bytes, ext=".jpg")

    parsed_patient_id = uuid.UUID(patient_id) if patient_id else None

    below_threshold = result["confidence"] < settings.CONFIDENCE_THRESHOLD

    db_scan = MRIScan(
        user_id=current_user.id,
        patient_id=parsed_patient_id,
        original_image_url=orig_url,
        heatmap_image_url=heatmap_url,
        prediction=PredictionEnum(result["prediction"]),
        confidence=result["confidence"],
        uncertainty=result.get("uncertainty"),
        probabilities=result["probabilities"],
        processing_time_ms=result["processing_time_ms"],
        model_version=result.get("model_version", settings.MODEL_VERSION),
        confidence_threshold_at_scan=settings.CONFIDENCE_THRESHOLD,
        below_threshold=below_threshold,
    )
    db.add(db_scan)
    await db.flush()

    await log_audit(
        db, AuditAction.UPLOAD_SCAN,
        user_id=current_user.id,
        resource_id=str(db_scan.id),
        ip_address=request.client.host if request.client else None,
        detail=f"prediction={result['prediction']} confidence={result['confidence']:.3f} below_threshold={below_threshold}",
    )
    await db.commit()
    await db.refresh(db_scan)

    # WhatsApp Notification via Twilio
    try:
        twilio_account_sid = os.environ.get("TWILIO_ACCOUNT_SID")
        twilio_auth_token = os.environ.get("TWILIO_AUTH_TOKEN")
        twilio_from = os.environ.get("TWILIO_FROM_NUMBER", "whatsapp:+14155238886")
        doctor_whatsapp = os.environ.get("DOCTOR_WHATSAPP", "whatsapp:+1234567890")
        
        warning = "⚠️ LOW CONFIDENCE - MANUAL REVIEW REQUIRED" if below_threshold else ""
        msg = f"NeuroVision Alert:\nScan processed for patient.\nPrediction: {result['prediction']}\nConfidence: {result['confidence']*100:.1f}%\n{warning}\nView details in app."
        
        if twilio_account_sid and twilio_auth_token:
            client = Client(twilio_account_sid, twilio_auth_token)
            message = client.messages.create(body=msg, from_=twilio_from, to=doctor_whatsapp)
            print(f"WhatsApp sent: {message.sid}")
        else:
            print(f"Twilio credentials missing. Mock WhatsApp sent to {doctor_whatsapp}:\n{msg}")
    except Exception as e:
        print(f"Twilio WhatsApp error: {e}")

    return db_scan

@router.get("/{scan_id}/explanation")
async def get_scan_explanation(
    scan_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from backend.core.llm import generate_llm_response
    from sqlalchemy.future import select
    
    # Get scan
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
        
    prompt = (
        f"You are a neurology assistant. A brain MRI scan was just analyzed by an AI model. "
        f"The model predicted '{scan.prediction.replace('_', ' ')}' with {scan.confidence * 100:.1f}% confidence. "
        f"The class probabilities were: {scan.probabilities}. "
        f"In 2-3 short sentences, explain to a doctor why a neural network might flag this region in a Grad-CAM heatmap "
        f"and what physical characteristics it typically looks for in this specific type of tumor. Keep it clinical but concise."
    )
    
    if scan.prediction == "no_tumor":
        prompt = (
            f"You are a neurology assistant. An MRI scan was analyzed and predicted as 'no tumor' with {scan.confidence * 100:.1f}% confidence. "
            f"In 1-2 short sentences, explain that the Grad-CAM heatmap likely highlights normal anatomical structures and no suspicious dense regions were found."
        )

    messages = [
        {"role": "system", "content": "You are a clinical AI assistant for neurologists. Provide concise, plain-English explanations of AI heatmap activations."},
        {"role": "user", "content": prompt}
    ]
    
    explanation = await generate_llm_response(messages)
    return {"explanation": explanation}

from pydantic import BaseModel

class ReviewRequest(BaseModel):
    doctor_feedback: str | None = None
    needs_second_opinion: bool = False
    notes: str | None = None
    prescription: str | None = None

@router.put("/{scan_id}/review")
async def update_scan_review(
    scan_id: uuid.UUID,
    review: ReviewRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from sqlalchemy.future import select
    from backend.models.doctor_review import DoctorReview, DoctorAssessment
    
    # Get scan
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
        
    scan.doctor_feedback = review.doctor_feedback
    scan.needs_second_opinion = review.needs_second_opinion
    scan.prescription = review.prescription
    
    if review.notes:
        doc_review = DoctorReview(
            scan_id=scan.id,
            doctor_id=current_user.id,
            assessment=DoctorAssessment.uncertain, # Defaulting for notes purpose
            confidence=0.0,
            notes=review.notes
        )
        db.add(doc_review)
        
    await db.commit()
    return {"status": "success", "message": "Review updated successfully"}

@router.get("/{scan_id}/recommendations")
async def get_scan_recommendations(
    scan_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from backend.core.llm import generate_llm_response
    from sqlalchemy.future import select
    
    # Get scan
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
        
    patient_info = "Anonymous Patient. Age: Unknown. History: Unknown."
    if scan.patient_id:
        from backend.models.patient import Patient
        p_res = await db.execute(select(Patient).where(Patient.id == scan.patient_id))
        patient = p_res.scalars().first()
        if patient:
            from datetime import date
            age = (date.today() - patient.date_of_birth).days // 365
            patient_info = f"Age: {age}, Gender: {patient.gender}, Medical History: {patient.medical_history or 'None'}"

    system_prompt = (
        "You are an AI medical assistant for neurologists. Provide clinical treatment recommendations for a brain tumor based on the following patient data. "
        "Include a strong clinical disclaimer at the beginning. "
        "Provide bullet points for typical next steps (e.g., biopsy, MRI follow-up, oncology referral, surgery). "
        "Keep it structured and concise."
    )
    
    prompt = (
        f"Patient Profile: {patient_info}\n"
        f"AI Prediction: {scan.prediction.replace('_', ' ')} (Confidence: {scan.confidence * 100:.1f}%)\n"
        "What are the typical treatment paths and next steps for this patient?"
    )
    
    if scan.prediction == "no_tumor":
        prompt = (
            f"Patient Profile: {patient_info}\n"
            f"AI Prediction: No tumor detected (Confidence: {scan.confidence * 100:.1f}%)\n"
            "What are the typical next steps or follow-ups for a clear scan?"
        )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": prompt}
    ]
    
    recommendations = await generate_llm_response(messages)
    return {"recommendations": recommendations}
