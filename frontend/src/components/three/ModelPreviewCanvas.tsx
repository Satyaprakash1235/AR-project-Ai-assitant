import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { prepareModelRuntime, updateModelAnimation } from '@/lib/modelAnimations';
import type { Hotspot } from '@/types';

interface LoadedGLBProps {
  url: string;
  lessonSlug?: string;
  normalizeBounds?: boolean;
  autoRotate?: boolean;
  animateModel?: boolean;
  animationSpeed?: number;
  explodeAmount?: number;
  scale?: number;
  rotationY?: number;
  rotationX?: number;
  hotspots?: Hotspot[];
  selectedHotspotId?: string | null;
  showHotspots?: boolean;
  onSelectHotspot?: (hotspot: Hotspot) => void;
}

function LoadedGLB({
  url,
  lessonSlug = '',
  normalizeBounds = false,
  autoRotate = true,
  animateModel = true,
  animationSpeed = 1.0,
  explodeAmount = 0,
  scale = 1,
  rotationY = 0,
  rotationX = 0,
  hotspots = [],
  selectedHotspotId,
  showHotspots = false,
  onSelectHotspot,
}: LoadedGLBProps) {
  const { scene } = useGLTF(url);

  const { cloned, runtime, normScale, normOffset } = useMemo(() => {
    const copy = scene.clone(true);
    let nScale = 1;
    let nOffset: [number, number, number] = [0, 0, 0];

    if (normalizeBounds) {
      const box = new THREE.Box3().setFromObject(copy);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      nScale = 1.8 / maxDim;
      nOffset = [-center.x * nScale, -center.y * nScale, -center.z * nScale];
    }

    const rt = prepareModelRuntime(copy, lessonSlug);
    return { cloned: copy, runtime: rt, normScale: nScale, normOffset: nOffset };
  }, [scene, lessonSlug, normalizeBounds]);

  const groupRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    if (animateModel) {
      elapsedRef.current += clampedDelta;
    }
    if (groupRef.current && autoRotate) {
      groupRef.current.rotation.y += clampedDelta * 0.42;
    }
    updateModelAnimation(cloned, runtime, lessonSlug, elapsedRef.current, {
      animate: animateModel,
      speed: animationSpeed,
      explode: explodeAmount,
    });
  });

  return (
    <group
      ref={groupRef}
      scale={[scale, scale, scale]}
      rotation={[rotationX, rotationY, 0]}
    >
      <group scale={[normScale, normScale, normScale]} position={normOffset}>
        <primitive object={cloned} />
      </group>
      {showHotspots &&
        hotspots.map((hs, index) => {
          const isSelected = hs.id === selectedHotspotId;
          return (
            <Html
              key={hs.id}
              position={hs.position}
              center
              zIndexRange={[15, 0]}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectHotspot?.(hs);
                }}
                className={`group flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold shadow-lg backdrop-blur-md transition-all duration-200 whitespace-nowrap ${
                  isSelected
                    ? 'scale-105 border-cyan-300 bg-indigo-600/95 text-white ring-2 ring-cyan-400/40'
                    : 'border-white/30 bg-slate-950/80 text-white hover:scale-105 hover:bg-indigo-600/90'
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                    isSelected ? 'bg-white text-indigo-700' : 'bg-cyan-400 text-slate-950'
                  }`}
                >
                  {index + 1}
                </span>
                <span>{hs.label}</span>
              </button>
            </Html>
          );
        })}
    </group>
  );
}

function LoadingFallback() {
  return (
    <Html center>
      <div className="flex items-center gap-2 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-md backdrop-blur">
        <span className="h-2.5 w-2.5 animate-ping rounded-full bg-primary" />
        Loading 3D GLB...
      </div>
    </Html>
  );
}

interface ModelPreviewCanvasProps {
  modelUrl: string;
  lessonSlug?: string;
  normalizeBounds?: boolean;
  className?: string;
  cameraPosition?: [number, number, number];
  autoRotate?: boolean;
  animateModel?: boolean;
  animationSpeed?: number;
  explodeAmount?: number;
  interactive?: boolean;
  scale?: number;
  rotationY?: number;
  rotationX?: number;
  hotspots?: Hotspot[];
  selectedHotspotId?: string | null;
  showHotspots?: boolean;
  onSelectHotspot?: (hotspot: Hotspot) => void;
}

export function ModelPreviewCanvas({
  modelUrl,
  lessonSlug = '',
  normalizeBounds = false,
  className = 'h-48 w-full',
  cameraPosition = [0, 0.3, 3.1],
  autoRotate = true,
  animateModel = true,
  animationSpeed = 1.0,
  explodeAmount = 0,
  interactive = true,
  scale = 1,
  rotationY = 0,
  rotationX = 0,
  hotspots = [],
  selectedHotspotId,
  showHotspots = false,
  onSelectHotspot,
}: ModelPreviewCanvasProps) {
  return (
    <div className={className}>
      <Canvas
        camera={{ position: cameraPosition, fov: 42 }}
        dpr={[1, 2]}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        }}
      >
        <ambientLight intensity={0.95} />
        <hemisphereLight args={['#e0f2fe', '#1e293b', 0.75]} />
        <directionalLight position={[4, 6, 5]} intensity={1.45} castShadow />
        <directionalLight position={[-4, -2, -4]} intensity={0.65} color="#818cf8" />
        <pointLight position={[0, 3, 2]} intensity={0.6} color="#38bdf8" />

        <Suspense fallback={<LoadingFallback />}>
          <LoadedGLB
            url={modelUrl}
            lessonSlug={lessonSlug}
            normalizeBounds={normalizeBounds}
            autoRotate={autoRotate}
            animateModel={animateModel}
            animationSpeed={animationSpeed}
            explodeAmount={explodeAmount}
            scale={scale}
            rotationY={rotationY}
            rotationX={rotationX}
            hotspots={hotspots}
            selectedHotspotId={selectedHotspotId}
            showHotspots={showHotspots}
            onSelectHotspot={onSelectHotspot}
          />
          <ContactShadows
            position={[0, -1.25, 0]}
            opacity={0.32}
            scale={6}
            blur={2.4}
            far={3.5}
          />
        </Suspense>

        {interactive && (
          <OrbitControls
            enablePan={false}
            enableZoom={true}
            minDistance={1.4}
            maxDistance={6.5}
            enableDamping
            dampingFactor={0.07}
          />
        )}
      </Canvas>
    </div>
  );
}
