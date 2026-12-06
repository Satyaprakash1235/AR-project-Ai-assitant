from datetime import datetime, timezone
import uuid
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.db.mongodb import get_db, mongo_manager
from app.models.schemas import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UserProfileResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def serialize_user(doc: Dict[str, Any]) -> UserProfileResponse:
    return UserProfileResponse(
        id=doc["id"],
        email=doc["email"],
        name=doc["name"],
        grade_level=doc.get("grade_level", "High School"),
        learning_goal=doc.get("learning_goal", "Master STEM concepts interactively in AR"),
        preferred_theme=doc.get("preferred_theme", "dark"),
        streak_days=int(doc.get("streak_days", 1)),
        total_xp=int(doc.get("total_xp", 0)),
        created_at=doc.get("created_at", datetime.now(timezone.utc).isoformat()),
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest) -> AuthResponse:
    db = get_db()
    normalized_email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": normalized_email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in.",
        )

    user_doc = {
        "id": f"user-{uuid.uuid4().hex[:12]}",
        "email": normalized_email,
        "name": payload.name.strip(),
        "hashed_password": hash_password(payload.password),
        "grade_level": payload.grade_level,
        "learning_goal": payload.learning_goal.strip() or "Master STEM concepts interactively in AR",
        "preferred_theme": "dark",
        "streak_days": 1,
        "total_xp": 25,  # welcome bonus XP
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(user_doc)
    await mongo_manager.persist_snapshot()

    token = create_access_token(user_doc["id"], user_doc["email"])
    return AuthResponse(access_token=token, user=serialize_user(user_doc))


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest) -> AuthResponse:
    db = get_db()
    normalized_email = payload.email.lower().strip()
    user_doc = await db.users.find_one({"email": normalized_email})
    if not user_doc or not verify_password(payload.password, user_doc.get("hashed_password", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user_doc["id"], user_doc["email"])
    return AuthResponse(access_token=token, user=serialize_user(user_doc))


@router.get("/me", response_model=UserProfileResponse)
async def get_me(current_user: Dict[str, Any] = Depends(get_current_user)) -> UserProfileResponse:
    return serialize_user(current_user)

