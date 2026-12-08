import os
from dotenv import load_dotenv

ENV_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
RENDER_SECRET_ENV = "/etc/secrets/.env"

if os.path.exists(ENV_PATH):
    load_dotenv(ENV_PATH, override=True)
elif os.path.exists(RENDER_SECRET_ENV):
    load_dotenv(RENDER_SECRET_ENV, override=False)

class Settings:
    MONGODB_URI: str = os.getenv("MONGODB_URI", "").strip()
    DATABASE_NAME: str = os.getenv("DATABASE_NAME", "bulk_mailer_db").strip()
    RESEND_API_KEY: str = os.getenv("RESEND_API_KEY", "").strip()
    DEFAULT_FROM_NAME: str = "ULMIND"
    DEFAULT_FROM_EMAIL: str = os.getenv("DEFAULT_FROM_EMAIL", "ULMIND <noreply@ulmind.com>").strip()
    PUBLIC_BASE_URL: str = (os.getenv("PUBLIC_BASE_URL") or os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:8000").strip().rstrip("/")
    PORT: int = int(os.getenv("PORT", "8000"))
    HOST: str = os.getenv("HOST", "0.0.0.0")

settings = Settings()
