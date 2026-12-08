import os
import base64
import asyncio
import logging
import smtplib
import httpx
import re
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
from datetime import datetime
from typing import List, Optional
from bson import ObjectId
from app.config import settings
from app.database import get_db
from app.services.template_builder import (
    render_email_html,
    prepare_flyer_and_assets,
    resolve_local_image_path,
    UPLOAD_DIR
)
from app.models import FileAttachment, GraphicFlyerConfig

logger = logging.getLogger("bulk_mailer.email")

def build_inline_flyer_assets(graphic_flyer: Optional[GraphicFlyerConfig]):
    """Compatibility alias wrapping prepare_flyer_and_assets."""
    flyer, _, cid_map, inline_attachments = prepare_flyer_and_assets(graphic_flyer, [], for_sending=True)
    return cid_map, inline_attachments

async def get_effective_settings():
    """Retrieve Email Provider, Resend Key, and SMTP credentials from DB or fallback to env."""
    db = await get_db()
    
    cfg = {
        "email_provider": "resend",
        "api_key": settings.RESEND_API_KEY,
        "from_email": settings.DEFAULT_FROM_EMAIL,
        "from_name": "ULMIND",
        "smtp_host": "smtp.gmail.com",
        "smtp_port": 587,
        "smtp_user": "",
        "smtp_password": "",
        "smtp_use_tls": True,
        "social_links": None
    }
    
    if db is not None:
        try:
            db_settings = await db.settings.find_one({"_id": "app_settings"})
            if db_settings:
                if db_settings.get("social_links"):
                    cfg["social_links"] = db_settings["social_links"]
                if db_settings.get("email_provider"):
                    cfg["email_provider"] = db_settings["email_provider"]
                if db_settings.get("smtp_host"):
                    cfg["smtp_host"] = db_settings["smtp_host"]
                if db_settings.get("smtp_port"):
                    cfg["smtp_port"] = db_settings["smtp_port"]
                if db_settings.get("smtp_user"):
                    cfg["smtp_user"] = db_settings["smtp_user"]
                if db_settings.get("smtp_password"):
                    cfg["smtp_password"] = db_settings["smtp_password"]
                if "smtp_use_tls" in db_settings:
                    cfg["smtp_use_tls"] = db_settings["smtp_use_tls"]
        except Exception as e:
            logger.warning(f"Could not load settings from DB: {e}")
            
    return cfg

def prepare_resend_attachments(attachments: Optional[List[FileAttachment]]) -> list:
    """Prepares base64 encoded attachments for Resend payload (downloadable attachments only)."""
    resend_attachments = []
    if not attachments:
        return resend_attachments
        
    for att in attachments:
        file_path = att.file_path
        if not file_path or not os.path.exists(file_path):
            file_path = resolve_local_image_path(att.file_url)
            
        if file_path and os.path.exists(file_path):
            try:
                with open(file_path, "rb") as f:
                    content_bytes = f.read()
                    encoded = base64.b64encode(content_bytes).decode("utf-8")
                    resend_attachments.append({
                        "filename": att.original_name or att.filename,
                        "content": encoded
                    })
            except Exception as e:
                logger.error(f"Failed to read attachment {file_path}: {e}")
                
    return resend_attachments

def send_smtp_sync(
    to_email: str,
    subject: str,
    html_content: str,
    from_email: str,
    from_name: str,
    smtp_host: str,
    smtp_port: int,
    smtp_user: str,
    smtp_password: str,
    smtp_use_tls: bool,
    attachments: Optional[List[FileAttachment]] = None,
    inline_attachments: Optional[list] = None
):
    """Synchronous SMTP email sender with inline CID images and downloadable attachments."""
    msg = MIMEMultipart("mixed")
    msg["Subject"] = subject
    msg["From"] = f"{from_name} <{from_email}>" if from_name else from_email
    msg["To"] = to_email
    
    # Related container for HTML and inline CID images
    related_part = MIMEMultipart("related")
    html_part = MIMEText(html_content, "html", "utf-8")
    related_part.attach(html_part)
    
    # Attach inline CID images if any
    if inline_attachments:
        for item in inline_attachments:
            try:
                ctype = item.get("content_type", "image/png")
                maintype, subtype = ctype.split("/") if "/" in ctype else ("image", "png")
                img_part = MIMEBase(maintype, subtype)
                img_part.set_payload(item["raw_bytes"])
                encoders.encode_base64(img_part)
                img_part.add_header("Content-ID", f"<{item['content_id']}>")
                img_part.add_header("Content-Disposition", f'inline; filename="{item["filename"]}"')
                related_part.attach(img_part)
            except Exception as e:
                logger.error(f"Failed to attach inline SMTP image {item.get('filename')}: {e}")
                
    msg.attach(related_part)
    
    # Attach downloadable files if any (non-image documents)
    if attachments:
        for att in attachments:
            file_path = att.file_path or resolve_local_image_path(att.file_url)
            if file_path and os.path.exists(file_path):
                try:
                    with open(file_path, "rb") as f:
                        part = MIMEBase("application", "octet-stream")
                        part.set_payload(f.read())
                        encoders.encode_base64(part)
                        filename = att.original_name or att.filename
                        part.add_header("Content-Disposition", f'attachment; filename="{filename}"')
                        msg.attach(part)
                except Exception as e:
                    logger.error(f"SMTP could not attach {file_path}: {e}")
                    
    # Connect and send
    server = None
    try:
        if smtp_port == 465:
            server = smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=25)
        else:
            server = smtplib.SMTP(smtp_host, smtp_port, timeout=25)
            if smtp_use_tls:
                server.starttls()
                
        if smtp_user and smtp_password:
            server.login(smtp_user, smtp_password)
            
        server.sendmail(from_email, [to_email], msg.as_string())
    finally:
        if server:
            try:
                server.quit()
            except Exception:
                pass

async def send_single_email(
    to_email: str,
    subject: str,
    html_content: str,
    from_email: str = None,
    from_name: str = None,
    api_key: str = None,
    attachments: Optional[List[FileAttachment]] = None,
    graphic_flyer: Optional[GraphicFlyerConfig] = None
):
    """
    Sends an email via Resend API or SMTP.
    Guarantees:
    - Flyer theme & inline CIDs are strictly resolved.
    - Banner image is attached as inline CID ONLY and never as a downloadable attachment.
    - html_content replaces any remaining raw URLs with their respective cid: references.
    """
    curr_settings = await get_effective_settings()
    provider = curr_settings.get("email_provider", "resend")
    
    # Prepare flyer, clean attachments, and CID assets
    flyer, clean_att, cid_map, inline_att = prepare_flyer_and_assets(
        graphic_flyer=graphic_flyer,
        attachments=attachments,
        for_sending=True
    )
    
    # Replace URLs in html_content with cid: references if needed
    if cid_map:
        for raw_url, cid_str in cid_map.items():
            if raw_url in html_content:
                html_content = html_content.replace(raw_url, cid_str)
            raw_url_clean = str(raw_url).replace("\\", "/")
            if raw_url_clean in html_content:
                html_content = html_content.replace(raw_url_clean, cid_str)
            
    # ------------------ PROVIDER: SMTP ------------------
    if provider == "smtp":
        smtp_user = curr_settings.get("smtp_user")
        smtp_pass = curr_settings.get("smtp_password")
        if not smtp_user or not smtp_pass:
            raise ValueError("SMTP is enabled, but SMTP User/Password is not configured in Settings.")
            
        sender = smtp_user
        sender_name = "ULMIND"
        
        await asyncio.to_thread(
            send_smtp_sync,
            to_email=to_email,
            subject=subject,
            html_content=html_content,
            from_email=sender,
            from_name=sender_name,
            smtp_host=curr_settings.get("smtp_host", "smtp.gmail.com"),
            smtp_port=int(curr_settings.get("smtp_port", 587)),
            smtp_user=smtp_user,
            smtp_password=smtp_pass,
            smtp_use_tls=curr_settings.get("smtp_use_tls", True),
            attachments=clean_att,
            inline_attachments=inline_att
        )
        return {"success": True, "id": f"smtp_{int(datetime.utcnow().timestamp())}"}

    # ------------------ PROVIDER: RESEND API ------------------
    active_key = (api_key or curr_settings["api_key"] or "").strip()
    lowered_key = active_key.lower()
    if (
        not active_key
        or lowered_key.startswith("re_placeholder")
        or "your_resend_api_key" in lowered_key
        or "placeholder" in lowered_key
        or "<" in lowered_key
        or ">" in lowered_key
    ):
        raise ValueError("Resend API key is not configured. Please set RESEND_API_KEY in backend environment variables.")
    
    # Always use ULMIND as Sender Name and Resend verified email from .env
    raw_env_from = curr_settings["from_email"] or settings.DEFAULT_FROM_EMAIL
    if "<" in raw_env_from and ">" in raw_env_from:
        email_only = raw_env_from.split("<", 1)[1].split(">", 1)[0].strip()
    else:
        email_only = raw_env_from.strip()
    sender_name = "ULMIND"
    sender_formatted = f"{sender_name} <{email_only}>"
        
    headers = {
        "Authorization": f"Bearer {active_key}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "from": sender_formatted,
        "to": [to_email],
        "subject": subject,
        "html": html_content
    }
    
    resend_att_list = []
    
    # 1. Inline attachments with content_id (These render inside HTML and do NOT show as download cards)
    if inline_att:
        for item in inline_att:
            resend_att_list.append({
                "filename": item["filename"],
                "content": item["content"],
                "content_id": item["content_id"]
            })
            
    # 2. Downloadable non-image documents only
    prepared_att = prepare_resend_attachments(clean_att)
    if prepared_att:
        resend_att_list.extend(prepared_att)
        
    if resend_att_list:
        payload["attachments"] = resend_att_list
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post("https://api.resend.com/emails", json=payload, headers=headers)
        
        if response.status_code in [200, 201]:
            data = response.json()
            return {"success": True, "id": data.get("id")}
        else:
            try:
                err_data = response.json()
                err_msg = err_data.get("message", response.text)
            except Exception:
                err_msg = response.text
                
            if response.status_code == 403 and "only send testing emails to your own email address" in err_msg:
                raise RuntimeError(
                    f"Resend Sandbox Restriction: While using 'onboarding@resend.dev', Resend only allows sending to your registered Resend account email. To send to {to_email} or other clients, either: 1) Verify your custom domain at resend.com/domains, OR 2) Switch to Gmail / SMTP in Settings!"
                )
                
            raise RuntimeError(f"Resend API Error ({response.status_code}): {err_msg}")

async def process_campaign_blast(campaign_id: str):
    """Background task to send bulk emails for a campaign with rate limiting and attachments."""
    db = await get_db()
    if db is None:
        logger.error(f"Cannot process campaign {campaign_id}: MongoDB not connected")
        return

    try:
        campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
        if not campaign:
            logger.error(f"Campaign {campaign_id} not found")
            return

        # Update status to sending
        await db.campaigns.update_one(
            {"_id": ObjectId(campaign_id)},
            {"$set": {"status": "sending", "started_at": datetime.utcnow()}}
        )

        # Gather target recipients
        target_type = campaign.get("target_type", "all")
        recipients = []

        if target_type == "single":
            s_email = (campaign.get("single_email") or "").strip()
            if s_email and "@" in s_email:
                matched_contact = await db.contacts.find_one({"email": s_email})
                recipients = [{
                    "email": s_email,
                    "name": (matched_contact or {}).get("name", "")
                }]
        elif target_type == "selected":
            obj_ids = [ObjectId(rid) for rid in (campaign.get("recipient_ids") or []) if ObjectId.is_valid(rid)]
            if obj_ids:
                cursor = db.contacts.find({"status": "active", "_id": {"$in": obj_ids}})
                recipients = await cursor.to_list(length=10000)
        elif target_type == "tags":
            if campaign.get("target_tags"):
                cursor = db.contacts.find({"status": "active", "tags": {"$in": campaign["target_tags"]}})
                recipients = await cursor.to_list(length=10000)
        else:
            cursor = db.contacts.find({"status": "active"})
            recipients = await cursor.to_list(length=10000)
        
        total = len(recipients)
        await db.campaigns.update_one(
            {"_id": ObjectId(campaign_id)},
            {"$set": {"total_recipients": total}}
        )

        if total == 0:
            await db.campaigns.update_one(
                {"_id": ObjectId(campaign_id)},
                {"$set": {"status": "completed", "completed_at": datetime.utcnow(), "notes": "No active recipients matched the criteria."}}
            )
            return

        sent_count = 0
        failed_count = 0
        
        subject = campaign.get("subject", "Notice")
        body_markdown = campaign.get("body_markdown", "")
        raw_att = campaign.get("attachments", [])
        raw_attachments = [FileAttachment(**a) for a in raw_att] if raw_att else []
        raw_flyer = campaign.get("graphic_flyer")
        raw_flyer_config = GraphicFlyerConfig(**raw_flyer) if raw_flyer else None

        # Build clean flyer, attachments, and CID assets
        flyer, clean_attachments, cid_map, inline_att = prepare_flyer_and_assets(
            graphic_flyer=raw_flyer_config,
            attachments=raw_attachments,
            for_sending=True
        )

        from_name = "ULMIND"
        from_email = settings.DEFAULT_FROM_EMAIL

        # Process each recipient with safe interval
        for rec in recipients:
            to_email = rec.get("email")
            to_name = rec.get("name", "")
            
            html_content = render_email_html(
                recipient_name=to_name,
                recipient_email=to_email,
                subject=subject,
                body_markdown=body_markdown,
                graphic_flyer=flyer,
                attachments=clean_attachments,
                sender_name="ULMIND",
                cid_map=cid_map,
                campaign_id=str(campaign["_id"]),
                public_base_url=settings.PUBLIC_BASE_URL
            )
            
            try:
                res = await send_single_email(
                    to_email=to_email,
                    subject=subject,
                    html_content=html_content,
                    from_email=from_email,
                    from_name=from_name,
                    attachments=clean_attachments,
                    graphic_flyer=flyer
                )
                sent_count += 1
                
                await db.campaign_logs.insert_one({
                    "campaign_id": campaign_id,
                    "contact_email": to_email,
                    "contact_name": to_name,
                    "status": "sent",
                    "resend_id": res.get("id"),
                    "sent_at": datetime.utcnow()
                })
            except Exception as e:
                failed_count += 1
                logger.error(f"Failed to send email to {to_email}: {e}")
                
                await db.campaign_logs.insert_one({
                    "campaign_id": campaign_id,
                    "contact_email": to_email,
                    "contact_name": to_name,
                    "status": "failed",
                    "error_message": str(e),
                    "sent_at": datetime.utcnow()
                })
                
            await db.campaigns.update_one(
                {"_id": ObjectId(campaign_id)},
                {"$set": {
                    "sent_count": sent_count,
                    "failed_count": failed_count,
                    "updated_at": datetime.utcnow()
                }}
            )
            
            await asyncio.sleep(0.3)
            
        final_status = "completed" if sent_count > 0 or failed_count == 0 else "failed"
        await db.campaigns.update_one(
            {"_id": ObjectId(campaign_id)},
            {"$set": {
                "status": final_status,
                "completed_at": datetime.utcnow(),
                "sent_count": sent_count,
                "failed_count": failed_count
            }}
        )
        logger.info(f"Campaign {campaign_id} finished. Sent: {sent_count}, Failed: {failed_count}")

    except Exception as exc:
        logger.exception(f"Unhandled error in process_campaign_blast for {campaign_id}: {exc}")
        await db.campaigns.update_one(
            {"_id": ObjectId(campaign_id)},
            {"$set": {"status": "failed", "completed_at": datetime.utcnow(), "error": str(exc)}}
        )
