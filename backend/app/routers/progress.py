from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_current_user
from app.db.mongodb import get_db, mongo_manager
from app.models.schemas import LessonActivityRequest

router = APIRouter(prefix="/api/progress", tags=["Progress & Analytics"])


@router.post("/lesson")
async def record_lesson_activity(
    payload: LessonActivityRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    db = get_db()
    lesson = await db.lessons.find_one({"slug": payload.lesson_slug}, {"_id": 0})
    if not lesson:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lesson '{payload.lesson_slug}' not found.",
        )

    now_iso = datetime.now(timezone.utc).isoformat()
    existing = await db.progress.find_one(
        {"user_id": current_user["id"], "lesson_slug": payload.lesson_slug}
    )

    xp_awarded = 0
    if existing:
        hotspots = list(existing.get("explored_hotspots", []))
        if payload.explored_hotspot and payload.explored_hotspot not in hotspots:
            hotspots.append(payload.explored_hotspot)
            xp_awarded += 5

        was_completed = existing.get("status") == "completed"
        new_status = "completed" if (was_completed or payload.mark_completed) else "in_progress"
        completed_at = existing.get("completed_at")
        if payload.mark_completed and not was_completed:
            completed_at = now_iso
            xp_awarded += 50

        await db.progress.update_one(
            {"user_id": current_user["id"], "lesson_slug": payload.lesson_slug},
            {
                "$set": {
                    "status": new_status,
                    "explored_hotspots": hotspots,
                    "time_spent_seconds": int(existing.get("time_spent_seconds", 0))
                    + payload.time_spent_delta,
                    "last_accessed_at": now_iso,
                    "completed_at": completed_at,
                }
            },
        )
    else:
        hotspots = [payload.explored_hotspot] if payload.explored_hotspot else []
        new_status = "completed" if payload.mark_completed else "in_progress"
        if payload.explored_hotspot:
            xp_awarded += 5
        if payload.mark_completed:
            xp_awarded += 50

        await db.progress.insert_one(
            {
                "user_id": current_user["id"],
                "lesson_slug": payload.lesson_slug,
                "category": lesson["category"],
                "status": new_status,
                "explored_hotspots": hotspots,
                "time_spent_seconds": payload.time_spent_delta,
                "last_accessed_at": now_iso,
                "completed_at": now_iso if payload.mark_completed else None,
            }
        )

    if xp_awarded > 0:
        await db.users.update_one(
            {"id": current_user["id"]},
            {"$inc": {"total_xp": xp_awarded}},
        )

    await mongo_manager.persist_snapshot()
    return {"status": "recorded", "xp_awarded": xp_awarded}


@router.get("/dashboard")
async def get_progress_dashboard(
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    db = get_db()
    user_id = current_user["id"]

    lessons: List[Dict[str, Any]] = await db.lessons.find({}, {"_id": 0}).sort("marker_index", 1).to_list(length=100)
    progress_docs: List[Dict[str, Any]] = await db.progress.find({"user_id": user_id}, {"_id": 0}).to_list(length=100)
    quiz_docs: List[Dict[str, Any]] = await db.quiz_attempts.find({"user_id": user_id}, {"_id": 0}).sort("completed_at", -1).to_list(length=100)

    prog_by_slug = {p["lesson_slug"]: p for p in progress_docs}

    completed_count = sum(1 for p in progress_docs if p.get("status") == "completed")
    total_study_seconds = sum(int(p.get("time_spent_seconds", 0)) for p in progress_docs)

    avg_score = (
        round(sum(float(q.get("percentage", 0)) for q in quiz_docs) / len(quiz_docs), 1)
        if quiz_docs
        else 0.0
    )

    # Compute per-category analytics across all 6 categories
    categories_ordered = []
    for l in lessons:
        if l["category"] not in categories_ordered:
            categories_ordered.append(l["category"])

    category_analytics = []
    for cat in categories_ordered:
        cat_lessons = [l for l in lessons if l["category"] == cat]
        cat_completed = sum(
            1
            for l in cat_lessons
            if prog_by_slug.get(l["slug"], {}).get("status") == "completed"
        )
        cat_quizzes = [q for q in quiz_docs if q.get("category") == cat]
        cat_quiz_avg = (
            round(sum(float(q["percentage"]) for q in cat_quizzes) / len(cat_quizzes), 1)
            if cat_quizzes
            else 0.0
        )

        # Hotspot exploration factor + completion + quiz accuracy -> holistic mastery %
        hotspot_ratios = []
        for l in cat_lessons:
            rec = prog_by_slug.get(l["slug"])
            if rec and rec.get("status") == "completed":
                hotspot_ratios.append(1.0)
            elif rec:
                explored = len(rec.get("explored_hotspots", []))
                total_hs = max(1, len(l.get("hotspots", [])))
                hotspot_ratios.append(min(1.0, explored / total_hs))
            else:
                hotspot_ratios.append(0.0)
        lesson_ratio = (sum(hotspot_ratios) / max(1, len(hotspot_ratios))) * 100.0
        mastery = round(lesson_ratio * 0.5 + cat_quiz_avg * 0.5, 1) if cat_quizzes else round(lesson_ratio * 0.65, 1)

        category_analytics.append(
            {
                "category": cat,
                "completed_lessons": cat_completed,
                "total_lessons": len(cat_lessons),
                "average_quiz_score": cat_quiz_avg,
                "mastery_percentage": mastery,
            }
        )

    # Chronological score trend (oldest -> newest)
    chronological = list(reversed(quiz_docs[:12]))
    score_trend = [
        {
            "date": q.get("completed_at", "")[:10],
            "score": float(q.get("percentage", 0)),
            "topic": q.get("topic_title", q.get("category", "Quiz")),
        }
        for q in chronological
    ]

    refreshed_user = await db.users.find_one({"id": user_id}) or current_user

    return {
        "completed_lessons_count": completed_count,
        "total_lessons_count": len(lessons),
        "average_quiz_score": avg_score,
        "total_quizzes_taken": len(quiz_docs),
        "total_study_minutes": round(total_study_seconds / 60),
        "streak_days": int(refreshed_user.get("streak_days", 1)),
        "total_xp": int(refreshed_user.get("total_xp", 0)),
        "lessons_progress": progress_docs,
        "recent_quizzes": quiz_docs[:15],
        "category_analytics": category_analytics,
        "score_trend": score_trend,
    }

