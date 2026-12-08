import os
import re
import html
import base64
import logging
from typing import Optional, List, Tuple
from app.config import settings
from app.models import FileAttachment, GraphicFlyerConfig
from app.services.translation_service import LABEL_TO_LANG_CODE, SUPPORTED_LANGUAGES, get_ui_text

logger = logging.getLogger("bulk_mailer.template")

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")

FESTIVAL_ACCENT_PRESETS = {
    "diwali": {
        "id": "diwali",
        "name": "Diwali (Diyas / প্রদীপ)",
        "asset_url": "/uploads/festival_assets/diwali_diyas.png",
        "alt": "Festive Diwali Diyas",
        "default_bg": "#7c1912",
        "text_color": "#ffffff"
    },
    "christmas": {
        "id": "christmas",
        "name": "Christmas (Bells / বড়দিন)",
        "asset_url": "/uploads/festival_assets/christmas_bells.png",
        "alt": "Christmas Bells",
        "default_bg": "#881337",
        "text_color": "#ffffff"
    },
    "new_year": {
        "id": "new_year",
        "name": "New Year (Celebration / বর্ষবরণ)",
        "asset_url": "/uploads/festival_assets/new_year_celebration.png",
        "alt": "New Year Fireworks & Sparkles",
        "default_bg": "#0f172a",
        "text_color": "#ffffff"
    },
    "independence_day": {
        "id": "independence_day",
        "name": "Independence Day (স্বাধীনতা দিবস)",
        "asset_url": "/uploads/festival_assets/independence_day.png",
        "alt": "Indian Independence Day Tricolor Emblem",
        "default_bg": "#78350f",
        "text_color": "#ffffff"
    },
    "none": {
        "id": "none",
        "name": "No Accent (কোনোটি নয়)",
        "asset_url": None,
        "alt": "",
        "default_bg": "#7c1912",
        "text_color": "#ffffff"
    }
}

PLATFORM_ICONS = {
    "facebook": ("/uploads/social_icons/facebook.png", "social_icon_facebook", "facebook.png", "Facebook"),
    "instagram": ("/uploads/social_icons/instagram.png", "social_icon_instagram", "instagram.png", "Instagram"),
    "linkedin": ("/uploads/social_icons/linkedin.png", "social_icon_linkedin", "linkedin.png", "LinkedIn"),
    "website": ("/uploads/social_icons/website.png", "social_icon_website", "website.png", "Website"),
    "youtube": ("/uploads/social_icons/youtube.png", "social_icon_youtube", "youtube.png", "YouTube"),
    "x": ("/uploads/social_icons/x.png", "social_icon_x", "x.png", "X"),
    "twitter": ("/uploads/social_icons/twitter.png", "social_icon_twitter", "twitter.png", "Twitter"),
    "whatsapp": ("/uploads/social_icons/whatsapp.png", "social_icon_whatsapp", "whatsapp.png", "WhatsApp"),
    "github": ("/uploads/social_icons/github.png", "social_icon_github", "github.png", "GitHub"),
    "telegram": ("/uploads/social_icons/telegram.png", "social_icon_telegram", "telegram.png", "Telegram"),
    "link": ("/uploads/social_icons/link.png", "social_icon_link", "link.png", "Link"),
    "custom": ("/uploads/social_icons/link.png", "social_icon_link", "link.png", "Link"),
}

def get_val(obj, key, default=None):
    """Safely reads attribute whether obj is a Pydantic model, class instance, or dict."""
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)

def resolve_local_image_path(url_or_path: Optional[str]) -> Optional[str]:
    """Resolves local absolute filesystem path for any uploaded image or asset."""
    if not url_or_path:
        return None
    clean = str(url_or_path).split("?")[0].strip()
    if os.path.isabs(clean) and os.path.exists(clean):
        return clean
    if clean.startswith("/uploads/"):
        rel = clean[len("/uploads/"):]
        candidate = os.path.join(UPLOAD_DIR, rel.replace("/", os.sep))
        if os.path.exists(candidate):
            return candidate
    if "uploads/" in clean or "uploads\\" in clean:
        rel = clean.split("uploads/")[-1].split("uploads\\")[-1]
        candidate = os.path.join(UPLOAD_DIR, rel.replace("/", os.sep))
        if os.path.exists(candidate):
            return candidate
    return None

def format_file_size(size_bytes: int) -> str:
    if not size_bytes or size_bytes <= 0:
        return "Attachment"
    if size_bytes < 1024:
        return f"{size_bytes} B"
    elif size_bytes < 1024 * 1024:
        return f"{round(size_bytes / 1024, 1)} KB"
    else:
        return f"{round(size_bytes / (1024 * 1024), 1)} MB"

def format_markdown_to_html(text: str, text_color: str = "#ffffff") -> str:
    """Converts message body to beautiful HTML paragraphs with customizable text color."""
    if not text:
        return ""
    
    safe_text = html.escape(text)
    safe_text = re.sub(r'\*\*(.*?)\*\*', r'<strong style="color: #ffffff;">\1</strong>', safe_text)
    safe_text = re.sub(r'\*(.*?)\*', r'<em>\1</em>', safe_text)
    safe_text = re.sub(r'\[(.*?)\]\((https?://[^\s)]+)\)', r'<a href="\2" style="color: #fde047; text-decoration: underline;" target="_blank">\1</a>', safe_text)
    
    paragraphs = safe_text.split('\n\n')
    formatted = []
    for p in paragraphs:
        p_clean = p.strip()
        if p_clean:
            p_clean = p_clean.replace('\n', '<br/>')
            formatted.append(f'<p style="margin: 0 0 18px 0; color: {text_color}; font-size: 16px; line-height: 1.85; font-family: \'Hind Siliguri\', \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif;">{p_clean}</p>')
    
    return "".join(formatted)

def prepare_flyer_and_assets(
    graphic_flyer: Optional[GraphicFlyerConfig],
    attachments: Optional[List[FileAttachment]],
    for_sending: bool = True
) -> Tuple[GraphicFlyerConfig, List[FileAttachment], dict, list]:
    """
    Bulletproof pipeline for 2nd PDF layout:
    1. Guarantees 2nd PDF festive defaults (Maroon #7c1912, Crisp white #ffffff).
    2. Auto-promotes any uploaded image in attachments to hero_banner_url if hero_banner_url is not set.
    3. Strips ALL hero banner image instances from downloadable attachments so they NEVER arrive as file attachments.
    4. Generates inline CID mappings (cid:hero_banner_graphic, cid:diya_lamps_accent, etc.) and inline attachments payload.
    5. Returns (flyer, clean_attachments, cid_map, inline_attachments).
    """
    # 1. Initialize flyer with 2nd PDF theme defaults
    if not graphic_flyer:
        flyer = GraphicFlyerConfig(
            enabled=True,
            bg_color="#7c1912",
            text_color="#ffffff",
            accent_type="diwali",
            accent_image_url="/uploads/festival_assets/diwali_diyas.png"
        )
    else:
        if isinstance(graphic_flyer, dict):
            flyer = GraphicFlyerConfig(**graphic_flyer)
        elif hasattr(graphic_flyer, 'model_copy'):
            flyer = graphic_flyer.model_copy(deep=True)
        else:
            flyer = GraphicFlyerConfig(**graphic_flyer.model_dump())

        flyer.enabled = True
        if not flyer.bg_color:
            flyer.bg_color = "#7c1912"
        if not flyer.text_color:
            flyer.text_color = "#ffffff"

        # Resolve accent_type if set
        atype = str(get_val(flyer, "accent_type", "") or "").lower().strip()
        if atype and atype in FESTIVAL_ACCENT_PRESETS:
            flyer.accent_image_url = FESTIVAL_ACCENT_PRESETS[atype]["asset_url"]
        elif not flyer.accent_image_url:
            flyer.accent_image_url = "/uploads/festival_assets/diwali_diyas.png"

    # 2. Inspect attachments: Promote image to hero_banner_url & filter out from downloads
    clean_attachments: List[FileAttachment] = []
    promoted_path = None

    if attachments:
        for att in attachments:
            fname = (att.original_name or att.filename or "").lower()
            ext = fname.split(".")[-1]
            is_image = ext in ["png", "jpg", "jpeg", "webp", "gif"]

            # If hero banner is missing and this is an image, promote it!
            if not flyer.hero_banner_url and is_image:
                flyer.hero_banner_url = att.file_path or att.file_url
                promoted_path = flyer.hero_banner_url
                continue

            # If flyer already has a hero banner, check if this attachment is the same file
            if flyer.hero_banner_url:
                hero_clean = str(flyer.hero_banner_url).replace("\\", "/").lower()
                att_path_clean = str(att.file_path or "").replace("\\", "/").lower()
                att_url_clean = str(att.file_url or "").replace("\\", "/").lower()
                att_fname_clean = str(att.filename or "").lower()

                if (att_path_clean and att_path_clean in hero_clean) or \
                   (att_url_clean and att_url_clean in hero_clean) or \
                   (att_fname_clean and att_fname_clean in hero_clean):
                    # Same file as hero banner, do not add to downloadable attachments!
                    continue

            clean_attachments.append(att)

    # 3. Generate CID mappings and inline attachments
    cid_map = {}
    inline_attachments = []

    items = []
    if flyer.hero_banner_url:
        items.append((flyer.hero_banner_url, "hero_banner_graphic", "hero_banner.png"))
    if flyer.accent_image_url:
        fname = os.path.basename(flyer.accent_image_url) or "festive_accent.png"
        items.append((flyer.accent_image_url, "festive_accent_graphic", fname))
    footer_cards = get_val(flyer, "footer_cards", None)
    if footer_cards:
        for idx, card in enumerate(footer_cards):
            card_av = get_val(card, "avatar_url", None)
            if card_av:
                items.append((card_av, f"card_avatar_{idx}", f"avatar_{idx}.png"))

    sl = get_val(flyer, "social_links", None)
    if sl and get_val(sl, "enabled", True):
        seen_icons = set()
        dynamic_links = get_val(sl, "links", None)
        if dynamic_links and len(dynamic_links) > 0:
            for dlink in dynamic_links:
                p_key = (get_val(dlink, "platform", "") or "website").lower()
                icon_info = PLATFORM_ICONS.get(p_key, PLATFORM_ICONS["link"])
                raw_path = get_val(dlink, "icon_url", None) or icon_info[0]
                cid_name = icon_info[1]
                fname = icon_info[2]
                if raw_path not in seen_icons:
                    seen_icons.add(raw_path)
                    items.append((raw_path, cid_name, fname))
        else:
            # Fallback legacy fields
            legacy_fields = [
                ("facebook", get_val(sl, "facebook", None)),
                ("instagram", get_val(sl, "instagram", None)),
                ("linkedin", get_val(sl, "linkedin", None)),
                ("website", get_val(sl, "website", None)),
            ]
            for p_key, p_val in legacy_fields:
                if p_val and str(p_val).strip():
                    icon_info = PLATFORM_ICONS.get(p_key, PLATFORM_ICONS["link"])
                    raw_path = icon_info[0]
                    if raw_path not in seen_icons:
                        seen_icons.add(raw_path)
                        items.append((raw_path, icon_info[1], icon_info[2]))

    for raw_url, cid_name, default_fname in items:
        local_path = resolve_local_image_path(raw_url)
        if local_path and os.path.exists(local_path):
            try:
                with open(local_path, "rb") as f:
                    data = f.read()
                    b64 = base64.b64encode(data).decode("utf-8")
                    fname = os.path.basename(local_path) or default_fname
                    ext = os.path.splitext(fname)[1].lower().replace(".", "")
                    ctype = f"image/{ext}" if ext in ["png", "jpg", "jpeg", "webp", "gif"] else "image/png"
                    if ext == "jpg":
                        ctype = "image/jpeg"

                    if for_sending:
                        cid_str = f"cid:{cid_name}"
                        cid_map[raw_url] = cid_str
                        cid_map[local_path] = cid_str
                        # Also normalized slash variations
                        cid_map[raw_url.replace("\\", "/")] = cid_str
                        cid_map[local_path.replace("\\", "/")] = cid_str
                    else:
                        # For web preview, use base64 data URI so preview modal renders 100% reliably
                        data_uri = f"data:{ctype};base64,{b64}"
                        cid_map[raw_url] = data_uri
                        cid_map[local_path] = data_uri
                        cid_map[raw_url.replace("\\", "/")] = data_uri
                        cid_map[local_path.replace("\\", "/")] = data_uri

                    inline_attachments.append({
                        "filename": fname,
                        "content": b64,
                        "content_id": cid_name,
                        "content_type": ctype,
                        "raw_bytes": data
                    })
            except Exception as e:
                logger.error(f"Failed to read inline flyer asset {local_path}: {e}")

    return flyer, clean_attachments, cid_map, inline_attachments

def render_email_html(
    recipient_name: Optional[str] = "",
    recipient_email: str = "",
    subject: str = "",
    body_markdown: str = "",
    graphic_flyer: Optional[GraphicFlyerConfig] = None,
    attachments: Optional[List[FileAttachment]] = None,
    sender_name: str = "ULMIND",
    cid_map: Optional[dict] = None,
    campaign_id: Optional[str] = None,
    current_lang: Optional[str] = None,
    public_base_url: Optional[str] = None
) -> str:
    if not public_base_url:
        public_base_url = settings.PUBLIC_BASE_URL
    public_base_url = str(public_base_url).rstrip("/")
    """
    Builds a pixel-perfect, responsive HTML email styled identically to the 2nd PDF
    (Gmail - Happy Diwali to You!.pdf):
    - Background: Rich Royal Maroon (#7c1912)
    - Full width Top Hero Banner (GD graphic) flush with container
    - Crisp white Bengali / English typography (#ffffff)
    - Golden sign-off text (#fde047)
    - Centered glowing Diya lamps accent
    - Multi-language white pills
    - Dual social / info cards
    - Clean footer matching the festive container
    """
    greeting_name = recipient_name.strip() if recipient_name else ""
    
    # Process variables
    content_processed = body_markdown or ""
    if greeting_name and greeting_name not in ["there", "Tester", "Alex Morgan"]:
        content_processed = content_processed.replace("{{name}}", html.escape(greeting_name))
    else:
        content_processed = content_processed.replace("{{name}}", "")
    content_processed = content_processed.replace("{{email}}", html.escape(recipient_email))

    # Flyer theme settings
    if not graphic_flyer:
        graphic_flyer = GraphicFlyerConfig(
            enabled=True,
            bg_color="#7c1912",
            text_color="#ffffff",
            accent_image_url="/uploads/diwali_assets/diya_lamps.png"
        )
    elif isinstance(graphic_flyer, dict):
        try:
            graphic_flyer = GraphicFlyerConfig(**graphic_flyer)
        except Exception:
            pass
        
    bg_color = get_val(graphic_flyer, "bg_color", "#7c1912") or "#7c1912"
    text_color = get_val(graphic_flyer, "text_color", "#ffffff") or "#ffffff"

    # Format body & Detect greeting
    content_clean = content_processed.strip()
    match_greeting = re.match(r'^(Hello|Hi|Hey|Dear|আমার প্রিয় দেশবাসী|আমার প্রিয় দেশবাসী|নমস্কার|আসসালামু আলাইকুম)\s*[^,\n]*,?\s*\n*', content_clean, flags=re.IGNORECASE)
    
    greeting_line = ""
    if match_greeting:
        greeting_line = match_greeting.group(0).strip()
        if not greeting_line.endswith(',') and not greeting_line.endswith('!'):
            greeting_line += ','
        content_clean = content_clean[match_greeting.end():].strip()
    elif greeting_name and greeting_name not in ["there", "Tester", "Alex Morgan"]:
        greeting_line = f"Hello {html.escape(greeting_name)},"
        
    body_html = format_markdown_to_html(content_clean, text_color=text_color)
    
    # ================== 1. TOP HERO BANNER (GD Graphic) ==================
    hero_banner_html = ""
    if graphic_flyer.hero_banner_url:
        b_raw = graphic_flyer.hero_banner_url
        b_clean = str(b_raw).replace("\\", "/")
        b_src = None
        if cid_map:
            b_src = cid_map.get(b_raw) or cid_map.get(b_clean) or cid_map.get(resolve_local_image_path(b_raw))
        if not b_src:
            b_src = b_raw
            if os.path.isabs(str(b_src)):
                rel = str(b_src).replace("\\", "/").split("uploads/")[-1]
                b_src = f"/uploads/{rel}"
                
        b_url = html.escape(str(b_src))
        hero_banner_html = f"""
        <tr>
            <td align="center" style="padding: 0; background-color: {bg_color}; line-height: 0; border-top-left-radius: 12px; border-top-right-radius: 12px; overflow: hidden;">
                <img src="{b_url}" alt="{html.escape(subject)}" width="620" style="display: block; width: 100%; max-width: 620px; height: auto; border: 0; outline: none; text-decoration: none; border-top-left-radius: 12px; border-top-right-radius: 12px;" />
            </td>
        </tr>
        """
    else:
        # Subtle festive top badge when no hero graphic is uploaded
        clean_sender = sender_name.strip() if sender_name else "Festival Greetings"
        hero_banner_html = f"""
        <tr>
            <td align="center" style="padding: 32px 36px 12px 36px; background-color: {bg_color}; text-align: center;">
                <div style="display: inline-block; padding: 6px 18px; border-radius: 20px; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.25); color: #fef08a; font-size: 13px; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase;">
                    &#x2728; {html.escape(clean_sender)}
                </div>
            </td>
        </tr>
        """

    # ================== 2. ACCENT IMAGE (Diyas Centered Illustration) ==================
    accent_html = ""
    if graphic_flyer.accent_image_url:
        acc_raw = graphic_flyer.accent_image_url
        acc_clean = str(acc_raw).replace("\\", "/")
        acc_src = None
        if cid_map:
            acc_src = cid_map.get(acc_raw) or cid_map.get(acc_clean) or cid_map.get(resolve_local_image_path(acc_raw))
        if not acc_src:
            acc_src = acc_raw
            if os.path.isabs(str(acc_src)):
                rel = str(acc_src).replace("\\", "/").split("uploads/")[-1]
                acc_src = f"/uploads/{rel}"
                
        acc_url = html.escape(str(acc_src))
        
        # Responsive accent width based on festival type
        acc_width = "220"
        acc_alt = "Festive Accent"
        raw_lower = str(acc_raw).lower()
        if "christmas" in raw_lower:
            acc_width = "210"
            acc_alt = "Christmas Bells"
        elif "new_year" in raw_lower:
            acc_width = "230"
            acc_alt = "New Year Celebration"
        elif "independence" in raw_lower:
            acc_width = "215"
            acc_alt = "Indian Independence Day Emblem"
        elif "diya" in raw_lower or "diwali" in raw_lower:
            acc_width = "220"
            acc_alt = "Diwali Diyas"
        elif "custom_accent" in raw_lower:
            acc_width = "220"
            acc_alt = "Custom Festive Accent"
            
        accent_html = f"""
        <div style="text-align: center; margin: 32px 0 24px 0;">
            <img src="{acc_url}" alt="{acc_alt}" width="{acc_width}" style="display: inline-block; max-width: {acc_width}px; width: 100%; height: auto; border: 0; outline: none;" />
        </div>
        """
        
    # ================== 3. SIGN OFF / SIGNATURE ==================
    sign_off_html = ""
    if graphic_flyer.sign_off_name:
        formatted_sign = html.escape(graphic_flyer.sign_off_name).replace('\n', '<br/>')
        sign_off_html = f"""
        <div style="margin: 28px 0 20px 0; font-size: 16px; font-weight: 600; color: #fde047; line-height: 1.6; font-family: 'Hind Siliguri', 'Segoe UI', sans-serif;">
            {formatted_sign}
        </div>
        """

    # ================== 4. PILL BUTTONS (Multi-Language Switcher) ==================
    buttons_html = ""
    flyer_buttons = get_val(graphic_flyer, "buttons", None)
    if flyer_buttons and len(flyer_buttons) > 0:
        pills = []
        for btn in flyer_buttons:
            raw_label = str(get_val(btn, "label", "") or "").strip()
            if not raw_label:
                continue
            lbl = html.escape(raw_label)
            # Find matching language code
            lang_code = LABEL_TO_LANG_CODE.get(raw_label) or LABEL_TO_LANG_CODE.get(get_val(btn, "label"))
            
            btn_url = get_val(btn, "url") or "#"
            if btn_url in ["#", "", None]:
                target_code = lang_code or "en"
                if campaign_id:
                    btn_url = f"{public_base_url}/view/{campaign_id}?lang={target_code}"
                else:
                    btn_url = f"{public_base_url}/view/preview?lang={target_code}"
                    
            url_escaped = html.escape(btn_url)
            is_active = bool(current_lang and lang_code and current_lang.lower() == lang_code.lower())
            
            if is_active:
                pills.append(f"""
                <a href="{url_escaped}" target="_blank" data-lang="{lang_code or ''}" style="display: inline-block; background-color: #fef08a; color: #7c1912; font-size: 12px; font-weight: 800; text-decoration: none; padding: 7px 14px; border-radius: 6px; margin: 4px 3px; box-shadow: 0 0 0 2px #ffffff, 0 2px 5px rgba(0,0,0,0.25);">
                    ✓ {lbl}
                </a>
                """)
            else:
                pills.append(f"""
                <a href="{url_escaped}" target="_blank" data-lang="{lang_code or ''}" style="display: inline-block; background-color: #ffffff; color: {bg_color}; font-size: 12px; font-weight: 700; text-decoration: none; padding: 7px 14px; border-radius: 6px; margin: 4px 3px; box-shadow: 0 1px 3px rgba(0,0,0,0.18);">
                    {lbl}
                </a>
                """)
        joined_pills = "".join(pills)
        
        btn_title = html.escape(get_val(graphic_flyer, "buttons_title", "এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন") or "এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন")
        buttons_html = f"""
        <div style="margin: 36px 0 24px 0; padding-top: 24px; border-top: 1px solid rgba(255,255,255,0.2); text-align: center;">
            <div style="font-size: 15px; font-weight: 700; color: #fef08a; margin-bottom: 14px; font-family: 'Hind Siliguri', 'Segoe UI', sans-serif;">
                {btn_title}
            </div>
            <div style="line-height: 2.2;">
                {joined_pills}
            </div>
        </div>
        """

    # ================== 5. SOCIAL MEDIA & WEBSITE LINKS ==================
    social_links_html = ""
    sl = getattr(graphic_flyer, "social_links", None)
    if sl and getattr(sl, "enabled", True):
        social_items = []
        target_links = []
        dynamic_links = getattr(sl, "links", None)
        
        if dynamic_links and len(dynamic_links) > 0:
            for dl in dynamic_links:
                url = getattr(dl, "url", "")
                if url and str(url).strip() and str(url).strip() != "#":
                    p_key = (getattr(dl, "platform", "") or "website").lower()
                    icon_info = PLATFORM_ICONS.get(p_key, PLATFORM_ICONS["link"])
                    label = getattr(dl, "label", "") or icon_info[3]
                    img_path = getattr(dl, "icon_url", None) or icon_info[0]
                    target_links.append((p_key, label, url, img_path))
        else:
            # Legacy fallback
            platforms = [
                ("website", "Website", getattr(sl, "website", ""), "/uploads/social_icons/website.png"),
                ("facebook", "Facebook", getattr(sl, "facebook", ""), "/uploads/social_icons/facebook.png"),
                ("instagram", "Instagram", getattr(sl, "instagram", ""), "/uploads/social_icons/instagram.png"),
                ("linkedin", "LinkedIn", getattr(sl, "linkedin", ""), "/uploads/social_icons/linkedin.png"),
            ]
            for p_key, p_label, p_url, p_img in platforms:
                if p_url and str(p_url).strip():
                    target_links.append((p_key, p_label, p_url, p_img))

        for p_key, p_label, p_url, p_img in target_links:
            clean_url = str(p_url).strip()
            if not clean_url.startswith("http://") and not clean_url.startswith("https://") and not clean_url.startswith("mailto:") and not clean_url.startswith("tel:"):
                clean_url = "https://" + clean_url
                
            p_src = None
            if cid_map:
                p_src = cid_map.get(p_img) or cid_map.get(resolve_local_image_path(p_img))
            if not p_src:
                p_src = p_img
                
            icon_src = html.escape(str(p_src))
            href_url = html.escape(clean_url)
            lbl_escaped = html.escape(p_label)
            
            social_items.append(f"""
            <a href="{href_url}" target="_blank" style="display: inline-block; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.28); border-radius: 8px; padding: 7px 14px; text-decoration: none; color: #ffffff; font-size: 13px; font-weight: 600; margin: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.15); vertical-align: middle;">
                <img src="{icon_src}" alt="{lbl_escaped}" width="16" height="16" style="display: inline-block; vertical-align: -2px; margin-right: 7px; border: 0;" />
                <span style="color: #ffffff; font-size: 13px; font-weight: 600; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">{lbl_escaped}</span>
            </a>
            """)
            
        if social_items:
            title_text = html.escape(getattr(sl, "title", "আমাদের সাথে যুক্ত থাকুন") or "আমাদের সাথে যুক্ত থাকুন")
            social_links_html = f"""
            <div style="margin: 28px 0 16px 0; padding-top: 22px; border-top: 1px solid rgba(255,255,255,0.18); text-align: center;">
                <div style="font-size: 13px; font-weight: 700; color: #fef08a; margin-bottom: 12px; letter-spacing: 0.5px; text-transform: uppercase; font-family: 'Hind Siliguri', 'Segoe UI', sans-serif;">
                    {title_text}
                </div>
                <div style="text-align: center; line-height: 2.2;">
                    {"".join(social_items)}
                </div>
            </div>
            """

    # ================== 6. DUAL FOOTER CARDS (Legacy Fallback) ==================
    footer_cards_html = ""
    flyer_cards = get_val(graphic_flyer, "footer_cards", None)
    if flyer_cards and len(flyer_cards) > 0:
        cards_rows = []
        for idx, card in enumerate(flyer_cards):
            ctitle = html.escape(str(get_val(card, "title", "") or ""))
            csub = html.escape(str(get_val(card, "subtitle", "") or ""))
            curl = html.escape(str(get_val(card, "url", "#") or "#"))
            
            c_raw_av = get_val(card, "avatar_url", None)
            c_clean_av = str(c_raw_av).replace("\\", "/") if c_raw_av else ""
            c_av_src = None
            if cid_map and c_raw_av:
                c_av_src = cid_map.get(c_raw_av) or cid_map.get(c_clean_av) or cid_map.get(resolve_local_image_path(c_raw_av))
            if not c_av_src and c_raw_av:
                c_av_src = c_raw_av
                if os.path.isabs(str(c_av_src)):
                    rel = str(c_av_src).replace("\\", "/").split("uploads/")[-1]
                    c_av_src = f"/uploads/{rel}"
                    
            avatar_img = f'<img src="{html.escape(str(c_av_src))}" width="38" height="38" style="display: block; border-radius: 50%;" />' if c_av_src else '&#128172;'
            
            cards_rows.append(f"""
            <td width="50%" valign="top" style="padding: 6px;">
                <a href="{curl}" target="_blank" style="display: block; text-decoration: none; background: rgba(0,0,0,0.25); border: 1px solid rgba(255,255,255,0.15); border-radius: 12px; padding: 12px 14px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                        <tr>
                            <td width="42" valign="middle">
                                {avatar_img}
                            </td>
                            <td valign="middle" style="padding-left: 8px;">
                                <div style="font-size: 12px; font-weight: 700; color: #ffffff; line-height: 1.3; font-family: 'Hind Siliguri', 'Segoe UI', sans-serif;">{ctitle}</div>
                                {f'<div style="font-size: 10px; color: rgba(255,255,255,0.7); margin-top: 2px;">{csub}</div>' if csub else ''}
                            </td>
                        </tr>
                    </table>
                </a>
            </td>
            """)
        
        footer_cards_html = f"""
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 20px;">
            <tr>
                {"".join(cards_rows)}
            </tr>
        </table>
        """

    # ================== 6. ATTACHED DOCUMENTS (Only non-image documents) ==================
    attachments_card_html = ""
    if attachments and len(attachments) > 0:
        file_items_html = []
        for att in attachments:
            fname = html.escape(att.original_name or att.filename)
            fsize = format_file_size(att.file_size)
            file_items_html.append(f"""
            <div style="background-color: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; padding: 10px 14px; margin-bottom: 8px;">
                <span style="font-size: 16px;">&#128206;</span>
                <strong style="color: #ffffff; font-size: 13px; margin-left: 6px;">{fname}</strong>
                <span style="font-size: 11px; color: rgba(255,255,255,0.7); margin-left: 6px;">({fsize})</span>
            </div>
            """)
        att_label = html.escape(
            get_ui_text("attached_docs" if len(attachments) > 1 else "attached_doc", current_lang or "en")
        )
        attachments_card_html = f"""
        <div style="margin: 24px 0 16px 0; padding: 16px 18px; background: rgba(0,0,0,0.2); border-radius: 12px; border: 1px solid rgba(255,255,255,0.18);">
            <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #fef08a; margin-bottom: 10px; letter-spacing: 0.5px;">
                &#128206; {len(attachments)} {att_label}
            </div>
            {"".join(file_items_html)}
        </div>
        """

    unsub_label = html.escape(get_ui_text("unsubscribe_text", current_lang or "en"))
    doc_lang = html.escape((current_lang or "en").strip())

    # Assemble Full Document
    full_html = f"""<!DOCTYPE html>
<html lang="{doc_lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{html.escape(subject)}</title>
    <style>
        body, table, td, a {{ -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }}
        table, td {{ mso-table-lspace: 0pt; mso-table-rspace: 0pt; }}
        img {{ -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }}
        body {{ margin: 0; padding: 0; width: 100% !important; background-color: #f1f5f9; font-family: 'Hind Siliguri', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }}
    </style>
</head>
<body style="margin: 0; padding: 24px 8px; background-color: #f1f5f9; color: #334155;">
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
        <tr>
            <td align="center">
                <!-- MAIN FESTIVE CONTAINER (2nd PDF THEME) -->
                <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 620px; background-color: {bg_color}; border-radius: 14px; overflow: hidden; box-shadow: 0 12px 30px -5px rgba(0, 0, 0, 0.25); border: 1px solid rgba(0,0,0,0.15);">
                    
                    <!-- HERO BANNER -->
                    {hero_banner_html}
                    
                    <!-- BODY CONTENT -->
                    <tr>
                        <td style="padding: 32px 36px 36px 36px; background-color: {bg_color};">
                            {f'<h2 style="margin: 0 0 18px 0; font-size: 20px; font-weight: 700; color: #ffffff; font-family: \'Hind Siliguri\', \'Segoe UI\', sans-serif;">{greeting_line}</h2>' if greeting_line else ''}
                            
                            <!-- Paragraphs -->
                            {body_html}
                            
                            <!-- Sign Off -->
                            {sign_off_html}
                            
                            <!-- Accent Image (Diyas) -->
                            {accent_html}
                            
                            <!-- Attached Documents (Non-images only) -->
                            {attachments_card_html}
                            
                            <!-- Language / Quick Link Pills -->
                            {buttons_html}
                            
                            <!-- Social Media & Website Links -->
                            {social_links_html}
                            
                            <!-- Dual Bottom Cards (if any legacy cards present) -->
                            {footer_cards_html}
                        </td>
                    </tr>
                    
                    <!-- FOOTER UNSUBSCRIBE (Clean & matching 2nd PDF) -->
                    <tr>
                        <td style="padding: 20px 24px; background-color: #5c120c; border-top: 1px solid rgba(255,255,255,0.1); font-size: 12px; color: rgba(255,255,255,0.7); text-align: center; line-height: 1.6;">
                            <p style="margin: 0;">
                                <a href="#" style="color: #fef08a; text-decoration: underline;">{unsub_label}</a>
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>"""
    return full_html
