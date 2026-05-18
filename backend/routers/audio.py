import os
import uuid
import edge_tts
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict
from backend.config import settings

router = APIRouter(prefix="/audio", tags=["Audio"])

class TTSRequest(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    text: str
    voice: str = "en-US-JennyNeural"

@router.post("/tts")
async def generate_tts(request: TTSRequest):
    try:
        output_filename = f"{uuid.uuid4()}.mp3"
        output_path = os.path.join(settings.STORAGE_PATH, output_filename)
        communicate = edge_tts.Communicate(request.text, request.voice)
        await communicate.save(output_path)
        return {"url": f"{settings.API_V1_STR}/audio/file/{output_filename}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/file/{filename}")
async def get_audio_file(filename: str):
    file_path = os.path.join(settings.STORAGE_PATH, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Audio file not found")
    return FileResponse(file_path, media_type="audio/mpeg")
