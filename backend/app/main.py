import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import connect_to_mongo, close_mongo_connection, ping_mongo, db_instance
from app.routers import contacts, campaigns, settings as settings_router, stats, files, reader
from app.routers.settings import _is_placeholder_key

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("bulk_mailer")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Connect to MongoDB Atlas
    await connect_to_mongo()
    logger.info("Application started. Ready to process bulk mail campaigns.")
    yield
    # Shutdown: Close connection
    await close_mongo_connection()
    logger.info("Application shut down cleanly.")

app = FastAPI(
    title="ULMIND API",
    description="Production-Ready Bulk Email Engine with Direct File Attachments",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Uploads directory
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

# Include Routers
app.include_router(contacts.router)
app.include_router(campaigns.router)
app.include_router(settings_router.router)
app.include_router(stats.router)
app.include_router(files.router)
app.include_router(reader.router)

@app.get("/api/health")
async def health_check():
    mongo_ok = await ping_mongo(timeout=4.0)
    resend_ok = not _is_placeholder_key(settings.RESEND_API_KEY)
    overall = "healthy" if (mongo_ok and resend_ok) else "degraded"
    return {
        "status": overall,
        "service": "ULMIND",
        "version": "1.0.0",
        "database_connected": mongo_ok,
        "database_error": None if mongo_ok else (db_instance.last_error or "Database unreachable"),
        "resend_configured": resend_ok,
        "default_from_email": settings.DEFAULT_FROM_EMAIL
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=True)
