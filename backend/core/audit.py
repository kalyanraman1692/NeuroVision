"""
Audit logging helper.
Call log_audit() from any router to write a compliance event.
"""
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from backend.models.audit_log import AuditLog, AuditAction


async def log_audit(
    db: AsyncSession,
    action: AuditAction,
    user_id: uuid.UUID | None = None,
    resource_id: str | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    detail: str | None = None,
) -> None:
    entry = AuditLog(
        user_id=user_id,
        action=action,
        resource_id=resource_id,
        ip_address=ip_address,
        user_agent=user_agent,
        detail=detail,
    )
    db.add(entry)
    # We use flush (not commit) so the caller can commit in one transaction
    await db.flush()
