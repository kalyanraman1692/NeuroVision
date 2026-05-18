from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from fastapi.security import OAuth2PasswordRequestForm
from backend.database import get_db
from backend.models.user import User
from backend.models.clinic import Clinic
from backend.schemas.auth import UserCreate, UserResponse, Token, RefreshRequest, LoginRequest
from backend.core.security import (
    get_password_hash, verify_password,
    create_access_token, create_refresh_token, hash_token
)
from backend.config import settings
from backend.core.dependencies import get_current_user
from backend.core.audit import log_audit
from backend.models.audit_log import AuditAction
from jose import jwt, JWTError
import pyotp
import qrcode
import io
import base64

router = APIRouter(prefix="/auth", tags=["auth"])


async def _get_or_create_default_clinic(db: AsyncSession) -> Clinic:
    """Returns the default clinic, creating it on first run."""
    result = await db.execute(select(Clinic).limit(1))
    clinic = result.scalars().first()
    if not clinic:
        clinic = Clinic(name=settings.DEFAULT_CLINIC_NAME)
        db.add(clinic)
        await db.flush()
    return clinic


@router.post("/signup", response_model=Token)
async def signup(user_in: UserCreate, request: Request, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == user_in.email))
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="A user with this email already exists.")

    clinic = await _get_or_create_default_clinic(db)

    access_token = create_access_token(data={"sub": user_in.email})
    refresh_token = create_refresh_token(data={"sub": user_in.email})
    rt_hash = hash_token(refresh_token)

    from backend.models.user import UserRole
    
    role = UserRole.doctor
    patient_id = None
    
    if user_in.role == "patient":
        role = UserRole.patient
        from backend.models.patient import Patient
        from datetime import date
        parts = user_in.name.split(" ")
        patient_record = Patient(
            first_name=parts[0],
            last_name=" ".join(parts[1:]) if len(parts) > 1 else "Unknown",
            date_of_birth=date(1900, 1, 1),
            gender="unknown",
            clinic_id=clinic.id
        )
        db.add(patient_record)
        await db.flush()
        patient_id = patient_record.id

    user = User(
        name=user_in.name,
        email=user_in.email,
        password_hash=get_password_hash(user_in.password),
        clinic_id=clinic.id,
        refresh_token_hash=rt_hash,
        role=role,
        patient_id=patient_id
    )
    db.add(user)
    await db.flush()

    await log_audit(
        db, AuditAction.SIGNUP,
        user_id=user.id,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    await db.commit()

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "refresh_token": refresh_token,
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


@router.post("/login", response_model=Token)
async def login(
    request: Request,
    login_data: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.email == login_data.username))
    user = result.scalars().first()
    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Check 2FA if enabled
    if user.tfa_enabled:
        if not login_data.tfa_code:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="2FA code required",
                headers={"WWW-Authenticate": "Bearer"},
            )
        totp = pyotp.TOTP(user.tfa_secret)
        if not totp.verify(login_data.tfa_code):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid 2FA code",
                headers={"WWW-Authenticate": "Bearer"},
            )

    access_token = create_access_token(data={"sub": user.email})
    refresh_token = create_refresh_token(data={"sub": user.email})
    user.refresh_token_hash = hash_token(refresh_token)

    await log_audit(
        db, AuditAction.LOGIN,
        user_id=user.id,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    await db.commit()

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "refresh_token": refresh_token,
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


@router.post("/refresh", response_model=Token)
async def refresh_token_endpoint(
    body: RefreshRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Exchange a valid refresh token for a new access token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    try:
        payload = jwt.decode(body.refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "refresh":
            raise credentials_exception
        email: str | None = payload.get("sub")
        if not email:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalars().first()
    if not user:
        raise credentials_exception

    # Verify token hash matches what's stored (revocation check)
    if user.refresh_token_hash != hash_token(body.refresh_token):
        raise credentials_exception

    new_access_token = create_access_token(data={"sub": user.email})
    new_refresh_token = create_refresh_token(data={"sub": user.email})
    user.refresh_token_hash = hash_token(new_refresh_token)
    await db.commit()

    return {
        "access_token": new_access_token,
        "token_type": "bearer",
        "refresh_token": new_refresh_token,
        "expires_in": settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    }


@router.post("/logout", status_code=204)
async def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Revoke the current user's refresh token."""
    current_user.refresh_token_hash = None
    await log_audit(
        db, AuditAction.LOGOUT,
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
    )
    await db.commit()


@router.get("/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user


from pydantic import BaseModel

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@router.post("/change-password")
async def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Change the authenticated user's password after verifying the current one."""
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters.")
    current_user.password_hash = get_password_hash(payload.new_password)
    await log_audit(
        db, AuditAction.LOGOUT,  # reusing closest action; audit trail still recorded
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
        detail="Password changed by user",
    )
    await db.commit()
    return {"message": "Password changed successfully."}


@router.post("/tfa/enable")
async def enable_tfa(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate TOTP secret and QR code for enabling 2FA."""
    if current_user.tfa_enabled:
        raise HTTPException(status_code=400, detail="2FA is already enabled")
    
    # Generate secret
    secret = pyotp.random_base32()
    current_user.tfa_secret = secret
    await db.commit()
    
    # Generate QR code
    totp = pyotp.TOTP(secret)
    provisioning_uri = totp.provisioning_uri(name=current_user.email, issuer_name="NeuroVision")
    
    qr = qrcode.QRCode(version=1, box_size=10, border=5)
    qr.add_data(provisioning_uri)
    qr.make(fit=True)
    img = qr.make_image(fill='black', back_color='white')
    
    # Convert to base64
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    qr_code_base64 = base64.b64encode(buffer.getvalue()).decode()
    
    return {
        "secret": secret,
        "qr_code": f"data:image/png;base64,{qr_code_base64}",
        "message": "Scan the QR code with your authenticator app and use /auth/tfa/verify to complete setup"
    }


@router.post("/tfa/verify")
async def verify_tfa(
    code: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Verify TOTP code and enable 2FA."""
    if not current_user.tfa_secret:
        raise HTTPException(status_code=400, detail="2FA setup not started")
    
    totp = pyotp.TOTP(current_user.tfa_secret)
    if not totp.verify(code):
        raise HTTPException(status_code=400, detail="Invalid TOTP code")
    
    current_user.tfa_enabled = True
    await db.commit()
    
    await log_audit(
        db, AuditAction.TFA_ENABLED,
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
    )
    
    return {"message": "2FA enabled successfully"}


@router.post("/tfa/disable")
async def disable_tfa(
    code: str,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Disable 2FA after verifying current code."""
    if not current_user.tfa_enabled:
        raise HTTPException(status_code=400, detail="2FA is not enabled")
    
    totp = pyotp.TOTP(current_user.tfa_secret)
    if not totp.verify(code):
        raise HTTPException(status_code=400, detail="Invalid TOTP code")
    
    current_user.tfa_enabled = False
    current_user.tfa_secret = None
    await db.commit()
    
    await log_audit(
        db, AuditAction.TFA_DISABLED,
        user_id=current_user.id,
        ip_address=request.client.host if request.client else None,
    )
    
    return {"message": "2FA disabled successfully"}
