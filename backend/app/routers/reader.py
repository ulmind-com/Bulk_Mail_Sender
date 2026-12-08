import os
import html
import asyncio
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import HTMLResponse
from bson import ObjectId
from app.database import get_db
from app.config import settings
from app.models import GraphicFlyerConfig, FileAttachment, PillButton
from app.services.template_builder import render_email_html, prepare_flyer_and_assets, UPLOAD_DIR
from app.services.translation_service import (
    SUPPORTED_LANGUAGES,
    DEFAULT_BUTTONS_TITLE,
    DEFAULT_SOCIAL_TITLE,
    translate_campaign_content,
    translate_sync,
    translate_ui_or_custom_sync,
    get_ui_text,
    has_bengali_script,
    LANG_CODE_TO_LABEL
)

router = APIRouter(tags=["Web Reader"])

SAMPLE_DEFAULT_BODY = """আমার প্রিয় দেশবাসী,

দীপাবলির পুণ্যলগ্নে আন্তরিক শুভেচ্ছা ও অভিনন্দন জানাই!

এই উৎসব অন্ধকারের বিরুদ্ধে আলোর, অশুভর বিরুদ্ধে শুভর এবং হতাশার বিরুদ্ধে আশার চিরন্তন জয়ের উদযাপন।

দীপাবলি আমাদের সমৃদ্ধ ঐতিহ্য ও পারস্পরিক বন্ধনকে আরও সুদৃঢ় করার এক বিশেষ উপলক্ষ্য।

দীপাবলির এই শুভক্ষণ প্রতিটি ঘরে সুখ, সমৃদ্ধি ও সম্প্রীতি নিয়ে আসুক এই প্রার্থনা করি।

এই উৎসব আমাদের সকলকে সংবেদনশীল হতে, ইতিবাচক মনোভাব গ্রহণ করতে এবং এক উজ্জ্বল ভবিষ্যৎ গড়ার লক্ষ্যে এগিয়ে যেতে অনুপ্রাণিত করুক।

আসুন নতুন উদ্যম ও দৃঢ় সংকল্প নিয়ে এক সমৃদ্ধ ও বিকশিত ভারত গড়ার পথে এগিয়ে চলি।

আপনাদের সকলকে আরও একবার জানাই দীপাবলির আন্তরিক শুভেচ্ছা!"""

def build_reader_page_wrapper(
    email_html: str,
    campaign_id: str,
    current_lang: str,
    subject: str
) -> str:
    """
    Wraps the email HTML into a full standalone web reader page
    with a sticky modern top language navigation bar.
    """
    lang_pills = []
    for l in SUPPORTED_LANGUAGES:
        code = l["code"]
        lbl = l["label"]
        active = "active" if code == current_lang else ""
        link_url = f"/view/{campaign_id}?lang={code}"
        lang_pills.append(f"""
        <a href="{link_url}" class="lang-btn {active}" data-lang="{code}">
            {lbl}
        </a>
        """)

    pills_html = "\n".join(lang_pills)
    safe_subject = html.escape(subject or "Letter Reader")
    nav_lang_label = html.escape(get_ui_text("nav_language_label", current_lang))
    print_btn_label = html.escape(get_ui_text("print_pdf_label", current_lang))

    return f"""<!DOCTYPE html>
<html lang="{current_lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{safe_subject} - Multi-Language Reader</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Tamil:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&family=Noto+Sans+Gujarati:wght@400;600;700&display=swap" rel="stylesheet">
    <style>
        * {{ box-sizing: border-box; }}
        body {{
            margin: 0;
            padding: 0;
            background-color: #1a0505;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            color: #ffffff;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
        }}
        
        /* Sticky Top Language Bar */
        .top-nav-bar {{
            position: sticky;
            top: 0;
            z-index: 999;
            width: 100%;
            background: rgba(30, 8, 8, 0.94);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            border-bottom: 1px solid rgba(254, 240, 138, 0.25);
            box-shadow: 0 4px 20px rgba(0,0,0,0.5);
            padding: 10px 16px;
        }}
        .nav-inner {{
            max-width: 900px;
            margin: 0 auto;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
        }}
        .brand-title {{
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 13px;
            font-weight: 700;
            color: #fef08a;
            letter-spacing: 0.5px;
            text-transform: uppercase;
        }}
        .lang-scroll-container {{
            display: flex;
            align-items: center;
            gap: 6px;
            overflow-x: auto;
            max-width: 100%;
            padding: 4px 2px;
            scrollbar-width: thin;
            scrollbar-color: #fef08a rgba(255,255,255,0.1);
        }}
        .lang-scroll-container::-webkit-scrollbar {{
            height: 4px;
        }}
        .lang-scroll-container::-webkit-scrollbar-thumb {{
            background: #fef08a;
            border-radius: 4px;
        }}
        .lang-btn {{
            display: inline-flex;
            align-items: center;
            background: rgba(255,255,255,0.12);
            color: #ffffff;
            font-size: 12px;
            font-weight: 600;
            text-decoration: none;
            padding: 5px 12px;
            border-radius: 6px;
            border: 1px solid rgba(255,255,255,0.2);
            white-space: nowrap;
            transition: all 0.2s ease;
        }}
        .lang-btn:hover {{
            background: rgba(255,255,255,0.25);
            border-color: #fef08a;
            color: #fef08a;
            transform: translateY(-1px);
        }}
        .lang-btn.active {{
            background: #fef08a;
            color: #7c1912;
            font-weight: 800;
            border-color: #ffffff;
            box-shadow: 0 0 10px rgba(254, 240, 138, 0.5);
        }}
        .print-btn {{
            background: rgba(255,255,255,0.1);
            color: #fef08a;
            border: 1px solid rgba(254, 240, 138, 0.4);
            border-radius: 6px;
            padding: 5px 10px;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
            transition: all 0.2s ease;
        }}
        .print-btn:hover {{
            background: #fef08a;
            color: #7c1912;
        }}

        /* Letter Container */
        .reader-content {{
            width: 100%;
            max-width: 700px;
            padding: 20px 12px 60px 12px;
            margin: 0 auto;
        }}
        
        @media print {{
            .top-nav-bar {{ display: none; }}
            body {{ background: transparent; color: #000; }}
            .reader-content {{ padding: 0; }}
        }}
    </style>
</head>
<body>
    <!-- Sticky Top Multi-Language Navigator -->
    <div class="top-nav-bar">
        <div class="nav-inner">
            <div class="brand-title">
                <span>🌐 {nav_lang_label}</span>
            </div>
            <div class="lang-scroll-container">
                {pills_html}
            </div>
            <div>
                <button class="print-btn" onclick="window.print()">🖨️ {print_btn_label}</button>
            </div>
        </div>
    </div>

    <!-- Letter Content matching 2nd PDF layout -->
    <div class="reader-content">
        {email_html}
    </div>

    <script>
        // Smooth language switcher behavior
        console.log("Multi-Language Reader initialized for lang: {current_lang}");
    </script>
</body>
</html>
"""

@router.get("/view/{campaign_id}", response_class=HTMLResponse)
async def view_campaign_in_language(
    campaign_id: str,
    request: Request,
    lang: str = Query("bn", description="Language code e.g. en, hi, gu, bn, ta, etc."),
    email: Optional[str] = Query("client@example.com", description="Recipient email for personalizing footer")
):
    """
    Hosted Web Reader: Displays the campaign letter translated into the chosen language
    with interactive multi-language switching.
    """
    clean_lang = (lang or "bn").lower().strip()
    db = await get_db()
    
    subject = "Happy Diwali to You!"
    body_markdown = SAMPLE_DEFAULT_BODY
    from_name = "ULMIND"
    graphic_flyer_dict = {
        "enabled": True,
        "hero_banner_url": "/uploads/diwali_assets/asset_p0_X13.png",
        "bg_color": "#7c1912",
        "accent_type": "diwali",
        "accent_image_url": "/uploads/festival_assets/diwali_diyas.png",
        "sign_off_name": "আপনাদের,\nনরেন্দ্র মোদি",
        "buttons_title": "এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন",
        "buttons": [
            {"label": l["label"], "url": f"/view/{campaign_id}?lang={l['code']}"}
            for l in SUPPORTED_LANGUAGES
        ],
        "social_links": {
            "enabled": True,
            "title": "আমাদের সাথে যুক্ত থাকুন",
            "links": [
                {"platform": "website", "label": "Website", "url": "https://ulmind.com"},
                {"platform": "facebook", "label": "Facebook", "url": "https://facebook.com"},
                {"platform": "instagram", "label": "Instagram", "url": "https://instagram.com"},
                {"platform": "linkedin", "label": "LinkedIn", "url": "https://linkedin.com"}
            ]
        }
    }
    attachments_list = []
    campaign_doc = None

    # Try fetching campaign from DB if not 'preview'
    if campaign_id != "preview" and db is not None and ObjectId.is_valid(campaign_id):
        campaign_doc = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
        if campaign_doc:
            subject = campaign_doc.get("subject", subject)
            body_markdown = campaign_doc.get("body_markdown", body_markdown)
            from_name = campaign_doc.get("from_name", from_name)
            if campaign_doc.get("graphic_flyer"):
                graphic_flyer_dict = campaign_doc["graphic_flyer"]
            attachments_list = [FileAttachment(**a) for a in campaign_doc.get("attachments", [])]

    # Check or generate translation for selected language
    active_subject = subject
    active_body = body_markdown
    sign_off = graphic_flyer_dict.get("sign_off_name", "")
    active_sign_off = sign_off
    orig_buttons_title = graphic_flyer_dict.get("buttons_title") or DEFAULT_BUTTONS_TITLE
    social_dict = graphic_flyer_dict.get("social_links") if isinstance(graphic_flyer_dict.get("social_links"), dict) else {}
    orig_social_title = (social_dict.get("title") if social_dict else None) or DEFAULT_SOCIAL_TITLE
    active_buttons_title = orig_buttons_title
    active_social_title = orig_social_title

    is_native_bn = clean_lang == "bn" and (has_bengali_script(body_markdown) or has_bengali_script(subject))
    if clean_lang not in ["auto", "original"] and not is_native_bn:
        cached_trans = None
        if campaign_doc and "translations" in campaign_doc and clean_lang in campaign_doc["translations"]:
            cached_trans = campaign_doc["translations"][clean_lang]

        if cached_trans:
            active_subject = cached_trans.get("subject", subject)
            active_body = cached_trans.get("body_markdown", body_markdown)
            active_sign_off = cached_trans.get("sign_off_name", sign_off)
            active_buttons_title = cached_trans.get("buttons_title")
            active_social_title = cached_trans.get("social_title")

            # Upgrade older cached entries that lack translated UI section titles
            missing_updates = {}
            if not active_buttons_title:
                active_buttons_title = await asyncio.to_thread(
                    translate_ui_or_custom_sync, orig_buttons_title, DEFAULT_BUTTONS_TITLE, "buttons_title", clean_lang
                )
                missing_updates[f"translations.{clean_lang}.buttons_title"] = active_buttons_title
            if not active_social_title:
                active_social_title = await asyncio.to_thread(
                    translate_ui_or_custom_sync, orig_social_title, DEFAULT_SOCIAL_TITLE, "social_title", clean_lang
                )
                missing_updates[f"translations.{clean_lang}.social_title"] = active_social_title

            if missing_updates and campaign_doc and db is not None:
                try:
                    await db.campaigns.update_one(
                        {"_id": campaign_doc["_id"]},
                        {"$set": missing_updates}
                    )
                except Exception:
                    pass
        else:
            # Perform translation
            trans_res = await translate_campaign_content(
                subject=subject,
                body_markdown=body_markdown,
                sign_off_name=sign_off,
                target_lang=clean_lang,
                buttons_title=orig_buttons_title,
                social_title=orig_social_title,
            )
            active_subject = trans_res["subject"]
            active_body = trans_res["body_markdown"]
            active_sign_off = trans_res["sign_off_name"]
            active_buttons_title = trans_res.get("buttons_title") or orig_buttons_title
            active_social_title = trans_res.get("social_title") or orig_social_title

            # Cache to DB asynchronously
            if campaign_doc and db is not None:
                try:
                    await db.campaigns.update_one(
                        {"_id": campaign_doc["_id"]},
                        {"$set": {f"translations.{clean_lang}": trans_res}}
                    )
                except Exception:
                    pass

    # Build flyer with translated sign-off, section titles, and dynamic language URLs
    flyer_obj = GraphicFlyerConfig(**graphic_flyer_dict)
    flyer_obj.sign_off_name = active_sign_off
    flyer_obj.buttons_title = active_buttons_title
    if flyer_obj.social_links is not None:
        flyer_obj.social_links.title = active_social_title
    
    # Assign working language links to buttons
    flyer_obj.buttons = [
        PillButton(label=l["label"], url=f"/view/{campaign_id}?lang={l['code']}")
        for l in SUPPORTED_LANGUAGES
    ]

    ready_flyer, clean_att, preview_cid_map, _ = prepare_flyer_and_assets(
        graphic_flyer=flyer_obj,
        attachments=attachments_list,
        for_sending=False
    )

    rendered_html = render_email_html(
        recipient_name="Recipient",
        recipient_email=email,
        subject=active_subject,
        body_markdown=active_body,
        graphic_flyer=ready_flyer,
        attachments=clean_att,
        sender_name=from_name,
        cid_map=preview_cid_map,
        campaign_id=campaign_id,
        current_lang=clean_lang
    )

    full_page = build_reader_page_wrapper(
        email_html=rendered_html,
        campaign_id=campaign_id,
        current_lang=clean_lang,
        subject=active_subject
    )

    return HTMLResponse(content=full_page, status_code=200)

@router.post("/api/campaigns/translate")
async def translate_text_endpoint(payload: dict):
    """
    On-demand text translation endpoint for the frontend composer and preview modal.
    """
    text = payload.get("text", "")
    target_lang = payload.get("target_lang", "hi")
    if not text or not text.strip():
        return {"translated": ""}
        
    translated = await translate_campaign_content(
        subject=payload.get("subject", ""),
        body_markdown=text,
        sign_off_name=payload.get("sign_off_name", ""),
        target_lang=target_lang
    )
    return translated
