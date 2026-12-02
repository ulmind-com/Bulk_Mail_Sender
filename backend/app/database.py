import asyncio
import logging
import certifi
from motor.motor_asyncio import AsyncIOMotorClient
from app.config import settings

logger = logging.getLogger("bulk_mailer.database")

class Database:
    client: AsyncIOMotorClient = None
    db = None
    indexes_created: bool = False
    last_error: str = ""

db_instance = Database()

def _validate_mongo_uri() -> str:
    uri = (settings.MONGODB_URI or "").strip()
    if not uri:
        return "MONGODB_URI is empty or not configured in backend environment variables."
    if "<username>" in uri or "<password>" in uri or "placeholder" in uri.lower():
        return "MONGODB_URI still contains placeholder values (<username>/<password>). Update it with your real MongoDB Atlas URI."
    if not (uri.startswith("mongodb://") or uri.startswith("mongodb+srv://")):
        return "MONGODB_URI must start with mongodb:// or mongodb+srv://."
    return ""

async def get_db():
    return db_instance.db

async def ensure_indexes():
    if db_instance.db is not None and not db_instance.indexes_created:
        try:
            await db_instance.db.contacts.create_index("email", unique=True)
            await db_instance.db.contacts.create_index("tags")
            await db_instance.db.campaigns.create_index("created_at")
            await db_instance.db.campaign_logs.create_index("campaign_id")
            db_instance.indexes_created = True
            logger.info("MongoDB indexes verified successfully.")
        except Exception as e:
            logger.warning(f"Could not create indexes yet: {e}")

async def ping_mongo(timeout: float = 5.0) -> bool:
    validation_err = _validate_mongo_uri()
    if validation_err:
        db_instance.last_error = validation_err
        return False

    if db_instance.client is None:
        await connect_to_mongo()

    if not db_instance.client:
        return False
    try:
        await asyncio.wait_for(db_instance.client.admin.command('ping'), timeout=timeout)
        db_instance.last_error = ""
        if not db_instance.indexes_created:
            asyncio.create_task(ensure_indexes())
        return True
    except asyncio.TimeoutError:
        db_instance.last_error = (
            "MongoDB Atlas connection timed out. Ensure 0.0.0.0/0 is allowed in MongoDB Atlas Network Access "
            "and verify your MONGODB_URI environment variable."
        )
        return False
    except Exception as e:
        db_instance.last_error = f"MongoDB connection error: {str(e)[:220]}"
        return False

async def connect_to_mongo():
    validation_err = _validate_mongo_uri()
    if validation_err:
        db_instance.client = None
        db_instance.db = None
        db_instance.last_error = validation_err
        logger.warning(f"Skipping MongoDB connect: {validation_err}")
        return

    try:
        logger.info(f"Connecting to MongoDB Atlas at {settings.DATABASE_NAME}...")
        db_instance.client = AsyncIOMotorClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=8000,
            connectTimeoutMS=8000,
            socketTimeoutMS=15000,
            tlsCAFile=certifi.where()
        )
        db_instance.db = db_instance.client[settings.DATABASE_NAME]

        # Test connection with reasonable timeout for cloud-to-Atlas TLS handshake
        try:
            await asyncio.wait_for(db_instance.client.admin.command('ping'), timeout=6.0)
            db_instance.last_error = ""
            if not db_instance.indexes_created:
                asyncio.create_task(ensure_indexes())
            logger.info("MongoDB Atlas connected successfully.")
        except Exception as ping_err:
            db_instance.last_error = f"MongoDB ping failed: {str(ping_err)[:220]}"
            logger.warning(f"MongoDB Atlas could not be reached on startup: {ping_err}")
    except Exception as e:
        db_instance.last_error = f"Failed to initialize MongoDB client: {str(e)[:220]}"
        logger.error(f"Failed to connect to MongoDB: {e}")

async def close_mongo_connection():
    if db_instance.client:
        db_instance.client.close()
        logger.info("MongoDB connection closed.")
