import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Box,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Expand,
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { ModelPreviewCanvas } from '@/components/three/ModelPreviewCanvas';
import { MindARViewport } from '@/components/ar/MindARViewport';
import { MarkerSheetDialog } from '@/components/ar/MarkerSheetDialog';
import { CustomARUploadDialog } from '@/components/ar/CustomARUploadDialog';
import { AITutorPanel } from '@/components/tutor/AITutorPanel';
import { LEARNING_CATALOG, getLessonBySlug } from '@/data/catalog';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { Hotspot, Lesson } from '@/types';

const ANIMATION_LABELS: Record<string, string> = {
  'human-heart': '72 BPM Cardiac Pulse',
  'solar-system': 'Keplerian Orbits',
  'electromagnetic-generator': 'Rotor & Flux Induction',
  'caffeine-molecule': 'Molecular Vibration',
  'jet-turbine': 'Turbine & Combustor RPM',
  'dna-helix': 'Base-Pair Helix Wave',
};

export function ARStudioPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [lessons, setLessons] = useState<Lesson[]>(LEARNING_CATALOG);
  const [customLessons, setCustomLessons] = useState<Lesson[]>([]);
  const [activeCustomSlug, setActiveCustomSlug] = useState<string | null>(null);

  const allLessons = [...lessons, ...customLessons];
  const lesson =
    (activeCustomSlug && customLessons.find((l) => l.slug === activeCustomSlug)) ||
    allLessons.find((l) => l.slug === slug) ||
    getLessonBySlug(slug);

  const [viewMode, setViewMode] = useState<'3d' | 'ar'>('3d');
  const [trackingMode, setTrackingMode] = useState<'single' | 'multi'>('single');

  // Transform & Phase 2 Simulation Controls
  const [scale, setScale] = useState<number>(1.0);
  const [rotationY, setRotationY] = useState<number>(0);
  const [rotationX, setRotationX] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [animateModel, setAnimateModel] = useState<boolean>(true);
  const [animationSpeed, setAnimationSpeed] = useState<number>(1.0);
  const [explodeAmount, setExplodeAmount] = useState<number>(0);
  const [showHotspots, setShowHotspots] = useState<boolean>(true);

  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(
    lesson.hotspots[0] ?? null
  );
  const [exploredIds, setExploredIds] = useState<string[]>([]);
  const [markerDialogOpen, setMarkerDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [completedBanner, setCompletedBanner] = useState<string | null>(null);

  useEffect(() => {
    api
      .getLessons()
      .then((data) => {
        if (data.length > 0) setLessons(data);
      })
      .catch(() => {
        // fallback to local catalog
      });
  }, []);

  useEffect(() => {
    setSelectedHotspot(lesson.hotspots[0] ?? null);
    setScale(lesson.default_scale || 1.0);
    setRotationY(0);
    setRotationX(0);
    setExplodeAmount(0);
    setAnimationSpeed(1.0);
    setExploredIds(lesson.hotspots[0] ? [lesson.hotspots[0].id] : []);
    setCompletedBanner(null);
  }, [lesson.slug]);

  const handleSelectLesson = (target: Lesson) => {
    if (target.is_custom) {
      setActiveCustomSlug(target.slug);
    } else {
      setActiveCustomSlug(null);
      navigate(`/ar/${target.slug}`);
    }
  };

  const handleSelectHotspot = (hs: Hotspot) => {
    setSelectedHotspot(hs);
    setExploredIds((prev) => (prev.includes(hs.id) ? prev : [...prev, hs.id]));
    if (user && !lesson.is_custom) {
      api
        .recordLessonActivity({
          lesson_slug: lesson.slug,
          explored_hotspot: hs.id,
          time_spent_delta: 30,
        })
        .catch(() => {});
    }
  };

  const handleResetTransform = () => {
    setScale(lesson.default_scale || 1.0);
    setRotationY(0);
    setRotationX(0);
    setExplodeAmount(0);
    setAnimationSpeed(1.0);
    setAutoRotate(true);
    setAnimateModel(true);
  };

  const handleCompleteLesson = async () => {
    if (lesson.is_custom) {
      setCompletedBanner('Custom AR session explored! Try asking the AI Tutor or upload another GLB.');
      return;
    }
    if (!user) {
      setCompletedBanner('Sign in to permanently record lesson completion and earn +50 XP.');
      return;
    }
    try {
      const res = await api.recordLessonActivity({
        lesson_slug: lesson.slug,
        time_spent_delta: lesson.estimated_minutes * 60,
        mark_completed: true,
      });
      await refreshUser();
      setCompletedBanner(
        res.xp_awarded > 0
          ? `Lesson completed! +${res.xp_awarded} XP added to your profile.`
          : 'Lesson progress updated in your learning history.'
      );
    } catch {
      setCompletedBanner('Could not sync completion right now. Ensure FastAPI backend is running.');
    }
  };

  const handleCustomCreated = (customLesson: Lesson) => {
    setCustomLessons((prev) => [...prev, customLesson]);
    setActiveCustomSlug(customLesson.slug);
    setTrackingMode('single');
  };

  const animLabel = ANIMATION_LABELS[lesson.slug] || 'Live 3D Motion';

  return (
    <div className="space-y-5">
      {/* Studio Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              style={{
                borderColor: `${lesson.accent_color}55`,
                backgroundColor: `${lesson.accent_color}22`,
                color: lesson.accent_color,
              }}
            >
              {lesson.category}
            </Badge>
            <Badge variant="secondary">{lesson.difficulty}</Badge>
            <Badge variant="outline" className="font-mono text-[11px]">
              {lesson.marker_code}
            </Badge>
            {lesson.is_custom && <Badge variant="info">Custom GLB</Badge>}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{lesson.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switch: 3D Studio vs MindAR Camera */}
          <div className="inline-flex rounded-xl border border-border bg-muted p-1">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === '3d'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Studio
            </button>
            <button
              type="button"
              onClick={() => setViewMode('ar')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'ar'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              AR Camera (MindAR)
            </button>
          </div>

          {viewMode === 'ar' && (
            <div className="inline-flex rounded-xl border border-border bg-muted p-1">
              <button
                type="button"
                onClick={() => setTrackingMode('single')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  trackingMode === 'single'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Single Marker
              </button>
              <button
                type="button"
                onClick={() => setTrackingMode('multi')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  trackingMode === 'multi'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Layers className="h-3 w-3" />
                Multi-Marker ({allLessons.length})
              </button>
            </div>
          )}

          <Button variant="outline" size="sm" onClick={() => setUploadDialogOpen(true)}>
            <Upload className="h-4 w-4 text-primary" />
            Upload GLB
          </Button>

          <Button variant="outline" size="sm" onClick={() => setMarkerDialogOpen(true)}>
            <QrCode className="h-4 w-4" />
            Marker Sheet
          </Button>

          {!lesson.is_custom && (
            <Button asChild variant="secondary" size="sm">
              <Link to={`/quiz?lesson=${lesson.slug}`}>
                <BrainCircuit className="h-4 w-4" />
                Topic Quiz
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Model Switcher Strip (Built-in + Custom Uploaded Models) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {allLessons.map((item) => (
          <button
            key={item.slug}
            type="button"
            onClick={() => handleSelectLesson(item)}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5 ${
              item.slug === lesson.slug
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            {item.is_custom && <Sparkles className="h-3 w-3 text-pink-500" />}
            <span>{item.is_custom ? item.title : item.category}</span>
          </button>
        ))}
      </div>

      {completedBanner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{completedBanner}</span>
          </div>
          <Link to="/progress" className="underline font-semibold shrink-0">
            View Analytics
          </Link>
        </div>
      )}

      {/* Main Studio Workspace Grid */}
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Left / Center: AR & 3D Viewport + Phase 2 Animation/Dissection Controls */}
        <div className="xl:col-span-8 space-y-4">
          <div className="relative h-[430px] sm:h-[520px] w-full overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-b from-slate-900/5 via-indigo-500/5 to-cyan-500/10 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950/60 shadow-lg">
            {viewMode === 'ar' ? (
              <MindARViewport
                lesson={lesson}
                allLessons={allLessons}
                trackingMode={trackingMode}
                scale={scale}
                rotationY={rotationY}
                rotationX={rotationX}
                autoRotate={autoRotate}
                animateModel={animateModel}
                animationSpeed={animationSpeed}
                explodeAmount={explodeAmount}
                showHotspots={showHotspots}
                selectedHotspotId={selectedHotspot?.id ?? null}
                onSelectHotspot={handleSelectHotspot}
                onFocusLesson={handleSelectLesson}
                onScaleChange={setScale}
                onRotationChange={(ry, rx) => {
                  setAutoRotate(false);
                  setRotationY(ry);
                  setRotationX(rx);
                }}
                onFallbackTo3D={() => setViewMode('3d')}
                onOpenMarkerSheet={() => setMarkerDialogOpen(true)}
              />
            ) : (
              <>
                <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="bg-background/85 backdrop-blur-md">
                    <Sparkles className="h-3 w-3 text-primary" />
                    Interactive 3D GLB Inspector
                  </Badge>
                  {animateModel && (
                    <Badge variant="success" className="bg-background/85 backdrop-blur-md">
                      <Activity className="h-3 w-3 animate-pulse" />
                      {animLabel} ({animationSpeed.toFixed(1)}x)
                    </Badge>
                  )}
                </div>
                <div className="absolute top-3 right-3 z-10">
                  <Button
                    size="sm"
                    variant="glow"
                    onClick={() => setViewMode('ar')}
                    className="h-8 text-xs"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Switch to Live AR
                  </Button>
                </div>
                <ModelPreviewCanvas
                  modelUrl={lesson.model_url}
                  lessonSlug={lesson.slug}
                  normalizeBounds={Boolean(lesson.is_custom)}
                  cameraPosition={lesson.camera_position}
                  className="h-full w-full"
                  autoRotate={autoRotate}
                  animateModel={animateModel}
                  animationSpeed={animationSpeed}
                  explodeAmount={explodeAmount}
                  interactive
                  scale={scale}
                  rotationY={rotationY}
                  rotationX={rotationX}
                  hotspots={lesson.hotspots}
                  selectedHotspotId={selectedHotspot?.id ?? null}
                  showHotspots={showHotspots}
                  onSelectHotspot={handleSelectHotspot}
                />
              </>
            )}
          </div>

          {/* 3D / AR Transform, Live Animation & Exploded-View Controls */}
          <Card>
            <CardContent className="p-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-12 items-center">
                <div className="sm:col-span-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted-foreground">Scale / Zoom</span>
                    <span className="font-mono font-semibold">{scale.toFixed(2)}x</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setScale((s) => Math.max(0.4, Number((s - 0.15).toFixed(2))))}
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </Button>
                    <Slider
                      value={[scale]}
                      min={0.4}
                      max={2.2}
                      step={0.05}
                      onValueChange={([v]) => setScale(v)}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setScale((s) => Math.min(2.2, Number((s + 0.15).toFixed(2))))}
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="sm:col-span-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-muted-foreground">Y-Axis Rotation</span>
                    <span className="font-mono font-semibold">
                      {Math.round((rotationY * 180) / Math.PI)}°
                    </span>
                  </div>
                  <Slider
                    value={[rotationY]}
                    min={-Math.PI}
                    max={Math.PI}
                    step={0.05}
                    onValueChange={([v]) => {
                      setAutoRotate(false);
                      setRotationY(v);
                    }}
                  />
                </div>

                <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                  <Button
                    variant={autoRotate ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setAutoRotate((v) => !v)}
                    title={autoRotate ? 'Pause auto-orbit' : 'Resume auto-orbit'}
                  >
                    {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </Button>
                  <Button
                    variant={showHotspots ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setShowHotspots((v) => !v)}
                    title={showHotspots ? 'Hide component labels' : 'Show component labels'}
                  >
                    {showHotspots ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleResetTransform}
                    title="Reset all controls"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Phase 2 Simulation & Dissection Row */}
              <div className="grid gap-4 sm:grid-cols-12 items-center pt-3 border-t border-border/60">
                <div className="sm:col-span-6 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Activity className="h-3.5 w-3.5 text-emerald-500" />
                      Simulation Speed ({animLabel})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">{animationSpeed.toFixed(2)}x</span>
                      <button
                        type="button"
                        onClick={() => setAnimateModel((v) => !v)}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                          animateModel
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-secondary text-muted-foreground'
                        }`}
                      >
                        {animateModel ? 'Running' : 'Paused'}
                      </button>
                    </div>
                  </div>
                  <Slider
                    value={[animationSpeed]}
                    min={0.25}
                    max={2.5}
                    step={0.25}
                    disabled={!animateModel}
                    onValueChange={([v]) => setAnimationSpeed(v)}
                  />
                </div>

                <div className="sm:col-span-6 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Expand className="h-3.5 w-3.5 text-indigo-500" />
                      Exploded View / Dissection
                    </span>
                    <span className="font-mono font-semibold">
                      {Math.round(explodeAmount * 100)}%
                    </span>
                  </div>
                  <Slider
                    value={[explodeAmount]}
                    min={0}
                    max={1}
                    step={0.02}
                    onValueChange={([v]) => setExplodeAmount(v)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Interactive Component Hotspots Explorer */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-base">
                Interactive Components ({exploredIds.length}/{lesson.hotspots.length} explored)
              </CardTitle>
              <Button size="sm" variant="outline" onClick={handleCompleteLesson}>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Mark Lesson Complete
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {lesson.hotspots.map((hs, idx) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => handleSelectHotspot(hs)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                      selectedHotspot?.id === hs.id
                        ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                        : 'border-border bg-secondary/50 text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span className="opacity-80">{idx + 1}.</span>
                    <span>{hs.label}</span>
                  </button>
                ))}
              </div>

              {selectedHotspot && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-primary">
                      {selectedHotspot.label}
                    </h3>
                    <Badge variant="info">Selected Part</Badge>
                  </div>
                  <p className="text-sm text-foreground">{selectedHotspot.short_desc}</p>
                  <ul className="space-y-1 pt-1">
                    {selectedHotspot.key_facts.map((fact) => (
                      <li key={fact} className="flex items-start gap-2 text-xs text-muted-foreground">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Panel: Integrated Gemini AI Tutor + Learning Objectives */}
        <div className="xl:col-span-4 space-y-4">
          <AITutorPanel lesson={lesson} selectedHotspot={selectedHotspot} />

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Lesson Objectives</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {lesson.learning_objectives.map((obj) => (
                <div key={obj} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{obj}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <MarkerSheetDialog
        open={markerDialogOpen}
        onOpenChange={setMarkerDialogOpen}
        lesson={lesson}
      />

      <CustomARUploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        onCreated={handleCustomCreated}
      />
    </div>
  );
}
