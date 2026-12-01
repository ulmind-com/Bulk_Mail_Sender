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

db_instance = Database()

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

async def ping_mongo(timeout: float = 2.0) -> bool:
    if not db_instance.client:
        return False
    try:
        await asyncio.wait_for(db_instance.client.admin.command('ping'), timeout=timeout)
        if not db_instance.indexes_created:
            asyncio.create_task(ensure_indexes())
        return True
    except Exception:
        return False

async def connect_to_mongo():
    try:
        logger.info(f"Connecting to MongoDB Atlas at {settings.DATABASE_NAME}...")
        db_instance.client = AsyncIOMotorClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=2500,
            connectTimeoutMS=2500,
            tlsCAFile=certifi.where()
        )
        db_instance.db = db_instance.client[settings.DATABASE_NAME]
        
        # Test connection with short timeout so startup is instant
        is_ok = await ping_mongo(timeout=2.0)
        if is_ok:
            logger.info("MongoDB Atlas connected successfully.")
        else:
            logger.warning("MongoDB Atlas could not be reached on startup. Please ensure your current IP address is whitelisted in MongoDB Atlas Network Access.")
    except Exception as e:
        logger.error(f"Failed to connect to MongoDB: {e}")

async def close_mongo_connection():
    if db_instance.client:
        db_instance.client.close()
        logger.info("MongoDB connection closed.")
