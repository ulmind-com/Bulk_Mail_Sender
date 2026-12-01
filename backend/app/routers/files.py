import os
import shutil
import uuid
from typing import List
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.models import FileAttachment

router = APIRouter(prefix="/api/upload", tags=["Files"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("", response_model=List[FileAttachment])
async def upload_files(files: List[UploadFile] = File(...)):
    """Uploads one or more files directly from user computer."""
    uploaded_attachments = []
    
    for file in files:
        # Generate safe unique filename
        ext = os.path.splitext(file.filename)[1]
        unique_prefix = uuid.uuid4().hex[:8]
        safe_original = "".join(c for c in file.filename if c.isalnum() or c in "._- ")
        saved_filename = f"{unique_prefix}_{safe_original}"
        file_path = os.path.join(UPLOAD_DIR, saved_filename)
        
        # Save file to disk
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to save file {file.filename}: {e}")
        finally:
            await file.close()
            
        file_size = os.path.getsize(file_path)
        file_url = f"/uploads/{saved_filename}"
        
        uploaded_attachments.append(FileAttachment(
            filename=saved_filename,
            original_name=file.filename,
            file_size=file_size,
            file_url=file_url,
            content_type=file.content_type or "application/octet-stream",
            file_path=file_path
        ))
        
    return uploaded_attachments

@router.delete("/{filename}")
async def delete_uploaded_file(filename: str):
    file_path = os.path.join(UPLOAD_DIR, filename)
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
            return {"success": True, "message": "File deleted"}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Could not delete file: {e}")
    return {"success": False, "message": "File not found"}
