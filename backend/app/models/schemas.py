from typing import List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field


# --- Auth & Users ---
class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    grade_level: str = "High School"
    learning_goal: str = "Master STEM concepts interactively in AR"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class UserProfileResponse(BaseModel):
    id: str
    email: str
    name: str
    grade_level: str
    learning_goal: str
    preferred_theme: Literal["light", "dark"] = "dark"
    streak_days: int = 1
    total_xp: int = 0
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileResponse


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    grade_level: Optional[str] = None
    learning_goal: Optional[str] = Field(default=None, max_length=240)
    preferred_theme: Optional[Literal["light", "dark"]] = None


# --- AI Tutor ---
class ChatHistoryTurn(BaseModel):
    role: str
    content: str


class CustomHotspotContext(BaseModel):
    id: str
    label: str
    short_desc: str = ""


class CustomLessonContext(BaseModel):
    title: str
    category: str = "Engineering"
    description: str = ""
    hotspots: List[CustomHotspotContext] = Field(default_factory=list)


class TutorChatRequest(BaseModel):
    lesson_slug: str
    component_id: Optional[str] = None
    component_label: Optional[str] = None
    question: str = Field(min_length=1, max_length=1500)
    mode: Literal["chat", "simple", "examples", "summary"] = "chat"
    history: List[ChatHistoryTurn] = Field(default_factory=list)
    custom_context: Optional[CustomLessonContext] = None


class TutorChatResponse(BaseModel):
    reply: str
    examples: List[str] = Field(default_factory=list)
    key_takeaways: List[str] = Field(default_factory=list)
    suggested_questions: List[str] = Field(default_factory=list)
    provider: str


# --- Quizzes ---
class GenerateQuizRequest(BaseModel):
    lesson_slug: str
    difficulty: Literal["Beginner", "Intermediate", "Advanced"] = "Intermediate"
    num_questions: int = Field(default=5, ge=2, le=10)


class PublicQuizQuestion(BaseModel):
    id: str
    question: str
    options: List[str]


class GeneratedQuizResponse(BaseModel):
    quiz_id: str
    lesson_slug: str
    category: str
    topic_title: str
    difficulty: str
    questions: List[PublicQuizQuestion]


class QuizAnswerItem(BaseModel):
    question_id: str
    selected_index: int


class SubmitQuizRequest(BaseModel):
    quiz_id: str
    lesson_slug: str
    answers: List[QuizAnswerItem]


class QuizAnswerFeedback(BaseModel):
    question_id: str
    question: str
    options: List[str]
    selected_index: int
    correct_index: int
    is_correct: bool
    explanation: str


class SubmitQuizResponse(BaseModel):
    attempt_id: str
    score: int
    total_questions: int
    percentage: float
    xp_earned: int
    feedback: List[QuizAnswerFeedback]
    completed_at: str


# --- Progress ---
class LessonActivityRequest(BaseModel):
    lesson_slug: str
    explored_hotspot: Optional[str] = None
    time_spent_delta: int = Field(default=0, ge=0, le=7200)
    mark_completed: bool = False
