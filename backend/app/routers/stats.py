from datetime import datetime
from fastapi import APIRouter, HTTPException
from app.database import get_db

router = APIRouter(prefix="/api/stats", tags=["Analytics"])

@router.get("")
async def get_dashboard_stats():
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    total_contacts = await db.contacts.count_documents({})
    active_contacts = await db.contacts.count_documents({"status": "active"})
    total_campaigns = await db.campaigns.count_documents({})
    
    # Calculate sent vs failed from logs or campaigns
    pipeline = [
        {"$group": {
            "_id": None,
            "total_sent": {"$sum": "$sent_count"},
            "total_failed": {"$sum": "$failed_count"}
        }}
    ]
    cursor = db.campaigns.aggregate(pipeline)
    totals = await cursor.to_list(length=1)
    
    sent = totals[0]["total_sent"] if totals else 0
    failed = totals[0]["total_failed"] if totals else 0
    total_dispatched = sent + failed
    success_rate = round((sent / total_dispatched * 100), 1) if total_dispatched > 0 else 100.0
    
    # Recent activity logs
    logs_cursor = db.campaign_logs.find({}).sort("sent_at", -1).limit(10)
    recent_logs = await logs_cursor.to_list(length=10)
    
    formatted_logs = [
        {
            "id": str(log["_id"]),
            "campaign_id": log.get("campaign_id"),
            "contact_email": log.get("contact_email"),
            "contact_name": log.get("contact_name", ""),
            "status": log.get("status"),
            "error_message": log.get("error_message"),
            "sent_at": log.get("sent_at")
        }
        for log in recent_logs
    ]
    
    # Unique tags count
    tags = await db.contacts.distinct("tags")
    
    return {
        "total_contacts": total_contacts,
        "active_contacts": active_contacts,
        "total_campaigns": total_campaigns,
        "total_sent": sent,
        "total_failed": failed,
        "success_rate": success_rate,
        "tags_count": len(tags),
        "recent_logs": formatted_logs
    }
