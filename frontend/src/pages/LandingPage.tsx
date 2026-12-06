import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Camera,
  CheckCircle2,
  Compass,
  Layers,
  Mic,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ModelPreviewCanvas } from '@/components/three/ModelPreviewCanvas';
import { LEARNING_CATALOG } from '@/data/catalog';
import { useAuth } from '@/context/AuthContext';

const FEATURES = [
  {
    icon: Camera,
    title: 'MindAR Marker Tracking',
    description:
      'Point your phone or webcam at printable learning markers to anchor high-precision 3D GLB models right on your desk.',
    accent: 'from-indigo-500 to-violet-500',
  },
  {
    icon: Layers,
    title: 'Interactive Component Hotspots',
    description:
      'Rotate, pinch-zoom, scale, and tap labeled anatomical or mechanical parts to inspect structures from every angle.',
    accent: 'from-cyan-500 to-blue-500',
  },
  {
    icon: Bot,
    title: 'Context-Aware Gemini AI Tutor',
    description:
      'Ask questions about the exact 3D part you tapped. Get simple explanations, real-world examples, and lesson summaries.',
    accent: 'from-emerald-500 to-teal-500',
  },
  {
    icon: Mic,
    title: 'Hands-Free Voice & TTS',
    description:
      'Speak naturally while exploring AR models and listen to clear spoken explanations via built-in text-to-speech.',
    accent: 'from-amber-500 to-orange-500',
  },
  {
    icon: CheckCircle2,
    title: 'Adaptive AI Quizzes',
    description:
      'Generate custom multiple-choice quizzes for any subject with instant scoring and detailed wrong-answer explanations.',
    accent: 'from-rose-500 to-pink-500',
  },
  {
    icon: BarChart3,
    title: 'Learning Analytics Dashboard',
    description:
      'Track completed AR labs, mastery per STEM subject, quiz score trends, study streaks, and XP progress over time.',
    accent: 'from-violet-500 to-fuchsia-500',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-500 text-white shadow-md shadow-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight">EduAR AI</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#categories" className="hover:text-foreground transition-colors">
              3D Catalog
            </a>
            <Link to="/ar" className="hover:text-foreground transition-colors">
              AR Studio
            </Link>
            <Link to="/quiz" className="hover:text-foreground transition-colors">
              AI Quizzes
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Button asChild variant="glow">
                <Link to="/dashboard">
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="hidden sm:inline-flex">
                  <Link to="/auth">Sign In</Link>
                </Button>
                <Button asChild variant="glow">
                  <Link to="/auth?mode=register">
                    Start Learning
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden hero-mesh border-b border-border/60">
        <div className="container py-16 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge variant="info" className="px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Augmented Reality + Google Gemini AI Tutor
              </Badge>

              <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-[1.08]">
                Learn Complex Science by{' '}
                <span className="bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 bg-clip-text text-transparent">
                  Holding It in 3D AR
                </span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground max-w-xl leading-relaxed">
                Point your mobile camera at interactive AR markers to explore the Human Heart,
                Solar System, Electromagnetic Generators, Molecules, Jet Engines, and DNA — guided
                in real time by a voice-enabled AI tutor.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button asChild size="lg" variant="glow">
                  <Link to="/ar">
                    <Camera className="h-5 w-5" />
                    Launch AR Studio
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link to="/categories">
                    <Compass className="h-5 w-5" />
                    Explore 6 Subjects
                  </Link>
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 max-w-md border-t border-border/70">
                <div>
                  <p className="font-display text-2xl font-bold">6</p>
                  <p className="text-xs text-muted-foreground">Interactive 3D GLB Labs</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold">26+</p>
                  <p className="text-xs text-muted-foreground">Labeled AR Hotspots</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold">24/7</p>
                  <p className="text-xs text-muted-foreground">Voice AI Tutor & Quizzes</p>
                </div>
              </div>
            </motion.div>

            {/* Live Interactive 3D Hero Stage */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <div className="relative rounded-3xl border border-border/80 bg-card/75 backdrop-blur-xl p-4 shadow-2xl shadow-indigo-500/10">
                <div className="flex items-center justify-between px-2 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs font-semibold text-muted-foreground">
                      Live 3D GLB Preview · Drag to Orbit
                    </span>
                  </div>
                  <Badge variant="secondary">Human Anatomy</Badge>
                </div>

                <div className="relative rounded-2xl bg-gradient-to-b from-slate-900/5 to-indigo-500/10 dark:from-slate-950/60 dark:to-indigo-950/40 overflow-hidden border border-border/60">
                  <ModelPreviewCanvas
                    modelUrl="/models/human-heart.glb"
                    lessonSlug="human-heart"
                    cameraPosition={[0, 0.2, 3.1]}
                    className="h-[340px] sm:h-[400px] w-full"
                    autoRotate
                    interactive
                  />

                  <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/85 backdrop-blur-md border border-border/70 px-3.5 py-2.5">
                    <div>
                      <p className="text-xs font-semibold">Human Heart & Major Vessels</p>
                      <p className="text-[11px] text-muted-foreground">
                        5 interactive hotspots · Marker AR-ANAT-01
                      </p>
                    </div>
                    <Button asChild size="sm" variant="default">
                      <Link to="/ar/human-heart">Inspect in AR</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="container py-20">
        <div className="max-w-2xl mb-12">
          <Badge variant="secondary" className="mb-3">
            Full-Stack EdTech Platform
          </Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Everything students need for spatial, AI-assisted mastery
          </h2>
          <p className="mt-3 text-muted-foreground">
            Built with React Three Fiber, MindAR.js, FastAPI, MongoDB, and Google Gemini for real
            classroom and self-study workflows.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, idx) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card className="h-full hover:border-primary/40 hover:shadow-md">
                <CardContent className="p-6 space-y-3">
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${f.accent} text-white shadow-md`}
                  >
                    <f.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.description}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Interactive 3D Categories Preview */}
      <section id="categories" className="border-t border-border/60 bg-secondary/25 py-20">
        <div className="container">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <Badge variant="secondary" className="mb-3">
                6 Interactive STEM Categories
              </Badge>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Live 3D Models Ready for AR Camera Tracking
              </h2>
            </div>
            <Button asChild variant="outline">
              <Link to="/categories">
                View Full Catalog
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {LEARNING_CATALOG.map((lesson) => (
              <Card
                key={lesson.slug}
                className="overflow-hidden group hover:border-primary/50 hover:shadow-xl"
              >
                <div className="relative bg-gradient-to-b from-slate-900/5 to-slate-900/15 dark:from-slate-900/60 dark:to-slate-950/90 border-b border-border/60">
                  <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
                    <Badge
                      style={{
                        borderColor: `${lesson.accent_color}55`,
                        backgroundColor: `${lesson.accent_color}22`,
                        color: lesson.accent_color,
                      }}
                    >
                      {lesson.category}
                    </Badge>
                  </div>
                  <div className="absolute top-3 right-3 z-10">
                    <Badge variant="secondary" className="text-[11px]">
                      {lesson.difficulty}
                    </Badge>
                  </div>
                  <ModelPreviewCanvas
                    modelUrl={lesson.model_url}
                    lessonSlug={lesson.slug}
                    cameraPosition={lesson.camera_position}
                    className="h-52 w-full"
                    autoRotate
                    interactive={false}
                  />
                </div>
                <CardContent className="p-5 space-y-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold group-hover:text-primary transition-colors">
                      {lesson.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                      {lesson.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {lesson.hotspots.length} labeled parts · {lesson.estimated_minutes} min
                    </span>
                    <Button asChild size="sm">
                      <Link to={`/ar/${lesson.slug}`}>
                        Open AR
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 py-10">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 font-display font-semibold text-foreground">
            <Sparkles className="h-4 w-4 text-primary" />
            EduAR AI — AR Interactive Learning Platform
          </div>
          <p>React · Three.js · MindAR.js · FastAPI · MongoDB · Google Gemini</p>
        </div>
      </footer>
    </div>
  );
}

