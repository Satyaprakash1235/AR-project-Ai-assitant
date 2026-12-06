from datetime import datetime, timezone
import uuid
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user, get_optional_user
from app.db.mongodb import get_db, mongo_manager
from app.models.schemas import TutorChatRequest, TutorChatResponse
from app.services.gemini_service import gemini_service

router = APIRouter(prefix="/api/ai", tags=["AI Tutor"])


@router.post("/chat", response_model=TutorChatResponse)
async def tutor_chat(
    payload: TutorChatRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> TutorChatResponse:
    db = get_db()
    lesson = await db.lessons.find_one({"slug": payload.lesson_slug}, {"_id": 0})
    if not lesson:
        if payload.custom_context:
            lesson = {
                "slug": payload.lesson_slug,
                "title": payload.custom_context.title,
                "category": payload.custom_context.category,
                "description": payload.custom_context.description
                or f"User-uploaded custom 3D AR model: {payload.custom_context.title}",
                "marker_code": "AR-CUSTOM",
                "learning_objectives": [
                    f"Explore the structure and geometry of {payload.custom_context.title}",
                    f"Understand real-world applications in {payload.custom_context.category}",
                ],
                "hotspots": [
                    {
                        "id": h.id,
                        "label": h.label,
                        "short_desc": h.short_desc or f"Component {h.label}",
                        "key_facts": [h.short_desc] if h.short_desc else [],
                    }
                    for h in payload.custom_context.hotspots
                ],
            }
        else:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Lesson '{payload.lesson_slug}' not found.",
            )

    grade_level = current_user.get("grade_level", "High School") if current_user else "High School"
    history_dicts = [{"role": h.role, "content": h.content} for h in payload.history]

    result = await gemini_service.ask_tutor(
        lesson=lesson,
        question=payload.question,
        component_id=payload.component_id,
        component_label=payload.component_label,
        mode=payload.mode,
        grade_level=grade_level,
        history=history_dicts,
    )

    # Persist chat turn in MongoDB for authenticated students
    if current_user:
        now_iso = datetime.now(timezone.utc).isoformat()
        new_turns = [
            {
                "id": f"u-{uuid.uuid4().hex[:8]}",
                "role": "user",
                "content": payload.question,
                "timestamp": now_iso,
            },
            {
                "id": f"a-{uuid.uuid4().hex[:8]}",
                "role": "assistant",
                "content": result["reply"],
                "examples": result["examples"],
                "key_takeaways": result["key_takeaways"],
                "suggested_questions": result["suggested_questions"],
                "timestamp": now_iso,
            },
        ]
        existing = await db.chat_sessions.find_one(
            {"user_id": current_user["id"], "lesson_slug": payload.lesson_slug}
        )
        if existing:
            updated_messages = (existing.get("messages", []) + new_turns)[-40:]
            await db.chat_sessions.update_one(
                {"user_id": current_user["id"], "lesson_slug": payload.lesson_slug},
                {
                    "$set": {
                        "messages": updated_messages,
                        "component_id": payload.component_id,
                        "updated_at": now_iso,
                    }
                },
            )
        else:
            await db.chat_sessions.insert_one(
                {
                    "user_id": current_user["id"],
                    "lesson_slug": payload.lesson_slug,
                    "component_id": payload.component_id,
                    "messages": new_turns,
                    "updated_at": now_iso,
                }
            )
        await mongo_manager.persist_snapshot()

    return TutorChatResponse(**result)


@router.get("/history/{lesson_slug}")
async def get_chat_history(
    lesson_slug: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    db = get_db()
    session = await db.chat_sessions.find_one(
        {"user_id": current_user["id"], "lesson_slug": lesson_slug},
        {"_id": 0},
    )
    return {"messages": session.get("messages", []) if session else []}


@router.delete("/history/{lesson_slug}")
async def clear_chat_history(
    lesson_slug: str,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, str]:
    db = get_db()
    await db.chat_sessions.delete_one(
        {"user_id": current_user["id"], "lesson_slug": lesson_slug}
    )
    await mongo_manager.persist_snapshot()
    return {"status": "cleared"}

