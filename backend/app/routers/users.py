from typing import Any, Dict

from fastapi import APIRouter, Depends

from app.core.security import get_current_user
from app.db.mongodb import get_db, mongo_manager
from app.models.schemas import UpdateProfileRequest, UserProfileResponse
from app.routers.auth import serialize_user

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.patch("/profile", response_model=UserProfileResponse)
async def update_profile(
    payload: UpdateProfileRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> UserProfileResponse:
    db = get_db()
    updates: Dict[str, Any] = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.grade_level is not None:
        updates["grade_level"] = payload.grade_level
    if payload.learning_goal is not None:
        updates["learning_goal"] = payload.learning_goal.strip()
    if payload.preferred_theme is not None:
        updates["preferred_theme"] = payload.preferred_theme

    if updates:
        await db.users.update_one({"id": current_user["id"]}, {"$set": updates})
        await mongo_manager.persist_snapshot()

    refreshed = await db.users.find_one({"id": current_user["id"]})
    return serialize_user(refreshed)

