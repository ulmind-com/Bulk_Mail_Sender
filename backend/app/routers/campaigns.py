from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks, Query
from bson import ObjectId
from app.database import get_db
from app.config import settings
from app.models import CampaignCreate, CampaignResponse, FileAttachment, GraphicFlyerConfig
from app.services.resend_service import process_campaign_blast
from app.services.template_builder import render_email_html, prepare_flyer_and_assets
from app.services.translation_service import (
    translate_campaign_content,
    DEFAULT_BUTTONS_TITLE,
    DEFAULT_SOCIAL_TITLE,
    has_bengali_script,
)

router = APIRouter(prefix="/api/campaigns", tags=["Campaigns"])

def campaign_helper(doc) -> dict:
    raw_att = doc.get("attachments", [])
    attachments = [FileAttachment(**a) for a in raw_att] if raw_att else []
    raw_flyer = doc.get("graphic_flyer")
    flyer = GraphicFlyerConfig(**raw_flyer) if raw_flyer else None
    
    return {
        "id": str(doc["_id"]),
        "title": doc.get("title", ""),
        "subject": doc.get("subject", ""),
        "from_name": doc.get("from_name", ""),
        "from_email": doc.get("from_email", ""),
        "status": doc.get("status", "draft"),
        "total_recipients": doc.get("total_recipients", 0),
        "sent_count": doc.get("sent_count", 0),
        "failed_count": doc.get("failed_count", 0),
        "body_markdown": doc.get("body_markdown", ""),
        "graphic_flyer": flyer,
        "attachments": attachments,
        "created_at": doc.get("created_at", datetime.utcnow()),
        "updated_at": doc.get("updated_at"),
        "completed_at": doc.get("completed_at")
    }

@router.get("", response_model=List[CampaignResponse])
async def list_campaigns(limit: int = 50):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    cursor = db.campaigns.find({}).sort("created_at", -1).limit(limit)
    docs = await cursor.to_list(length=limit)
    return [campaign_helper(d) for d in docs]

@router.post("", response_model=CampaignResponse)
async def create_campaign(campaign: CampaignCreate, background_tasks: BackgroundTasks, auto_send: bool = False):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    recipient_query = {"status": "active"}
    clean_single_email = (campaign.single_email or "").strip() if campaign.single_email else None

    if campaign.target_type == "single":
        if not clean_single_email or "@" not in clean_single_email:
            raise HTTPException(status_code=400, detail="Please enter a valid single client email address.")
        recipient_count = 1
    elif campaign.target_type == "selected":
        obj_ids = [ObjectId(rid) for rid in (campaign.recipient_ids or []) if ObjectId.is_valid(rid)]
        if not obj_ids:
            raise HTTPException(status_code=400, detail="Please select at least one client contact.")
        recipient_query["_id"] = {"$in": obj_ids}
        recipient_count = await db.contacts.count_documents(recipient_query)
    elif campaign.target_type == "tags":
        if not campaign.target_tags:
            raise HTTPException(status_code=400, detail="Please select a tag to filter clients.")
        recipient_query["tags"] = {"$in": campaign.target_tags}
        recipient_count = await db.contacts.count_documents(recipient_query)
    else:
        recipient_count = await db.contacts.count_documents(recipient_query)
    
    now = datetime.utcnow()
    doc = {
        "title": campaign.title.strip(),
        "subject": campaign.subject.strip(),
        "from_name": "ULMIND",
        "from_email": settings.DEFAULT_FROM_EMAIL,
        "body_markdown": campaign.body_markdown,
        "graphic_flyer": campaign.graphic_flyer.model_dump() if campaign.graphic_flyer else None,
        "attachments": [a.model_dump() for a in campaign.attachments] if campaign.attachments else [],
        "target_type": campaign.target_type,
        "target_tags": campaign.target_tags,
        "recipient_ids": campaign.recipient_ids,
        "single_email": clean_single_email,
        "status": "queued" if auto_send else "draft",
        "total_recipients": recipient_count,
        "sent_count": 0,
        "failed_count": 0,
        "created_at": now,
        "updated_at": now
    }
    
    result = await db.campaigns.insert_one(doc)
    doc["_id"] = result.inserted_id
    
    if auto_send:
        background_tasks.add_task(process_campaign_blast, str(result.inserted_id))
        
    return campaign_helper(doc)

@router.get("/{campaign_id}", response_model=CampaignResponse)
async def get_campaign(campaign_id: str):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    if not ObjectId.is_valid(campaign_id):
        raise HTTPException(status_code=400, detail="Invalid campaign ID")
        
    doc = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign_helper(doc)

@router.post("/{campaign_id}/send")
async def trigger_campaign_send(campaign_id: str, background_tasks: BackgroundTasks):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    if not ObjectId.is_valid(campaign_id):
        raise HTTPException(status_code=400, detail="Invalid campaign ID")
        
    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
        
    if campaign.get("status") == "sending":
        raise HTTPException(status_code=400, detail="Campaign is currently sending.")
        
    background_tasks.add_task(process_campaign_blast, campaign_id)
    return {"success": True, "message": "Bulk mail broadcast queued in background."}

@router.get("/{campaign_id}/logs")
async def get_campaign_logs(campaign_id: str, limit: int = 200):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    cursor = db.campaign_logs.find({"campaign_id": campaign_id}).sort("sent_at", -1).limit(limit)
    logs = await cursor.to_list(length=limit)
    
    return [
        {
            "id": str(log["_id"]),
            "contact_email": log.get("contact_email"),
            "contact_name": log.get("contact_name", ""),
            "status": log.get("status"),
            "resend_id": log.get("resend_id"),
            "error_message": log.get("error_message"),
            "sent_at": log.get("sent_at")
        }
        for log in logs
    ]

@router.delete("/{campaign_id}")
async def delete_campaign(campaign_id: str):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    if not ObjectId.is_valid(campaign_id):
        raise HTTPException(status_code=400, detail="Invalid campaign ID")
        
    await db.campaigns.delete_one({"_id": ObjectId(campaign_id)})
    await db.campaign_logs.delete_many({"campaign_id": campaign_id})
    return {"success": True, "message": "Campaign deleted"}

@router.post("/preview-html")
async def preview_campaign_html(payload: dict):
    """Returns rendered HTML for real-time frontend preview matching 2nd PDF festive layout with language translation support."""
    subject = payload.get("subject", "Email Visual Preview")
    body_markdown = payload.get("body_markdown", "")
    from_name = "ULMIND"
    target_lang = payload.get("lang", "bn")
    raw_flyer = payload.get("graphic_flyer")
    flyer = GraphicFlyerConfig(**raw_flyer) if raw_flyer else None
    raw_att = payload.get("attachments", [])
    attachments = [FileAttachment(**a) for a in raw_att] if raw_att else []
    
    # Check if a non-default language was requested for preview
    active_subject = subject
    active_body = body_markdown
    is_native_bn = target_lang == "bn" and (has_bengali_script(body_markdown) or has_bengali_script(subject))
    if target_lang and target_lang not in ["auto", "original"] and not is_native_bn:
        sign_off = flyer.sign_off_name if flyer else ""
        orig_buttons_title = (flyer.buttons_title if flyer else None) or DEFAULT_BUTTONS_TITLE
        orig_social_title = (
            (flyer.social_links.title if (flyer and flyer.social_links) else None)
            or DEFAULT_SOCIAL_TITLE
        )
        trans_res = await translate_campaign_content(
            subject=subject,
            body_markdown=body_markdown,
            sign_off_name=sign_off,
            target_lang=target_lang,
            buttons_title=orig_buttons_title,
            social_title=orig_social_title,
        )
        active_subject = trans_res["subject"]
        active_body = trans_res["body_markdown"]
        if flyer:
            if trans_res.get("sign_off_name"):
                flyer.sign_off_name = trans_res["sign_off_name"]
            if trans_res.get("buttons_title"):
                flyer.buttons_title = trans_res["buttons_title"]
            if flyer.social_links and trans_res.get("social_title"):
                flyer.social_links.title = trans_res["social_title"]

    # Prepare flyer with promoted image and clean attachments for preview
    ready_flyer, clean_att, preview_cid_map, _ = prepare_flyer_and_assets(
        graphic_flyer=flyer,
        attachments=attachments,
        for_sending=False
    )
    
    html_output = render_email_html(
        recipient_name="Recipient",
        recipient_email="client@example.com",
        subject=active_subject,
        body_markdown=active_body,
        graphic_flyer=ready_flyer,
        attachments=clean_att,
        sender_name=from_name,
        cid_map=preview_cid_map,
        current_lang=target_lang
    )
    return {
        "html": html_output,
        "lang": target_lang,
        "subject": active_subject,
        "body_markdown": active_body
    }
