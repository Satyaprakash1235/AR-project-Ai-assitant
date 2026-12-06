from contextlib import asynccontextmanager
import logging
from typing import Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.db.mongodb import get_db, mongo_manager
from app.db.seed import seed_database
from app.routers import ai_tutor, auth, lessons, progress, quizzes, users

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    await mongo_manager.connect()
    await seed_database(get_db())
    yield
    await mongo_manager.close()


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Backend API for EduAR AI — Augmented Reality Interactive Learning Platform",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(lessons.router)
app.include_router(ai_tutor.router)
app.include_router(quizzes.router)
app.include_router(progress.router)


@app.get("/api/health", tags=["Health"])
async def health_check() -> Dict[str, object]:
    return {
        "status": "ok",
        "service": settings.app_name,
        "db_mode": mongo_manager.mode,
        "gemini_configured": settings.has_real_gemini_key,
    }

