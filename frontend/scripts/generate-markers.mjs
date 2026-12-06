/**
 * High-Feature Printable AR Marker Generator for MindAR.js
 * Produces 6 asymmetric, high-contrast 600x600 PNG marker cards + printable HTML sheet
 * in frontend/public/markers/
 */
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, '../public/markers');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal pure-Node PNG encoder (RGBA 8-bit)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCanvas(size) {
  const buf = Buffer.alloc(size * size * 4);
  const setPx = (x, y, r, g, b, a = 255) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= size || yi >= size) return;
    const idx = (yi * size + xi) * 4;
    buf[idx] = r;
    buf[idx + 1] = g;
    buf[idx + 2] = b;
    buf[idx + 3] = a;
  };

  const fillRect = (x0, y0, w, h, rgb) => {
    const [r, g, b] = rgb;
    const xStart = Math.max(0, Math.floor(x0));
    const yStart = Math.max(0, Math.floor(y0));
    const xEnd = Math.min(size, Math.floor(x0 + w));
    const yEnd = Math.min(size, Math.floor(y0 + h));
    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        setPx(x, y, r, g, b);
      }
    }
  };

  const fillCircle = (cx, cy, rad, rgb) => {
    const [r, g, b] = rgb;
    const r2 = rad * rad;
    const xStart = Math.max(0, Math.floor(cx - rad));
    const xEnd = Math.min(size - 1, Math.ceil(cx + rad));
    const yStart = Math.max(0, Math.floor(cy - rad));
    const yEnd = Math.min(size - 1, Math.ceil(cy + rad));
    for (let y = yStart; y <= yEnd; y++) {
      for (let x = xStart; x <= xEnd; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) setPx(x, y, r, g, b);
      }
    }
  };

  const fillTriangle = (x1, y1, x2, y2, x3, y3, rgb) => {
    const [r, g, b] = rgb;
    const minX = Math.max(0, Math.floor(Math.min(x1, x2, x3)));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(x1, x2, x3)));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2, y3)));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(y1, y2, y3)));
    const sign = (px, py, ax, ay, bx, by) => (px - bx) * (ay - by) - (ax - bx) * (py - by);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d1 = sign(x, y, x1, y1, x2, y2);
        const d2 = sign(x, y, x2, y2, x3, y3);
        const d3 = sign(x, y, x3, y3, x1, y1);
        const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
        const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(hasNeg && hasPos)) setPx(x, y, r, g, b);
      }
    }
  };

  return { buf, fillRect, fillCircle, fillTriangle };
}

const MARKERS = [
  {
    slug: 'human-heart',
    title: 'Human Heart & Chambers',
    category: 'Human Anatomy',
    code: 'AR-ANAT-01',
    seed: 1011,
    accent: [220, 38, 38],
    secondary: [37, 99, 235],
  },
  {
    slug: 'solar-system',
    title: 'Solar System & Orbits',
    category: 'Solar System',
    code: 'AR-ASTRO-02',
    seed: 2027,
    accent: [217, 119, 6],
    secondary: [79, 70, 229],
  },
  {
    slug: 'electromagnetic-generator',
    title: 'Electromagnetic Generator',
    category: 'Physics',
    code: 'AR-PHYS-03',
    seed: 3037,
    accent: [8, 145, 178],
    secondary: [239, 68, 68],
  },
  {
    slug: 'caffeine-molecule',
    title: 'Caffeine Molecule C8H10N4O2',
    category: 'Chemistry',
    code: 'AR-CHEM-04',
    seed: 4049,
    accent: [124, 58, 237],
    secondary: [16, 185, 129],
  },
  {
    slug: 'jet-turbine',
    title: 'Turbofan Jet Engine',
    category: 'Engineering',
    code: 'AR-ENG-05',
    seed: 5059,
    accent: [234, 88, 12],
    secondary: [51, 65, 85],
  },
  {
    slug: 'dna-helix',
    title: 'DNA Double Helix',
    category: 'Biology',
    code: 'AR-BIO-06',
    seed: 6067,
    accent: [5, 150, 105],
    secondary: [99, 102, 241],
  },
];

const SIZE = 512;

for (const m of MARKERS) {
  const rand = mulberry32(m.seed);
  const c = createCanvas(SIZE);
  const dark = [15, 23, 42];
  const white = [248, 250, 252];
  const slate = [30, 41, 59];

  // Crisp light background + heavy asymmetric registration frame
  c.fillRect(0, 0, SIZE, SIZE, white);
  c.fillRect(16, 16, SIZE - 32, SIZE - 32, dark);
  c.fillRect(36, 36, SIZE - 72, SIZE - 72, white);

  // Asymmetric corner registration anchors (high FAST corner score!)
  c.fillRect(46, 46, 68, 68, dark);
  c.fillRect(58, 58, 44, 44, m.accent);
  c.fillRect(70, 70, 20, 20, white);

  c.fillRect(SIZE - 114, 46, 68, 68, dark);
  c.fillTriangle(SIZE - 104, 104, SIZE - 56, 104, SIZE - 80, 56, m.secondary);

  c.fillRect(46, SIZE - 114, 68, 68, dark);
  c.fillCircle(80, SIZE - 80, 24, m.accent);
  c.fillCircle(80, SIZE - 80, 10, white);

  c.fillRect(SIZE - 114, SIZE - 114, 68, 68, m.accent);
  c.fillRect(SIZE - 98, SIZE - 98, 36, 36, dark);
  c.fillRect(SIZE - 88, SIZE - 88, 16, 16, white);

  // High-density unique asymmetric micro-feature grid (ideal for MindAR tracking)
  const cell = 32;
  for (let gx = 4; gx < 12; gx++) {
    for (let gy = 4; gy < 12; gy++) {
      const x = gx * cell;
      const y = gy * cell;
      const roll = rand();
      const palette = roll < 0.35 ? dark : roll < 0.62 ? m.accent : roll < 0.84 ? m.secondary : slate;

      if (roll < 0.25) {
        c.fillTriangle(x + 2, y + 2, x + cell - 2, y + 4, x + 6, y + cell - 2, palette);
      } else if (roll < 0.5) {
        c.fillTriangle(x + cell - 2, y + 2, x + cell - 2, y + cell - 2, x + 2, y + cell - 4, palette);
      } else if (roll < 0.72) {
        c.fillRect(x + 4, y + 4, cell - 8, cell - 8, palette);
        c.fillRect(x + 11, y + 11, 10, 10, white);
      } else if (roll < 0.88) {
        c.fillCircle(x + cell / 2, y + cell / 2, cell * 0.38, palette);
        c.fillTriangle(x + cell / 2, y + 6, x + cell - 6, y + cell - 8, x + 6, y + cell - 8, white);
      } else {
        // High-contrast checkerboard micro-block
        c.fillRect(x + 2, y + 2, 13, 13, dark);
        c.fillRect(x + 17, y + 17, 13, 13, m.accent);
      }
    }
  }

  // Additional edge tracking triangles along borders for stability when tilted
  for (let i = 0; i < 12; i++) {
    const pos = 128 + i * 22;
    const col = i % 2 === 0 ? dark : m.accent;
    c.fillTriangle(pos, 52, pos + 16, 52, pos + 8, 74, col);
    c.fillTriangle(pos, SIZE - 52, pos + 16, SIZE - 52, pos + 8, SIZE - 74, i % 2 === 0 ? m.secondary : dark);
    c.fillTriangle(52, pos, 52, pos + 16, 74, pos + 8, i % 2 === 0 ? m.accent : dark);
    c.fillTriangle(SIZE - 52, pos, SIZE - 52, pos + 16, SIZE - 74, pos + 8, col);
  }

  const png = encodePNG(SIZE, SIZE, c.buf);
  const fileName = `marker-${m.slug}.png`;
  fs.writeFileSync(path.join(OUT_DIR, fileName), png);
  console.log(`Generated ${fileName} (${(png.byteLength / 1024).toFixed(1)} KB)`);
}

// Also generate a clean printable HTML marker sheet for classroom & Android Chrome testing
const sheetHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>EduAR AI — Printable AR Markers</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; color: #0f172a; background: #fff; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; }
    .card { border: 2px solid #cbd5e1; border-radius: 16px; padding: 16px; text-align: center; page-break-inside: avoid; }
    .card img { width: 260px; height: 260px; object-fit: contain; display: block; margin: 0 auto 12px; }
    .code { font-family: monospace; font-weight: 700; color: #4f46e5; font-size: 13px; }
    h2 { margin: 4px 0; font-size: 17px; }
    p { margin: 0; color: #475569; font-size: 13px; }
    @media print { button { display: none; } body { margin: 8px; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1 style="margin:0;font-size:22px;">EduAR AI — Printable MindAR Image Markers</h1>
      <p>Print this sheet or display a marker on another screen, then scan it in the EduAR AR Learning Studio.</p>
    </div>
    <button onclick="window.print()" style="padding:10px 18px;border-radius:10px;border:none;background:#4f46e5;color:#fff;font-weight:600;cursor:pointer;">Print Markers</button>
  </header>
  <div class="grid">
    ${MARKERS.map(
      (m) => `
    <div class="card">
      <img src="./marker-${m.slug}.png" alt="${m.title} AR Marker" />
      <div class="code">${m.code} · ${m.category}</div>
      <h2>${m.title}</h2>
    </div>`
    ).join('\n')}
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(OUT_DIR, 'printable-markers.html'), sheetHtml);
console.log('Generated printable-markers.html');

