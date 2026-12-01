import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import connect_to_mongo, close_mongo_connection
from app.routers import contacts, campaigns, settings as settings_router, stats, files, reader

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
    return {
        "status": "healthy",
        "service": "ULMIND",
        "version": "1.0.0"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT, reload=True)
