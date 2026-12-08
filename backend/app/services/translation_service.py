import json
import logging
import re
import unicodedata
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

DEFAULT_BUTTONS_TITLE = "এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন"
DEFAULT_SOCIAL_TITLE = "আমাদের সাথে যুক্ত থাকুন"

UI_TRANSLATIONS: Dict[str, Dict[str, str]] = {
    "en": {
        "nav_language_label": "Select Language:",
        "print_pdf_label": "Print / PDF",
        "buttons_title": "Read this letter in your preferred language",
        "social_title": "Connect with us",
        "unsubscribe_text": "Click Here to unsubscribe from this newsletter.",
        "attached_docs": "Attached Documents",
        "attached_doc": "Attached Document",
    },
    "bn": {
        "nav_language_label": "ভাষা পরিবর্তন করুন:",
        "print_pdf_label": "প্রিন্ট / PDF",
        "buttons_title": "এই পত্রটি আপনার পছন্দের ভাষায় পড়ুন",
        "social_title": "আমাদের সাথে যুক্ত থাকুন",
        "unsubscribe_text": "এই নিউজলেটার থেকে আনসাবস্ক্রাইব করতে এখানে ক্লিক করুন।",
        "attached_docs": "সংযুক্ত নথি",
        "attached_doc": "সংযুক্ত নথি",
    },
    "hi": {
        "nav_language_label": "भाषा चुनें:",
        "print_pdf_label": "प्रिंट / PDF",
        "buttons_title": "यह पत्र अपनी पसंदीदा भाषा में पढ़ें",
        "social_title": "हमसे जुड़ें",
        "unsubscribe_text": "इस न्यूज़लेटर से सदस्यता समाप्त करने के लिए यहाँ क्लिक करें।",
        "attached_docs": "संलग्न दस्तावेज़",
        "attached_doc": "संलग्न दस्तावेज़",
    },
    "gu": {
        "nav_language_label": "ભાષા પસંદ કરો:",
        "print_pdf_label": "પ્રિન્ટ / PDF",
        "buttons_title": "આ પત્ર તમારી પસંદગીની ભાષામાં વાંચો",
        "social_title": "અમારી સાથે જોડાઓ",
        "unsubscribe_text": "આ ન્યૂઝલેટરમાંથી અનસબ્સ્ક્રાઇબ કરવા અહીં ક્લિક કરો.",
        "attached_docs": "જોડાયેલ દસ્તાવેજો",
        "attached_doc": "જોડાયેલ દસ્તાવેજ",
    },
    "or": {
        "nav_language_label": "ଭାଷା ବାଛନ୍ତୁ:",
        "print_pdf_label": "ପ୍ରିଣ୍ଟ / PDF",
        "buttons_title": "ଏହି ପତ୍ରଟି ଆପଣଙ୍କ ପସନ୍ଦର ଭାଷାରେ ପଢ଼ନ୍ତୁ",
        "social_title": "ଆମ ସହିତ ଯୋଡ଼ି ହୁଅନ୍ତୁ",
        "unsubscribe_text": "ଏହି ନ୍ୟୁଜଲେଟରରୁ ଅନସବସ୍କ୍ରାଇବ୍ କରିବାକୁ ଏଠାରେ କ୍ଲିକ୍ କରନ୍ତୁ।",
        "attached_docs": "ସଂଲଗ୍ନ ଦସ୍ତାବେଜଗୁଡ଼ିକ",
        "attached_doc": "ସଂଲଗ୍ନ ଦସ୍ତାବେଜ",
    },
    "pa": {
        "nav_language_label": "ਭਾਸ਼ਾ ਚੁਣੋ:",
        "print_pdf_label": "ਪ੍ਰਿੰਟ / PDF",
        "buttons_title": "ਇਹ ਪੱਤਰ ਆਪਣੀ ਮਨਪਸੰਦ ਭਾਸ਼ਾ ਵਿੱਚ ਪੜ੍ਹੋ",
        "social_title": "ਸਾਡੇ ਨਾਲ ਜੁੜੋ",
        "unsubscribe_text": "ਇਸ ਨਿਊਜ਼ਲੈਟਰ ਤੋਂ ਅਨਸਬਸਕ੍ਰਾਈਬ ਕਰਨ ਲਈ ਇੱਥੇ ਕਲਿੱਕ ਕਰੋ।",
        "attached_docs": "ਨੱਥੀ ਦਸਤਾਵੇਜ਼",
        "attached_doc": "ਨੱਥੀ ਦਸਤਾਵੇਜ਼",
    },
    "ta": {
        "nav_language_label": "மொழியைத் தேர்ந்தெடுக்கவும்:",
        "print_pdf_label": "அச்சிடு / PDF",
        "buttons_title": "இந்தக் கடிதத்தை உங்கள் விருப்பமான மொழியில் படிக்கவும்",
        "social_title": "எங்களுடன் இணையுங்கள்",
        "unsubscribe_text": "இந்த செய்திமடலிலிருந்து குழுவிலக இங்கே கிளிக் செய்யவும்.",
        "attached_docs": "இணைக்கப்பட்ட ஆவணங்கள்",
        "attached_doc": "இணைக்கப்பட்ட ஆவணம்",
    },
    "mr": {
        "nav_language_label": "भाषा निवडा:",
        "print_pdf_label": "प्रिंट / PDF",
        "buttons_title": "हे पत्र तुमच्या पसंतीच्या भाषेत वाचा",
        "social_title": "आमच्याशी जोडून घ्या",
        "unsubscribe_text": "या न्यूजलेटरमधून अनसब्स्क्राईब करण्यासाठी येथे क्लिक करा.",
        "attached_docs": "संलग्न दस्तऐवज",
        "attached_doc": "संलग्न दस्तऐवज",
    },
    "te": {
        "nav_language_label": "భాషను ఎంచుకోండి:",
        "print_pdf_label": "ప్రింట్ / PDF",
        "buttons_title": "ఈ లేఖను మీకు నచ్చిన భాషలో చదవండి",
        "social_title": "మాతో కనెక్ట్ అవ్వండి",
        "unsubscribe_text": "ఈ వార్తాలేఖ నుండి అన్‌సబ్‌స్క్రైబ్ చేయడానికి ఇక్కడ క్లిక్ చేయండి.",
        "attached_docs": "జోడించిన పత్రాలు",
        "attached_doc": "జోడించిన పత్రం",
    },
    "ml": {
        "nav_language_label": "ഭാഷ തിരഞ്ഞെടുക്കുക:",
        "print_pdf_label": "പ്രിന്റ് / PDF",
        "buttons_title": "ഈ കത്ത് നിങ്ങളുടെ ഇഷ്ടപ്പെട്ട ഭാഷയിൽ വായിക്കുക",
        "social_title": "ഞങ്ങളുമായി ബന്ധപ്പെടുക",
        "unsubscribe_text": "ഈ വാർത്താക്കുറിപ്പിൽ നിന്ന് അൺസബ്‌സ്‌ക്രൈബ് ചെയ്യാൻ ഇവിടെ ക്ലിക്ക് ചെയ്യുക.",
        "attached_docs": "അറ്റാച്ച് ചെയ്ത രേഖകൾ",
        "attached_doc": "അറ്റാച്ച് ചെയ്ത രേഖ",
    },
    "as": {
        "nav_language_label": "ভাষা বাছনি কৰক:",
        "print_pdf_label": "প্ৰিণ্ট / PDF",
        "buttons_title": "এই পত্ৰখন আপোনাৰ পচন্দৰ ভাষাত পঢ়ক",
        "social_title": "আমাৰ সৈতে সংযুক্ত হওক",
        "unsubscribe_text": "এই নিউজলেটাৰৰ পৰা আনচাবস্ক্ৰাইব কৰিবলৈ ইয়াত ক্লিক কৰক।",
        "attached_docs": "সংলগ্ন নথিপত্ৰসমূহ",
        "attached_doc": "সংলগ্ন নথিপত্ৰ",
    },
    "kn": {
        "nav_language_label": "ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ:",
        "print_pdf_label": "ಪ್ರಿಂಟ್ / PDF",
        "buttons_title": "ಈ ಪತ್ರವನ್ನು ನಿಮ್ಮ ನೆಚ್ಚಿನ ಭಾಷೆಯಲ್ಲಿ ಓದಿ",
        "social_title": "ನಮ್ಮೊಂದಿಗೆ ಸಂಪರ್ಕ ಸಾಧಿಸಿ",
        "unsubscribe_text": "ಈ ಸುದ್ದಿಪತ್ರದಿಂದ ಅನ್‌ಸಬ್‌ಸ್ಕ್ರೈಬ್ ಮಾಡಲು ಇಲ್ಲಿ ಕ್ಲಿಕ್ ಮಾಡಿ.",
        "attached_docs": "ಲಗತ್ತಿಸಲಾದ ದಾಖಲೆಗಳು",
        "attached_doc": "ಲಗತ್ತಿಸಲಾದ ದಾಖಲೆ",
    },
    "ur": {
        "nav_language_label": "زبان منتخب کریں:",
        "print_pdf_label": "پرنٹ / PDF",
        "buttons_title": "یہ خط اپنی پسندیدہ زبان میں پڑھیں",
        "social_title": "ہمارے ساتھ جڑیں",
        "unsubscribe_text": "اس نیوز لیٹر سے ان سبسکرائب کرنے کے لیے یہاں کلک کریں۔",
        "attached_docs": "منسلک دستاویزات",
        "attached_doc": "منسلک دستاویز",
    },
    "ne": {
        "nav_language_label": "भाषा छान्नुहोस्:",
        "print_pdf_label": "प्रिन्ट / PDF",
        "buttons_title": "यो पत्र आफ्नो मनपर्ने भाषामा पढ्नुहोस्",
        "social_title": "हामीसँग जोडिनुहोस्",
        "unsubscribe_text": "यस न्यूजलेटरबाट अनसब्स्क्राइब गर्न यहाँ क्लिक गर्नुहोस्।",
        "attached_docs": "संलग्न कागजातहरू",
        "attached_doc": "संलग्न कागजात",
    },
    "mni": {
        "nav_language_label": "ভাষা খনবীয়ু:",
        "print_pdf_label": "প্রিণ্ট / PDF",
        "buttons_title": "মসিগী চিঠি অসি অদোম্না পাম্বা লোলদা পাবীয়ু",
        "social_title": "ঐখোয়গা শম্নবীয়ু",
        "unsubscribe_text": "মসিগী নিউজলেটার অসিদগী অনসবস্ক্রাইব তৌনবগীদমক মসিদা ক্লিক তৌবীয়ু।",
        "attached_docs": "নপশিল্লবা চে-চাংশিং",
        "attached_doc": "নপশিল্লবা চে-চাং",
    },
}

def _normalize_lang_code(lang_code: Optional[str]) -> str:
    if not lang_code:
        return "en"
    code = lang_code.lower().strip().split("-")[0]
    if code in ["auto", "original"]:
        return "bn"
    return code if code in UI_TRANSLATIONS else "en"

def get_ui_text(key: str, lang_code: Optional[str]) -> str:
    code = _normalize_lang_code(lang_code)
    return UI_TRANSLATIONS.get(code, UI_TRANSLATIONS["en"]).get(key, UI_TRANSLATIONS["en"].get(key, ""))

def has_bengali_script(text: Optional[str]) -> bool:
    return bool(text and re.search(r"[\u0980-\u09FF]", text))

def _matches_default_text(val: Optional[str], default_text: str) -> bool:
    if not val or not val.strip():
        return True
    norm_val = unicodedata.normalize("NFC", re.sub(r"\s+", " ", val.strip()))
    norm_def = unicodedata.normalize("NFC", re.sub(r"\s+", " ", default_text.strip()))
    # Compare both NFC and NFD so Bengali য় (U+09DF) vs য+় matches reliably
    return (
        norm_val == norm_def
        or unicodedata.normalize("NFD", norm_val) == unicodedata.normalize("NFD", norm_def)
    )

def translate_ui_or_custom_sync(
    text: Optional[str],
    default_bn: str,
    ui_key: str,
    target_lang: str,
) -> str:
    if _matches_default_text(text, default_bn):
        return get_ui_text(ui_key, target_lang)
    return translate_sync(text or "", target_lang)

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
    target_lang: str = "en",
    buttons_title: Optional[str] = None,
    social_title: Optional[str] = None,
) -> Dict[str, str]:
    """
    Translates subject, body markdown, sign-off name, and section headings into the target language.
    """
    if not target_lang or target_lang in ["auto", "original"]:
        return {
            "subject": subject,
            "body_markdown": body_markdown,
            "sign_off_name": sign_off_name or "",
            "buttons_title": buttons_title if buttons_title is not None else DEFAULT_BUTTONS_TITLE,
            "social_title": social_title if social_title is not None else DEFAULT_SOCIAL_TITLE,
        }

    # Fast path when target is Bengali and main copy is already Bengali
    if target_lang == "bn" and (has_bengali_script(body_markdown) or has_bengali_script(subject)):
        return {
            "subject": subject,
            "body_markdown": body_markdown,
            "sign_off_name": sign_off_name or "",
            "buttons_title": (
                get_ui_text("buttons_title", "bn")
                if _matches_default_text(buttons_title, DEFAULT_BUTTONS_TITLE)
                else (buttons_title or DEFAULT_BUTTONS_TITLE)
            ),
            "social_title": (
                get_ui_text("social_title", "bn")
                if _matches_default_text(social_title, DEFAULT_SOCIAL_TITLE)
                else (social_title or DEFAULT_SOCIAL_TITLE)
            ),
        }

    sub_task = asyncio.to_thread(translate_sync, subject, target_lang)
    body_task = asyncio.to_thread(translate_sync, body_markdown, target_lang)
    sign_task = (
        asyncio.to_thread(translate_sync, sign_off_name or "", target_lang)
        if sign_off_name
        else asyncio.sleep(0, result="")
    )
    btn_title_task = asyncio.to_thread(
        translate_ui_or_custom_sync, buttons_title, DEFAULT_BUTTONS_TITLE, "buttons_title", target_lang
    )
    soc_title_task = asyncio.to_thread(
        translate_ui_or_custom_sync, social_title, DEFAULT_SOCIAL_TITLE, "social_title", target_lang
    )

    sub_trans, body_trans, sign_trans, btn_title_trans, soc_title_trans = await asyncio.gather(
        sub_task, body_task, sign_task, btn_title_task, soc_title_task
    )

    return {
        "subject": sub_trans,
        "body_markdown": body_trans,
        "sign_off_name": sign_trans,
        "buttons_title": btn_title_trans,
        "social_title": soc_title_trans,
    }
