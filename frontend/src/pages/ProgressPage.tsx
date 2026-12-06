import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  BookOpen,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { LEARNING_CATALOG } from '@/data/catalog';
import { formatRelativeDate } from '@/lib/utils';
import type { ProgressDashboardData } from '@/types';

export function ProgressPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ProgressDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    api
      .getProgressDashboard()
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <Card className="max-w-lg mx-auto my-12 text-center p-8 space-y-4">
        <BarChart3 className="h-12 w-12 mx-auto text-primary" />
        <h1 className="font-display text-2xl font-bold">Progress & Performance Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Sign in to track completed AR lessons, quiz score trends, and subject mastery charts.
        </p>
        <Button asChild variant="glow">
          <Link to="/auth">Sign In to View Analytics</Link>
        </Button>
      </Card>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground gap-2">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
        <span>Loading learning analytics...</span>
      </div>
    );
  }

  const categoryChartData =
    data?.category_analytics.map((c) => ({
      category: c.category.replace('Human ', '').replace('System', 'Sys'),
      fullCategory: c.category,
      mastery: Math.round(c.mastery_percentage),
      quizScore: Math.round(c.average_quiz_score),
    })) ?? [];

  const trendData =
    data?.score_trend.map((pt, idx) => ({
      attempt: `#${idx + 1}`,
      date: pt.date,
      score: Math.round(pt.score),
      topic: pt.topic,
    })) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Progress & Performance Analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time breakdown of your completed AR labs, quiz accuracy, and STEM subject mastery.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/ar">
              <Camera className="h-4 w-4" />
              AR Studio
            </Link>
          </Button>
          <Button asChild variant="glow" size="sm">
            <Link to="/quiz">
              <BrainCircuit className="h-4 w-4" />
              Take New Quiz
            </Link>
          </Button>
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Completed Lessons</p>
              <p className="font-display text-2xl font-bold mt-1">
                {data?.completed_lessons_count ?? 0} / {data?.total_lessons_count ?? 6}
              </p>
            </div>
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Average Quiz Score</p>
              <p className="font-display text-2xl font-bold mt-1">
                {Math.round(data?.average_quiz_score ?? 0)}%
              </p>
            </div>
            <TrendingUp className="h-8 w-8 text-indigo-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Total Study Time</p>
              <p className="font-display text-2xl font-bold mt-1">
                {data?.total_study_minutes ?? 0} min
              </p>
            </div>
            <Clock className="h-8 w-8 text-cyan-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">XP & Study Streak</p>
              <p className="font-display text-2xl font-bold mt-1">
                {data?.total_xp ?? user.total_xp} XP
              </p>
              <p className="text-xs text-rose-500 flex items-center gap-1 mt-0.5">
                <Flame className="h-3 w-3" /> {data?.streak_days ?? user.streak_days}d streak
              </p>
            </div>
            <Award className="h-8 w-8 text-amber-500" />
          </CardContent>
        </Card>
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Subject Mastery & Quiz Performance</CardTitle>
            <CardDescription>
              Overall mastery % vs average quiz score across all 6 STEM categories
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="mastery" name="Mastery %" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="quizScore" name="Quiz Avg %" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Quiz Score Trend</CardTitle>
            <CardDescription>Accuracy progression over your recent quiz attempts</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {trendData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="attempt" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Score %"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    fill="url(#scoreGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
                <BrainCircuit className="h-8 w-8 mb-2 opacity-60" />
                <p className="text-sm font-medium">Complete a quiz to plot your score trend</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Completed Lessons Matrix + Quiz History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Lesson Completion & Explored Hotspots</CardTitle>
            <CardDescription>Track your progress through every 3D AR lab</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {LEARNING_CATALOG.map((lesson) => {
              const rec = data?.lessons_progress.find((p) => p.lesson_slug === lesson.slug);
              const explored = rec?.explored_hotspots.length ?? 0;
              const pct =
                rec?.status === 'completed'
                  ? 100
                  : Math.round((explored / Math.max(1, lesson.hotspots.length)) * 100);
              return (
                <div
                  key={lesson.slug}
                  className="rounded-xl border border-border/70 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-semibold">{lesson.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {lesson.category} · {explored}/{lesson.hotspots.length} parts explored
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          rec?.status === 'completed'
                            ? 'success'
                            : rec?.status === 'in_progress'
                            ? 'info'
                            : 'secondary'
                        }
                      >
                        {rec?.status === 'completed'
                          ? 'Completed'
                          : rec?.status === 'in_progress'
                          ? 'In Progress'
                          : 'Not Started'}
                      </Badge>
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/ar/${lesson.slug}`}>
                          <BookOpen className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                  <Progress value={pct} className="h-1.5" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Quiz Learning History</CardTitle>
            <CardDescription>All evaluated attempts stored in MongoDB</CardDescription>
          </CardHeader>
          <CardContent>
            {data && data.recent_quizzes.length > 0 ? (
              <div className="space-y-2.5">
                {data.recent_quizzes.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-secondary/35 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold">
                        {attempt.topic_title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {attempt.category} · {attempt.difficulty} ·{' '}
                        {formatRelativeDate(attempt.completed_at)}
                      </p>
                    </div>
                    <Badge variant={attempt.percentage >= 70 ? 'success' : 'warning'}>
                      {attempt.score}/{attempt.total_questions} ({Math.round(attempt.percentage)}%)
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
                No quiz history recorded yet. Take a quiz to start building your history!
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

