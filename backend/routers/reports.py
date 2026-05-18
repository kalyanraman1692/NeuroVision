from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func
from backend.database import get_db
from backend.models.user import User
from backend.models.scan import MRIScan
from backend.models.report import Report
from backend.schemas.report import ReportResponse, PaginatedReportResponse
from backend.core.dependencies import get_current_user
from backend.services.pdf_service import pdf_service
from backend.services.storage_service import storage_service
import os

router = APIRouter(prefix="/reports", tags=["reports"])

@router.post("/{scan_id}", response_model=ReportResponse)
async def generate_report(
    scan_id: str,
    patient_name: str = "Anonymous Patient",
    patient_id: str = "N/A",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    from sqlalchemy import or_
    from backend.models.patient import Patient
    from backend.models.user import UserRole
    
    if current_user.role in [UserRole.admin, UserRole.doctor]:
        condition = or_(MRIScan.user_id == current_user.id, MRIScan.patient.has(Patient.clinic_id == current_user.clinic_id))
    else:
        condition = (MRIScan.patient_id == current_user.patient_id)
        
    result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id, condition))
    scan = result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
        
    patient_name_to_use = "Anonymous Patient"
    patient_id_to_use = "N/A"
    
    if scan.patient_id:
        from backend.models.patient import Patient
        p_res = await db.execute(select(Patient).where(Patient.id == scan.patient_id))
        patient = p_res.scalars().first()
        if patient:
            patient_name_to_use = f"{patient.first_name} {patient.last_name}"
            patient_id_to_use = str(patient.id)
            
    from backend.core.llm import generate_llm_response
    
    # 1. Fetch Heatmap Explanation
    explanation_prompt = (
        f"You are a neurology assistant. A brain MRI scan was just analyzed by an AI model. "
        f"The model predicted '{scan.prediction.replace('_', ' ')}' with {scan.confidence * 100:.1f}% confidence. "
        f"The class probabilities were: {scan.probabilities}. "
        f"In 2-3 short sentences, explain to a doctor why a neural network might flag this region in a Grad-CAM heatmap "
        f"and what physical characteristics it typically looks for in this specific type of tumor. Keep it clinical but concise."
    )
    if scan.prediction == "no_tumor":
        explanation_prompt = (
            f"You are a neurology assistant. An MRI scan was analyzed and predicted as 'no tumor' with {scan.confidence * 100:.1f}% confidence. "
            f"In 1-2 short sentences, explain that the Grad-CAM heatmap likely highlights normal anatomical structures and no suspicious dense regions were found."
        )
    explanation = await generate_llm_response([
        {"role": "system", "content": "You are a clinical AI assistant for neurologists. Provide concise, plain-English explanations of AI heatmap activations."},
        {"role": "user", "content": explanation_prompt}
    ])
    
    # 2. Fetch Treatment Recommendations
    patient_info_str = "Anonymous Patient. Age: Unknown. History: Unknown."
    if scan.patient_id and patient:
        from datetime import date
        age = (date.today() - patient.date_of_birth).days // 365
        patient_info_str = f"Age: {age}, Gender: {patient.gender}, Medical History: {patient.medical_history or 'None'}"
        
    rec_prompt = (
        f"Patient Profile: {patient_info_str}\n"
        f"AI Prediction: {scan.prediction.replace('_', ' ')} (Confidence: {scan.confidence * 100:.1f}%)\n"
        "What are the typical treatment paths and next steps for this patient?"
    )
    if scan.prediction == "no_tumor":
        rec_prompt = (
            f"Patient Profile: {patient_info_str}\n"
            f"AI Prediction: No tumor detected (Confidence: {scan.confidence * 100:.1f}%)\n"
            "What are the typical next steps or follow-ups for a clear scan?"
        )
    
    recommendations = await generate_llm_response([
        {"role": "system", "content": "You are an AI medical assistant for neurologists. Provide clinical treatment recommendations for a brain tumor. Include a strong clinical disclaimer at the beginning. Provide bullet points for typical next steps. Keep it structured and concise."},
        {"role": "user", "content": rec_prompt}
    ])
        
    pdf_url, report_number = pdf_service.generate_report(
        scan=scan, 
        patient_name=patient_name_to_use, 
        patient_id=patient_id_to_use,
        explanation=explanation,
        recommendations=recommendations
    )
    
    report = Report(
        scan_id=scan.id,
        pdf_url=pdf_url,
        report_number=report_number
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)
    
    # Eagerly assign to prevent MissingGreenletError during Pydantic serialization
    report.scan = scan
    
    return report

@router.get("", response_model=PaginatedReportResponse)
async def get_reports(
    page: int = 1,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    from sqlalchemy import or_
    from backend.models.patient import Patient
    from backend.models.user import UserRole

    if current_user.role in [UserRole.admin, UserRole.doctor]:
        condition = or_(MRIScan.user_id == current_user.id, MRIScan.patient.has(Patient.clinic_id == current_user.clinic_id))
    else:
        condition = (MRIScan.patient_id == current_user.patient_id)
        
    from sqlalchemy.orm import joinedload
    query = select(Report).join(MRIScan).where(condition).options(joinedload(Report.scan))
    
    total_query = select(func.count()).select_from(query.subquery())
    total_result = await db.execute(total_query)
    total = total_result.scalar()
    
    query = query.order_by(Report.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(query)
    items = result.scalars().all()
    
    pages = (total + limit - 1) // limit if limit else 0
    
    return {
        "items": items,
        "total": total,
        "page": page,
        "pages": pages
    }

@router.get("/{report_id}/download")
async def download_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    from sqlalchemy import or_
    from backend.models.patient import Patient
    from backend.models.user import UserRole

    if current_user.role in [UserRole.admin, UserRole.doctor]:
        condition = or_(MRIScan.user_id == current_user.id, MRIScan.patient.has(Patient.clinic_id == current_user.clinic_id))
    else:
        condition = (MRIScan.patient_id == current_user.patient_id)
        
    result = await db.execute(select(Report).join(MRIScan).where(Report.id == report_id, condition))
    report = result.scalars().first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
        
    filename = os.path.basename(report.pdf_url)
    filepath = os.path.join(storage_service.storage_path, filename)
    
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="PDF file not found on server")
        
    return FileResponse(filepath, media_type="application/pdf", filename=filename)

from pydantic import BaseModel

class QA_Request(BaseModel):
    question: str

@router.post("/{scan_id}/qa")
async def report_qa(
    scan_id: str,
    qa_req: QA_Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    from backend.core.llm import generate_llm_response
    
    scan_result = await db.execute(select(MRIScan).where(MRIScan.id == scan_id))
    scan = scan_result.scalars().first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    patient_info = "Anonymous Patient"
    if scan.patient_id:
        from backend.models.patient import Patient
        p_res = await db.execute(select(Patient).where(Patient.id == scan.patient_id))
        patient = p_res.scalars().first()
        if patient:
            patient_info = f"Name: {patient.first_name} {patient.last_name}, DOB: {patient.date_of_birth}, Gender: {patient.gender}, History: {patient.medical_history}"

    system_prompt = (
        "You are an AI medical assistant specializing in Neurology. You are helping a doctor answer questions about a specific patient's MRI Report. "
        "Here is the context of the report:\n"
        f"Patient Info: {patient_info}\n"
        f"AI Prediction: {scan.prediction.replace('_', ' ')} (Confidence: {scan.confidence * 100:.1f}%)\n"
        f"Probabilities: {scan.probabilities}\n"
        "Use this context to directly answer the doctor's follow-up questions about this report."
    )
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": qa_req.question}
    ]
    
    answer = await generate_llm_response(messages)
    return {"answer": answer}
