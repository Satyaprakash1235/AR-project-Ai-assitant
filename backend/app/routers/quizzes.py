from datetime import datetime, timezone
import uuid
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import get_optional_user
from app.db.mongodb import get_db, mongo_manager
from app.models.schemas import (
    GeneratedQuizResponse,
    GenerateQuizRequest,
    PublicQuizQuestion,
    QuizAnswerFeedback,
    SubmitQuizRequest,
    SubmitQuizResponse,
)
from app.services.gemini_service import gemini_service

router = APIRouter(prefix="/api/quizzes", tags=["Interactive Quizzes"])


@router.post("/generate", response_model=GeneratedQuizResponse)
async def generate_quiz(
    payload: GenerateQuizRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> GeneratedQuizResponse:
    db = get_db()
    lesson = await db.lessons.find_one({"slug": payload.lesson_slug}, {"_id": 0})
    if not lesson:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lesson '{payload.lesson_slug}' not found.",
        )

    generated = await gemini_service.generate_quiz(
        lesson=lesson,
        difficulty=payload.difficulty,
        num_questions=payload.num_questions,
    )

    quiz_id = f"quiz-{uuid.uuid4().hex[:12]}"
    quiz_doc = {
        "quiz_id": quiz_id,
        "user_id": current_user["id"] if current_user else None,
        "lesson_slug": lesson["slug"],
        "category": lesson["category"],
        "topic_title": lesson["title"],
        "difficulty": payload.difficulty,
        "questions": generated["questions"],
        "provider": generated["provider"],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.active_quizzes.insert_one(quiz_doc)

    public_questions = [
        PublicQuizQuestion(id=q["id"], question=q["question"], options=q["options"])
        for q in generated["questions"]
    ]
    return GeneratedQuizResponse(
        quiz_id=quiz_id,
        lesson_slug=lesson["slug"],
        category=lesson["category"],
        topic_title=lesson["title"],
        difficulty=payload.difficulty,
        questions=public_questions,
    )


@router.post("/submit", response_model=SubmitQuizResponse)
async def submit_quiz(
    payload: SubmitQuizRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_optional_user),
) -> SubmitQuizResponse:
    db = get_db()
    quiz_doc = await db.active_quizzes.find_one({"quiz_id": payload.quiz_id})
    if not quiz_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Quiz session not found or expired. Please generate a new quiz.",
        )

    answer_map = {a.question_id: a.selected_index for a in payload.answers}
    feedback: List[QuizAnswerFeedback] = []
    score = 0

    for q in quiz_doc["questions"]:
        selected = answer_map.get(q["id"], -1)
        correct = int(q["correct_index"])
        is_correct = selected == correct
        if is_correct:
            score += 1
        feedback.append(
            QuizAnswerFeedback(
                question_id=q["id"],
                question=q["question"],
                options=q["options"],
                selected_index=selected,
                correct_index=correct,
                is_correct=is_correct,
                explanation=q["explanation"],
            )
        )

    total = len(quiz_doc["questions"])
    percentage = round((score / total) * 100, 1) if total > 0 else 0.0
    xp_earned = score * 20 + (25 if percentage >= 80 else 10)
    completed_at = datetime.now(timezone.utc).isoformat()
    attempt_id = f"attempt-{uuid.uuid4().hex[:12]}"

    if current_user:
        await db.quiz_attempts.insert_one(
            {
                "id": attempt_id,
                "user_id": current_user["id"],
                "quiz_id": payload.quiz_id,
                "lesson_slug": quiz_doc["lesson_slug"],
                "category": quiz_doc["category"],
                "topic_title": quiz_doc["topic_title"],
                "difficulty": quiz_doc["difficulty"],
                "score": score,
                "total_questions": total,
                "percentage": percentage,
                "completed_at": completed_at,
            }
        )
        await db.users.update_one(
            {"id": current_user["id"]},
            {"$inc": {"total_xp": xp_earned}},
        )
        await mongo_manager.persist_snapshot()

    return SubmitQuizResponse(
        attempt_id=attempt_id,
        score=score,
        total_questions=total,
        percentage=percentage,
        xp_earned=xp_earned,
        feedback=feedback,
        completed_at=completed_at,
    )

