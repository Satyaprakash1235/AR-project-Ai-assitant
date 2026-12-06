from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query, status

from app.db.mongodb import get_db

router = APIRouter(prefix="/api/lessons", tags=["Lessons"])


@router.get("")
async def list_lessons(
    category: Optional[str] = Query(default=None),
) -> List[Dict[str, Any]]:
    db = get_db()
    query: Dict[str, Any] = {}
    if category:
        query["category"] = category
    cursor = db.lessons.find(query, {"_id": 0}).sort("marker_index", 1)
    return await cursor.to_list(length=100)


@router.get("/{slug}")
async def get_lesson(slug: str) -> Dict[str, Any]:
    db = get_db()
    lesson = await db.lessons.find_one({"slug": slug}, {"_id": 0})
    if not lesson:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lesson '{slug}' not found.",
        )
    return lesson

