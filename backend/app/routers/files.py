import os
import shutil
import uuid
from typing import List
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.models import FileAttachment
from app.services.bg_remover import remove_background_auto

router = APIRouter(prefix="/api/upload", tags=["Files"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
CUSTOM_ACCENT_DIR = os.path.join(UPLOAD_DIR, "custom_accents")
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(CUSTOM_ACCENT_DIR, exist_ok=True)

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


@router.post("/accent")
async def upload_custom_accent(file: UploadFile = File(...)):
    """
    Uploads a custom accent image and automatically removes its background,
    returning a transparent PNG URL ready to embed in the email template.
    """
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"]:
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid image file (PNG, JPG, JPEG, WEBP, or GIF)."
        )

    unique_prefix = uuid.uuid4().hex[:10]
    raw_tmp_path = os.path.join(CUSTOM_ACCENT_DIR, f"raw_{unique_prefix}{ext}")
    clean_filename = f"accent_{unique_prefix}.png"
    clean_path = os.path.join(CUSTOM_ACCENT_DIR, clean_filename)

    try:
        with open(raw_tmp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to store uploaded accent: {e}")
    finally:
        await file.close()

    try:
        meta = remove_background_auto(raw_tmp_path, clean_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Background removal failed: {e}")
    finally:
        if os.path.exists(raw_tmp_path):
            try:
                os.remove(raw_tmp_path)
            except Exception:
                pass

    return {
        "filename": clean_filename,
        "original_name": file.filename,
        "file_size": os.path.getsize(clean_path),
        "file_url": f"/uploads/custom_accents/{clean_filename}",
        "content_type": "image/png",
        "bg_removed": meta.get("bg_removed", True),
        "already_transparent": meta.get("already_transparent", False),
        "width": meta.get("width"),
        "height": meta.get("height"),
    }


@router.delete("/{filename}")
async def delete_uploaded_file(filename: str):
    safe_name = os.path.basename(filename)
    if not safe_name or safe_name != filename or ".." in safe_name:
        raise HTTPException(status_code=400, detail="Invalid filename")
    file_path = os.path.join(UPLOAD_DIR, safe_name)
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
            return {"success": True, "message": "File deleted"}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Could not delete file: {e}")
    return {"success": False, "message": "File not found"}
