export type CategoryId =
  | 'Human Anatomy'
  | 'Solar System'
  | 'Physics'
  | 'Chemistry'
  | 'Engineering'
  | 'Biology';

export interface Hotspot {
  id: string;
  label: string;
  position: [number, number, number];
  short_desc: string;
  key_facts: string[];
}

export interface Lesson {
  slug: string;
  category: CategoryId;
  title: string;
  subtitle: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  model_url: string;
  marker_index: number;
  marker_image_url: string;
  marker_code: string;
  estimated_minutes: number;
  accent_color: string;
  default_scale: number;
  camera_position: [number, number, number];
  hotspots: Hotspot[];
  learning_objectives: string[];
  is_custom?: boolean;
}

export interface User {
  id: string;
  email: string;
  name: string;
  grade_level: string;
  learning_goal: string;
  preferred_theme: 'light' | 'dark';
  streak_days: number;
  total_xp: number;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggested_questions?: string[];
  examples?: string[];
  key_takeaways?: string[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correct_index?: number;
  explanation?: string;
}

export interface GeneratedQuiz {
  quiz_id: string;
  lesson_slug: string;
  category: string;
  topic_title: string;
  difficulty: string;
  questions: QuizQuestion[];
}

export interface QuizAnswerFeedback {
  question_id: string;
  question: string;
  options: string[];
  selected_index: number;
  correct_index: number;
  is_correct: boolean;
  explanation: string;
}

export interface QuizSubmissionResult {
  attempt_id: string;
  score: number;
  total_questions: number;
  percentage: number;
  xp_earned: number;
  feedback: QuizAnswerFeedback[];
  completed_at: string;
}

export interface LessonProgressRecord {
  lesson_slug: string;
  category: string;
  status: 'not_started' | 'in_progress' | 'completed';
  explored_hotspots: string[];
  time_spent_seconds: number;
  last_accessed_at: string;
  completed_at?: string | null;
}

export interface QuizAttemptSummary {
  id: string;
  lesson_slug: string;
  category: string;
  topic_title: string;
  difficulty: string;
  score: number;
  total_questions: number;
  percentage: number;
  completed_at: string;
}

export interface CategoryAnalytics {
  category: string;
  completed_lessons: number;
  total_lessons: number;
  average_quiz_score: number;
  mastery_percentage: number;
}

export interface ProgressDashboardData {
  completed_lessons_count: number;
  total_lessons_count: number;
  average_quiz_score: number;
  total_quizzes_taken: number;
  total_study_minutes: number;
  streak_days: number;
  total_xp: number;
  lessons_progress: LessonProgressRecord[];
  recent_quizzes: QuizAttemptSummary[];
  category_analytics: CategoryAnalytics[];
  score_trend: Array<{ date: string; score: number; topic: string }>;
}

