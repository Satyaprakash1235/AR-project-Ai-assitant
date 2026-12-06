/**
 * Deterministic GLTF 2.0 Binary (.glb) Generator for EduAR AI
 * Generates 6 multi-part, PBR-shaded educational 3D models in public/models/
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as THREE from 'three';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_DIR = path.resolve(__dirname, '../public/models');

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Minimal, spec-compliant glTF 2.0 Binary (.glb) serializer for THREE.Object3D
// ---------------------------------------------------------------------------
function exportToGLB(root) {
  root.updateMatrixWorld(true);

  const buffers = [];
  let byteLength = 0;

  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const materialMap = new Map();
  const meshes = [];
  const nodes = [];

  function pad4(n) {
    return (n + 3) & ~3;
  }

  function appendBuffer(typedArray, target) {
    const raw = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const alignedOffset = pad4(byteLength);
    if (alignedOffset > byteLength) {
      buffers.push(Buffer.alloc(alignedOffset - byteLength));
      byteLength = alignedOffset;
    }
    const viewIndex = bufferViews.length;
    const view = {
      buffer: 0,
      byteOffset: byteLength,
      byteLength: raw.byteLength,
    };
    if (target) view.target = target;
    bufferViews.push(view);
    buffers.push(raw);
    byteLength += raw.byteLength;
    return viewIndex;
  }

  function getMaterialIndex(mat) {
    const key = mat.uuid;
    if (materialMap.has(key)) return materialMap.get(key);

    const color = mat.color ? mat.color : new THREE.Color(0xcccccc);
    const opacity = mat.transparent ? (mat.opacity ?? 1) : 1;
    const gltfMat = {
      name: mat.name || `Material_${materials.length}`,
      pbrMetallicRoughness: {
        baseColorFactor: [
          Number(color.r.toFixed(4)),
          Number(color.g.toFixed(4)),
          Number(color.b.toFixed(4)),
          Number(opacity.toFixed(4)),
        ],
        metallicFactor: mat.metalness !== undefined ? Number(mat.metalness.toFixed(4)) : 0.1,
        roughnessFactor: mat.roughness !== undefined ? Number(mat.roughness.toFixed(4)) : 0.5,
      },
      doubleSided: mat.side === THREE.DoubleSide,
    };

    if (mat.transparent && opacity < 1) {
      gltfMat.alphaMode = 'BLEND';
    }

    if (mat.emissive && (mat.emissive.r > 0 || mat.emissive.g > 0 || mat.emissive.b > 0)) {
      const intensity = Math.min(1, mat.emissiveIntensity ?? 1);
      gltfMat.emissiveFactor = [
        Number((mat.emissive.r * intensity).toFixed(4)),
        Number((mat.emissive.g * intensity).toFixed(4)),
        Number((mat.emissive.b * intensity).toFixed(4)),
      ];
    }

    const idx = materials.length;
    materials.push(gltfMat);
    materialMap.set(key, idx);
    return idx;
  }

  function processObject(obj) {
    const nodeIndex = nodes.length;
    const node = { name: obj.name || `Node_${nodeIndex}` };

    const pos = obj.position;
    const quat = obj.quaternion;
    const scl = obj.scale;

    if (pos.x !== 0 || pos.y !== 0 || pos.z !== 0) {
      node.translation = [pos.x, pos.y, pos.z];
    }
    if (quat.x !== 0 || quat.y !== 0 || quat.z !== 0 || quat.w !== 1) {
      node.rotation = [quat.x, quat.y, quat.z, quat.w];
    }
    if (scl.x !== 1 || scl.y !== 1 || scl.z !== 1) {
      node.scale = [scl.x, scl.y, scl.z];
    }

    nodes.push(node);

    if (obj.isMesh && obj.geometry) {
      const geom = obj.geometry;
      if (!geom.attributes.normal) {
        geom.computeVertexNormals();
      }
      const posAttr = geom.attributes.position;
      const normAttr = geom.attributes.normal;

      const posArr = new Float32Array(posAttr.array);
      const normArr = new Float32Array(normAttr.array);

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < posArr.length; i += 3) {
        if (posArr[i] < minX) minX = posArr[i];
        if (posArr[i + 1] < minY) minY = posArr[i + 1];
        if (posArr[i + 2] < minZ) minZ = posArr[i + 2];
        if (posArr[i] > maxX) maxX = posArr[i];
        if (posArr[i + 1] > maxY) maxY = posArr[i + 1];
        if (posArr[i + 2] > maxZ) maxZ = posArr[i + 2];
      }

      const posView = appendBuffer(posArr, 34962); // ARRAY_BUFFER
      const posAcc = accessors.length;
      accessors.push({
        bufferView: posView,
        componentType: 5126, // FLOAT
        count: posAttr.count,
        type: 'VEC3',
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      });

      const normView = appendBuffer(normArr, 34962);
      const normAcc = accessors.length;
      accessors.push({
        bufferView: normView,
        componentType: 5126,
        count: normAttr.count,
        type: 'VEC3',
      });

      const primitive = {
        attributes: {
          POSITION: posAcc,
          NORMAL: normAcc,
        },
        material: getMaterialIndex(Array.isArray(obj.material) ? obj.material[0] : obj.material),
      };

      if (geom.index) {
        const useUint32 = posAttr.count > 65535;
        const idxArr = useUint32
          ? new Uint32Array(geom.index.array)
          : new Uint16Array(geom.index.array);
        const idxView = appendBuffer(idxArr, 34963); // ELEMENT_ARRAY_BUFFER
        const idxAcc = accessors.length;
        accessors.push({
          bufferView: idxView,
          componentType: useUint32 ? 5125 : 5123,
          count: geom.index.count,
          type: 'SCALAR',
        });
        primitive.indices = idxAcc;
      }

      const meshIndex = meshes.length;
      meshes.push({
        name: obj.name || `Mesh_${meshIndex}`,
        primitives: [primitive],
      });
      node.mesh = meshIndex;
    }

    if (obj.children && obj.children.length > 0) {
      node.children = obj.children.map((child) => processObject(child));
    }

    return nodeIndex;
  }

  const rootIdx = processObject(root);

  const alignedBinLen = pad4(byteLength);
  if (alignedBinLen > byteLength) {
    buffers.push(Buffer.alloc(alignedBinLen - byteLength));
    byteLength = alignedBinLen;
  }
  const binChunk = Buffer.concat(buffers);

  const gltf = {
    asset: {
      version: '2.0',
      generator: 'EduAR-AI-GLB-Builder',
    },
    scene: 0,
    scenes: [{ name: root.name || 'Scene', nodes: [rootIdx] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binChunk.byteLength }],
  };

  let jsonStr = JSON.stringify(gltf);
  while (Buffer.byteLength(jsonStr, 'utf8') % 4 !== 0) {
    jsonStr += ' ';
  }
  const jsonChunk = Buffer.from(jsonStr, 'utf8');

  const totalLength = 12 + 8 + jsonChunk.byteLength + 8 + binChunk.byteLength;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);          // version 2
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.byteLength, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunk.byteLength, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  return Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binChunk]);
}

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.4,
    metalness: opts.metalness ?? 0.15,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    name: opts.name || 'Mat',
  });
}

function makeCylinderBetween(p1, p2, radius, mat, name) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geom = new THREE.CylinderGeometry(radius, radius, len, 14);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = name;
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

// ---------------------------------------------------------------------------
// 1. Human Heart (Human Anatomy)
// ---------------------------------------------------------------------------
function buildHumanHeart() {
  const group = new THREE.Group();
  group.name = 'HumanHeart';

  const muscleCrimson = makeMat(0xc82333, { roughness: 0.38, metalness: 0.08, name: 'Myocardium' });
  const deepMuscle = makeMat(0x9e1b2c, { roughness: 0.42, metalness: 0.06, name: 'DeepMyocardium' });
  const aortaRed = makeMat(0xe03131, { roughness: 0.34, metalness: 0.1, name: 'AortaVessel' });
  const veinBlue = makeMat(0x2b59c3, { roughness: 0.38, metalness: 0.1, name: 'VenaCava' });
  const pulmonaryBlue = makeMat(0x4c6ef5, { roughness: 0.36, metalness: 0.1, name: 'PulmonaryArtery' });
  const coronaryMat = makeMat(0xff6b6b, { roughness: 0.3, metalness: 0.1, name: 'CoronaryArtery' });

  // Left Ventricle (larger, thicker-walled lower-left chamber)
  const lv = new THREE.Mesh(new THREE.SphereGeometry(0.58, 28, 24), muscleCrimson);
  lv.name = 'LeftVentricle';
  lv.scale.set(0.88, 1.32, 0.85);
  lv.position.set(0.24, -0.22, 0.05);
  lv.rotation.z = 0.28;
  group.add(lv);

  // Right Ventricle (wraps anteriorly)
  const rv = new THREE.Mesh(new THREE.SphereGeometry(0.52, 28, 24), deepMuscle);
  rv.name = 'RightVentricle';
  rv.scale.set(0.92, 1.18, 0.82);
  rv.position.set(-0.24, -0.18, 0.16);
  rv.rotation.z = -0.22;
  group.add(rv);

  // Apex tip
  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 24), muscleCrimson);
  apex.name = 'HeartApex';
  apex.position.set(0.22, -0.88, 0.08);
  apex.rotation.z = Math.PI + 0.32;
  group.add(apex);

  // Left Atrium
  const la = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 20), muscleCrimson);
  la.name = 'LeftAtrium';
  la.scale.set(1.05, 0.9, 0.95);
  la.position.set(0.42, 0.42, -0.1);
  group.add(la);

  // Right Atrium
  const ra = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 20), deepMuscle);
  ra.name = 'RightAtrium';
  ra.scale.set(0.95, 1.0, 0.92);
  ra.position.set(-0.46, 0.34, 0.05);
  group.add(ra);

  // Aortic Arch (curved tube)
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.35, 0.0),
    new THREE.Vector3(0.14, 0.88, 0.02),
    new THREE.Vector3(-0.08, 1.16, -0.08),
    new THREE.Vector3(-0.34, 0.96, -0.28),
    new THREE.Vector3(-0.32, 0.15, -0.36),
  ]);
  const aorta = new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 32, 0.15, 16, false), aortaRed);
  aorta.name = 'Aorta';
  group.add(aorta);

  // Three aortic arch branches (brachiocephalic, left carotid, left subclavian)
  const branchOffsets = [
    [0.06, 1.12, -0.02],
    [-0.08, 1.18, -0.08],
    [-0.22, 1.12, -0.16],
  ];
  branchOffsets.forEach(([x, y, z], i) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.36, 12), aortaRed);
    b.name = `AorticBranch_${i + 1}`;
    b.position.set(x, y + 0.16, z);
    b.rotation.z = (i - 1) * 0.15;
    group.add(b);
  });

  // Pulmonary Artery Trunk + Left/Right branches
  const pulmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 0.25, 0.3),
    new THREE.Vector3(0.02, 0.68, 0.28),
    new THREE.Vector3(0.45, 0.72, 0.14),
  ]);
  const pulm = new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, 24, 0.125, 14, false), pulmonaryBlue);
  pulm.name = 'PulmonaryArtery';
  group.add(pulm);

  const pulmRight = makeCylinderBetween(
    new THREE.Vector3(0.02, 0.68, 0.26),
    new THREE.Vector3(-0.56, 0.64, 0.1),
    0.1,
    pulmonaryBlue,
    'RightPulmonaryBranch'
  );
  group.add(pulmRight);

  // Superior & Inferior Vena Cava
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.78, 16), veinBlue);
  svc.name = 'SuperiorVenaCava';
  svc.position.set(-0.52, 0.85, -0.05);
  group.add(svc);

  const ivc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 16), veinBlue);
  ivc.name = 'InferiorVenaCava';
  ivc.position.set(-0.46, -0.68, -0.15);
  group.add(ivc);

  // Coronary Arteries tracing anterior sulcus
  const corCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.34, 0.34),
    new THREE.Vector3(0.02, 0.05, 0.54),
    new THREE.Vector3(0.1, -0.35, 0.5),
    new THREE.Vector3(0.22, -0.72, 0.28),
  ]);
  const cor = new THREE.Mesh(new THREE.TubeGeometry(corCurve, 24, 0.028, 10, false), coronaryMat);
  cor.name = 'CoronaryArtery';
  group.add(cor);

  const corBranch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 0.02, 0.54),
    new THREE.Vector3(0.38, -0.14, 0.48),
    new THREE.Vector3(0.56, -0.4, 0.3),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(corBranch, 16, 0.02, 8, false), coronaryMat));

  return group;
}

// ---------------------------------------------------------------------------
// 2. Solar System
// ---------------------------------------------------------------------------
function buildSolarSystem() {
  const group = new THREE.Group();
  group.name = 'SolarSystem';

  const sunMat = makeMat(0xffb703, {
    emissive: 0xff8800,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    name: 'SunMaterial',
  });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), sunMat);
  sun.name = 'Sun';
  group.add(sun);

  const orbitMat = makeMat(0x64748b, { roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.38, name: 'OrbitTrack' });

  const planets = [
    { name: 'Mercury', r: 0.06, dist: 0.68, angle: 0.5, color: 0x9ca3af },
    { name: 'Venus', r: 0.095, dist: 0.92, angle: 2.1, color: 0xe9c46a },
    { name: 'Earth', r: 0.115, dist: 1.22, angle: 3.7, color: 0x2563eb, hasMoon: true },
    { name: 'Mars', r: 0.085, dist: 1.5, angle: 5.2, color: 0xdc4c3e },
    { name: 'Jupiter', r: 0.22, dist: 1.92, angle: 1.0, color: 0xd99b66, banded: true },
    { name: 'Saturn', r: 0.18, dist: 2.42, angle: 4.4, color: 0xe6c98a, ringed: true },
    { name: 'Uranus', r: 0.12, dist: 2.86, angle: 2.8, color: 0x67e8f9 },
    { name: 'Neptune', r: 0.115, dist: 3.22, angle: 0.1, color: 0x3b82f6 },
  ];

  for (const p of planets) {
    // Orbit ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(p.dist, 0.008, 8, 72), orbitMat);
    ring.name = `${p.name}Orbit`;
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const pGroup = new THREE.Group();
    pGroup.name = p.name;
    pGroup.position.set(Math.cos(p.angle) * p.dist, 0, Math.sin(p.angle) * p.dist);

    const pMesh = new THREE.Mesh(
      new THREE.SphereGeometry(p.r, 24, 18),
      makeMat(p.color, { roughness: 0.55, metalness: 0.08, name: `${p.name}Mat` })
    );
    pMesh.name = `${p.name}Body`;
    pGroup.add(pMesh);

    if (p.hasMoon) {
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 14, 12),
        makeMat(0xd1d5db, { roughness: 0.8, name: 'MoonMat' })
      );
      moon.name = 'Moon';
      moon.position.set(0.2, 0.05, 0.08);
      pGroup.add(moon);
    }

    if (p.banded) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(p.r * 1.01, 0.025, 10, 32),
        makeMat(0xb5653d, { roughness: 0.5, name: 'JupiterBand' })
      );
      band.rotation.x = Math.PI / 2;
      pGroup.add(band);
    }

    if (p.ringed) {
      const satRing = new THREE.Mesh(
        new THREE.RingGeometry(p.r * 1.35, p.r * 2.35, 48),
        makeMat(0xd4b483, {
          roughness: 0.6,
          transparent: true,
          opacity: 0.82,
          doubleSided: true,
          name: 'SaturnRings',
        })
      );
      satRing.name = 'SaturnRings';
      satRing.rotation.x = Math.PI / 2 - 0.45;
      pGroup.add(satRing);
    }

    group.add(pGroup);
  }

  // Scale down slightly so it fits neatly in a ~2.2 unit viewing box
  group.scale.setScalar(0.42);
  return group;
}

// ---------------------------------------------------------------------------
// 3. Electromagnetic Generator (Physics)
// ---------------------------------------------------------------------------
function buildElectromagneticGenerator() {
  const group = new THREE.Group();
  group.name = 'ElectromagneticGenerator';

  const baseMat = makeMat(0x1e293b, { roughness: 0.55, metalness: 0.35, name: 'LabBase' });
  const northMat = makeMat(0xef4444, { roughness: 0.35, metalness: 0.3, name: 'NorthPole' });
  const southMat = makeMat(0x3b82f6, { roughness: 0.35, metalness: 0.3, name: 'SouthPole' });
  const copperMat = makeMat(0xd97706, { roughness: 0.25, metalness: 0.85, name: 'CopperCoil' });
  const steelMat = makeMat(0x94a3b8, { roughness: 0.3, metalness: 0.85, name: 'SteelShaft' });
  const brushMat = makeMat(0x334155, { roughness: 0.7, metalness: 0.2, name: 'CarbonBrush' });
  const fluxMat = makeMat(0x22d3ee, {
    emissive: 0x06b6d4,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    transparent: true,
    opacity: 0.78,
    name: 'MagneticFlux',
  });

  // Baseplate
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.5), baseMat);
  base.name = 'InsulatedBase';
  base.position.set(0, -0.78, 0);
  group.add(base);

  // North Magnet Pole (Left)
  const northPole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.88, 0.96), northMat);
  northPole.name = 'NorthStatorMagnet';
  northPole.position.set(-0.82, -0.1, 0);
  group.add(northPole);

  // South Magnet Pole (Right)
  const southPole = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.88, 0.96), southMat);
  southPole.name = 'SouthStatorMagnet';
  southPole.position.set(0.82, -0.1, 0);
  group.add(southPole);

  // Central Steel Rotor Shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.9, 16), steelMat);
  shaft.name = 'RotorShaft';
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, -0.08, 0.12);
  group.add(shaft);

  // Copper Armature Coil Loop (multi-turn rectangular solenoid loop)
  const coilGroup = new THREE.Group();
  coilGroup.name = 'CopperArmatureCoil';
  coilGroup.position.set(0, -0.08, -0.06);
  coilGroup.rotation.z = 0.32;

  for (let i = -2; i <= 2; i++) {
    const offset = i * 0.032;
    const loopPts = [
      new THREE.Vector3(-0.34, 0.26 + offset * 0.2, -0.36),
      new THREE.Vector3(0.34, 0.26 + offset * 0.2, -0.36),
      new THREE.Vector3(0.34, 0.26 + offset * 0.2, 0.36),
      new THREE.Vector3(-0.34, 0.26 + offset * 0.2, 0.36),
      new THREE.Vector3(-0.34, -0.26 + offset * 0.2, 0.36),
      new THREE.Vector3(0.34, -0.26 + offset * 0.2, 0.36),
      new THREE.Vector3(0.34, -0.26 + offset * 0.2, -0.36),
      new THREE.Vector3(-0.34, -0.26 + offset * 0.2, -0.36),
    ];
    const torus = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.024, 10, 32), copperMat);
    torus.position.z = i * 0.14;
    coilGroup.add(torus);
    void loopPts;
  }

  // Laminated Iron Core inside coil
  const ironCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.72, 20), steelMat);
  ironCore.name = 'IronCore';
  ironCore.rotation.x = Math.PI / 2;
  coilGroup.add(ironCore);
  group.add(coilGroup);

  // Split-Ring Commutator
  const comm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 20, 1, false, 0.1, Math.PI - 0.2), copperMat);
  comm1.name = 'CommutatorRing';
  comm1.rotation.x = Math.PI / 2;
  comm1.position.set(0, -0.08, 0.68);
  group.add(comm1);

  const comm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 20, 1, false, Math.PI + 0.1, Math.PI - 0.2), copperMat);
  comm2.name = 'CommutatorRingB';
  comm2.rotation.x = Math.PI / 2;
  comm2.position.set(0, -0.08, 0.68);
  group.add(comm2);

  // Carbon Brushes & Binding Posts
  [-0.22, 0.22].forEach((x, idx) => {
    const brush = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.16), brushMat);
    brush.name = `CarbonBrush_${idx + 1}`;
    brush.position.set(x, -0.08, 0.68);
    group.add(brush);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 12), copperMat);
    post.name = `OutputTerminal_${idx + 1}`;
    post.position.set(x * 2.2, -0.55, 0.56);
    group.add(post);
  });

  // Glowing Magnetic Flux Lines (N -> S)
  const fluxY = [0.22, 0.0, -0.22];
  const fluxZ = [-0.28, 0, 0.28];
  fluxY.forEach((y, yi) => {
    fluxZ.forEach((z, zi) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.62, y, z),
        new THREE.Vector3(0, y + (yi === 0 ? 0.12 : yi === 2 ? -0.12 : 0), z),
        new THREE.Vector3(0.62, y, z),
      ]);
      const flux = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.012, 8, false), fluxMat);
      flux.name = `MagneticFluxLine_${yi}_${zi}`;
      group.add(flux);
    });
  });

  return group;
}

// ---------------------------------------------------------------------------
// 4. Caffeine Molecule C8H10N4O2 (Chemistry)
// ---------------------------------------------------------------------------
function buildCaffeineMolecule() {
  const group = new THREE.Group();
  group.name = 'CaffeineMolecule';

  const mats = {
    C: makeMat(0x334155, { roughness: 0.35, metalness: 0.25, name: 'Carbon' }),
    N: makeMat(0x2563eb, { roughness: 0.32, metalness: 0.2, name: 'Nitrogen' }),
    O: makeMat(0xdc2626, { roughness: 0.3, metalness: 0.2, name: 'Oxygen' }),
    H: makeMat(0xf1f5f9, { roughness: 0.35, metalness: 0.1, name: 'Hydrogen' }),
    bond: makeMat(0xcbd5e1, { roughness: 0.3, metalness: 0.6, name: 'CovalentBond' }),
  };

  const radii = { C: 0.19, N: 0.18, O: 0.175, H: 0.11 };

  // Planar xanthine core + 3 tetrahedral methyl groups (in Angstrom-scaled coords)
  const atoms = [
    // 6-membered pyrimidinedione ring
    { id: 'N1', el: 'N', p: [-0.92, 0.52, 0.0] },
    { id: 'C2', el: 'C', p: [-0.92, -0.42, 0.0] },
    { id: 'N3', el: 'N', p: [-0.12, -0.88, 0.0] },
    { id: 'C4', el: 'C', p: [0.64, -0.38, 0.0] },
    { id: 'C5', el: 'C', p: [0.64, 0.54, 0.0] },
    { id: 'C6', el: 'C', p: [-0.12, 1.0, 0.0] },
    // 5-membered imidazole ring
    { id: 'N7', el: 'N', p: [1.5, 0.78, 0.0] },
    { id: 'C8', el: 'C', p: [2.0, 0.04, 0.0] },
    { id: 'N9', el: 'N', p: [1.5, -0.66, 0.0] },
    // Carbonyl Oxygens
    { id: 'O2', el: 'O', p: [-1.68, -0.86, 0.0] },
    { id: 'O6', el: 'O', p: [-0.12, 1.88, 0.0] },
    // Methyl Carbons (3 groups)
    { id: 'C_Me1', el: 'C', p: [-1.74, 0.98, 0.06] },
    { id: 'C_Me3', el: 'C', p: [-0.12, -1.84, -0.05] },
    { id: 'C_Me7', el: 'C', p: [1.82, 1.66, 0.06] },
    // Hydrogens
    { id: 'H8', el: 'H', p: [2.72, 0.04, 0.0] },
    // Me1 H's
    { id: 'H1a', el: 'H', p: [-2.28, 0.62, 0.48] },
    { id: 'H1b', el: 'H', p: [-2.12, 1.12, -0.52] },
    { id: 'H1c', el: 'H', p: [-1.52, 1.58, 0.42] },
    // Me3 H's
    { id: 'H3a', el: 'H', p: [0.46, -2.14, 0.36] },
    { id: 'H3b', el: 'H', p: [-0.72, -2.16, 0.28] },
    { id: 'H3c', el: 'H', p: [-0.08, -2.06, -0.68] },
    // Me7 H's
    { id: 'H7a', el: 'H', p: [2.42, 1.72, 0.44] },
    { id: 'H7b', el: 'H', p: [1.34, 2.18, 0.32] },
    { id: 'H7c', el: 'H', p: [1.94, 1.86, -0.56] },
  ];

  const atomMap = new Map();
  atoms.forEach((a) => {
    const v = new THREE.Vector3(...a.p);
    atomMap.set(a.id, v);
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radii[a.el], 20, 16), mats[a.el]);
    sphere.name = `Atom_${a.id}_${a.el}`;
    sphere.position.copy(v);
    group.add(sphere);
  });

  const bonds = [
    ['N1', 'C2', 1], ['C2', 'N3', 1], ['N3', 'C4', 1], ['C4', 'C5', 2],
    ['C5', 'C6', 1], ['C6', 'N1', 1], ['C5', 'N7', 1], ['N7', 'C8', 1],
    ['C8', 'N9', 2], ['N9', 'C4', 1], ['C2', 'O2', 2], ['C6', 'O6', 2],
    ['N1', 'C_Me1', 1], ['N3', 'C_Me3', 1], ['N7', 'C_Me7', 1],
    ['C8', 'H8', 1],
    ['C_Me1', 'H1a', 1], ['C_Me1', 'H1b', 1], ['C_Me1', 'H1c', 1],
    ['C_Me3', 'H3a', 1], ['C_Me3', 'H3b', 1], ['C_Me3', 'H3c', 1],
    ['C_Me7', 'H7a', 1], ['C_Me7', 'H7b', 1], ['C_Me7', 'H7c', 1],
  ];

  bonds.forEach(([a, b, order], idx) => {
    const p1 = atomMap.get(a);
    const p2 = atomMap.get(b);
    if (order === 1) {
      group.add(makeCylinderBetween(p1, p2, 0.052, mats.bond, `Bond_${idx}`));
    } else {
      const offset = new THREE.Vector3(0, 0, 0.065);
      group.add(makeCylinderBetween(p1.clone().add(offset), p2.clone().add(offset), 0.036, mats.bond, `DoubleBond_${idx}_A`));
      group.add(makeCylinderBetween(p1.clone().sub(offset), p2.clone().sub(offset), 0.036, mats.bond, `DoubleBond_${idx}_B`));
    }
  });

  group.scale.setScalar(0.5);
  return group;
}

// ---------------------------------------------------------------------------
// 5. Turbofan Jet Engine Cutaway (Engineering)
// ---------------------------------------------------------------------------
function buildJetTurbine() {
  const group = new THREE.Group();
  group.name = 'TurbofanJetEngine';

  const nacelleMat = makeMat(0x475569, { roughness: 0.35, metalness: 0.75, doubleSided: true, name: 'TitaniumNacelle' });
  const fanMat = makeMat(0xe2e8f0, { roughness: 0.25, metalness: 0.88, name: 'FanBlades' });
  const compMat = makeMat(0x60a5fa, { roughness: 0.28, metalness: 0.8, name: 'CompressorStage' });
  const combustMat = makeMat(0xf97316, {
    emissive: 0xea580c,
    emissiveIntensity: 0.85,
    roughness: 0.3,
    metalness: 0.4,
    name: 'CombustionChamber',
  });
  const turbineMat = makeMat(0xf59e0b, { roughness: 0.28, metalness: 0.82, name: 'TurbineStage' });
  const shaftMat = makeMat(0x94a3b8, { roughness: 0.25, metalness: 0.9, name: 'CentralShaft' });
  const nozzleMat = makeMat(0x334155, { roughness: 0.4, metalness: 0.85, doubleSided: true, name: 'ExhaustNozzle' });

  // Cutaway Outer Nacelle (210-degree arc so inside is exposed!)
  const nacelle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.68, 2.3, 36, 1, true, 0.8, Math.PI * 1.35),
    nacelleMat
  );
  nacelle.name = 'CutawayNacelle';
  nacelle.rotation.z = Math.PI / 2;
  group.add(nacelle);

  // Central Drive Shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 20), shaftMat);
  shaft.name = 'CentralDriveShaft';
  shaft.rotation.z = Math.PI / 2;
  group.add(shaft);

  // Front Intake Spinner Cone
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 24), nacelleMat);
  spinner.name = 'IntakeSpinner';
  spinner.rotation.z = Math.PI / 2;
  spinner.position.set(-1.12, 0, 0);
  group.add(spinner);

  // Front Intake Fan Blades (14 blades)
  const fanGroup = new THREE.Group();
  fanGroup.name = 'IntakeFan';
  fanGroup.position.set(-0.9, 0, 0);
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.14), fanMat);
    blade.position.set(0, Math.cos(angle) * 0.4, Math.sin(angle) * 0.4);
    blade.rotation.x = angle;
    blade.rotation.y = 0.45;
    fanGroup.add(blade);
  }
  group.add(fanGroup);

  // Multi-Stage Compressor (3 stages)
  [-0.45, -0.22, 0.0].forEach((xPos, stageIdx) => {
    const stageGroup = new THREE.Group();
    stageGroup.name = `CompressorStage_${stageIdx + 1}`;
    stageGroup.position.set(xPos, 0, 0);
    const r = 0.52 - stageIdx * 0.04;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 20), compMat);
    hub.rotation.z = Math.PI / 2;
    stageGroup.add(hub);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, r * 0.6, 0.07), compMat);
      b.position.set(0, Math.cos(a) * (r * 0.65), Math.sin(a) * (r * 0.65));
      b.rotation.x = a;
      b.rotation.y = 0.35;
      stageGroup.add(b);
    }
    group.add(stageGroup);
  });

  // Glowing Annular Combustion Chamber
  const combustor = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.12, 16, 32), combustMat);
  combustor.name = 'CombustionChamber';
  combustor.rotation.y = Math.PI / 2;
  combustor.position.set(0.34, 0, 0);
  group.add(combustor);

  // High & Low Pressure Turbine Stages
  [0.64, 0.86].forEach((xPos, tIdx) => {
    const tGroup = new THREE.Group();
    tGroup.name = `TurbineStage_${tIdx + 1}`;
    tGroup.position.set(xPos, 0, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 20), turbineMat);
    hub.rotation.z = Math.PI / 2;
    tGroup.add(hub);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.08), turbineMat);
      b.position.set(0, Math.cos(a) * 0.32, Math.sin(a) * 0.32);
      b.rotation.x = a;
      b.rotation.y = -0.4;
      tGroup.add(b);
    }
    group.add(tGroup);
  });

  // Convergent Exhaust Nozzle
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.62, 0.54, 28, 1, true), nozzleMat);
  nozzle.name = 'ExhaustNozzle';
  nozzle.rotation.z = -Math.PI / 2;
  nozzle.position.set(1.25, 0, 0);
  group.add(nozzle);

  group.scale.setScalar(0.85);
  return group;
}

// ---------------------------------------------------------------------------
// 6. DNA Double Helix (Biology)
// ---------------------------------------------------------------------------
function buildDNAHelix() {
  const group = new THREE.Group();
  group.name = 'DNADoubleHelix';

  const strand1Mat = makeMat(0x2563eb, { roughness: 0.3, metalness: 0.25, name: 'BackboneStrandA' });
  const strand2Mat = makeMat(0x06b6d4, { roughness: 0.3, metalness: 0.25, name: 'BackboneStrandB' });
  const phosphateMat = makeMat(0xf59e0b, { roughness: 0.28, metalness: 0.35, name: 'PhosphateGroup' });

  const baseMats = {
    A: makeMat(0x10b981, { roughness: 0.35, metalness: 0.15, name: 'Adenine' }),
    T: makeMat(0xf43f5e, { roughness: 0.35, metalness: 0.15, name: 'Thymine' }),
    C: makeMat(0x8b5cf6, { roughness: 0.35, metalness: 0.15, name: 'Cytosine' }),
    G: makeMat(0xeab308, { roughness: 0.35, metalness: 0.15, name: 'Guanine' }),
  };

  const pairs = [
    ['A', 'T'], ['G', 'C'], ['C', 'G'], ['T', 'A'],
    ['A', 'T'], ['C', 'G'], ['G', 'C'], ['T', 'A'],
    ['G', 'C'], ['A', 'T'], ['T', 'A'], ['C', 'G'],
    ['A', 'T'], ['G', 'C'],
  ];

  const radius = 0.56;
  const height = 2.6;
  const turns = 1.45;
  const samples = 64;

  const pts1 = [];
  const pts2 = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * Math.PI * 2 * turns;
    const y = (t - 0.5) * height;
    pts1.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    pts2.push(new THREE.Vector3(Math.cos(angle + Math.PI) * radius, y, Math.sin(angle + Math.PI) * radius));
  }

  const backbone1 = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts1), 72, 0.055, 12, false),
    strand1Mat
  );
  backbone1.name = 'SugarPhosphateBackbone_5to3';
  group.add(backbone1);

  const backbone2 = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 72, 0.055, 12, false),
    strand2Mat
  );
  backbone2.name = 'SugarPhosphateBackbone_3to5';
  group.add(backbone2);

  pairs.forEach(([b1, b2], idx) => {
    const t = (idx + 0.5) / pairs.length;
    const angle = t * Math.PI * 2 * turns;
    const y = (t - 0.5) * height;
    const p1 = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const p2 = new THREE.Vector3(Math.cos(angle + Math.PI) * radius, y, Math.sin(angle + Math.PI) * radius);
    const mid = new THREE.Vector3(0, y, 0);

    // Base pair halves
    group.add(makeCylinderBetween(p1, mid, 0.044, baseMats[b1], `Base_${idx}_${b1}`));
    group.add(makeCylinderBetween(mid, p2, 0.044, baseMats[b2], `Base_${idx}_${b2}`));

    // Phosphate nodes on both strands
    const ph1 = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), phosphateMat);
    ph1.name = `Phosphate_${idx}_A`;
    ph1.position.copy(p1);
    group.add(ph1);

    const ph2 = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), phosphateMat);
    ph2.name = `Phosphate_${idx}_B`;
    ph2.position.copy(p2);
    group.add(ph2);
  });

  group.scale.setScalar(0.82);
  return group;
}

// ---------------------------------------------------------------------------
// Generate all 6 GLB files
// ---------------------------------------------------------------------------
const models = [
  { file: 'human-heart.glb', build: buildHumanHeart },
  { file: 'solar-system.glb', build: buildSolarSystem },
  { file: 'electromagnetic-generator.glb', build: buildElectromagneticGenerator },
  { file: 'caffeine-molecule.glb', build: buildCaffeineMolecule },
  { file: 'jet-turbine.glb', build: buildJetTurbine },
  { file: 'dna-helix.glb', build: buildDNAHelix },
];

for (const m of models) {
  const scene = m.build();
  const glb = exportToGLB(scene);
  const outPath = path.join(OUTPUT_DIR, m.file);
  fs.writeFileSync(outPath, glb);
  console.log(`Generated ${m.file} (${(glb.byteLength / 1024).toFixed(1)} KB)`);
}

