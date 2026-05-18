import os
import uuid
import aiofiles
from fastapi import UploadFile, HTTPException
from backend.config import settings
from backend.core.encryption import encrypt_data, decrypt_data

class StorageService:
    def __init__(self):
        self.storage_path = settings.STORAGE_PATH
        if not os.path.exists(self.storage_path):
            os.makedirs(self.storage_path, exist_ok=True)
            
    async def save_upload_file(self, file: UploadFile) -> tuple[str, str]:
        # returns (relative_url, absolute_path)
        ext = os.path.splitext(file.filename)[1]
        if not ext:
            ext = ".jpg"
        filename = f"{uuid.uuid4()}{ext}.enc"
        filepath = os.path.join(self.storage_path, filename)
        
        content = await file.read()
        encrypted_content = encrypt_data(content)
        
        async with aiofiles.open(filepath, 'wb') as out_file:
            await out_file.write(encrypted_content)
            
        # Returning path info.
        return f"/api/v1/storage/{filename}", filepath

    def save_sync(self, image_bytes: bytes, ext: str = ".jpg") -> tuple[str, str]:
        filename = f"{uuid.uuid4()}{ext}.enc"
        filepath = os.path.join(self.storage_path, filename)
        encrypted_content = encrypt_data(image_bytes)
        
        with open(filepath, 'wb') as f:
            f.write(encrypted_content)
            
        return f"/api/v1/storage/{filename}", filepath
        
    async def read_encrypted_file(self, filename: str) -> bytes:
        filepath = os.path.join(self.storage_path, filename)
        if not os.path.exists(filepath):
            raise HTTPException(status_code=404, detail="File not found")
            
        async with aiofiles.open(filepath, 'rb') as f:
            encrypted_content = await f.read()
            
        return decrypt_data(encrypted_content)
        
storage_service = StorageService()
