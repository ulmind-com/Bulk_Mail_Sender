import csv
import io
import re
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, Response
from bson import ObjectId
from app.database import get_db
from app.models import ContactCreate, ContactUpdate, ContactResponse, BulkContactImport

router = APIRouter(prefix="/api/contacts", tags=["Contacts"])

def contact_helper(doc) -> dict:
    return {
        "id": str(doc["_id"]),
        "email": doc["email"],
        "name": doc.get("name", ""),
        "company": doc.get("company", ""),
        "tags": doc.get("tags", []),
        "status": doc.get("status", "active"),
        "notes": doc.get("notes", ""),
        "created_at": doc.get("created_at", datetime.utcnow()),
        "updated_at": doc.get("updated_at", datetime.utcnow())
    }

@router.get("", response_model=List[ContactResponse])
async def list_contacts(
    search: Optional[str] = Query(None, description="Search by email, name or company"),
    tag: Optional[str] = Query(None, description="Filter by tag"),
    status: Optional[str] = Query(None, description="Filter by status (active/unsubscribed)"),
    skip: int = 0,
    limit: int = 1000
):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    query = {}
    if tag:
        query["tags"] = tag
    if status:
        query["status"] = status
    if search:
        search_regex = {"$regex": re.escape(search), "$options": "i"}
        query["$or"] = [
            {"email": search_regex},
            {"name": search_regex},
            {"company": search_regex}
        ]
        
    cursor = db.contacts.find(query).sort("created_at", -1).skip(skip).limit(limit)
    docs = await cursor.to_list(length=limit)
    return [contact_helper(doc) for doc in docs]

@router.post("", response_model=ContactResponse)
async def create_contact(contact: ContactCreate):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    clean_email = contact.email.strip().lower()
    if not clean_email or "@" not in clean_email:
        raise HTTPException(status_code=400, detail="Invalid email address format")
        
    existing = await db.contacts.find_one({"email": clean_email})
    if existing:
        raise HTTPException(status_code=409, detail=f"Contact with email '{clean_email}' already exists.")
        
    now = datetime.utcnow()
    doc = {
        "email": clean_email,
        "name": contact.name.strip() if contact.name else "",
        "company": contact.company.strip() if contact.company else "",
        "tags": [t.strip() for t in contact.tags if t.strip()],
        "status": contact.status,
        "notes": contact.notes,
        "created_at": now,
        "updated_at": now
    }
    
    result = await db.contacts.insert_one(doc)
    doc["_id"] = result.inserted_id
    return contact_helper(doc)

@router.post("/bulk")
async def bulk_import_contacts(payload: BulkContactImport):
    """Imports contacts from raw text (one per line, comma-separated, or CSV style)."""
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
        
    if not payload.raw_text:
        raise HTTPException(status_code=400, detail="Please provide email list text")
        
    lines = payload.raw_text.splitlines()
    imported_count = 0
    skipped_count = 0
    now = datetime.utcnow()
    
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
            
        # Support formats:
        # 1. "john@example.com"
        # 2. "John Doe, john@example.com, Acme Inc"
        # 3. "John Doe <john@example.com>"
        name = ""
        company = ""
        email = ""
        
        # Check for angle bracket format
        angle_match = re.search(r'^(.*?)\s*<([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)>', line)
        if angle_match:
            name = angle_match.group(1).strip()
            email = angle_match.group(2).strip().lower()
        elif "," in line:
            parts = [p.strip() for p in line.split(",")]
            if len(parts) >= 2:
                # Determine which part has @
                if "@" in parts[0]:
                    email = parts[0].lower()
                    name = parts[1]
                    company = parts[2] if len(parts) > 2 else ""
                elif "@" in parts[1]:
                    name = parts[0]
                    email = parts[1].lower()
                    company = parts[2] if len(parts) > 2 else ""
                else:
                    email = parts[0].lower()
            else:
                email = parts[0].lower()
        else:
            # Single word or space-separated
            tokens = line.split()
            found_email = None
            other_tokens = []
            for t in tokens:
                if "@" in t:
                    found_email = t.lower()
                else:
                    other_tokens.append(t)
            if found_email:
                email = found_email
                name = " ".join(other_tokens)
            else:
                continue
                
        # Validate email
        if not email or "@" not in email or "." not in email:
            skipped_count += 1
            continue
            
        # Insert or update
        try:
            update_data = {
                "$setOnInsert": {
                    "email": email,
                    "created_at": now,
                    "status": "active"
                },
                "$set": {
                    "updated_at": now
                }
            }
            if name:
                update_data["$set"]["name"] = name
            if company:
                update_data["$set"]["company"] = company
            if payload.tags:
                update_data["$addToSet"] = {"tags": {"$each": [t.strip() for t in payload.tags if t.strip()]}}
                
            res = await db.contacts.update_one({"email": email}, update_data, upsert=True)
            if res.upserted_id or res.modified_count > 0:
                imported_count += 1
            else:
                skipped_count += 1
        except Exception:
            skipped_count += 1
            
    return {
        "success": True,
        "imported": imported_count,
        "skipped_or_existing": skipped_count,
        "message": f"Successfully processed {imported_count} contacts ({skipped_count} skipped/existing)."
    }

@router.put("/{contact_id}", response_model=ContactResponse)
async def update_contact(contact_id: str, updates: ContactUpdate):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    if not ObjectId.is_valid(contact_id):
        raise HTTPException(status_code=400, detail="Invalid contact ID format")
        
    set_fields = {"updated_at": datetime.utcnow()}
    if updates.name is not None:
        set_fields["name"] = updates.name.strip()
    if updates.company is not None:
        set_fields["company"] = updates.company.strip()
    if updates.tags is not None:
        set_fields["tags"] = [t.strip() for t in updates.tags if t.strip()]
    if updates.status is not None:
        set_fields["status"] = updates.status
    if updates.notes is not None:
        set_fields["notes"] = updates.notes
        
    res = await db.contacts.find_one_and_update(
        {"_id": ObjectId(contact_id)},
        {"$set": set_fields},
        return_document=True
    )
    if not res:
        raise HTTPException(status_code=404, detail="Contact not found")
    return contact_helper(res)

@router.delete("/{contact_id}")
async def delete_contact(contact_id: str):
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    if not ObjectId.is_valid(contact_id):
        raise HTTPException(status_code=400, detail="Invalid contact ID format")
        
    res = await db.contacts.delete_one({"_id": ObjectId(contact_id)})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"success": True, "message": "Contact deleted"}

@router.post("/batch-delete")
async def batch_delete_contacts(payload: dict):
    ids = payload.get("ids", [])
    if not ids:
        raise HTTPException(status_code=400, detail="No contact IDs provided")
        
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    obj_ids = [ObjectId(i) for i in ids if ObjectId.is_valid(i)]
    res = await db.contacts.delete_many({"_id": {"$in": obj_ids}})
    return {"success": True, "deleted_count": res.deleted_count}

@router.get("/tags")
async def list_unique_tags():
    db = await get_db()
    if db is None:
        return []
    tags = await db.contacts.distinct("tags")
    return [t for t in tags if t]

@router.get("/export")
async def export_contacts_csv():
    db = await get_db()
    if db is None:
        raise HTTPException(status_code=503, detail="Database not connected")
    cursor = db.contacts.find({}).sort("created_at", -1)
    contacts = await cursor.to_list(length=100000)
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Email", "Name", "Company", "Tags", "Status", "Created At"])
    
    for c in contacts:
        writer.writerow([
            c.get("email", ""),
            c.get("name", ""),
            c.get("company", ""),
            "; ".join(c.get("tags", [])),
            c.get("status", "active"),
            c.get("created_at", "")
        ])
        
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=clients_contacts.csv"}
    )
