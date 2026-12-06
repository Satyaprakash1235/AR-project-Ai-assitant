import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  AlertTriangle,
  Camera,
  Download,
  Layers,
  Loader2,
  RefreshCw,
  ScanLine,
  SwitchCamera,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  type AnimationRuntime,
  prepareModelRuntime,
  updateModelAnimation,
} from '@/lib/modelAnimations';
import type { Hotspot, Lesson } from '@/types';

// Cache compiled MindAR .mind target Blob URLs by cache key (single URL or joined multi-target URLs)
const compiledTargetCache = new Map<string, string>();

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load marker image: ${src}`));
    img.src = src;
  });
}

export async function compileMindTargets(
  markerUrls: string[],
  onProgress: (pct: number) => void
): Promise<{ blobUrl: string; bytes?: Uint8Array }> {
  const cacheKey = markerUrls.join('|');
  const cached = compiledTargetCache.get(cacheKey);
  if (cached) {
    onProgress(100);
    return { blobUrl: cached };
  }

  const { Compiler } = await import('mind-ar/dist/mindar-image.prod.js');
  const images = await Promise.all(markerUrls.map(loadImage));
  const compiler = new Compiler();
  await compiler.compileImageTargets(images, (progress) => {
    onProgress(Math.round(progress));
  });
  const exported = compiler.exportData();
  const blob = new Blob([exported.buffer as ArrayBuffer], { type: 'application/octet-stream' });
  const blobUrl = URL.createObjectURL(blob);
  compiledTargetCache.set(cacheKey, blobUrl);
  return { blobUrl, bytes: exported };
}

interface ProjectedPin {
  hotspot: Hotspot;
  x: number;
  y: number;
  visible: boolean;
}

interface TrackedAnchorEntry {
  lesson: Lesson;
  holder: THREE.Group;
  modelRoot: THREE.Object3D;
  runtime: AnimationRuntime;
  baseNormalize: number;
  visible: boolean;
}

interface MindARViewportProps {
  lesson: Lesson;
  allLessons: Lesson[];
  trackingMode: 'single' | 'multi';
  scale: number;
  rotationY: number;
  rotationX: number;
  autoRotate: boolean;
  animateModel: boolean;
  animationSpeed: number;
  explodeAmount: number;
  showHotspots: boolean;
  selectedHotspotId: string | null;
  onSelectHotspot: (hotspot: Hotspot) => void;
  onFocusLesson?: (lesson: Lesson) => void;
  onScaleChange: (scale: number) => void;
  onRotationChange: (rotY: number, rotX: number) => void;
  onFallbackTo3D: () => void;
  onOpenMarkerSheet: () => void;
}

export function MindARViewport({
  lesson,
  allLessons,
  trackingMode,
  scale,
  rotationY,
  rotationX,
  autoRotate,
  animateModel,
  animationSpeed,
  explodeAmount,
  showHotspots,
  selectedHotspotId,
  onSelectHotspot,
  onFocusLesson,
  onScaleChange,
  onRotationChange,
  onFallbackTo3D,
  onOpenMarkerSheet,
}: MindARViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mindarRef = useRef<InstanceType<
    typeof import('mind-ar/dist/mindar-image-three.prod.js').MindARThree
  > | null>(null);

  const transformRef = useRef({
    scale,
    rotationY,
    rotationX,
    autoRotate,
    animateModel,
    animationSpeed,
    explodeAmount,
    showHotspots,
    activeSlug: lesson.slug,
  });
  transformRef.current = {
    scale,
    rotationY,
    rotationX,
    autoRotate,
    animateModel,
    animationSpeed,
    explodeAmount,
    showHotspots,
    activeSlug: lesson.slug,
  };

  const [status, setStatus] = useState<
    'permission' | 'compiling' | 'starting' | 'scanning' | 'tracking' | 'error'
  >('permission');
  const [compileProgress, setCompileProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detectedSlugs, setDetectedSlugs] = useState<string[]>([]);
  const [projectedPins, setProjectedPins] = useState<ProjectedPin[]>([]);
  const [snapshotToast, setSnapshotToast] = useState<string | null>(null);

  const dragRef = useRef<{ active: boolean; x: number; y: number; rotY: number; rotX: number }>({
    active: false,
    x: 0,
    y: 0,
    rotY: 0,
    rotX: 0,
  });
  const pinchRef = useRef<{ active: boolean; dist: number; startScale: number }>({
    active: false,
    dist: 0,
    startScale: 1,
  });

  const targetLessons = trackingMode === 'multi' ? allLessons : [lesson];

  const stopSession = () => {
    try {
      const instance = mindarRef.current;
      if (instance) {
        instance.renderer.setAnimationLoop(null);
        instance.stop();
        mindarRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    } catch {
      // ignore teardown errors
    }
  };

  const startAR = async () => {
    setErrorMsg(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setErrorMsg(
        'Camera API is unavailable. On Android Chrome over Wi-Fi, open the app via HTTPS (VITE_HTTPS=true npm run dev) or use 3D Studio Mode.'
      );
      return;
    }

    try {
      setStatus('compiling');
      setCompileProgress(0);

      // 1. Explicitly probe camera permission first
      const probeStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      probeStream.getTracks().forEach((t) => t.stop());

      // 2. Compile single or multi-marker MindAR target binary
      const markerUrls = targetLessons.map((l) => l.marker_image_url);
      const { blobUrl: targetSrc } = await compileMindTargets(markerUrls, (pct) => {
        setCompileProgress(pct);
      });

      if (!containerRef.current) return;
      stopSession();

      setStatus('starting');
      const { MindARThree } = await import('mind-ar/dist/mindar-image-three.prod.js');

      const mindarThree = new MindARThree({
        container: containerRef.current,
        imageTargetSrc: targetSrc,
        maxTrack: trackingMode === 'multi' ? Math.min(3, targetLessons.length) : 1,
        uiLoading: 'no',
        uiScanning: 'no',
        uiError: 'no',
        filterMinCF: 0.001,
        filterBeta: 0.01,
      });
      mindarRef.current = mindarThree;

      const { renderer, scene, camera } = mindarThree;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      const ambient = new THREE.AmbientLight(0xffffff, 1.15);
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.85);
      const dir = new THREE.DirectionalLight(0xffffff, 1.45);
      dir.position.set(2, 4, 3);
      scene.add(ambient, hemi, dir);

      const loader = new GLTFLoader();
      const trackedEntries: TrackedAnchorEntry[] = [];
      const activeSet = new Set<string>();

      // Load every target lesson's GLB onto its dedicated MindAR anchor
      await Promise.all(
        targetLessons.map(async (item, idx) => {
          const anchor = mindarThree.addAnchor(idx);
          const holder = new THREE.Group();
          holder.position.set(0, 0, 0.25);
          anchor.group.add(holder);

          const gltf = await loader.loadAsync(item.model_url);
          const modelRoot = gltf.scene;
          const box = new THREE.Box3().setFromObject(modelRoot);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const baseNormalize = 0.72 / maxDim;

          modelRoot.scale.setScalar(baseNormalize);
          modelRoot.position.set(
            -center.x * baseNormalize,
            -center.y * baseNormalize,
            -center.z * baseNormalize
          );

          const runtime = prepareModelRuntime(modelRoot, item.slug);
          holder.add(modelRoot);

          const entry: TrackedAnchorEntry = {
            lesson: item,
            holder,
            modelRoot,
            runtime,
            baseNormalize,
            visible: false,
          };
          trackedEntries.push(entry);

          anchor.onTargetFound = () => {
            entry.visible = true;
            activeSet.add(item.slug);
            setDetectedSlugs(Array.from(activeSet));
            setStatus('tracking');
            if (trackingMode === 'multi' && activeSet.size === 1) {
              onFocusLesson?.(item);
            }
          };

          anchor.onTargetLost = () => {
            entry.visible = false;
            activeSet.delete(item.slug);
            const remaining = Array.from(activeSet);
            setDetectedSlugs(remaining);
            if (remaining.length === 0) {
              setStatus('scanning');
              setProjectedPins([]);
            }
          };
        })
      );

      await mindarThree.start();
      setStatus('scanning');

      const clock = new THREE.Clock();
      let spinOffset = 0;
      let animElapsed = 0;
      let frameCounter = 0;
      const tempVec = new THREE.Vector3();

      renderer.setAnimationLoop(() => {
        const dt = Math.min(clock.getDelta(), 0.05);
        const cfg = transformRef.current;

        if (cfg.autoRotate) {
          spinOffset += dt * 0.6;
        }
        if (cfg.animateModel) {
          animElapsed += dt;
        }

        // Update transforms & real-time procedural animations on all tracked anchors
        for (const entry of trackedEntries) {
          entry.holder.scale.setScalar(cfg.scale);
          entry.holder.rotation.set(cfg.rotationX, cfg.rotationY + spinOffset, 0);
          if (entry.visible) {
            updateModelAnimation(entry.modelRoot, entry.runtime, entry.lesson.slug, animElapsed, {
              animate: cfg.animateModel,
              speed: cfg.animationSpeed,
              explode: cfg.explodeAmount,
            });
          }
        }

        renderer.render(scene, camera);

        // Project 3D hotspot pins for the focused visible anchor
        frameCounter += 1;
        if (cfg.showHotspots && frameCounter % 3 === 0 && containerRef.current) {
          const primaryEntry =
            trackedEntries.find((e) => e.visible && e.lesson.slug === cfg.activeSlug) ||
            trackedEntries.find((e) => e.visible);

          if (primaryEntry) {
            const width = containerRef.current.clientWidth;
            const height = containerRef.current.clientHeight;
            primaryEntry.holder.updateWorldMatrix(true, false);

            const pins: ProjectedPin[] = primaryEntry.lesson.hotspots.map((hs) => {
              tempVec.set(
                hs.position[0] * primaryEntry.baseNormalize,
                hs.position[1] * primaryEntry.baseNormalize,
                hs.position[2] * primaryEntry.baseNormalize
              );
              primaryEntry.holder.localToWorld(tempVec);
              tempVec.project(camera);
              const visible = tempVec.z < 1 && tempVec.z > -1;
              return {
                hotspot: hs,
                x: (tempVec.x * 0.5 + 0.5) * width,
                y: (-tempVec.y * 0.5 + 0.5) * height,
                visible,
              };
            });
            setProjectedPins(pins);
          } else {
            setProjectedPins([]);
          }
        }
      });
    } catch (err) {
      stopSession();
      setStatus('error');
      const message =
        err instanceof Error ? err.message : 'Unable to start MindAR camera tracking.';
      setErrorMsg(
        message.toLowerCase().includes('denied') || message.toLowerCase().includes('permission')
          ? 'Camera permission was denied. Allow camera access in browser settings or switch to 3D Studio Mode.'
          : message
      );
    }
  };

  useEffect(() => {
    stopSession();
    setStatus('permission');
    setDetectedSlugs([]);
    setProjectedPins([]);
    return () => {
      stopSession();
    };
  }, [trackingMode, trackingMode === 'single' ? lesson.slug : allLessons.length]);

  const handleSwitchCamera = () => {
    try {
      mindarRef.current?.switchCamera();
    } catch {
      // single camera device
    }
  };

  const handleCaptureSnapshot = () => {
    const instance = mindarRef.current;
    if (!instance || !containerRef.current) return;
    try {
      // Force one fresh WebGL frame before compositing
      instance.renderer.render(instance.scene, instance.camera);
      const glCanvas = instance.renderer.domElement;
      const video = containerRef.current.querySelector('video');
      const out = document.createElement('canvas');
      out.width = glCanvas.width || 1280;
      out.height = glCanvas.height || 720;
      const ctx = out.getContext('2d');
      if (!ctx) return;

      if (video && video.videoWidth > 0) {
        ctx.drawImage(video, 0, 0, out.width, out.height);
      }
      ctx.drawImage(glCanvas, 0, 0, out.width, out.height);

      const link = document.createElement('a');
      link.download = `eduar-ar-${lesson.slug}-${Date.now()}.png`;
      link.href = out.toDataURL('image/png');
      link.click();
      setSnapshotToast('AR snapshot saved!');
      setTimeout(() => setSnapshotToast(null), 2500);
    } catch {
      setSnapshotToast('Could not capture AR snapshot.');
      setTimeout(() => setSnapshotToast(null), 2500);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      rotY: rotationY,
      rotX: rotationX,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || pinchRef.current.active) return;
    const dx = (e.clientX - dragRef.current.x) * 0.01;
    const dy = (e.clientY - dragRef.current.y) * 0.01;
    onRotationChange(
      dragRef.current.rotY + dx,
      Math.max(-1.2, Math.min(1.2, dragRef.current.rotX + dy))
    );
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchRef.current = {
        active: true,
        dist: Math.hypot(dx, dy),
        startScale: scale,
      };
    }
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const ratio = Math.hypot(dx, dy) / (pinchRef.current.dist || 1);
      const next = Math.max(
        0.4,
        Math.min(2.2, Number((pinchRef.current.startScale * ratio).toFixed(2)))
      );
      onScaleChange(next);
    }
  };

  const onTouchEnd = () => {
    pinchRef.current.active = false;
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-2xl bg-slate-950 select-none touch-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />

      {/* Live Projected 3D Hotspot Overlay */}
      {status === 'tracking' && showHotspots && (
        <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {projectedPins.map(
            (pin, idx) =>
              pin.visible && (
                <button
                  key={pin.hotspot.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectHotspot(pin.hotspot);
                  }}
                  style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-xl backdrop-blur-md transition-transform ${
                    selectedHotspotId === pin.hotspot.id
                      ? 'scale-110 border-cyan-300 bg-indigo-600/95 text-white ring-4 ring-cyan-400/35'
                      : 'border-white/30 bg-slate-950/80 text-white hover:bg-indigo-600'
                  }`}
                >
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400 text-[10px] font-bold text-slate-950">
                    {idx + 1}
                  </span>
                  <span>{pin.hotspot.label}</span>
                </button>
              )
          )}
        </div>
      )}

      {/* Top AR HUD Bar */}
      {(status === 'scanning' || status === 'tracking') && (
        <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant={status === 'tracking' ? 'success' : 'info'}
              className="bg-slate-950/80 backdrop-blur-md border-white/20 text-white px-3 py-1"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  status === 'tracking' ? 'bg-emerald-400' : 'bg-cyan-400 animate-ping'
                }`}
              />
              {status === 'tracking'
                ? trackingMode === 'multi'
                  ? `${detectedSlugs.length} Marker${detectedSlugs.length > 1 ? 's' : ''} Active`
                  : `Marker Locked (${lesson.marker_code})`
                : trackingMode === 'multi'
                ? `Multi-Marker Scan (${targetLessons.length} Targets)`
                : `Scanning ${lesson.marker_code}...`}
            </Badge>

            {trackingMode === 'multi' &&
              detectedSlugs.map((slug) => {
                const found = targetLessons.find((l) => l.slug === slug);
                if (!found) return null;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFocusLesson?.(found);
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md transition ${
                      lesson.slug === slug
                        ? 'border-cyan-300 bg-indigo-600/90 text-white'
                        : 'border-white/25 bg-slate-950/75 text-slate-200 hover:bg-indigo-600/70'
                    }`}
                  >
                    {found.category}
                  </button>
                );
              })}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleCaptureSnapshot}
              className="bg-slate-950/80 text-white border border-white/20 hover:bg-slate-900"
              title="Capture AR Snapshot PNG"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Snapshot</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleSwitchCamera}
              className="bg-slate-950/80 text-white border border-white/20 hover:bg-slate-900"
              title="Switch front/rear camera"
            >
              <SwitchCamera className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={onOpenMarkerSheet}
              className="bg-slate-950/80 text-white border border-white/20 hover:bg-slate-900"
            >
              Markers
            </Button>
          </div>
        </div>
      )}

      {snapshotToast && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
          {snapshotToast}
        </div>
      )}

      {/* Scanning Reticle */}
      {status === 'scanning' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center p-6">
          <div className="relative h-56 w-56 sm:h-64 sm:w-64 rounded-3xl border-2 border-dashed border-cyan-400/80 bg-cyan-400/5 shadow-[0_0_40px_rgba(34,211,238,0.18)]">
            <div className="absolute -top-1 -left-1 h-7 w-7 border-t-4 border-l-4 border-cyan-400 rounded-tl-xl" />
            <div className="absolute -top-1 -right-1 h-7 w-7 border-t-4 border-r-4 border-cyan-400 rounded-tr-xl" />
            <div className="absolute -bottom-1 -left-1 h-7 w-7 border-b-4 border-l-4 border-cyan-400 rounded-bl-xl" />
            <div className="absolute -bottom-1 -right-1 h-7 w-7 border-b-4 border-r-4 border-cyan-400 rounded-br-xl" />
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <ScanLine className="h-8 w-8 text-cyan-300 animate-pulse mb-2" />
              <p className="text-xs font-semibold text-white drop-shadow">
                {trackingMode === 'multi'
                  ? `Point at any ${targetLessons.length} printable markers simultaneously`
                  : `Point camera at marker ${lesson.marker_code}`}
              </p>
              <p className="text-[11px] text-slate-300 mt-1">
                Pinch to scale · Drag to rotate · Tap pins for AI Tutor
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Permission Prompt Overlay */}
      {status === 'permission' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-slate-950 to-indigo-950/90 p-6 text-center text-white">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/20 border border-indigo-400/40 text-cyan-300">
            {trackingMode === 'multi' ? (
              <Layers className="h-8 w-8" />
            ) : (
              <Camera className="h-8 w-8" />
            )}
          </div>
          <h3 className="font-display text-xl font-bold">
            {trackingMode === 'multi'
              ? `Multi-Marker AR Mode (${targetLessons.length} Models Live)`
              : 'Start MindAR Camera Tracking'}
          </h3>
          <p className="mt-2 max-w-md text-sm text-slate-300">
            {trackingMode === 'multi'
              ? `Compiles all ${targetLessons.length} markers together so your camera can track up to 3 animated 3D models side-by-side on your desk.`
              : `Grant camera access to detect marker ${lesson.marker_code} and anchor the animated 3D ${lesson.title} model in real space.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="glow" size="lg" onClick={startAR}>
              <Camera className="h-4 w-4" />
              {trackingMode === 'multi' ? 'Start Multi-Marker AR' : 'Enable AR Camera'}
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={onOpenMarkerSheet}
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              Show Marker Cards
            </Button>
          </div>
          <button
            type="button"
            onClick={onFallbackTo3D}
            className="mt-4 text-xs text-cyan-300 hover:underline"
          >
            No marker handy? Switch to 3D Interactive Studio Mode
          </button>
        </div>
      )}

      {/* Compiling / Starting Overlay */}
      {(status === 'compiling' || status === 'starting') && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/92 p-6 text-center text-white">
          <Loader2 className="h-10 w-10 animate-spin text-cyan-400 mb-3" />
          <p className="font-display text-lg font-semibold">
            {status === 'compiling'
              ? `Compiling ${
                  trackingMode === 'multi' ? `${targetLessons.length} MindAR Targets` : 'MindAR Target'
                } (${compileProgress}%)`
              : 'Starting Camera & Loading Animated 3D GLB Models...'}
          </p>
          <p className="mt-1 text-xs text-slate-400 max-w-sm">
            Building planar feature descriptors for real-time tracking on desktop & mobile Chrome.
          </p>
        </div>
      )}

      {/* Error Recovery Overlay */}
      {status === 'error' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/95 p-6 text-center text-white">
          <AlertTriangle className="h-10 w-10 text-amber-400 mb-3" />
          <h3 className="font-display text-lg font-bold">AR Camera Unavailable</h3>
          <p className="mt-2 max-w-md text-sm text-slate-300">{errorMsg}</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button variant="glow" onClick={startAR}>
              <RefreshCw className="h-4 w-4" />
              Retry Camera
            </Button>
            <Button
              variant="outline"
              onClick={onFallbackTo3D}
              className="border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              Use 3D Studio Mode
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
