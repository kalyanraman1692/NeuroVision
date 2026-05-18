from fastapi import APIRouter, Depends, Response, HTTPException
from backend.services.storage_service import storage_service
from backend.core.dependencies import get_current_user
from backend.models.user import User

router = APIRouter(prefix="/storage", tags=["storage"])

@router.get("/{filename}")
async def get_image(filename: str, current_user: User = Depends(get_current_user)):
    """
    Serve an encrypted image file by decrypting it in-memory.
    Only accessible by authenticated users.
    """
    try:
        decrypted_bytes = await storage_service.read_encrypted_file(filename)
    except Exception as e:
        raise HTTPException(status_code=404, detail="File not found or decryption failed")
    
    # Determine media type roughly
    media_type = "image/jpeg"
    if filename.endswith(".png.enc"):
        media_type = "image/png"
        
    return Response(content=decrypted_bytes, media_type=media_type)
