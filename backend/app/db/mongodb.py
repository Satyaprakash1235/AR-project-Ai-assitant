import json
import logging
from pathlib import Path
from typing import Any, Optional

from mongomock_motor import AsyncMongoMockClient
from motor.motor_asyncio import AsyncIOMotorClient

from app.core.config import get_settings

logger = logging.getLogger("eduar.db")

SNAPSHOT_PATH = Path(__file__).resolve().parents[2] / "data" / "local_mongo_snapshot.json"
TRACKED_COLLECTIONS = ("users", "lessons", "chat_sessions", "quiz_attempts", "progress")


class MongoManager:
    client: Optional[Any] = None
    db: Optional[Any] = None
    mode: str = "uninitialized"

    async def connect(self, uri_override: Optional[str] = None, persist_local: bool = True) -> None:
        settings = get_settings()
        uri = (uri_override or settings.mongodb_uri or "local").strip()

        if uri.startswith("mongodb://") or uri.startswith("mongodb+srv://"):
            try:
                client = AsyncIOMotorClient(uri, serverSelectionTimeoutMS=3000)
                await client.admin.command("ping")
                self.client = client
                self.db = client[settings.mongodb_db_name]
                self.mode = "mongodb"
                logger.info("Connected to MongoDB database '%s'", settings.mongodb_db_name)
                await self._ensure_indexes()
                return
            except Exception as exc:
                logger.warning(
                    "Could not reach MongoDB at configured URI (%s); falling back to local MongoDB-compatible engine.",
                    exc,
                )

        # MongoDB-compatible async local development / test store
        self.client = AsyncMongoMockClient()
        self.db = self.client[settings.mongodb_db_name]
        self.mode = "local_mongomock"
        if persist_local:
            await self._load_snapshot()
        await self._ensure_indexes()
        logger.info("Using local MongoDB-compatible store (%s)", self.mode)

    async def _ensure_indexes(self) -> None:
        if self.db is None:
            return
        await self.db.users.create_index("email", unique=True)
        await self.db.users.create_index("id", unique=True)
        await self.db.lessons.create_index("slug", unique=True)
        await self.db.progress.create_index([("user_id", 1), ("lesson_slug", 1)], unique=True)
        await self.db.quiz_attempts.create_index("user_id")
        await self.db.chat_sessions.create_index([("user_id", 1), ("lesson_slug", 1)], unique=True)

    async def _load_snapshot(self) -> None:
        if not SNAPSHOT_PATH.exists() or self.db is None:
            return
        try:
            raw = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))
            for col_name in TRACKED_COLLECTIONS:
                docs = raw.get(col_name, [])
                if docs:
                    for doc in docs:
                        doc.pop("_id", None)
                    await self.db[col_name].insert_many(docs)
        except Exception as exc:
            logger.warning("Failed to load local Mongo snapshot: %s", exc)

    async def persist_snapshot(self) -> None:
        if self.mode != "local_mongomock" or self.db is None:
            return
        try:
            SNAPSHOT_PATH.parent.mkdir(parents=True, exist_ok=True)
            dump = {}
            for col_name in TRACKED_COLLECTIONS:
                cursor = self.db[col_name].find({}, {"_id": 0})
                dump[col_name] = await cursor.to_list(length=5000)
            SNAPSHOT_PATH.write_text(json.dumps(dump, indent=2, default=str), encoding="utf-8")
        except Exception as exc:
            logger.warning("Failed to save local Mongo snapshot: %s", exc)

    async def close(self) -> None:
        if self.mode == "local_mongomock":
            await self.persist_snapshot()
        if self.client is not None and self.mode == "mongodb":
            self.client.close()
        self.client = None
        self.db = None


mongo_manager = MongoManager()


def get_db() -> Any:
    if mongo_manager.db is None:
        raise RuntimeError("Database has not been initialized.")
    return mongo_manager.db

