"""
Admin-only endpoints. Requires admin role.
"""
from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func
from typing import Optional
from datetime import datetime
from backend.database import get_db
from backend.models.user import User, UserRole
from backend.models.audit_log import AuditLog, AuditAction
from backend.core.dependencies import require_role
from backend.core.audit import log_audit
from pydantic import BaseModel
import uuid

router = APIRouter(prefix="/admin", tags=["admin"])


class AuditLogResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None
    action: str
    resource_id: str | None
    ip_address: str | None
    detail: str | None
    timestamp: datetime

    class Config:
        from_attributes = True


class PaginatedAuditLogs(BaseModel):
    items: list[AuditLogResponse]
    total: int
    page: int
    pages: int


@router.get("/audit-logs", response_model=PaginatedAuditLogs)
async def get_audit_logs(
    request: Request,
    page: int = 1,
    limit: int = 50,
    action: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.admin)),
):
    """
    Returns paginated audit logs. Accessible only to admin users.
    Optionally filter by action name (e.g. action=LOGIN).
    """
    query = select(AuditLog)
    if action:
        try:
            query = query.where(AuditLog.action == AuditAction(action))
        except ValueError:
            pass  # ignore invalid action filter

    total_result = await db.execute(select(func.count()).select_from(query.subquery()))
    total = total_result.scalar() or 0

    query = query.order_by(AuditLog.timestamp.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(query)
    items = result.scalars().all()

    pages = (total + limit - 1) // limit if limit else 0

    await log_audit(
        db, AuditAction.VIEW_AUDIT_LOGS,
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
    )
    await db.commit()

    return {"items": items, "total": total, "page": page, "pages": pages}
