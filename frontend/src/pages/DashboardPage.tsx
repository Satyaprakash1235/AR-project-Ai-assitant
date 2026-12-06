import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ModelPreviewCanvas } from '@/components/three/ModelPreviewCanvas';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { LEARNING_CATALOG } from '@/data/catalog';
import { formatRelativeDate } from '@/lib/utils';
import type { Lesson, ProgressDashboardData } from '@/types';

export function DashboardPage() {
  const { user } = useAuth();
  const [lessons, setLessons] = useState<Lesson[]>(LEARNING_CATALOG);
  const [dashboard, setDashboard] = useState<ProgressDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const fetchedLessons = await api.getLessons();
        if (active && fetchedLessons.length > 0) setLessons(fetchedLessons);
      } catch {
        // Fallback to local catalog when offline
      }
      if (user) {
        try {
          const data = await api.getProgressDashboard();
          if (active) setDashboard(data);
        } catch {
          // ignore if backend unavailable
        }
      }
      if (active) setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const completedCount = dashboard?.completed_lessons_count ?? 0;
  const totalLessons = dashboard?.total_lessons_count ?? lessons.length;
  const completionPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const featuredLesson = lessons[0] ?? LEARNING_CATALOG[0];

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br from-indigo-600/15 via-violet-500/10 to-cyan-500/15 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <Badge variant="info">
              <Sparkles className="h-3.5 w-3.5" />
              {user ? `${user.grade_level} Track` : 'Student Learning Hub'}
            </Badge>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {user ? `Welcome back, ${user.name.split(' ')[0]}` : 'Welcome to EduAR AI Studio'}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              {user
                ? `Goal: ${user.learning_goal}. Launch an AR session or test your mastery with an AI-generated quiz.`
                : 'Sign in to save your completed AR lessons, AI tutor chat history, and quiz performance analytics.'}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button asChild variant="glow">
                <Link to="/ar">
                  <Camera className="h-4 w-4" />
                  Open AR Learning Studio
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/quiz">
                  <BrainCircuit className="h-4 w-4" />
                  Take AI Quiz
                </Link>
              </Button>
              {!user && (
                <Button asChild variant="secondary">
                  <Link to="/auth">Sign In to Sync Progress</Link>
                </Button>
              )}
            </div>
          </div>

          <div className="w-full lg:w-72 rounded-2xl border border-border/70 bg-card/85 backdrop-blur-md p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Curriculum Mastery</span>
              <span className="text-primary">{completionPct}%</span>
            </div>
            <Progress value={completionPct} />
            <p className="text-xs text-muted-foreground">
              {completedCount} of {totalLessons} interactive AR labs completed
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Completed Lessons</p>
              <p className="mt-1 font-display text-2xl font-bold">
                {loading ? '—' : `${completedCount}/${totalLessons}`}
              </p>
              <p className="mt-1 text-xs text-emerald-500 font-medium">6 STEM categories</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Average Quiz Score</p>
              <p className="mt-1 font-display text-2xl font-bold">
                {loading
                  ? '—'
                  : dashboard && dashboard.total_quizzes_taken > 0
                  ? `${Math.round(dashboard.average_quiz_score)}%`
                  : '0%'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {dashboard?.total_quizzes_taken ?? 0} quizzes completed
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-500">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Experience Points</p>
              <p className="mt-1 font-display text-2xl font-bold">
                {user ? user.total_xp : dashboard?.total_xp ?? 0} XP
              </p>
              <p className="mt-1 text-xs text-amber-500 font-medium">Earn XP in AR & Quizzes</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
              <Award className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Learning Streak</p>
              <p className="mt-1 font-display text-2xl font-bold">
                {user ? user.streak_days : dashboard?.streak_days ?? 1} Days
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {dashboard?.total_study_minutes ?? 0} min studied
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500">
              <Flame className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid: Spotlight + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>Featured 3D AR Lab</CardTitle>
              <CardDescription>{featuredLesson.title}</CardDescription>
            </div>
            <Badge variant="secondary">{featuredLesson.category}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-border/70 bg-gradient-to-b from-slate-900/5 to-indigo-500/10 dark:from-slate-950/60 dark:to-indigo-950/40 overflow-hidden">
              <ModelPreviewCanvas
                modelUrl={featuredLesson.model_url}
                lessonSlug={featuredLesson.slug}
                cameraPosition={featuredLesson.camera_position}
                className="h-64 w-full"
                autoRotate
                interactive
              />
            </div>
            <p className="text-sm text-muted-foreground">{featuredLesson.description}</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {featuredLesson.estimated_minutes} min
                </span>
                <span>•</span>
                <span>{featuredLesson.hotspots.length} interactive hotspots</span>
              </div>
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link to={`/quiz?lesson=${featuredLesson.slug}`}>Quiz Topic</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to={`/ar/${featuredLesson.slug}`}>
                    Launch in AR
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 flex flex-col">
          <CardHeader>
            <CardTitle>Recent Quiz History</CardTitle>
            <CardDescription>Latest evaluated quiz attempts & scores</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between space-y-4">
            {dashboard && dashboard.recent_quizzes.length > 0 ? (
              <div className="space-y-3">
                {dashboard.recent_quizzes.slice(0, 4).map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-secondary/40 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{q.topic_title}</p>
                      <p className="text-xs text-muted-foreground">
                        {q.category} · {formatRelativeDate(q.completed_at)}
                      </p>
                    </div>
                    <Badge variant={q.percentage >= 70 ? 'success' : 'warning'}>
                      {q.score}/{q.total_questions} ({Math.round(q.percentage)}%)
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-10 px-4 text-center">
                <BrainCircuit className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm font-medium">No quizzes taken yet</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Explore a 3D model and launch an AI-generated quiz to see your performance here.
                </p>
                <Button asChild size="sm" variant="outline" className="mt-4">
                  <Link to="/quiz">Generate First Quiz</Link>
                </Button>
              </div>
            )}

            <Button asChild variant="ghost" className="w-full justify-between">
              <Link to="/progress">
                View Full Performance Analytics
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Category Launch Strip */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Quick Subject Launch</h2>
          <Button asChild variant="link" size="sm">
            <Link to="/categories">Browse all 3D models</Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lessons.map((lesson) => {
            const prog = dashboard?.lessons_progress.find((p) => p.lesson_slug === lesson.slug);
            return (
              <Card key={lesson.slug} className="hover:border-primary/40">
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lesson.accent_color }}
                      />
                      <span className="text-xs font-semibold text-muted-foreground">
                        {lesson.category}
                      </span>
                      {prog?.status === 'completed' && (
                        <Badge variant="success" className="text-[10px] px-1.5 py-0">
                          Done
                        </Badge>
                      )}
                    </div>
                    <p className="truncate font-display text-sm font-semibold">{lesson.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {lesson.hotspots.length} labels · {lesson.difficulty}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="secondary" className="shrink-0">
                    <Link to={`/ar/${lesson.slug}`}>
                      <BookOpen className="h-3.5 w-3.5" />
                      Study
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}

