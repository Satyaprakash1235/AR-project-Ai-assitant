import * as THREE from 'three';

export interface AnimationRuntime {
  basePositions: Map<string, THREE.Vector3>;
  baseScales: Map<string, THREE.Vector3>;
  baseRotations: Map<string, THREE.Euler>;
  planetOrbits: Array<{
    node: THREE.Object3D;
    radius: number;
    baseAngle: number;
    speed: number;
    moon?: THREE.Object3D;
  }>;
  explodeDirs: Map<string, THREE.Vector3>;
}

/**
 * Snapshot initial local transforms of named nodes inside a loaded GLB scene
 * so procedural animations and exploded-view dissection are deterministic and reversible.
 */
export function prepareModelRuntime(root: THREE.Object3D, slug: string): AnimationRuntime {
  const basePositions = new Map<string, THREE.Vector3>();
  const baseScales = new Map<string, THREE.Vector3>();
  const baseRotations = new Map<string, THREE.Euler>();
  const explodeDirs = new Map<string, THREE.Vector3>();
  const planetOrbits: AnimationRuntime['planetOrbits'] = [];

  // Compute model center in local space for radial exploded view
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());

  const planetNames = new Set([
    'Mercury',
    'Venus',
    'Earth',
    'Mars',
    'Jupiter',
    'Saturn',
    'Uranus',
    'Neptune',
  ]);

  root.traverse((obj) => {
    if (obj === root) return;
    basePositions.set(obj.uuid, obj.position.clone());
    baseScales.set(obj.uuid, obj.scale.clone());
    baseRotations.set(obj.uuid, obj.rotation.clone());

    // Direct visual parts get an outward explosion vector relative to model center
    if (obj.parent === root || (obj.parent && obj.parent.parent === root)) {
      const dir = obj.position.clone().sub(center);
      if (dir.lengthSq() < 0.0001) {
        dir.set(0, 1, 0);
      } else {
        dir.normalize();
      }
      explodeDirs.set(obj.uuid, dir);
    }

    // Detect planets in solar-system.glb for Keplerian differential orbiting
    if (slug === 'solar-system' && planetNames.has(obj.name)) {
      const r = Math.hypot(obj.position.x, obj.position.z);
      if (r > 0.1) {
        const baseAngle = Math.atan2(obj.position.z, obj.position.x);
        // Kepler's 3rd law feel: angular speed ~ r^(-1.35)
        const speed = 0.85 / Math.pow(r, 1.35);
        const moon = obj.getObjectByName('Moon') ?? undefined;
        planetOrbits.push({ node: obj, radius: r, baseAngle, speed, moon });
      }
    }
  });

  return { basePositions, baseScales, baseRotations, planetOrbits, explodeDirs };
}

/**
 * Step real-time scientific/mechanical animations & exploded-view offset for a loaded GLB scene.
 */
export function updateModelAnimation(
  root: THREE.Object3D,
  runtime: AnimationRuntime,
  slug: string,
  elapsed: number,
  options: { animate: boolean; speed: number; explode: number }
) {
  const t = elapsed * options.speed;
  const explodeAmount = options.explode;

  // 1. Apply exploded-view radial separation first (relative to base positions)
  root.traverse((obj) => {
    if (obj === root) return;
    const basePos = runtime.basePositions.get(obj.uuid);
    if (!basePos) return;

    const dir = runtime.explodeDirs.get(obj.uuid);
    if (dir && explodeAmount > 0.001) {
      // Scale explode distance softly by model type
      const factor = slug === 'solar-system' ? 0.45 : 0.55;
      obj.position.copy(basePos).addScaledVector(dir, explodeAmount * factor);
    } else if (slug !== 'solar-system' || !runtime.planetOrbits.some((p) => p.node === obj)) {
      obj.position.copy(basePos);
    }
  });

  if (!options.animate) {
    // Restore base scales/rotations cleanly when paused (except planet current positions if desired)
    return;
  }

  // 2. Subject-specific realistic animations
  if (slug === 'human-heart') {
    // Realistic 72 BPM cardiac lub-dub cycle (~1.2 Hz)
    const cycle = (t * 1.2) % 1.0;
    // Atrial systole (early peak) + ventricular systole (stronger second peak)
    const atrialPulse = Math.exp(-Math.pow((cycle - 0.16) / 0.06, 2));
    const ventPulse = Math.exp(-Math.pow((cycle - 0.34) / 0.08, 2));
    const aorticPulse = Math.exp(-Math.pow((cycle - 0.42) / 0.09, 2));

    root.traverse((obj) => {
      const baseScale = runtime.baseScales.get(obj.uuid);
      if (!baseScale) return;

      if (obj.name === 'LeftVentricle' || obj.name === 'RightVentricle' || obj.name === 'HeartApex') {
        const s = 1 + ventPulse * 0.09;
        obj.scale.set(baseScale.x * s, baseScale.y * (1 - ventPulse * 0.04), baseScale.z * s);
      } else if (obj.name === 'LeftAtrium' || obj.name === 'RightAtrium') {
        const s = 1 + atrialPulse * 0.08;
        obj.scale.set(baseScale.x * s, baseScale.y * s, baseScale.z * s);
      } else if (obj.name === 'Aorta' || obj.name === 'PulmonaryArtery') {
        const s = 1 + aorticPulse * 0.05;
        obj.scale.set(baseScale.x * s, baseScale.y, baseScale.z * s);
      }
    });
  } else if (slug === 'solar-system') {
    // Keplerian planetary orbits + Moon orbiting Earth + Sun corona pulse
    const sun = root.getObjectByName('Sun');
    if (sun) {
      const baseScale = runtime.baseScales.get(sun.uuid);
      if (baseScale) {
        const pulse = 1 + Math.sin(t * 2.5) * 0.035;
        sun.scale.copy(baseScale).multiplyScalar(pulse);
      }
    }

    for (const orbit of runtime.planetOrbits) {
      const angle = orbit.baseAngle + t * orbit.speed;
      const radialBoost = 1 + explodeAmount * 0.25;
      orbit.node.position.set(
        Math.cos(angle) * orbit.radius * radialBoost,
        explodeAmount * 0.15 * Math.sin(orbit.baseAngle),
        Math.sin(angle) * orbit.radius * radialBoost
      );
      orbit.node.rotation.y = t * 1.4;

      if (orbit.moon) {
        const moonAngle = t * 3.2;
        orbit.moon.position.set(
          Math.cos(moonAngle) * 0.22,
          0.05 + Math.sin(moonAngle * 2) * 0.02,
          Math.sin(moonAngle) * 0.22
        );
      }
    }
  } else if (slug === 'electromagnetic-generator') {
    // Rotating copper armature coil, central shaft & split-ring commutator + pulsing B-field
    const spin = t * 3.4;
    root.traverse((obj) => {
      if (
        obj.name === 'CopperArmatureCoil' ||
        obj.name === 'RotorShaft' ||
        obj.name === 'CommutatorRing' ||
        obj.name === 'CommutatorRingB'
      ) {
        obj.rotation.z = spin;
      } else if (obj.name.startsWith('MagneticFluxLine')) {
        const baseScale = runtime.baseScales.get(obj.uuid);
        if (baseScale) {
          const emfPulse = 1 + Math.abs(Math.sin(spin)) * 0.35;
          obj.scale.set(baseScale.x, baseScale.y * emfPulse, baseScale.z * emfPulse);
        }
      }
    });
  } else if (slug === 'jet-turbine') {
    // Realistic counter/staged axial turbomachinery RPMs + glowing combustion flicker
    root.traverse((obj) => {
      if (obj.name === 'IntakeFan' || obj.name === 'IntakeSpinner') {
        obj.rotation.x = t * 4.5;
      } else if (obj.name.startsWith('CompressorStage')) {
        obj.rotation.x = t * 7.2;
      } else if (obj.name.startsWith('TurbineStage')) {
        obj.rotation.x = -t * 8.4;
      } else if (obj.name === 'CombustionChamber') {
        const baseScale = runtime.baseScales.get(obj.uuid);
        if (baseScale) {
          const flicker = 1 + Math.sin(t * 16) * 0.035 + Math.cos(t * 23) * 0.02;
          obj.scale.copy(baseScale).multiplyScalar(flicker);
        }
      }
    });
  } else if (slug === 'caffeine-molecule') {
    // Subtle thermal molecular vibration & methyl group rotation
    root.traverse((obj) => {
      if (obj.name.startsWith('Atom_')) {
        const basePos = runtime.basePositions.get(obj.uuid);
        if (basePos) {
          const phase = basePos.x * 3.1 + basePos.y * 2.7;
          const vib = Math.sin(t * 3.8 + phase) * 0.015;
          obj.position.y += vib;
        }
      }
    });
  } else if (slug === 'dna-helix') {
    // Smooth traveling base-pair breathing wave along the helix
    root.traverse((obj) => {
      if (obj.name.startsWith('Base_') || obj.name.startsWith('Phosphate_')) {
        const baseScale = runtime.baseScales.get(obj.uuid);
        const basePos = runtime.basePositions.get(obj.uuid);
        if (baseScale && basePos) {
          const wave = 1 + Math.sin(t * 3.0 - basePos.y * 2.4) * 0.08;
          obj.scale.set(baseScale.x * wave, baseScale.y, baseScale.z * wave);
        }
      }
    });
  }
}

/**
 * Extract readable component labels automatically from a user-uploaded custom GLB scene.
 */
export function extractCustomHotspotsFromScene(root: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scaleFactor = 1.8 / maxDim;

  const candidates: Array<{
    id: string;
    label: string;
    position: [number, number, number];
    short_desc: string;
    key_facts: string[];
  }> = [];

  const seen = new Set<string>();
  root.traverse((obj) => {
    if (obj === root || candidates.length >= 6) return;
    if ((obj as THREE.Mesh).isMesh && obj.name && !seen.has(obj.name)) {
      seen.add(obj.name);
      const meshBox = new THREE.Box3().setFromObject(obj);
      const meshCenter = meshBox.getCenter(new THREE.Vector3());
      const normPos = meshCenter.sub(center).multiplyScalar(scaleFactor);
      const cleanLabel = obj.name.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      candidates.push({
        id: obj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        label: cleanLabel.slice(0, 32),
        position: [
          Number(normPos.x.toFixed(2)),
          Number(normPos.y.toFixed(2)),
          Number(normPos.z.toFixed(2)),
        ],
        short_desc: `Mesh component "${cleanLabel}" detected inside your uploaded 3D model.`,
        key_facts: [
          'Automatically extracted from the uploaded glTF/GLB node hierarchy.',
          'Select this part and ask the Gemini AI Tutor for explanations.',
        ],
      });
    }
  });

  if (candidates.length === 0) {
    candidates.push({
      id: 'primary-mesh',
      label: 'Primary 3D Structure',
      position: [0, 0.3, 0],
      short_desc: 'Uploaded custom 3D model ready for AR inspection and AI tutoring.',
      key_facts: [
        'Use the rotation, zoom, and exploded-view sliders to inspect geometry.',
      ],
    });
  }

  return candidates;
}

