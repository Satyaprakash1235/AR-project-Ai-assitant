import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit, Camera, Clock, Layers, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ModelPreviewCanvas } from '@/components/three/ModelPreviewCanvas';
import { CATEGORY_LIST, LEARNING_CATALOG } from '@/data/catalog';
import { api } from '@/lib/api';
import type { Lesson } from '@/types';

export function CategoriesPage() {
  const [lessons, setLessons] = useState<Lesson[]>(LEARNING_CATALOG);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    api
      .getLessons()
      .then((data) => {
        if (data.length > 0) setLessons(data);
      })
      .catch(() => {
        // use local catalog fallback
      });
  }, []);

  const filtered = useMemo(() => {
    return lessons.filter((lesson) => {
      const matchCat = selectedCategory === 'All' || lesson.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        lesson.title.toLowerCase().includes(q) ||
        lesson.category.toLowerCase().includes(q) ||
        lesson.description.toLowerCase().includes(q) ||
        lesson.hotspots.some((h) => h.label.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [lessons, selectedCategory, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Interactive 3D Learning Categories
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Orbit any 3D GLB preview below, then launch the AR Camera Studio or take an AI quiz.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search subjects or parts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['All', ...CATEGORY_LIST].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border ${
              selectedCategory === cat
                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 3D Category Cards Grid */}
      {filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="font-display text-lg font-semibold">No matching 3D lessons found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try clearing your search filter or choosing another STEM category.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
            }}
          >
            Reset Filters
          </Button>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((lesson) => (
            <Card
              key={lesson.slug}
              className="overflow-hidden flex flex-col hover:border-primary/50 hover:shadow-xl"
            >
              <div className="relative border-b border-border/70 bg-gradient-to-b from-slate-900/5 to-indigo-500/10 dark:from-slate-900/70 dark:to-slate-950">
                <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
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
                  <Badge variant="secondary">{lesson.difficulty}</Badge>
                </div>
                <ModelPreviewCanvas
                  modelUrl={lesson.model_url}
                  lessonSlug={lesson.slug}
                  cameraPosition={lesson.camera_position}
                  className="h-56 w-full"
                  autoRotate
                  interactive
                />
                <div className="absolute bottom-2 right-3 text-[10px] font-medium text-muted-foreground bg-background/75 backdrop-blur px-2 py-0.5 rounded-full border border-border/60">
                  Drag to rotate · Scroll to zoom
                </div>
              </div>

              <CardContent className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h2 className="font-display text-lg font-semibold leading-snug">
                    {lesson.title}
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {lesson.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {lesson.hotspots.slice(0, 4).map((hs) => (
                      <span
                        key={hs.id}
                        className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
                      >
                        {hs.label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-border/60">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5" />
                      {lesson.hotspots.length} hotspots · {lesson.marker_code}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {lesson.estimated_minutes} min
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button asChild variant="glow" size="sm">
                      <Link to={`/ar/${lesson.slug}`}>
                        <Camera className="h-3.5 w-3.5" />
                        AR Studio
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/quiz?lesson=${lesson.slug}`}>
                        <BrainCircuit className="h-3.5 w-3.5" />
                        Take Quiz
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

