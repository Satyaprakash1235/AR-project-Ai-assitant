import React, { useState } from 'react';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  AlertCircle,
  Box,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CATEGORY_LIST } from '@/data/catalog';
import { extractCustomHotspotsFromScene } from '@/lib/modelAnimations';
import { compileMindTargets } from '@/components/ar/MindARViewport';
import type { CategoryId, Hotspot, Lesson } from '@/types';

interface CustomARUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (customLesson: Lesson) => void;
}

export function CustomARUploadDialog({
  open,
  onOpenChange,
  onCreated,
}: CustomARUploadDialogProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId>('Engineering');
  const [description, setDescription] = useState('');

  const [modelFileName, setModelFileName] = useState<string | null>(null);
  const [modelBlobUrl, setModelBlobUrl] = useState<string | null>(null);
  const [detectedHotspots, setDetectedHotspots] = useState<Hotspot[]>([]);
  const [parsingModel, setParsingModel] = useState(false);

  const [markerFileName, setMarkerFileName] = useState<string | null>(null);
  const [markerPreviewUrl, setMarkerPreviewUrl] = useState<string>(
    '/markers/marker-jet-turbine.png'
  );
  const [compiledMindUrl, setCompiledMindUrl] = useState<string | null>(null);
  const [compilingMind, setCompilingMind] = useState(false);
  const [compilePct, setCompilePct] = useState(0);

  const [error, setError] = useState<string | null>(null);

  const handleModelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setError('Please upload a valid .glb or .gltf 3D model file.');
      return;
    }

    setParsingModel(true);
    try {
      const blobUrl = URL.createObjectURL(file);
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(blobUrl);
      const hotspots = extractCustomHotspotsFromScene(gltf.scene);

      setModelBlobUrl(blobUrl);
      setModelFileName(file.name);
      setDetectedHotspots(hotspots);
      if (!title.trim()) {
        const inferred = file.name
          .replace(/\.(glb|gltf)$/i, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        setTitle(inferred);
      }
    } catch {
      setError('Could not parse this 3D file. Ensure it is a valid binary .glb or self-contained .gltf.');
    } finally {
      setParsingModel(false);
    }
  };

  const handleMarkerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!file.type.startsWith('image/')) {
      setError('Please choose a PNG, JPG, or WebP image for your custom AR marker.');
      return;
    }

    const url = URL.createObjectURL(file);
    setMarkerPreviewUrl(url);
    setMarkerFileName(file.name);
    setCompiledMindUrl(null);
  };

  const handleCompileMind = async () => {
    setError(null);
    setCompilingMind(true);
    setCompilePct(0);
    try {
      const { blobUrl } = await compileMindTargets([markerPreviewUrl], (pct) => {
        setCompilePct(pct);
      });
      setCompiledMindUrl(blobUrl);
    } catch {
      setError('Failed to compile MindAR target from this image. Try a higher-contrast image.');
    } finally {
      setCompilingMind(false);
    }
  };

  const handleLaunchCustomLab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelBlobUrl) {
      setError('Please upload a .glb or .gltf 3D model first.');
      return;
    }
    const finalTitle = title.trim() || 'Custom 3D AR Model';
    const slug = `custom-${Date.now()}`;
    const customLesson: Lesson = {
      slug,
      category,
      title: finalTitle,
      subtitle: `Custom uploaded 3D model (${modelFileName})`,
      description:
        description.trim() ||
        `User-uploaded 3D model "${finalTitle}" with ${detectedHotspots.length} automatically extracted mesh hotspots for AR inspection and Gemini AI tutoring.`,
      difficulty: 'Intermediate',
      model_url: modelBlobUrl,
      marker_index: 99,
      marker_image_url: markerPreviewUrl,
      marker_code: `AR-CUSTOM-${String(Date.now()).slice(-3)}`,
      estimated_minutes: 10,
      accent_color: '#ec4899',
      default_scale: 1.0,
      camera_position: [0, 0.35, 3.1],
      hotspots: detectedHotspots,
      learning_objectives: [
        `Inspect the 3D geometry and labeled sub-meshes of ${finalTitle}`,
        'Anchor your custom model onto a real-world marker in MindAR Camera Mode',
        'Ask the Gemini AI Tutor tailored questions about your custom subject',
      ],
      is_custom: true,
    };

    onCreated(customLesson);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="info">
              <Sparkles className="h-3 w-3" />
              Custom AR Creator
            </Badge>
          </div>
          <DialogTitle>Upload Custom 3D Model (.GLB) & AR Marker</DialogTitle>
          <DialogDescription>
            Bring any glTF/GLB 3D model and image marker directly into EduAR Studio. Named meshes
            are automatically turned into interactive hotspots.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleLaunchCustomLab} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 3D GLB Dropzone */}
          <div className="space-y-1.5">
            <Label>1. 3D Model File (.glb / .gltf) *</Label>
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-secondary/30 p-5 cursor-pointer hover:border-primary/60 hover:bg-secondary/50 transition">
              <input
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={handleModelFileChange}
              />
              {parsingModel ? (
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Inspecting glTF mesh hierarchy & extracting hotspots...
                </div>
              ) : modelFileName ? (
                <div className="text-center space-y-1">
                  <CheckCircle2 className="h-6 w-6 text-emerald-500 mx-auto" />
                  <p className="text-sm font-semibold">{modelFileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {detectedHotspots.length} interactive mesh labels auto-detected · Click to
                    replace
                  </p>
                </div>
              ) : (
                <div className="text-center space-y-1">
                  <Box className="h-7 w-7 text-primary mx-auto" />
                  <p className="text-sm font-semibold">Click to select a .GLB or .GLTF model</p>
                  <p className="text-xs text-muted-foreground">
                    Auto-centered, normalized, and ready for MindAR & 3D Studio
                  </p>
                </div>
              )}
            </label>
          </div>

          {/* Metadata */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="custom-title">Model Title</Label>
              <Input
                id="custom-title"
                required
                placeholder="e.g., Robotic Arm Prototype"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="custom-category">Subject Category</Label>
              <select
                id="custom-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="custom-desc">Short Description (for AI Tutor context)</Label>
            <Input
              id="custom-desc"
              placeholder="Explain what this model represents so Gemini AI gives richer answers"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Custom AR Marker Upload + On-the-Fly .mind Compiler */}
          <div className="space-y-2 rounded-2xl border border-border bg-secondary/25 p-4">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-semibold">
                2. Custom AR Image Marker (Optional — defaults to built-in marker)
              </Label>
              {markerFileName && (
                <Badge variant="success" className="text-[10px]">
                  {markerFileName}
                </Badge>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src={markerPreviewUrl}
                alt="Custom marker preview"
                className="h-24 w-24 rounded-xl border border-border bg-white object-contain p-1 shrink-0"
              />
              <div className="flex-1 space-y-2 w-full">
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-secondary transition">
                    <ImagePlus className="h-3.5 w-3.5 text-primary" />
                    Choose Marker Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleMarkerFileChange}
                    />
                  </label>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={compilingMind}
                    onClick={handleCompileMind}
                    className="h-8 text-xs"
                  >
                    {compilingMind ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Compiling ({compilePct}%)
                      </>
                    ) : (
                      'Pre-Compile .mind'
                    )}
                  </Button>

                  {compiledMindUrl && (
                    <Button asChild size="sm" variant="secondary" className="h-8 text-xs">
                      <a href={compiledMindUrl} download={`${title || 'custom'}-target.mind`}>
                        <Download className="h-3.5 w-3.5" />
                        .mind File
                      </a>
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  High-contrast, asymmetric images (posters, book covers, or marker cards) track
                  best in MindAR.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="glow" disabled={!modelBlobUrl || parsingModel}>
              <Upload className="h-4 w-4" />
              Launch in AR Studio
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

