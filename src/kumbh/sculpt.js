import * as THREE from 'three';
import { cel } from '../core/toon.js';

/* ------------------------------------------------------------------ *
 * Relief sculpture from height maps.
 *
 * A carving is drawn in greyscale on a canvas -- white stands proud,
 * black is the ground of the panel -- softened with a blur the way a
 * chisel rounds every edge, and then a finely divided plane is pushed
 * out by it.  The result is real geometry with real depth and smooth
 * shading: creepers, rows of dancers, elephant friezes, lotus
 * medallions, a kirtimukha.  Geometry is cached per pattern and size.
 * ------------------------------------------------------------------ */

const cache = new Map();

const PATTERNS = {
  /** A creeper (lata): a sinuous stem with leaves and open flowers. */
  creeper(g, w, h) {
    g.lineCap = 'round';
    g.strokeStyle = '#fff'; g.lineWidth = h * 0.08;
    g.beginPath();
    for (let x = 0; x <= w; x += 4) { const y = h / 2 + Math.sin((x / w) * Math.PI * 4) * h * 0.25; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    for (let k = 0; k < 8; k++) {
      const x = (k + 0.5) * (w / 8), y = h / 2 + Math.sin(((k + 0.5) / 8) * Math.PI * 4) * h * 0.25;
      const up = k % 2 ? 1 : -1;
      g.fillStyle = '#ddd';
      g.beginPath(); g.ellipse(x + w * 0.02, y + up * h * 0.2, h * 0.16, h * 0.07, up * 0.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      for (let p = 0; p < 6; p++) { const a = (p / 6) * Math.PI * 2; g.beginPath(); g.arc(x - w * 0.03 + Math.cos(a) * h * 0.07, y - up * h * 0.22 + Math.sin(a) * h * 0.07, h * 0.045, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#888'; g.beginPath(); g.arc(x - w * 0.03, y - up * h * 0.22, h * 0.035, 0, Math.PI * 2); g.fill();
    }
  },
  /** A row of dancers and musicians, each in a different pose, under little arches. */
  figures(g, w, h) {
    const n = Math.max(3, Math.round(w / (h * 0.55)));
    for (let k = 0; k < n; k++) {
      const cx = (k + 0.5) * (w / n), s = h / 100;
      g.strokeStyle = '#bbb'; g.lineWidth = 3 * s;
      g.beginPath(); g.arc(cx, h * 0.3, (w / n) * 0.42, Math.PI, 0); g.stroke();   // the arch
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(cx, h * 0.24, 7 * s, 0, Math.PI * 2); g.fill();         // head
      g.beginPath(); g.ellipse(cx, h * 0.42, 8 * s, 14 * s, 0, 0, Math.PI * 2); g.fill();   // torso
      g.beginPath(); g.ellipse(cx, h * 0.6, 12 * s, 10 * s, 0, 0, Math.PI * 2); g.fill();   // hips
      g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 5 * s;
      const pose = k % 4, lean = (pose - 1.5) * 0.15;
      const arm = (dx, ex, ey) => { g.beginPath(); g.moveTo(cx + dx, h * 0.36); g.quadraticCurveTo(cx + dx * 2.2, h * (0.36 + ey * 0.5), cx + ex * s, h * ey); g.stroke(); };
      if (pose === 0) { arm(-6 * s, -22, 0.16); arm(6 * s, 22, 0.16); }
      else if (pose === 1) { arm(-6 * s, -18, 0.5); arm(6 * s, 14, 0.12); }
      else if (pose === 2) { arm(-6 * s, -6, 0.44); arm(6 * s, 6, 0.44); g.fillStyle = '#ccc'; g.beginPath(); g.ellipse(cx, h * 0.47, 9 * s, 5 * s, 0, 0, Math.PI * 2); g.fill(); }   // a drummer
      else { arm(-6 * s, -24, 0.3); arm(6 * s, 20, 0.62); }
      g.lineWidth = 6 * s;
      g.beginPath(); g.moveTo(cx - 5 * s, h * 0.66); g.lineTo(cx - 9 * s + lean * 30 * s, h * 0.93); g.stroke();
      g.beginPath(); g.moveTo(cx + 5 * s, h * 0.66); g.lineTo(cx + 12 * s + lean * 30 * s, h * 0.9 - (pose === 3 ? 10 * s : 0)); g.stroke();
    }
  },
  /** A frieze of elephants walking trunk to tail (gajathara). */
  elephants(g, w, h) {
    const n = Math.max(2, Math.round(w / (h * 1.5)));
    for (let k = 0; k < n; k++) {
      const cx = (k + 0.5) * (w / n), s = h / 100;
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(cx, h * 0.48, 34 * s, 22 * s, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx + 30 * s, h * 0.38, 16 * s, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 8 * s;
      g.beginPath(); g.moveTo(cx + 42 * s, h * 0.4); g.quadraticCurveTo(cx + 54 * s, h * 0.62, cx + 46 * s, h * 0.8); g.stroke();
      g.lineWidth = 10 * s;
      for (const lx of [-22, -8, 12, 24]) { g.beginPath(); g.moveTo(cx + lx * s, h * 0.6); g.lineTo(cx + lx * s, h * 0.88); g.stroke(); }
      g.fillStyle = '#ccc'; g.beginPath(); g.ellipse(cx + 22 * s, h * 0.38, 9 * s, 13 * s, 0, 0, Math.PI * 2); g.fill();   // ear
      g.fillStyle = '#ddd'; g.beginPath(); g.ellipse(cx - 2 * s, h * 0.27, 18 * s, 6 * s, 0, 0, Math.PI * 2); g.fill();   // a howdah cloth
    }
  },
  /** A lotus medallion, petals in three rings. */
  lotus(g, w, h) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46;
    for (const [n, r, l, c] of [[16, 0.72, 0.26, '#ccc'], [12, 0.48, 0.22, '#eee'], [8, 0.26, 0.17, '#fff']]) {
      g.fillStyle = c;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r; g.beginPath(); g.ellipse(cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r, R * l, R * l * 0.42, a, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, R * 0.12, 0, Math.PI * 2); g.fill();
  },
  /** Kirtimukha, the face of glory over a doorway: eyes, brows, a mouth spilling garlands. */
  kirtimukha(g, w, h) {
    const cx = w / 2, s = Math.min(w, h) / 100;
    g.fillStyle = '#ccc'; g.beginPath(); g.ellipse(cx, h * 0.45, 40 * s, 34 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(cx + sx * 14 * s, h * 0.36, 9 * s, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(cx + sx * 28 * s, h * 0.22, 14 * s, 6 * s, sx * 0.5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#555'; g.beginPath(); g.ellipse(cx, h * 0.58, 20 * s, 9 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx + sx * (16 + k * 9) * s, h * (0.66 + k * 0.07), 6 * s, 0, Math.PI * 2); g.fill(); }
  },
};

function heightCanvas(pattern, w, h) {
  const W = 512, H = Math.max(32, Math.round((512 * h) / w));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.filter = 'blur(3px)';
  PATTERNS[pattern](g, W, H);
  g.filter = 'none';
  // the raised border every carved panel has
  g.strokeStyle = '#999'; g.lineWidth = Math.max(4, H * 0.05); g.strokeRect(2, 2, W - 4, H - 4);
  return g.getImageData(0, 0, W, H);
}

/** A carved panel w x h, depth `depth`, facing +z.  Smooth-shaded geometry, cached. */
export function reliefGeometry(pattern, w, h, depth = 0.05) {
  const key = `${pattern}|${w.toFixed(2)}|${h.toFixed(2)}|${depth}`;
  if (cache.has(key)) return cache.get(key);
  const img = heightCanvas(pattern, w, h);
  const sx = Math.min(110, Math.max(20, Math.round(w * 30))), sy = Math.min(70, Math.max(10, Math.round(h * 30)));
  const geo = new THREE.PlaneGeometry(w, h, sx, sy);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / w + 0.5, v = 0.5 - pos.getY(i) / h;
    const px = Math.min(img.width - 1, Math.max(0, Math.round(u * (img.width - 1))));
    const py = Math.min(img.height - 1, Math.max(0, Math.round(v * (img.height - 1))));
    pos.setZ(i, (img.data[(py * img.width + px) * 4] / 255) * depth);
  }
  geo.computeVertexNormals();
  cache.set(key, geo);
  return geo;
}

const matCache = new Map();
/** Stone with smooth shading, for anything sculpted. */
export function stoneMat(color) {
  if (!matCache.has(color)) matCache.set(color, cel({ color, flat: false, cache: false }));
  return matCache.get(color);
}

/** Place a relief panel: centre (x, y, z), facing angle ry. */
export function relief(zone, pattern, x, y, z, w, h, ry = 0, color = 0x8a8478, depth = 0.05) {
  const m = new THREE.Mesh(reliefGeometry(pattern, w, h, depth), stoneMat(color));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.receiveShadow = true;
  zone.add(m);
  return m;
}
