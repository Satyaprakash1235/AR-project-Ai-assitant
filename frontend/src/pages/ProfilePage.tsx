import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Flame, Loader2, Save, ShieldCheck, UserCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { api, ApiError } from '@/lib/api';
import { getInitials } from '@/lib/utils';

const GRADE_LEVELS = [
  'Middle School',
  'High School',
  'Undergraduate STEM',
  'Medical / Pre-Med',
  'Self-Learner',
];

export function ProfilePage() {
  const { user, updateUserLocal } = useAuth();
  const { theme, setTheme } = useTheme();

  const [name, setName] = useState(user?.name ?? '');
  const [gradeLevel, setGradeLevel] = useState(user?.grade_level ?? 'High School');
  const [learningGoal, setLearningGoal] = useState(
    user?.learning_goal ?? 'Master STEM concepts interactively in AR'
  );
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  if (!user) {
    return (
      <Card className="max-w-lg mx-auto my-12 text-center p-8 space-y-4">
        <UserCircle2 className="h-12 w-12 mx-auto text-primary" />
        <h1 className="font-display text-2xl font-bold">Student Profile</h1>
        <p className="text-sm text-muted-foreground">
          Sign in or register an account to customize your academic profile and sync preferences.
        </p>
        <Button asChild variant="glow">
          <Link to="/auth">Sign In / Create Account</Link>
        </Button>
      </Card>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const updated = await api.updateProfile({
        name: name.trim(),
        grade_level: gradeLevel,
        learning_goal: learningGoal.trim(),
        preferred_theme: theme,
      });
      updateUserLocal(updated);
      setStatusMsg({ type: 'success', text: 'Profile saved to MongoDB successfully.' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof ApiError ? err.detail : 'Failed to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
          Student Profile & Preferences
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your academic level helps the Gemini AI Tutor calibrate explanation depth automatically.
        </p>
      </div>

      {/* Identity Summary */}
      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-xl font-bold text-white shadow-lg">
              {getInitials(user.name)}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold">{user.name}</h2>
              <p className="text-sm text-muted-foreground">{user.email}</p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <Badge variant="info">{user.grade_level}</Badge>
                <Badge variant="secondary">
                  <Award className="h-3 w-3 text-amber-500" />
                  {user.total_xp} XP
                </Badge>
                <Badge variant="secondary">
                  <Flame className="h-3 w-3 text-rose-500" />
                  {user.streak_days} day streak
                </Badge>
              </div>
            </div>
          </div>
          <Badge variant="success" className="self-start sm:self-center">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Student
          </Badge>
        </CardContent>
      </Card>

      {/* Editable Form */}
      <Card>
        <CardHeader>
          <CardTitle>Personalize Learning Settings</CardTitle>
          <CardDescription>Changes are persisted directly to your account.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            {statusMsg && (
              <div
                className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                  statusMsg.type === 'success'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'border-destructive/40 bg-destructive/10 text-destructive'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{statusMsg.text}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Display Name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="profile-grade">Academic Level</Label>
                <select
                  id="profile-grade"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {GRADE_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-goal">Learning Goal</Label>
              <Input
                id="profile-goal"
                value={learningGoal}
                onChange={(e) => setLearningGoal(e.target.value)}
                placeholder="What do you want to master?"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Interface Theme</Label>
              <div className="grid grid-cols-2 gap-3 max-w-xs">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`rounded-xl border p-3 text-sm font-semibold transition-all ${
                    theme === 'light'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:bg-secondary'
                  }`}
                >
                  Light Mode
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`rounded-xl border p-3 text-sm font-semibold transition-all ${
                    theme === 'dark'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:bg-secondary'
                  }`}
                >
                  Dark Mode
                </button>
              </div>
            </div>

            <Button type="submit" variant="glow" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

