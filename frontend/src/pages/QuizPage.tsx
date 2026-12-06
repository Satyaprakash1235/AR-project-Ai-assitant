import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { LEARNING_CATALOG } from '@/data/catalog';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { GeneratedQuiz, Lesson, QuizSubmissionResult } from '@/types';

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'] as const;
const QUESTION_COUNTS = [3, 5, 8] as const;

export function QuizPage() {
  const [searchParams] = useSearchParams();
  const initialSlug = searchParams.get('lesson') || LEARNING_CATALOG[0].slug;
  const { user, refreshUser } = useAuth();

  const [lessons, setLessons] = useState<Lesson[]>(LEARNING_CATALOG);
  const [selectedSlug, setSelectedSlug] = useState(initialSlug);
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [numQuestions, setNumQuestions] = useState<number>(5);

  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizSubmissionResult | null>(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getLessons()
      .then((data) => {
        if (data.length > 0) setLessons(data);
      })
      .catch(() => {});
  }, []);

  const activeLesson = lessons.find((l) => l.slug === selectedSlug) ?? lessons[0];

  const handleGenerateQuiz = async () => {
    setError(null);
    setResult(null);
    setAnswers({});
    setCurrentIndex(0);
    setGenerating(true);
    try {
      const generated = await api.generateQuiz({
        lesson_slug: selectedSlug,
        difficulty,
        num_questions: numQuestions,
      });
      setQuiz(generated);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Failed to generate quiz. Ensure the FastAPI backend is running.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  };

  const handleSubmitQuiz = async () => {
    if (!quiz) return;
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        quiz_id: quiz.quiz_id,
        lesson_slug: quiz.lesson_slug,
        answers: quiz.questions.map((q) => ({
          question_id: q.id,
          selected_index: answers[q.id] ?? -1,
        })),
      };
      const graded = await api.submitQuiz(payload);
      setResult(graded);
      if (user) {
        await refreshUser();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Failed to submit quiz answers.');
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = quiz
    ? quiz.questions.filter((q) => answers[q.id] !== undefined).length
    : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="info" className="mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            Powered by Google Gemini AI
          </Badge>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Interactive AI Quiz Arena
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate tailored STEM multiple-choice quizzes and review detailed explanations for
            every answer.
          </p>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link to={`/ar/${selectedSlug}`}>
            <Camera className="h-4 w-4" />
            Review Model in AR
          </Link>
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Setup Card (shown when no active quiz or when starting a new one) */}
      {!quiz && !result && (
        <Card className="glass-panel">
          <CardHeader>
            <CardTitle>Configure Your Quiz</CardTitle>
            <CardDescription>
              Pick a 3D learning topic, difficulty tier, and question count.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2.5">
              <label className="text-sm font-semibold">1. Select Subject & Topic</label>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((lesson) => (
                  <button
                    key={lesson.slug}
                    type="button"
                    onClick={() => setSelectedSlug(lesson.slug)}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      selectedSlug === lesson.slug
                        ? 'border-primary bg-primary/10 ring-2 ring-primary/25'
                        : 'border-border bg-card hover:bg-secondary/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: lesson.accent_color }}
                      />
                      <span className="text-xs font-semibold text-muted-foreground">
                        {lesson.category}
                      </span>
                    </div>
                    <p className="font-display text-sm font-bold leading-snug">{lesson.title}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-semibold">2. Difficulty Level</label>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTIES.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                        difficulty === lvl
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'border-border bg-card hover:bg-secondary'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold">3. Number of Questions</label>
                <div className="grid grid-cols-3 gap-2">
                  {QUESTION_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setNumQuestions(cnt)}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                        numQuestions === cnt
                          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                          : 'border-border bg-card hover:bg-secondary'
                      }`}
                    >
                      {cnt} Questions
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border/70">
              <div className="text-xs text-muted-foreground">
                Topic: <strong className="text-foreground">{activeLesson?.title}</strong>
                {!user && ' · Sign in to save quiz scores to your analytics dashboard.'}
              </div>
              <Button variant="glow" size="lg" onClick={handleGenerateQuiz} disabled={generating}>
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating with Gemini AI...
                  </>
                ) : (
                  <>
                    <BrainCircuit className="h-4 w-4" />
                    Generate Quiz
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Quiz Runner */}
      {quiz && !result && (
        <Card className="glass-panel">
          <CardHeader className="space-y-3 border-b border-border/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge variant="secondary">{quiz.category}</Badge>
                <CardTitle className="mt-1.5">{quiz.topic_title}</CardTitle>
              </div>
              <div className="text-right">
                <span className="font-mono text-xs font-semibold text-muted-foreground">
                  Question {currentIndex + 1} / {quiz.questions.length}
                </span>
                <p className="text-[11px] text-muted-foreground">
                  {answeredCount} of {quiz.questions.length} answered
                </p>
              </div>
            </div>
            <Progress value={((currentIndex + 1) / quiz.questions.length) * 100} />
          </CardHeader>

          <CardContent className="p-6 space-y-6">
            {(() => {
              const q = quiz.questions[currentIndex];
              const chosen = answers[q.id];
              return (
                <div className="space-y-4">
                  <h2 className="font-display text-lg sm:text-xl font-semibold leading-snug">
                    {currentIndex + 1}. {q.question}
                  </h2>

                  <div className="grid gap-3">
                    {q.options.map((opt, idx) => {
                      const isSelected = chosen === idx;
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectOption(q.id, idx)}
                          className={`flex items-center gap-3.5 rounded-xl border p-4 text-left text-sm font-medium transition-all ${
                            isSelected
                              ? 'border-primary bg-primary/10 text-foreground ring-2 ring-primary/30'
                              : 'border-border bg-card hover:bg-secondary/60'
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-secondary text-muted-foreground'
                            }`}
                          >
                            {letter}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Question Pills Navigation */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {quiz.questions.map((q, idx) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-8 w-8 rounded-lg text-xs font-bold transition-all border ${
                    idx === currentIndex
                      ? 'border-primary bg-primary text-primary-foreground'
                      : answers[q.id] !== undefined
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-border/70">
              <Button
                variant="outline"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                Previous
              </Button>

              <div className="flex gap-2">
                {currentIndex < quiz.questions.length - 1 ? (
                  <Button onClick={() => setCurrentIndex((i) => i + 1)}>
                    Next Question
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    variant="glow"
                    disabled={submitting || answeredCount === 0}
                    onClick={handleSubmitQuiz}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Grading Quiz...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Submit & Calculate Score
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results & Detailed Explanations Breakdown */}
      {result && (
        <div className="space-y-6">
          <Card className="overflow-hidden border-primary/30 bg-gradient-to-br from-indigo-600/10 via-card to-emerald-500/10">
            <CardContent className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2">
                <Badge variant={result.percentage >= 70 ? 'success' : 'warning'}>
                  <Award className="h-3.5 w-3.5" />
                  {result.percentage >= 80
                    ? 'Outstanding Mastery'
                    : result.percentage >= 60
                    ? 'Good Progress'
                    : 'Keep Practicing'}
                </Badge>
                <h2 className="font-display text-3xl font-bold">
                  You scored {result.score} / {result.total_questions} ({Math.round(result.percentage)}
                  %)
                </h2>
                <p className="text-sm text-muted-foreground">
                  +{result.xp_earned} XP earned · Review detailed explanations below for every
                  question.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuiz(null);
                    setResult(null);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  New Quiz
                </Button>
                <Button asChild variant="glow">
                  <Link to="/progress">View Analytics</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <h3 className="font-display text-lg font-bold">Answer Review & Explanations</h3>
            {result.feedback.map((item, idx) => (
              <Card
                key={item.question_id}
                className={
                  item.is_correct ? 'border-emerald-500/35' : 'border-rose-500/45 bg-rose-500/[0.03]'
                }
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-display text-base font-semibold">
                      {idx + 1}. {item.question}
                    </p>
                    {item.is_correct ? (
                      <Badge variant="success" className="shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Correct
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="shrink-0">
                        <XCircle className="h-3.5 w-3.5" />
                        Incorrect
                      </Badge>
                    )}
                  </div>

                  <div className="grid gap-1.5 text-sm">
                    {item.options.map((opt, oIdx) => {
                      const isCorrectOpt = oIdx === item.correct_index;
                      const isChosenWrong = oIdx === item.selected_index && !item.is_correct;
                      return (
                        <div
                          key={oIdx}
                          className={`rounded-lg px-3 py-2 text-xs font-medium border ${
                            isCorrectOpt
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : isChosenWrong
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                              : 'border-transparent bg-secondary/40 text-muted-foreground'
                          }`}
                        >
                          <span className="font-bold mr-2">{String.fromCharCode(65 + oIdx)}.</span>
                          {opt}
                          {isCorrectOpt && <span className="ml-2 font-bold">(Correct Answer)</span>}
                          {isChosenWrong && <span className="ml-2 font-bold">(Your Answer)</span>}
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-xl bg-secondary/70 p-3.5 text-xs leading-relaxed">
                    <span className="font-bold text-primary">Explanation: </span>
                    <span className="text-foreground">{item.explanation}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

