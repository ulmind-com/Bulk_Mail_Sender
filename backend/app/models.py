from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

class ContactBase(BaseModel):
    email: str
    name: Optional[str] = ""
    company: Optional[str] = ""
    tags: List[str] = []
    status: str = "active"
    notes: Optional[str] = ""

class ContactCreate(ContactBase):
    pass

class ContactUpdate(BaseModel):
    name: Optional[str] = None
    company: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class ContactResponse(ContactBase):
    id: str
    created_at: datetime
    updated_at: datetime

class BulkContactImport(BaseModel):
    raw_text: Optional[str] = None
    tags: List[str] = []

class FileAttachment(BaseModel):
    filename: str
    original_name: str
    file_size: int = 0
    file_url: Optional[str] = None
    content_type: Optional[str] = "application/octet-stream"
    file_path: Optional[str] = None

class PillButton(BaseModel):
    label: str
    url: Optional[str] = "#"

class DynamicSocialLink(BaseModel):
    id: Optional[str] = None
    platform: str = "website"  # website, facebook, instagram, linkedin, youtube, x, twitter, whatsapp, github, telegram, custom
    label: str = "Website"
    url: str = "#"
    icon_url: Optional[str] = None

class SocialLinks(BaseModel):
    enabled: bool = True
    title: Optional[str] = "আমাদের সাথে যুক্ত থাকুন"
    links: List[DynamicSocialLink] = []
    # Backwards compatibility attributes
    facebook: Optional[str] = ""
    instagram: Optional[str] = ""
    linkedin: Optional[str] = ""
    website: Optional[str] = ""

class FooterCard(BaseModel):
    avatar_url: Optional[str] = None
    title: str
    subtitle: Optional[str] = ""
    url: Optional[str] = "#"

class GraphicFlyerConfig(BaseModel):
    enabled: bool = True
    hero_banner_url: Optional[str] = None
    bg_color: str = "#7c1912"  # Festive Royal Maroon like the 2nd PDF
    text_color: str = "#ffffff"
    accent_type: Optional[str] = "diwali"  # "diwali", "christmas", "new_year", "independence_day", "none", "custom"
    accent_image_url: Optional[str] = None
    sign_off_name: Optional[str] = ""
    buttons_title: Optional[str] = ""
    buttons: List[PillButton] = []
    footer_cards: List[FooterCard] = []
    social_links: Optional[SocialLinks] = None

class CampaignCreate(BaseModel):
    title: str
    subject: str
    from_name: Optional[str] = None
    from_email: Optional[str] = None
    preview_text: Optional[str] = None
    body_markdown: Optional[str] = ""
    graphic_flyer: Optional[GraphicFlyerConfig] = None
    attachments: List[FileAttachment] = []
    target_type: str = "all"  # "all", "tags", "selected", "single"
    target_tags: List[str] = []
    recipient_ids: List[str] = []
    single_email: Optional[str] = None

class CampaignResponse(BaseModel):
    id: str
    title: str
    subject: str
    from_name: Optional[str] = ""
    from_email: Optional[str] = ""
    status: str = "draft"
    total_recipients: int = 0
    sent_count: int = 0
    failed_count: int = 0
    body_markdown: Optional[str] = ""
    graphic_flyer: Optional[GraphicFlyerConfig] = None
    attachments: List[FileAttachment] = []
    created_at: datetime
    updated_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None

class CampaignLogEntry(BaseModel):
    id: str
    campaign_id: str
    contact_email: str
    contact_name: Optional[str] = ""
    status: str
    resend_id: Optional[str] = None
    error_message: Optional[str] = None
    sent_at: datetime

class TestEmailRequest(BaseModel):
    to_email: str
    subject: str = "Test: Project Deliverables & Flyer"
    from_name: Optional[str] = None
    from_email: Optional[str] = None
    body_markdown: Optional[str] = ""
    graphic_flyer: Optional[GraphicFlyerConfig] = None
    attachments: List[FileAttachment] = []

class SettingsUpdate(BaseModel):
    email_provider: Optional[str] = "resend"
    default_from_email: Optional[str] = None
    default_from_name: Optional[str] = None
    smtp_host: Optional[str] = None
    smtp_port: Optional[int] = None
    smtp_user: Optional[str] = None
    smtp_password: Optional[str] = None
    smtp_use_tls: Optional[bool] = None
    social_links: Optional[SocialLinks] = None

class SettingsResponse(BaseModel):
    email_provider: str = "resend"
    resend_api_key_configured: bool
    resend_api_key_masked: str
    default_from_email: str = ""
    default_from_name: str = ""
    mongodb_connected: bool
    mongodb_error: Optional[str] = None
    database_name: str
    mongodb_cluster: Optional[str] = "cluster0.rxphxq0.mongodb.net"
    client_ip: Optional[str] = None
    smtp_configured: bool = False
    smtp_host: Optional[str] = ""
    smtp_port: Optional[int] = None
    smtp_user: Optional[str] = ""
    smtp_user_masked: Optional[str] = None
    resend_account_email: Optional[str] = None
    social_links: Optional[SocialLinks] = None
