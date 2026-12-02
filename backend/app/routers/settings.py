import re
from fastapi import APIRouter, HTTPException
from app.database import get_db, db_instance, ping_mongo
from app.config import settings
from app.models import SettingsUpdate, SettingsResponse, TestEmailRequest
from app.services.resend_service import get_effective_settings, send_single_email
from app.services.template_builder import render_email_html, prepare_flyer_and_assets

router = APIRouter(prefix="/api/settings", tags=["Settings"])

def _is_placeholder_key(key: str) -> bool:
    if not key:
        return True
    lowered = key.strip().lower()
    return (
        lowered.startswith("re_placeholder")
        or "your_resend_api_key" in lowered
        or "placeholder" in lowered
        or "<" in lowered
        or ">" in lowered
    )

def _extract_mongo_cluster() -> str:
    uri = (settings.MONGODB_URI or "").strip()
    if not uri or "<username>" in uri or "<password>" in uri:
        return "Not configured"
    match = re.search(r"@([^/?]+)", uri)
    if match:
        return match.group(1)
    return "cluster0.rxphxq0.mongodb.net"

def mask_key(key: str) -> str:
    if _is_placeholder_key(key):
        return ""
    if len(key) <= 8:
        return "********"
    return f"{key[:5]}...{key[-4:]}"

def mask_email(email_str: str) -> str:
    if not email_str or "@" not in email_str:
        return ""
    parts = email_str.split("@")
    name = parts[0]
    domain = parts[1]
    if len(name) <= 3:
        masked_name = name[0] + "***"
    else:
        masked_name = name[:2] + "***" + name[-1]
    return f"{masked_name}@{domain}"

@router.get("", response_model=SettingsResponse)
async def get_settings_status():
    eff = await get_effective_settings()
    api_key = eff["api_key"]
    is_configured = not _is_placeholder_key(api_key)
    
    # Check Mongo status with enough budget for cloud-to-Atlas TLS handshakes
    mongo_ok = await ping_mongo(timeout=4.5)
    
    # Read explicitly saved UI values from DB (remain blank unless saved by user)
    db = await get_db()
    db_settings = {}
    if db is not None:
        try:
            db_settings = await db.settings.find_one({"_id": "app_settings"}) or {}
        except Exception:
            db_settings = {}
            
    smtp_configured = bool(eff.get("smtp_user") and eff.get("smtp_password"))
    
    return SettingsResponse(
        email_provider=db_settings.get("email_provider") or eff.get("email_provider", "resend"),
        resend_api_key_configured=is_configured,
        resend_api_key_masked=mask_key(api_key),
        default_from_email=eff["from_email"],
        default_from_name="ULMIND",
        mongodb_connected=mongo_ok,
        mongodb_error=None if mongo_ok else (db_instance.last_error or "Could not connect to MongoDB Atlas."),
        database_name=settings.DATABASE_NAME,
        mongodb_cluster=_extract_mongo_cluster(),
        client_ip=None,
        smtp_configured=smtp_configured,
        smtp_host=db_settings.get("smtp_host", "") or "",
        smtp_port=db_settings.get("smtp_port"),
        smtp_user=db_settings.get("smtp_user", "") or "",
        smtp_user_masked=mask_email(eff.get("smtp_user")),
        resend_account_email=None,
        social_links=db_settings.get("social_links")
    )

@router.post("/check-mongo")
async def check_mongo_connection():
    ok = await ping_mongo(timeout=8.0)
    err = db_instance.last_error or "Connection failed: Verify MONGODB_URI and allow 0.0.0.0/0 in MongoDB Atlas Network Access."
    return {
        "connected": ok,
        "cluster": _extract_mongo_cluster(),
        "client_ip": None,
        "message": "Connected successfully to MongoDB Atlas!" if ok else err
    }

@router.post("")
async def update_settings(updates: SettingsUpdate):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    set_fields = {}
    unset_fields = {}
    if updates.email_provider is not None:
        set_fields["email_provider"] = updates.email_provider

    for field_name, val in [
        ("smtp_host", updates.smtp_host),
        ("smtp_user", updates.smtp_user),
    ]:
        if val is not None:
            cleaned = val.strip()
            if cleaned:
                set_fields[field_name] = cleaned
            else:
                unset_fields[field_name] = ""

    if updates.smtp_port is not None:
        set_fields["smtp_port"] = updates.smtp_port
    if updates.smtp_password is not None and updates.smtp_password.strip():
        set_fields["smtp_password"] = updates.smtp_password.strip()
    if updates.smtp_use_tls is not None:
        set_fields["smtp_use_tls"] = updates.smtp_use_tls
    if updates.social_links is not None:
        set_fields["social_links"] = updates.social_links.model_dump()
        
    update_doc = {}
    if set_fields:
        update_doc["$set"] = set_fields
    if unset_fields:
        update_doc["$unset"] = unset_fields

    if update_doc:
        await db.settings.update_one(
            {"_id": "app_settings"},
            update_doc,
            upsert=True
        )
        
    return {"success": True, "message": "Settings updated successfully."}

@router.post("/test-email")
async def send_test_email(req: TestEmailRequest):
    """Sends a single test email using the currently configured provider (Resend or SMTP) with attachments."""
    flyer, clean_att, cid_map, inline_att = prepare_flyer_and_assets(
        req.graphic_flyer,
        req.attachments,
        for_sending=True
    )
    
    html_content = render_email_html(
        recipient_name="Tester",
        recipient_email=req.to_email,
        subject=req.subject,
        body_markdown=req.body_markdown,
        graphic_flyer=flyer,
        attachments=clean_att,
        sender_name="ULMIND",
        cid_map=cid_map
    )
    
    try:
        res = await send_single_email(
            to_email=req.to_email,
            subject=req.subject,
            html_content=html_content,
            from_email=settings.DEFAULT_FROM_EMAIL,
            from_name="ULMIND",
            attachments=clean_att,
            graphic_flyer=flyer
        )
        return {
            "success": True,
            "message": f"Test email sent successfully to {req.to_email}!",
            "resend_id": res.get("id")
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
