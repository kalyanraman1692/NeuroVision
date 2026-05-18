from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, or_
from backend.database import get_db
from backend.models.user import User
from backend.models.scan import MRIScan, PredictionEnum
from backend.models.patient import Patient
from backend.models.audit_log import AuditLog, AuditAction
from backend.core.dependencies import get_current_user
from backend.config import settings
from backend.schemas.dashboard import DashboardOverview, LowConfidenceAlert, ActivityItem, TrendDelta
from sqlalchemy import extract

router = APIRouter(prefix="/analytics", tags=["analytics"])


def _pct_change(current: int, previous: int) -> float | None:
    if previous == 0:
        return 100.0 if current > 0 else None
    return round(((current - previous) / previous) * 100, 1)


def _activity_label(action: AuditAction, detail: str | None) -> str:
    labels = {
        AuditAction.LOGIN: "signed in",
        AuditAction.LOGOUT: "signed out",
        AuditAction.SIGNUP: "created an account",
        AuditAction.UPLOAD_SCAN: "uploaded an MRI scan",
        AuditAction.VIEW_SCAN: "viewed a scan",
        AuditAction.DOWNLOAD_REPORT: "downloaded a PDF report",
        AuditAction.GENERATE_REPORT: "generated a report",
        AuditAction.CREATE_PATIENT: "added a new patient",
        AuditAction.VIEW_PATIENT: "opened a patient record",
    }
    base = labels.get(action, action.value.replace("_", " ").lower())
    return f"{base}{f' — {detail}' if detail else ''}"

@router.get("/summary")
async def get_analytics_summary(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    total_result = await db.execute(select(func.count()).select_from(MRIScan).where(MRIScan.user_id == current_user.id))
    total_scans = total_result.scalar() or 0
    
    no_tumor_result = await db.execute(
        select(func.count()).select_from(MRIScan)
        .where(MRIScan.user_id == current_user.id, MRIScan.prediction == PredictionEnum.no_tumor)
    )
    no_tumor_count = no_tumor_result.scalar() or 0
    tumor_detected_count = total_scans - no_tumor_count
    
    avg_conf_result = await db.execute(
        select(func.avg(MRIScan.confidence)).where(MRIScan.user_id == current_user.id)
    )
    avg_confidence = avg_conf_result.scalar() or 0.0
    
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    month_scans_result = await db.execute(
        select(func.count()).select_from(MRIScan)
        .where(MRIScan.user_id == current_user.id, MRIScan.created_at >= thirty_days_ago)
    )
    scans_this_month = month_scans_result.scalar() or 0
    
    distribution = {}
    for pred in [PredictionEnum.glioma, PredictionEnum.meningioma, PredictionEnum.pituitary, PredictionEnum.no_tumor]:
        res = await db.execute(
            select(func.count()).select_from(MRIScan)
            .where(MRIScan.user_id == current_user.id, MRIScan.prediction == pred)
        )
        distribution[pred.value] = res.scalar() or 0
        
    return {
        "total_scans": total_scans,
        "tumor_detected_count": tumor_detected_count,
        "no_tumor_count": no_tumor_count,
        "avg_confidence": avg_confidence,
        "scans_this_month": scans_this_month,
        "tumor_distribution": distribution
    }


@router.get("/overview", response_model=DashboardOverview)
async def get_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Live dashboard feed: pending reviews, low-confidence alerts, audit activity, MoM trends."""
    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)
    sixty_days_ago = now - timedelta(days=60)

    pending_result = await db.execute(
        select(func.count()).select_from(MRIScan).where(
            MRIScan.user_id == current_user.id,
            or_(MRIScan.below_threshold.is_(True), MRIScan.needs_second_opinion.is_(True)),
            MRIScan.doctor_feedback.is_(None),
        )
    )
    pending_review_count = pending_result.scalar() or 0

    alert_query = (
        select(MRIScan, Patient)
        .outerjoin(Patient, MRIScan.patient_id == Patient.id)
        .where(
            MRIScan.user_id == current_user.id,
            MRIScan.confidence < settings.CONFIDENCE_THRESHOLD,
            MRIScan.doctor_feedback.is_(None),
        )
        .order_by(MRIScan.created_at.desc())
        .limit(5)
    )
    alert_rows = (await db.execute(alert_query)).all()
    low_confidence_alerts = [
        LowConfidenceAlert(
            scan_id=scan.id,
            patient_name=(
                f"{patient.first_name} {patient.last_name}"
                if patient
                else "Unlinked scan"
            ),
            prediction=scan.prediction.value.replace("_", " ").title(),
            confidence=scan.confidence,
            created_at=scan.created_at,
        )
        for scan, patient in alert_rows
    ]

    activity_result = await db.execute(
        select(AuditLog)
        .where(AuditLog.user_id == current_user.id)
        .order_by(AuditLog.timestamp.desc())
        .limit(8)
    )
    recent_activity = [
        ActivityItem(
            id=log.id,
            action=_activity_label(log.action, log.detail),
            detail=log.resource_id,
            timestamp=log.timestamp,
        )
        for log in activity_result.scalars().all()
    ]

    async def _month_stats(since: datetime, until: datetime | None = None):
        filters = [MRIScan.user_id == current_user.id, MRIScan.created_at >= since]
        if until:
            filters.append(MRIScan.created_at < until)
        total = (
            await db.execute(select(func.count()).select_from(MRIScan).where(*filters))
        ).scalar() or 0
        tumors = (
            await db.execute(
                select(func.count()).select_from(MRIScan).where(
                    *filters, MRIScan.prediction != PredictionEnum.no_tumor
                )
            )
        ).scalar() or 0
        no_tumor = total - tumors
        avg_conf = (
            await db.execute(
                select(func.avg(MRIScan.confidence)).where(*filters)
            )
        ).scalar() or 0.0
        return total, tumors, no_tumor, float(avg_conf)

    cur_total, cur_tumors, cur_no_tumor, cur_avg = await _month_stats(thirty_days_ago)
    prev_total, prev_tumors, prev_no_tumor, prev_avg = await _month_stats(
        sixty_days_ago, thirty_days_ago
    )

    trends = TrendDelta(
        total_scans_pct=_pct_change(cur_total, prev_total),
        tumors_pct=_pct_change(cur_tumors, prev_tumors),
        no_tumor_pct=_pct_change(cur_no_tumor, prev_no_tumor),
        avg_confidence_pct=(
            round(((cur_avg - prev_avg) / prev_avg) * 100, 1) if prev_avg > 0 else None
        ),
    )

    return DashboardOverview(
        pending_review_count=pending_review_count,
        low_confidence_alerts=low_confidence_alerts,
        recent_activity=recent_activity,
        trends=trends,
    )


@router.get("/dashboard")
async def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Population-level insights for clinic."""
    # Get user's clinic
    result = await db.execute(select(User).where(User.id == current_user.id))
    user = result.scalars().first()
    clinic_id = user.clinic_id
    
    if not clinic_id:
        return {"error": "Clinic not found"}
    
    # Age group distribution (would need DOB in patient model)
    # For now, basic stats
    clinic_users = await db.execute(
        select(User).where(User.clinic_id == clinic_id)
    )
    doctors = clinic_users.scalars().all()
    doctor_ids = [d.id for d in doctors]
    
    # Scan volume by month (last 6 months)
    six_months_ago = datetime.now(timezone.utc) - timedelta(days=180)
    result = await db.execute(
        select(
            extract('year', MRIScan.created_at).label('year'),
            extract('month', MRIScan.created_at).label('month'),
            func.count().label('count')
        ).where(
            MRIScan.user_id.in_(doctor_ids),
            MRIScan.created_at >= six_months_ago
        ).group_by('year', 'month')
    )
    monthly_scans = result.fetchall()
    
    # Tumor distribution
    distribution = {}
    for pred in [PredictionEnum.glioma, PredictionEnum.meningioma, PredictionEnum.pituitary, PredictionEnum.no_tumor]:
        res = await db.execute(
            select(func.count()).select_from(MRIScan)
            .where(MRIScan.user_id.in_(doctor_ids), MRIScan.prediction == pred)
        )
        distribution[pred.value] = res.scalar() or 0
    
    # Average AI confidence
    avg_conf = await db.execute(
        select(func.avg(MRIScan.confidence)).where(MRIScan.user_id.in_(doctor_ids))
    )
    avg_confidence = avg_conf.scalar() or 0.0
    
    # Feedback stats (correct vs incorrect predictions)
    feedback_stats = {}
    for fb in ["correct", "incorrect", "uncertain"]:
        res = await db.execute(
            select(func.count()).select_from(MRIScan)
            .where(MRIScan.user_id.in_(doctor_ids), MRIScan.doctor_feedback == fb)
        )
        feedback_stats[fb] = res.scalar() or 0
    
    return {
        "clinic_id": str(clinic_id),
        "total_doctors": len(doctors),
        "tumor_distribution": distribution,
        "avg_ai_confidence": float(avg_confidence),
        "monthly_volume": [{"year": m[0], "month": m[1], "scans": m[2]} for m in monthly_scans],
        "doctor_feedback_stats": feedback_stats
    }

from fastapi.responses import StreamingResponse
import io
import csv

@router.get("/export")
async def export_analytics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Exports all clinic scans as a CSV."""
    result = await db.execute(select(User).where(User.id == current_user.id))
    user = result.scalars().first()
    
    clinic_users = await db.execute(select(User).where(User.clinic_id == user.clinic_id))
    doctor_ids = [d.id for d in clinic_users.scalars().all()]
    
    scans_res = await db.execute(
        select(MRIScan).where(MRIScan.user_id.in_(doctor_ids)).order_by(MRIScan.created_at.desc())
    )
    scans = scans_res.scalars().all()
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Scan ID", "Date", "Doctor ID", "Patient ID", 
        "Prediction", "Confidence", "Below Threshold", 
        "Needs Second Opinion", "Doctor Feedback"
    ])
    
    for scan in scans:
        writer.writerow([
            scan.id,
            scan.created_at.isoformat(),
            scan.user_id,
            scan.patient_id or "N/A",
            scan.prediction.value,
            f"{scan.confidence:.4f}",
            scan.below_threshold,
            scan.needs_second_opinion,
            scan.doctor_feedback or "N/A"
        ])
        
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=clinic_analytics_export.csv"}
    )

@router.get("/heatmap")
async def get_heatmap_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Regional tumor prevalence for the heatmap."""
    # Mocking coordinates for major cities in India to simulate regional data
    return {
        "data": [
            {"city": "Mumbai", "lat": 19.0760, "lng": 72.8777, "glioma": 45, "meningioma": 20, "pituitary": 10},
            {"city": "Delhi", "lat": 28.7041, "lng": 77.1025, "glioma": 60, "meningioma": 35, "pituitary": 15},
            {"city": "Bangalore", "lat": 12.9716, "lng": 77.5946, "glioma": 30, "meningioma": 15, "pituitary": 5},
            {"city": "Chennai", "lat": 13.0827, "lng": 80.2707, "glioma": 25, "meningioma": 10, "pituitary": 8},
            {"city": "Hyderabad", "lat": 17.3850, "lng": 78.4867, "glioma": 40, "meningioma": 25, "pituitary": 12},
            {"city": "Pune", "lat": 18.5204, "lng": 73.8567, "glioma": 22, "meningioma": 12, "pituitary": 6},
        ]
    }

