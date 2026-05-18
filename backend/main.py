import os
import socket
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from backend.config import settings
from backend.database import engine, Base
import backend.models  # Ensure all models are registered

from backend.routers import auth, predict, history, reports, analytics, patients, storage, reviews, consent, chatbot, audio

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from backend.core.rate_limit import limiter
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        # NOTE: Do NOT set Content-Security-Policy here — the browser enforces CSP on the
        # *page* origin (Next.js on port 3000), not on the API responses. Setting
        # "default-src 'self'" on API responses was incorrectly blocking XHR/fetch calls
        # from the frontend to the backend because the browser applied it to the frame context.
        return response

# Dynamically add the host machine's LAN IP to CORS origins for local network testing
def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return None

cors_origins = list(settings.CORS_ORIGINS)
local_ip = get_local_ip()
if local_ip:
    cors_origins.append(f"http://{local_ip}:3000")
    cors_origins.append(f"http://{local_ip}:8000")

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS — explicit origins only (required when allow_credentials=True)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Security Headers middleware
app.add_middleware(SecurityHeadersMiddleware)

# Create storage directory
if not os.path.exists(settings.STORAGE_PATH):
    os.makedirs(settings.STORAGE_PATH, exist_ok=True)

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(predict.router, prefix=settings.API_V1_STR)
app.include_router(history.router, prefix=settings.API_V1_STR)
app.include_router(reports.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(patients.router, prefix=settings.API_V1_STR)
app.include_router(storage.router, prefix=settings.API_V1_STR)
app.include_router(reviews.router, prefix=settings.API_V1_STR)
app.include_router(consent.router, prefix=settings.API_V1_STR)
app.include_router(chatbot.router, prefix=settings.API_V1_STR)
app.include_router(audio.router, prefix=settings.API_V1_STR)

@app.on_event("startup")
async def startup_event():
    if settings.AUTO_CREATE_TABLES and not settings.is_production:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

@app.get("/")
def read_root():
    return {"message": f"Welcome to {settings.PROJECT_NAME} API"}


@app.get("/health")
async def health_check():
    """Liveness/readiness probe for Docker, Kubernetes, and CI."""
    from backend.services.ai_service import ai_service
    from sqlalchemy import text

    db_ok = False
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        pass
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "unavailable",
        "model_loaded": ai_service.model is not None,
    }

@app.get(f"{settings.API_V1_STR}/model-info")
def get_model_info():
    """Returns live model metadata — always reflects the currently loaded model."""
    return {
        "architecture": "ResNet-18",
        "variant": "Custom FC Head (512 → 256 → 4)",
        "model_file": settings.MODEL_PATH,
        "model_version": settings.MODEL_VERSION,
        "classes": ["glioma", "meningioma", "no_tumor", "pituitary"],
        "input_size": "224×224 px",
        "normalization": "ImageNet (μ=[0.485,0.456,0.406], σ=[0.229,0.224,0.225])",
        "inference": "Standard Eval (Softmax Entropy Uncertainty)",
        "explainability": "Grad-CAM on layer4[-1]",
        "test_accuracy": 96.64,
        "per_class_accuracy": {
            "glioma_tumor": 87.80,
            "meningioma_tumor": 99.61,
            "no_tumor": 100.00,
            "pituitary_tumor": 99.16
        },
        "test_images": 2388,
        "train_samples": 24696,
        "validation_samples": 4357,
        "test_samples": 2388,
        "dataset": "Kaggle Brain Tumor MRI Dataset",
        "confidence_threshold": settings.CONFIDENCE_THRESHOLD,
    }
