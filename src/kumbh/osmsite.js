import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, mat } from './kit.js';
import { flat } from '../core/toon.js';
import { rngKit } from '../core/util.js';

/* ------------------------------------------------------------------ *
 * A site laid out from OpenStreetMap (tools/osm2site.py writes the JSON).
 *
 * The zone frame is rotated so temples can keep facing +-z (see the
 * converter's header); geo.rot is that angle and the app turns the sun
 * by it.  Everything here is real ground: the water outlines, the ghat
 * steps that run along every true bank, the street lines, the bridges
 * and the building footprints.  Map data (c) OpenStreetMap contributors.
 * ------------------------------------------------------------------ */

export function pip(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}
const area = (p) => p.reduce((s, [x, z], i) => { const [x2, z2] = p[(i + 1) % p.length]; return s + x * z2 - x2 * z; }, 0) / 2;

/** The parts of a polygon's outline that are real banks: not shared with another water piece, not the zone's clip edge. */
function bankEdges(polys, bounds) {
  const [x0, x1, z0, z1] = bounds, out = [];
  const wet = (x, z) => x < x0 + 0.3 || x > x1 - 0.3 || z < z0 + 0.3 || z > z1 - 0.3 || polys.some((p) => pip(p, x, z));
  for (const p of polys) {
    const s = Math.sign(area(p)) || 1;
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.4) continue;
      // outward normal: for a positive-area ring in (x, z) the interior is on the left of a->b
      const nx = (s * (bz - az)) / len, nz = (s * -(bx - ax)) / len;
      if (wet((ax + bx) / 2 + nx * 0.6, (az + bz) / 2 + nz * 0.6)) continue;
      out.push({ ax, az, bx, bz, nx, nz, len });
    }
  }
  return out;
}

/**
 * Ground, water and ghats.  The street is y = 0; the water stands at
 * waterY and the bed is bedY; inside the water a band `band` wide steps
 * down from the street to the bed along every bank.
 */
export function terrain(zone, geo, { waterY = -1.8, bedY = -2.6, band = 5.0, rise = 0.186, landColor = C.dust, paveColor = 0xbfae94, cell = 1.5 } = {}) {
  const polys = geo.water.map((w) => w.p);
  const banks = bankEdges(polys, geo.bounds);
  const inWater = (x, z) => polys.some((p) => pip(p, x, z));
  const bankDist = (x, z) => { let d = 1e9; for (const e of banks) d = Math.min(d, segDist(x, z, e.ax, e.az, e.bx, e.bz)); return d; };
  const run = band / Math.ceil((0 - bedY) / rise);
  const stepsN = Math.ceil((0 - bedY) / rise);
  const base = (x, z) => {
    if (!inWater(x, z)) return 0;
    const d = bankDist(x, z);
    return d >= band ? bedY : -Math.min(stepsN, Math.floor(d / run) + 1) * rise;
  };

  // the ground: a grid with the water cut out, paved stone near the banks (the ghat platforms), dust beyond
  const [x0, x1, z0, z1] = geo.bounds;
  // cells within a few metres of a bank are split 4x4, so the cut follows the curve instead of sawing it
  const land = [], pave = [];
  for (let x = x0; x < x1; x += cell) for (let z = z0; z < z1; z += cell) {
    const cx = x + cell / 2, cz = z + cell / 2, d = bankDist(cx, cz);
    const w4 = [inWater(x, z), inWater(x + cell, z), inWater(x, z + cell), inWater(x + cell, z + cell)];
    if (d < 3 || w4.some((v) => v !== w4[0])) {
      const c = cell / 4;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (!inWater(x + (i + 0.5) * c, z + (j + 0.5) * c)) pave.push(x + i * c, z + j * c, c);
      continue;
    }
    if (inWater(cx, cz)) continue;
    (d < 16 ? pave : land).push(x, z, cell);
  }
  const grid = (list, color) => {
    const pos = new Float32Array((list.length / 3) * 18);
    for (let i = 0, k = 0; i < list.length; i += 3) {
      const x = list[i], z = list[i + 1], X = x + list[i + 2], Z = z + list[i + 2];
      pos.set([x, 0, z, x, 0, Z, X, 0, z, X, 0, z, x, 0, Z, X, 0, Z], k); k += 18;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat(color, 2));
    m.receiveShadow = true; m.userData.ground = true;
    zone.add(m);
  };
  grid(land, landColor); grid(pave, paveColor);

  // ghat steps along every bank: one long tread per step per edge, merged into one mesh
  const parts = [];
  const box = new THREE.BoxGeometry(1, 1, 1);
  for (const e of banks) {
    const ang = Math.atan2(e.bz - e.az, e.bx - e.ax), mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2;
    for (let k = 0; k < stepsN; k++) {
      const top = -(k + 1) * rise, h = top - (bedY - 0.1), off = (k + 0.5) * run;
      const g = box.clone();
      g.scale(e.len + 0.6, h, run + 0.02);
      g.rotateY(-ang);
      g.translate(mx - e.nx * off, top - h / 2, mz - e.nz * off);
      parts.push(g);
    }
  }
  if (parts.length) {
    const steps = new THREE.Mesh(mergeGeometries(parts), mat(0xb3a189));
    steps.receiveShadow = true; steps.castShadow = false; steps.userData.ground = true;
    zone.add(steps);
  }
  // bed and water, both cut to the real outlines
  for (const p of polys) {
    const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
    const bed = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(0x6f7f70, 2));
    bed.rotation.x = -Math.PI / 2; bed.position.y = bedY - 0.02; bed.userData.ground = true;
    zone.add(bed);
    waterSurface(zone, shape, waterY);
  }
  zone.base = base;
  for (const p of polys) zone.water.push({ poly: p, y: waterY, msg: 'You step down into the Godavari · E for a holy dip' });
  return { base, inWater, bankDist, banks, polys };
}

let waterTex = null;
function waterSurface(zone, shape, y) {
  if (!waterTex) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
    const r = rngKit(77); x.strokeStyle = 'rgba(220,240,250,1)';
    for (let i = 0; i < 60; i++) { x.lineWidth = r.range(1.5, 3.5); const px = r.range(0, 256), py = r.range(0, 256); x.beginPath(); x.moveTo(px, py); x.lineTo(px + r.range(14, 40), py); x.stroke(); }
    waterTex = new THREE.CanvasTexture(c); waterTex.colorSpace = THREE.SRGBColorSpace;
    waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(1 / 14, 1 / 14);
  }
  const g = new THREE.ShapeGeometry(shape);   // shape UVs are metres, the texture repeats every 14 m
  const m = new THREE.Mesh(g, zone.light(flat({ color: C.water, map: waterTex, cache: false, side: THREE.DoubleSide }), C.water, 0x1c2a44));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.userData.water = true;
  zone.add(m);
  zone.tick((dt) => { waterTex.offset.y += dt * 0.004; });
  return m;
}

/* -------------------------------- streets ------------------------------- */

const ROAD_W = { primary: 10, secondary: 8, tertiary: 7, unclassified: 5, residential: 4.5, living_street: 3.5 };
export function streets(zone, geo, { color = 0x8e877d, skip = () => false } = {}) {
  const parts = [];
  for (const r of geo.roads) {
    if (r.bridge) continue;
    const w = ROAD_W[r.k] || 4;
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], len = Math.hypot(bx - ax, bz - az);
      if (len < 0.2 || skip((ax + bx) / 2, (az + bz) / 2)) continue;
      const g = new THREE.PlaneGeometry(len + w * 0.5, w).rotateX(-Math.PI / 2).rotateY(-Math.atan2(bz - az, bx - ax));
      g.translate((ax + bx) / 2, 0.02 + (i % 2) * 0.002, (az + bz) / 2);
      parts.push(g);
    }
  }
  if (!parts.length) return;
  const m = new THREE.Mesh(mergeGeometries(parts), mat(color, 2));
  m.receiveShadow = true; m.userData.ground = true;
  zone.add(m);
}

/* ------------------------------- buildings ------------------------------ */

let facadeTex = null;
/** One bay of a Panchavati house front, 3.5 m wide and one storey (3.2 m) tall: plaster, a shuttered window, a floor band. */
function facade() {
  if (facadeTex) return facadeTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f2ece2'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, 0, 128, 9);                 // the floor band
  g.fillStyle = '#3a3038'; g.fillRect(40, 34, 48, 58);                          // window opening
  g.fillStyle = '#5f8f9a'; g.fillRect(30, 34, 11, 58); g.fillRect(87, 34, 11, 58);   // open shutters
  g.fillStyle = 'rgba(255,255,255,0.35)'; for (let y = 38; y < 90; y += 7) g.fillRect(41, y, 46, 2);   // grille bars
  g.fillStyle = '#d8d0c4'; g.fillRect(34, 92, 60, 6);                           // sill
  g.fillStyle = 'rgba(80,60,40,0.18)'; g.fillRect(0, 118, 128, 10);             // dirt at the foot
  facadeTex = new THREE.CanvasTexture(c); facadeTex.colorSpace = THREE.SRGBColorSpace;
  facadeTex.wrapS = facadeTex.wrapT = THREE.RepeatWrapping;
  return facadeTex;
}
const PLASTER = [0xf3e6c8, 0xe8c9a0, 0xf0d0c8, 0xc8dce4, 0xd8e8cc, 0xf6f1e6, 0xe6d2a8, 0xd9b48a];

/** Footprint -> axis-aligned slices for the collision system, which only knows boxes. */
function slices(p, top, step = 1.2) {
  const xs = p.map((q) => q[0]), lo = Math.min(...xs), hi = Math.max(...xs), out = [];
  for (let x = lo; x < hi; x += step) {
    const xb = Math.min(hi, x + step), zs = [];
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length];
      if (ax >= x && ax <= xb) zs.push(az);
      for (const xc of [x, xb]) if ((ax - xc) * (bx - xc) < 0) zs.push(az + ((bz - az) * (xc - ax)) / (bx - ax));
    }
    if (zs.length > 1) out.push([x + 0.15, xb - 0.15, Math.min(...zs) + 0.15, Math.max(...zs) - 0.15, top]);
  }
  return out;
}

/** Extruded houses from footprints [{p, lv?, h?}]: walls carry the facade texture, flat roofs with a parapet line. */
export function houses(zone, list, { seed = 7 } = {}) {
  const r = rngKit(seed), byColor = new Map(), roofs = [];
  for (const b of list) {
    const p = b.p.slice();
    if (area(p) > 0) p.reverse();   // clockwise in (x, z), so each wall's (edge x up) normal points out
    const floors = b.lv ? Math.max(1, Math.min(5, +b.lv)) : 1 + Math.floor(r.range(1, 3.2));
    const h = b.h ?? floors * 3.2 + 0.6;
    const col = b.color ?? PLASTER[Math.floor(r.range(0, PLASTER.length))];
    const pos = [], uv = [];
    let u = 0;
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length], len = Math.hypot(bx - ax, bz - az);
      pos.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, 0, az, bx, h, bz, ax, h, az);
      const u2 = u + len;
      uv.push(u / 3.5, 0, u2 / 3.5, 0, u2 / 3.5, h / 3.2, u / 3.5, 0, u2 / 3.5, h / 3.2, u / 3.5, h / 3.2);
      u = u2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    if (!byColor.has(col)) byColor.set(col, []);
    byColor.get(col).push(g);
    const roof = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2);
    roof.translate(0, h, 0); roofs.push(roof);
    for (const s of slices(p, h)) zone.solid(...s);
  }
  for (const [col, gs] of byColor) {
    const m = new THREE.Mesh(mergeGeometries(gs), mat(col));
    m.material = m.material.clone(); m.material.map = facade(); m.material.side = THREE.DoubleSide;
    m.castShadow = m.receiveShadow = true;
    zone.add(m);
  }
  if (roofs.length) {
    const m = new THREE.Mesh(mergeGeometries(roofs), mat(0xa89a88));
    m.receiveShadow = true;
    zone.add(m);
  }
}

/**
 * The town OSM has not mapped yet: rows of narrow houses along both sides of
 * each street, where the ground is free.  Each is a rectangle turned to its
 * street, set back a step from the kerb, 4-8 m of frontage and 8-12 m deep.
 */
export function frontages(zone, geo, { taken, seed = 9, minLen = 6 } = {}) {
  const r = rngKit(seed), out = [];
  const free = (pts) => pts.every(([x, z]) => !taken(x, z));
  for (const rd of geo.roads) {
    if (rd.bridge) continue;
    const half = (ROAD_W[rd.k] || 4) / 2 + 0.8;
    for (let i = 0; i < rd.p.length - 1; i++) {
      const [ax, az] = rd.p[i], [bx, bz] = rd.p[i + 1], len = Math.hypot(bx - ax, bz - az);
      if (len < minLen) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux;
      for (const side of [-1, 1]) {
        let s = 1;
        while (s < len - 4) {
          const w = r.range(4, 8), d = r.range(8, 12);
          if (s + w > len - 1) break;
          const cx = ax + ux * (s + w / 2) + nx * side * (half + d / 2), cz = az + uz * (s + w / 2) + nz * side * (half + d / 2);
          const corner = (a, b) => [cx + ux * a + nx * side * b, cz + uz * a + nz * side * b];
          const p = [corner(-w / 2, -d / 2), corner(w / 2, -d / 2), corner(w / 2, d / 2), corner(-w / 2, d / 2)];
          const probe = [...p, [cx, cz], corner(0, -d / 2), corner(0, d / 2)];
          if (free(probe) && probe.every(([x, z]) => x > geo.bounds[0] + 2 && x < geo.bounds[1] - 2 && z > geo.bounds[2] + 2 && z < geo.bounds[3] - 2)) {
            out.push({ p, front: { x: cx - nx * side * d / 2, z: cz - nz * side * d / 2, ry: Math.atan2(-nx * side, -nz * side) } });
            const box = p;   // later probes see this one
            const prev = taken; taken = (x, z) => prev(x, z) || pip(box, x, z);
          }
          s += w + r.range(0, 0.6);
        }
      }
    }
  }
  return { list: out, taken };
}

/** A road bridge over water: deck at deckY with parapets, piers to the bed every `span` metres; walkable on top, open below. */
export function bridgeDeck(zone, poly, { deckY = 0.3, bedY = -2.6, color = 0xa89884, span = 9 } = {}) {
  // the long axis of the footprint, from its two farthest vertices
  let a = poly[0], b = poly[1], best = 0;
  for (const p of poly) for (const q of poly) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d > best) { best = d; a = p; b = q; } }
  const len = Math.sqrt(best), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  const xs = poly.map((p) => -(p[0] - a[0]) * uz + (p[1] - a[1]) * ux), w = Math.max(...xs) - Math.min(...xs);
  const ang = Math.atan2(uz, ux), { x: cx, z: cz } = footprint(poly);
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -ang;
  const m = mat(color);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.7, w), m); deck.position.y = deckY - 0.35; g.add(deck);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.35), m); p.position.set(0, deckY + 0.45, s * (w / 2 - 0.2)); g.add(p); }
  for (let t = -len / 2 + span / 2; t < len / 2; t += span) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, deckY - bedY, w - 0.6), m); pier.position.set(t, (deckY + bedY) / 2 - 0.35, 0); g.add(pier);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  zone.add(g);
  for (const s of slices(poly, deckY, 1.0)) zone.solid(s[0], s[1], s[2], s[3], deckY, deckY - 1.2);
  return { cx, cz, len, w, ang };
}

/** Centre, size and long-axis angle of a footprint: where a detailed builder should stand. */
export function footprint(p) {
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
  return { x: cx, z: cz, w: Math.max(...xs) - Math.min(...xs), d: Math.max(...zs) - Math.min(...zs) };
}

/** Random points inside a predicate's region of a rectangle, for crowds. */
export function sampler(seed) {
  const r = rngKit(seed);
  return (n, x0, x1, z0, z1, ok) => {
    const out = [];
    for (let t = 0; t < n * 40 && out.length < n; t++) { const x = r.range(x0, x1), z = r.range(z0, z1); if (ok(x, z)) out.push([x, z]); }
    return out;
  };
}

/**
 * The real town round a site whose own buildings are authored by hand:
 * turn the zone to the map, then lay the streets, the mapped buildings,
 * the water and rows of houses along the streets, all kept out of the
 * `keep` rectangles [x0, x1, z0, z1] where the hand-built site stands.
 */
export function mapContext(zone, geo, { keep = [], seed = 5, fill = true, waterY = 0.03 } = {}) {
  zone.rot = THREE.MathUtils.degToRad(geo.rot);
  const inKeep = (x, z, m = 0) => keep.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);
  streets(zone, geo, { skip: (x, z) => inKeep(x, z, 2) });
  const outside = (p) => !p.some(([x, z]) => inKeep(x, z, 1.5));
  const mapped = geo.buildings.filter((b) => outside(b.p));
  houses(zone, mapped.map((b) => (b.temple ? { ...b, color: 0xe6cfa4, lv: 1 } : b)), { seed });
  const wet = geo.water.filter((w) => outside(w.p)).map((w) => w.p);
  for (const p of wet) {
    const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
    waterSurface(zone, shape, waterY);
  }
  let made = [];
  if (fill) {
    const foot = geo.buildings.map((b) => b.p);
    const taken = (x, z) => inKeep(x, z, 3) || foot.some((p) => pip(p, x, z)) || wet.some((p) => pip(p, x, z));
    made = frontages(zone, geo, { taken, seed: seed + 1 }).list;
    houses(zone, made, { seed: seed + 2 });
  }
  const [x0, x1, z0, z1] = geo.bounds;
  return { inKeep, bounds: { x0: x0 + 3, x1: x1 - 3, z0: z0 + 3, z1: z1 - 3 }, fronts: made };
}
