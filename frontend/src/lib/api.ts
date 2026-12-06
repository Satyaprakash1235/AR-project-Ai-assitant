import type {
  AuthResponse,
  ChatMessage,
  GeneratedQuiz,
  Lesson,
  ProgressDashboardData,
  QuizSubmissionResult,
  User,
} from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_KEY = 'eduar_access_token';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the backend server. Ensure FastAPI is running on port 8000.');
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || data.message || detail;
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  register: (payload: {
    name: string;
    email: string;
    password: string;
    grade_level?: string;
    learning_goal?: string;
  }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<User>('/auth/me'),

  // Users
  updateProfile: (payload: {
    name?: string;
    grade_level?: string;
    learning_goal?: string;
    preferred_theme?: 'light' | 'dark';
  }) =>
    request<User>('/users/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Lessons
  getLessons: (category?: string) =>
    request<Lesson[]>(category ? `/lessons?category=${encodeURIComponent(category)}` : '/lessons'),

  getLesson: (slug: string) => request<Lesson>(`/lessons/${encodeURIComponent(slug)}`),

  // AI Tutor
  askTutor: (payload: {
    lesson_slug: string;
    component_id?: string | null;
    component_label?: string | null;
    question: string;
    mode?: 'chat' | 'simple' | 'examples' | 'summary';
    history?: Array<{ role: string; content: string }>;
    custom_context?: {
      title: string;
      category: string;
      description: string;
      hotspots?: Array<{ id: string; label: string; short_desc: string }>;
    };
  }) =>
    request<{
      reply: string;
      examples: string[];
      key_takeaways: string[];
      suggested_questions: string[];
      provider: string;
    }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getChatHistory: (lessonSlug: string) =>
    request<{ messages: ChatMessage[] }>(`/ai/history/${encodeURIComponent(lessonSlug)}`),

  clearChatHistory: (lessonSlug: string) =>
    request<{ status: string }>(`/ai/history/${encodeURIComponent(lessonSlug)}`, {
      method: 'DELETE',
    }),

  // Quizzes
  generateQuiz: (payload: {
    lesson_slug: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    num_questions: number;
  }) =>
    request<GeneratedQuiz>('/quizzes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitQuiz: (payload: {
    quiz_id: string;
    lesson_slug: string;
    answers: Array<{ question_id: string; selected_index: number }>;
  }) =>
    request<QuizSubmissionResult>('/quizzes/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Progress
  getProgressDashboard: () => request<ProgressDashboardData>('/progress/dashboard'),

  recordLessonActivity: (payload: {
    lesson_slug: string;
    explored_hotspot?: string;
    time_spent_delta?: number;
    mark_completed?: boolean;
  }) =>
    request<{ status: string; xp_awarded: number }>('/progress/lesson', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

