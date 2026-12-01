import json
import logging
import urllib.parse
import urllib.request
import asyncio
from typing import Dict, Any, Optional

logger = logging.getLogger("bulk_mailer.translation")

SUPPORTED_LANGUAGES = [
    {"code": "en", "label": "English", "name": "English"},
    {"code": "bn", "label": "বাংলা", "name": "Bengali"},
    {"code": "hi", "label": "हिन्दी", "name": "Hindi"},
    {"code": "gu", "label": "ગુજરાતી", "name": "Gujarati"},
    {"code": "or", "label": "ଓଡ଼ିଆ", "name": "Odia"},
    {"code": "pa", "label": "ਪੰਜਾਬੀ", "name": "Punjabi"},
    {"code": "ta", "label": "தமிழ்", "name": "Tamil"},
    {"code": "mr", "label": "मराठी", "name": "Marathi"},
    {"code": "te", "label": "తెలుగు", "name": "Telugu"},
    {"code": "ml", "label": "മലയാളം", "name": "Malayalam"},
    {"code": "as", "label": "অসমীয়া", "name": "Assamese"},
    {"code": "kn", "label": "ಕನ್ನಡ", "name": "Kannada"},
    {"code": "ur", "label": "اردو", "name": "Urdu"},
    {"code": "ne", "label": "नेपाली", "name": "Nepali"},
    {"code": "mni", "label": "মণিপুরী", "name": "Manipuri"},
]

# Quick lookup by code or label
LANG_CODE_TO_LABEL = {item["code"]: item["label"] for item in SUPPORTED_LANGUAGES}
LABEL_TO_LANG_CODE = {item["label"]: item["code"] for item in SUPPORTED_LANGUAGES}

# In-memory translation cache to prevent repeated external network requests
_TRANSLATION_CACHE: Dict[str, str] = {}

def get_cache_key(text: str, target_lang: str) -> str:
    return f"{target_lang}:{hash(text.strip())}"

def translate_sync(text: str, target_lang: str = "hi", source_lang: str = "auto") -> str:
    """
    Translates text synchronously using the free Google Translate service.
    Preserves newlines, paragraphs, and formatting.
    """
    if not text or not text.strip():
        return text or ""
    
    clean_text = text.strip()
    cache_key = get_cache_key(clean_text, target_lang)
    if cache_key in _TRANSLATION_CACHE:
        return _TRANSLATION_CACHE[cache_key]

    # Google Translate language fallback mapping
    target_code = target_lang.lower().split("-")[0]
    if target_code == "mni":
        target_code = "bn"  # Fallback Manipuri to Bengali script if unsupported
        
    try:
        url = "https://translate.googleapis.com/translate_a/single?" + urllib.parse.urlencode({
            "client": "gtx",
            "sl": source_lang,
            "tl": target_code,
            "dt": "t",
            "q": clean_text
        })
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            }
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data and isinstance(data, list) and len(data) > 0 and isinstance(data[0], list):
                translated = "".join([segment[0] for segment in data[0] if segment and segment[0]])
                if translated:
                    _TRANSLATION_CACHE[cache_key] = translated
                    return translated
    except Exception as e:
        logger.warning(f"Translation failed for lang {target_lang}: {e}")
        
    return text

async def translate_text_async(text: str, target_lang: str = "hi") -> str:
    """Async wrapper around translation."""
    if not text or not text.strip():
        return text
    return await asyncio.to_thread(translate_sync, text, target_lang)

async def translate_campaign_content(
    subject: str,
    body_markdown: str,
    sign_off_name: Optional[str] = "",
    target_lang: str = "en"
) -> Dict[str, str]:
    """
    Translates subject, body markdown, and sign-off name into the target language.
    """
    if not target_lang or target_lang in ["bn", "auto"]:
        # If target matches source or is empty, return original
        return {
            "subject": subject,
            "body_markdown": body_markdown,
            "sign_off_name": sign_off_name or ""
        }

    sub_task = asyncio.to_thread(translate_sync, subject, target_lang)
    body_task = asyncio.to_thread(translate_sync, body_markdown, target_lang)
    sign_task = asyncio.to_thread(translate_sync, sign_off_name or "", target_lang) if sign_off_name else None

    sub_trans, body_trans = await asyncio.gather(sub_task, body_task)
    sign_trans = (await sign_task) if sign_task else sign_off_name or ""

    return {
        "subject": sub_trans,
        "body_markdown": body_trans,
        "sign_off_name": sign_trans
    }
