import * as THREE from 'three';
import { cel, flat } from '../core/toon.js';
import { rngKit } from '../core/util.js';
import { relief } from './sculpt.js';

/* ------------------------------------------------------------------ *
 * Building kit for the Kumbh tour.
 *
 * Every site is a Zone: a group parked far out along x, with its own
 * ground function, box solids for collision and standing on, points of
 * interest that pop an info card, and things to press E on.  The walker
 * works in zone-local coordinates, so a site is authored around (0, 0)
 * no matter where it ends up.
 * ------------------------------------------------------------------ */

export const C = {
  dust: 0xd8bb8c, dustDark: 0xc4a274, grass: 0x9bb36f, stone: 0xb8a48c,
  stoneDark: 0x8f7f6e, basalt: 0x5d5862, basaltLit: 0x6d6872, marble: 0xf4f0e8,
  saffron: 0xf08a24, saffronDeep: 0xd8601a, marigold: 0xf6b928, red: 0xc83a2c,
  gold: 0xe8b84a, white: 0xf6f1e6, water: 0x6fa6b8, waterDeep: 0x4f8aa0,
  wood: 0x8a5a3a, leaf: 0x5f8f4e, leafDark: 0x4b7a43, cloth: 0xf3e7cf,
  skin: [0x8d5a3b, 0xa56b45, 0x6e4430, 0xb57a52, 0x7b4b33],
  ash: 0xc9c4bc,
};

export const mat = (color, bands = 3) => cel({ color, bands });

export class Zone {
  constructor(scene, def, ox) {
    this.def = def;
    this.ox = ox;
    this.group = new THREE.Group();
    this.group.position.x = ox;
    this.group.visible = false;
    scene.add(this.group);
    this.solids = [];
    this.pois = [];
    this.interact = [];
    this.updaters = [];
    this.water = [];          // {x0,x1,z0,z1,msg} wading areas that greet you
    this.lights = [];         // materials that light up after dark
    this.crowds = [];
    this.glows = [];          // night light sources the point-light pool can sit on
    this.events = [];         // {name, from, to, text}: the site's day
    this.hour = 12;
    this.base = () => 0;
    this.bounds = { x0: -80, x1: 80, z0: -80, z1: 80 };
    this.spawn = { x: 0, z: 20, yaw: 0 };
  }

  add(obj) { this.group.add(obj); return obj; }

  solid(x0, x1, z0, z1, top, bottom, when) {
    const s = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), top, bottom, when };
    this.solids.push(s);
    return s;
  }

  /** A material that goes from its day colour to a lit night colour. */
  light(material, day, night) {
    this.lights.push({ m: material, day: new THREE.Color(day), night: new THREE.Color(night) });
    return material;
  }

  /** Box with its *bottom* at y.  Solid by default. */
  box(w, h, d, x, y, z, color, { solid = true, ry = 0, m = null } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || mat(color));
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.y = ry;
    mesh.castShadow = mesh.receiveShadow = true;
    this.add(mesh);
    // ponytail: rotated boxes collide as their unrotated AABB, fine for the near-square props that use ry
    if (solid) this.solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h);
    return mesh;
  }

  cyl(rt, rb, h, x, y, z, color, { seg = 10, solid = false, m = null } = {}) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m || mat(color));
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    this.add(mesh);
    if (solid) { const r = Math.max(rt, rb) * 0.8; this.solid(x - r, x + r, z - r, z + r, y + h); }
    return mesh;
  }

  poi(x, z, r, title, text) { this.pois.push({ x, z, r, title, text }); }

  on(x, z, label, action) { this.interact.push({ x, z, label, action }); }

  tick(fn) { this.updaters.push(fn); }

  heightAt(x, z, y = 0) {
    let h = this.base(x, z);
    for (const s of this.solids) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      if (s.bottom !== undefined) continue;   // overhead: never stood on
      if (s.when && !s.when(this.hour)) continue;
      if (s.top <= y + 0.42 && s.top > h) h = s.top;
    }
    return h;
  }
}

/* ------------------------------- ground ------------------------------- */

/** Flat ground with optional rectangular holes ({x0,x1,z0,z1}) where water or a tank sits below it. */
export function ground(zone, size, color = C.dust, holes = []) {
  const h = size / 2;
  // shape space is (x, -z): the rotation below maps shape y to world -z
  const shape = new THREE.Shape([new THREE.Vector2(-h, -h), new THREE.Vector2(h, -h), new THREE.Vector2(h, h), new THREE.Vector2(-h, h)]);
  for (const o of holes) {
    const x0 = Math.max(o.x0, -h + 0.5), x1 = Math.min(o.x1, h - 0.5);
    const z0 = Math.max(o.z0, -h + 0.5), z1 = Math.min(o.z1, h - 0.5);
    shape.holes.push(new THREE.Path([new THREE.Vector2(x0, -z1), new THREE.Vector2(x0, -z0), new THREE.Vector2(x1, -z0), new THREE.Vector2(x1, -z1)]));
  }
  const g = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(color, 2));
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  g.userData.ground = true;
  zone.add(g);
  return g;
}

let waterTex = null;
function getWaterTex() {
  if (waterTex) return waterTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 256, 256);
  const r = rngKit(77);
  x.strokeStyle = 'rgba(220,240,250,1)';
  for (let i = 0; i < 60; i++) {
    x.lineWidth = r.range(1.5, 3.5);
    const px = r.range(0, 256), py = r.range(0, 256), l = r.range(14, 40);
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py); x.stroke();
  }
  waterTex = new THREE.CanvasTexture(c);
  waterTex.colorSpace = THREE.SRGBColorSpace;
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  return waterTex;
}

/** Water surface at y over a rectangle; `flow` scrolls the glints along x. */
export function water(zone, x0, x1, z0, z1, y, { color = C.water, flow = 0.05 } = {}) {
  const tex = getWaterTex().clone();
  tex.needsUpdate = true;
  tex.repeat.set((x1 - x0) / 14, (z1 - z0) / 14);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), zone.light(flat({ color, map: tex, cache: false, side: THREE.DoubleSide }), color, 0x1c2a44));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.userData.water = true;
  zone.add(m);
  if (flow) zone.tick((dt) => { tex.offset.x -= dt * flow; });
  return m;
}

/* --------------------------------- text -------------------------------- */

export const FONT = '"Noto Sans Devanagari", "Noto Sans", system-ui, sans-serif';

export function signTex(lines, { w = 512, h = 160, bg = '#b8321f', fg = '#fff2d2', border = '#f6b928' } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = border; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => {
    const size = i === 0 ? Math.min(h / (n + 0.6), 64) : Math.min(h / (n + 1.4), 40);
    x.font = `700 ${size}px ${FONT}`;
    x.fillText(t, w / 2, (h / (n + 1)) * (i + 1), w - 30);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * A board that reads correctly from both sides: two single-sided planes back
 * to back, so the back face is never the mirror image of the front.
 */
export function board(tex, w, h, edge = 0x5a3a28) {
  const g = new THREE.Group();
  const m = flat({ map: tex, cache: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  front.position.z = 0.03;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  back.rotation.y = Math.PI;
  back.position.z = -0.03;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.05), mat(edge));
  g.add(front, back, frame);
  return g;
}

/**
 * A name plaque at a temple's entrance: a stone pedestal at eye level carrying a
 * two-faced board, Marathi on top and English below, big enough to read from the road.
 */
export function plaque(zone, x, z, ry, lines) {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.4), mat(0x8f8679));
  ped.position.y = 0.55;
  g.add(ped);
  const b = board(signTex(lines, { w: 768, h: 260, bg: '#7a1e12', fg: '#fff2d2', border: '#e8b84a' }), 2.6, 0.88, 0x5a4a3a);
  b.position.y = 1.62;
  g.add(b);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  zone.add(g);
  zone.solid(x - 0.35, x + 0.35, z - 0.35, z + 0.35, 2.1);
}

/** A sign board on two posts, facing +z (rotate with ry). */
export function sign(zone, lines, x, z, { w = 4, h = 1.25, y = 1.6, ry = 0, posts = true, ...style } = {}) {
  const g = new THREE.Group();
  const b = board(signTex(lines, { w: 512, h: Math.round(512 * h / w), ...style }), w, h);
  b.position.y = y + h / 2;
  g.add(b);
  if (posts) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, y + h, 6), mat(C.wood));
      p.position.set(s * (w / 2 - 0.15), (y + h) / 2, -0.04);
      g.add(p);
      const px = x + Math.cos(ry) * s * (w / 2 - 0.15), pz = z - Math.sin(ry) * s * (w / 2 - 0.15);
      zone.solid(px - 0.1, px + 0.1, pz - 0.1, pz + 0.1, y + h);
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  zone.add(g);
  return g;
}

/* ------------------------------ temples ------------------------------ */

/**
 * A Nagara spire: stacked square frusta with a ledge at each tier, the
 * amalaka disc, the kalash and a saffron flag.  `half` is half the base
 * width, so the spire sits exactly on a sanctum of width 2 * half.
 */
export function shikhara(zone, { x, y, z, half = 3, height = 12, color = C.basalt, tiers = 8, minis = true, gold = C.gold }) {
  const m = mat(color);
  const ledge = mat(color === C.marble ? 0xe2dccf : C.stoneDark);
  const rad = (t) => half * (1 - 0.78 * Math.pow(t, 1.5));
  const th = height / tiers;
  for (let i = 0; i < tiers; i++) {
    const a = rad(i / tiers), b = rad((i + 1) / tiers);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(b * Math.SQRT2, a * Math.SQRT2, th * 0.86, 4), m);
    f.rotation.y = Math.PI / 4;
    f.position.set(x, y + i * th + th * 0.43, z);
    f.castShadow = true;
    zone.add(f);
    const l = new THREE.Mesh(new THREE.BoxGeometry(b * 2.16, th * 0.14, b * 2.16), ledge);
    l.position.set(x, y + i * th + th * 0.93, z);
    zone.add(l);
    if (tiers >= 5) {
      // the central band (latā) of each face, carrying a gavaksha, the horseshoe window motif
      const r = (a + b) / 2;
      for (let f = 0; f < 4; f++) {
        const ang = (f * Math.PI) / 2, fx = Math.sin(ang), fz = Math.cos(ang);
        const band = new THREE.Mesh(new THREE.BoxGeometry(r * 0.5, th * 0.86, 0.12), ledge);
        band.position.set(x + fx * (r + 0.02), y + i * th + th * 0.43, z + fz * (r + 0.02));
        band.rotation.y = ang;
        zone.add(band);
        const gv = new THREE.Mesh(new THREE.TorusGeometry(Math.min(r * 0.16, th * 0.28), 0.04, 4, 10, Math.PI), m);
        gv.position.set(x + fx * (r + 0.1), y + i * th + th * 0.3, z + fz * (r + 0.1));
        gv.rotation.y = ang;
        zone.add(gv);
      }
    }
  }
  const top = y + height;
  const r = rad(1);
  const am = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.25, r * 0.55, 18), m);
  am.position.set(x, top + r * 0.3, z);
  zone.add(am);
  const gm = mat(gold, 2);
  const pot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 10, 8), gm);
  pot.position.set(x, top + r * 0.55 + r * 0.5, z);
  zone.add(pot);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.25, r * 1.2, 8), gm);
  tip.position.set(x, top + r * 1.6 + r * 0.6, z);
  zone.add(tip);
  flag(zone, x + r * 0.2, top + r * 1.2, z, { pole: r * 3.2 });
  if (minis && height > 6) {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      shikhara(zone, { x: x + sx * half * 0.72, y, z: z + sz * half * 0.72, half: half * 0.28, height: height * 0.36, color, tiers: 3, minis: false, gold });
    }
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      shikhara(zone, { x: x + sx * half * 0.78, y: y + height * 0.12, z: z + sz * half * 0.78, half: half * 0.3, height: height * 0.42, color, tiers: 3, minis: false, gold });
    }
  }
}

/** Saffron triangular dhwaja on a pole, gently waving. */
export function flag(zone, x, y, z, { pole = 3, color = C.saffron, size = 1 } = {}) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, pole, 6), mat(C.wood));
  p.position.set(x, y + pole / 2, z);
  zone.add(p);
  if (y === 0) zone.solid(x - 0.08, x + 0.08, z - 0.08, z + 0.08, pole);
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.6 * size, -0.45 * size); s.lineTo(0, -0.9 * size); s.closePath();
  const f = new THREE.Mesh(new THREE.ShapeGeometry(s), cel({ color, side: THREE.DoubleSide, bands: 2 }));
  f.position.set(x, y + pole, z);
  zone.add(f);
  const ph = Math.random() * 6;
  zone.tick((dt, t) => { f.rotation.y = Math.sin(t * 1.7 + ph) * 0.5 + 0.4; });
  return f;
}

/**
 * Sanctum + pillared mandap + spire.  The entrance faces +z (dir = 1) or
 * -z (dir = -1); the mandap runs out in front of the door.
 */
export function temple(zone, { x = 0, z = 0, y = 0, w = 6, d = 6, h = 5, spire = 12, color = C.basalt, mandap = true, mandapLen = 8, dome = false, gold, dir = 1, deity = null, frame = 0xd0d0d4 }) {
  ornament(zone, { x, y, z, w, d, h, color, dir });
  if (deity) {
    // a hollow garbhagriha: four walls, a doorway with a silver frame, the god at the back
    const t = 0.45, dw = Math.min(1.8, w * 0.32), dh = Math.min(2.6, h * 0.55);
    zone.box(w, h, t, x, y, z - dir * (d / 2 - t / 2), color);
    for (const sx of [-1, 1]) zone.box(t, h, d, x + sx * (w / 2 - t / 2), y, z, color);
    const fz = z + dir * (d / 2 - t / 2), side = (w - dw) / 2;
    for (const sx of [-1, 1]) zone.box(side, h, t, x + sx * (dw / 2 + side / 2), y, fz, color);
    zone.box(dw, h - dh, t, x, y + dh, fz, color, { solid: false });
    zone.solid(x - dw / 2, x + dw / 2, fz - t / 2, fz + t / 2, y + h, y + dh);
    zone.box(w - 2 * t, 0.2, d - 2 * t, x, y, z, 0x8a8278);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), mat(0x3a3438));
    ceil.position.set(x, y + h - 0.15, z);
    zone.add(ceil);
    const fm = mat(frame, 2);
    for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, dh + 0.1, t + 0.06), fm); f.position.set(x + sx * (dw / 2 + 0.02), y + dh / 2, fz); zone.add(f); }
    const lin = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.36, 0.2, t + 0.06), fm);
    lin.position.set(x, y + dh + 0.1, fz);
    zone.add(lin);
    const ganesh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xe0561e));   // Ganesha on the lintel, as on every Maharashtrian door
    ganesh.position.set(x, y + dh + 0.12, fz + dir * (t / 2 + 0.05));
    zone.add(ganesh);
    // the darshan rail: you see the god from the threshold
    const railZ = fz - dir * 0.75;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.2, 0.06, 0.06), fm);
    rail.position.set(x, y + 0.95, railZ);
    zone.add(rail);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), fm); p.position.set(x + sx * (dw / 2), y + 0.5, railZ); zone.add(p); }
    zone.solid(x - dw / 2 - 0.2, x + dw / 2 + 0.2, railZ - 0.1, railZ + 0.1, y + 1.5);
    const back = z - dir * (d / 2 - t - 0.9);
    deity(zone, { x, y: y + 0.2, z: back, dir, doorZ: fz, w: w - 2 * t, d: d - 2 * t, h, color });
    zone.glows.push({ x, y: y + 1.8, z: back + dir * 1.4, c: 0xffb050, i: 2.2 });
  } else {
    zone.box(w, h, d, x, y, z, color);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.1), flat({ color: 0x2a2018 }));
    door.position.set(x, y + 1.05, z + dir * (d / 2 + 0.01));
    if (dir < 0) door.rotation.y = Math.PI;
    zone.add(door);
  }
  if (dome) {
    const dm = new THREE.Mesh(new THREE.SphereGeometry(w * 0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(color));
    dm.position.set(x, y + h, z);
    zone.add(dm);
    const k = new THREE.Mesh(new THREE.ConeGeometry(w * 0.08, w * 0.4, 8), mat(gold || C.gold, 2));
    k.position.set(x, y + h + w * 0.5 + w * 0.15, z);
    zone.add(k);
    flag(zone, x, y + h + w * 0.5, z, { pole: 2.5 });
  } else {
    shikhara(zone, { x, y: y + h, z, half: w / 2, height: spire, color, gold });
  }
  if (!mandap) return { front: z + dir * d / 2, floor: y };
  const mz0 = z + dir * d / 2, mz1 = mz0 + dir * mandapLen, mzc = (mz0 + mz1) / 2;
  const mw = w + 2;
  zone.box(mw, 0.3, mandapLen, x, y, mzc, C.stone);
  // pillars round the edge, leaving the front centre open
  const pm = mat(color);
  const nx = 4, nz = Math.max(2, Math.round(mandapLen / 2.4));
  for (let i = 0; i < nx; i++) for (let j = 0; j <= nz; j++) {
    const edge = i === 0 || i === nx - 1 || j === nz;
    if (!edge) continue;
    if (j === nz && (i === 1 || i === 2)) continue;   // open front
    const px = x - mw / 2 + 0.3 + (i * (mw - 0.6)) / (nx - 1);
    const pz = mz0 + dir * (0.4 + (j * (mandapLen - 0.8)) / nz);
    // square at the foot, octagonal in the shaft, a bracket capital under the beam
    const ph = h * 0.72;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.5), pm); base.position.set(px, y + 0.3 + 0.225, pz); zone.add(base);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, ph - 0.85, 8), pm);
    p.position.set(px, y + 0.75 + (ph - 0.85) / 2, pz);
    p.castShadow = true;
    zone.add(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 4, 8), pm); ring.rotation.x = Math.PI / 2; ring.position.set(px, y + 0.3 + ph * 0.55, pz); zone.add(ring);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.75), pm); cap.position.set(px, y + 0.3 + ph - 0.25, pz); zone.add(cap);
    const br = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.34), pm); br.position.set(px, y + 0.3 + ph - 0.08, pz); zone.add(br);
    zone.solid(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2, y + h);
  }
  // stepped roof (samvarana)
  const ry = y + 0.3 + h * 0.72;
  for (let k = 0; k < 4; k++) {
    const s = 1 - k * 0.2;
    const r = new THREE.Mesh(new THREE.BoxGeometry(mw * s + 0.4, 0.45, mandapLen * s + 0.4), mat(color));
    r.position.set(x, ry + k * 0.45 + 0.22, mzc);
    r.castShadow = true;
    zone.add(r);
  }
  zone.solid(x - mw / 2, x + mw / 2, mz0, mz1, ry + 1.8, ry);   // roof is overhead
  return { front: mz1, floor: y + 0.3, roof: ry, mz0, mz1, mw, x, dir, sanctumFront: mz0 };
}

/**
 * The carved skin of a temple's sanctum: a moulded plinth (adhishthana), pilasters
 * at the corners, a niche (devakoshtha) with a relief figure on each blind face, and
 * a projecting cornice (kapota) with a band of small elephants under it.
 */
function ornament(zone, { x, y, z, w, d, h, color, dir }) {
  const m = mat(color), dark = mat(color === C.marble ? 0xd8d2c4 : C.stoneDark);
  // each moulding is a frame round the outside of the walls, never a slab across the inside
  const ring = (ww, hh, dd, yy, mm) => {
    const t = (ww - w) / 2 + 0.25;
    for (const [bw, bd, ox, oz] of [[ww, t, 0, -(dd - t) / 2], [ww, t, 0, (dd - t) / 2], [t, dd - 2 * t, -(ww - t) / 2, 0], [t, dd - 2 * t, (ww - t) / 2, 0]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, hh, bd), mm);
      b.position.set(x + ox, yy, z + oz);
      b.castShadow = true;
      zone.add(b);
    }
  };
  ring(w + 0.6, 0.25, d + 0.6, y + 0.125, dark);          // khura
  ring(w + 0.4, 0.22, d + 0.4, y + 0.36, m);              // kumbha
  ring(w + 0.5, 0.1, d + 0.5, y + 0.52, dark);            // pattika
  ring(w + 0.5, 0.18, d + 0.5, y + h - 0.12, dark);       // kapota
  ring(w + 0.3, 0.12, d + 0.3, y + h - 0.32, m);
  for (const [fx, fz] of [[0, -dir], [1, 0], [-1, 0], [0, dir]]) {
    const along = fx === 0 ? w : d, half = fx === 0 ? d / 2 : w / 2;
    const ry = Math.atan2(fx, fz);
    const px = x + fx * (half + 0.06), pz = z + fz * (half + 0.06);
    const front = fz === dir;
    // pilasters at both ends of the face
    for (const sgn of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, h - 0.8, 0.14), dark);
      p.position.set(px + Math.cos(ry) * sgn * (along / 2 - 0.3), y + 0.4 + (h - 0.8) / 2, pz - Math.sin(ry) * sgn * (along / 2 - 0.3));
      p.rotation.y = ry;
      zone.add(p);
    }
    // the gajathara: a frieze of elephants carved round the base
    if (along > 2.5) relief(zone, 'elephants', px + fx * 0.02, y + 0.78, pz + fz * 0.02, along - (front ? 2.6 : 0.9), 0.42, ry, color === C.marble ? 0xe2dccf : C.stoneDark, 0.05);
    if (front) continue;
    // the niche: a frame, a shadowed recess, a figure in relief, a little roof over it
    const niche = new THREE.Group();
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.12), dark); niche.add(fr);
    const rec = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.2), flat({ color: 0x2e2a2e })); rec.position.z = 0.065; niche.add(rec);
    const fig = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.75, 7), m); fig.position.set(0, -0.12, 0.13); niche.add(fig);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), m); hd.position.set(0, 0.33, 0.13); niche.add(hd);
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), mat(C.gold, 2)); cr.position.set(0, 0.46, 0.13); niche.add(cr);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.45, 4), dark); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.3; roof.position.set(0, 0.97, 0.05); niche.add(roof);
    niche.position.set(px, y + h * 0.48, pz);
    niche.rotation.y = ry;
    zone.add(niche);
    // a band of small elephants under the cornice
    const n = Math.floor(along / 0.7);
    for (let k = 0; k < n; k++) {
      const off = -along / 2 + (k + 0.5) * (along / n);
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), dark);
      e.position.set(px + Math.cos(ry) * off, y + h - 0.55, pz - Math.sin(ry) * off);
      e.rotation.y = ry;
      zone.add(e);
      const hd2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 5, 4), dark);
      hd2.position.set(px + Math.cos(ry) * (off + 0.17) + fx * 0.04, y + h - 0.5, pz - Math.sin(ry) * (off + 0.17) + fz * 0.04);
      zone.add(hd2);
    }
  }
}

/**
 * Straight flight of steps climbing toward -z (from zStart going -z),
 * width w centred on x.  Each tread is a solid, so it is walkable.
 */
export function stairs(zone, { x, zStart, y0 = 0, w = 4, n = 10, rise = 0.2, run = 0.4, color = C.stone, dir = -1 }) {
  const m = mat(color);
  for (let i = 0; i < n; i++) {
    const top = y0 + (i + 1) * rise;
    const z = zStart + dir * (i * run + run / 2);
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, top - y0 + 0.02, run), m);
    s.position.set(x, (top + y0) / 2, z);
    s.receiveShadow = true;
    zone.add(s);
    zone.solid(x - w / 2, x + w / 2, z - run / 2, z + run / 2, top);
  }
  return y0 + n * rise;
}

/** Rectangular compound wall with optional gaps: gates = [{side:'n'|'s'|'e'|'w', at, w}] */
export function compound(zone, { x0, x1, z0, z1, h = 3, t = 0.6, color = C.stone, gates = [] }) {
  const seg = (ax, az, bx, bz) => {
    const w = Math.abs(bx - ax) || t, d = Math.abs(bz - az) || t;
    if (w < 0.05 || d < 0.05) return;
    zone.box(w, h, d, (ax + bx) / 2, 0, (az + bz) / 2, color);
    // coping
    zone.box(w + 0.2, 0.25, d + 0.2, (ax + bx) / 2, h, (az + bz) / 2, C.stoneDark, { solid: false });
  };
  const side = (s, a0, a1, fixed, horiz) => {
    const gs = gates.filter((g) => g.side === s).sort((a, b) => a.at - b.at);
    let a = a0;
    for (const g of gs) {
      const ga = g.at - g.w / 2, gb = g.at + g.w / 2;
      horiz ? seg(a, fixed, ga, fixed) : seg(fixed, a, fixed, ga);
      a = gb;
    }
    horiz ? seg(a, fixed, a1, fixed) : seg(fixed, a, fixed, a1);
  };
  side('n', x0, x1, z0, true);
  side('s', x0, x1, z1, true);
  side('w', z0, z1, x0, false);
  side('e', z0, z1, x1, false);
}

/** Gateway arch (mahadwar) with a sign, spanning x at z. */
export function gateway(zone, x, z, { w = 6, h = 6, color = C.stone, lines = null, ry = 0 } = {}) {
  const g = new THREE.Group();
  const m = mat(color);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), m);
    p.position.set(s * (w / 2 + 0.5), h / 2, 0);
    p.castShadow = true;
    g.add(p);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 3, 1.2, 1.4), m);
  top.position.y = h + 0.6;
  g.add(top);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 0.8, 1.1), mat(C.saffronDeep));
  cap.position.y = h + 1.6;
  g.add(cap);
  if (lines) {
    // the name on both faces of the beam, readable coming and going
    for (const side of [1, -1]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.0), flat({ map: signTex(lines, { w: 512, h: 86 }), cache: false }));
      b.position.set(0, h + 0.6, side * 0.72);
      if (side < 0) b.rotation.y = Math.PI;
      g.add(b);
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  zone.add(g);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const k of [-1, 1]) {
    const px = x + c * k * (w / 2 + 0.5), pz = z - s * k * (w / 2 + 0.5);
    zone.solid(px - 0.5, px + 0.5, pz - 0.5, pz + 0.5, h);
  }
  return g;
}

/* ------------------------------ greenery ------------------------------ */

export function tree(zone, x, z, s = 1) {
  zone.cyl(0.18 * s, 0.26 * s, 2.6 * s, x, 0, z, C.wood, { seg: 7, solid: true });
  const m = mat(Math.random() < 0.5 ? C.leaf : C.leafDark);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry((1.3 + Math.random() * 0.6) * s, 0), m);
    b.position.set(x + (Math.random() - 0.5) * 1.4 * s, (2.8 + i * 0.6 + Math.random() * 0.5) * s, z + (Math.random() - 0.5) * 1.4 * s);
    b.castShadow = true;
    zone.add(b);
  }
}

/** Banyan: broad trunk, a curtain of aerial roots, a wide low canopy. */
export function banyan(zone, x, z, s = 1) {
  zone.cyl(0.9 * s, 1.3 * s, 4 * s, x, 0, z, 0x7a5a44, { seg: 9, solid: true });
  const rm = mat(0x8a6a50);
  const r = rngKit(Math.round(x * 31 + z * 17));
  for (let i = 0; i < 26; i++) {
    const a = r.range(0, Math.PI * 2), d = r.range(1.6, 5.5) * s;
    const h = r.range(3.2, 5) * s;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, h, 4), rm);
    root.position.set(x + Math.cos(a) * d, h / 2, z + Math.sin(a) * d);
    zone.add(root);
  }
  const lm = [mat(C.leaf), mat(C.leafDark)];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, d = r.range(1.5, 4.5) * s;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r.range(2.2, 3.2) * s, 0), lm[i % 2]);
    b.scale.y = 0.6;
    b.position.set(x + Math.cos(a) * d, r.range(5, 6.5) * s, z + Math.sin(a) * d);
    b.castShadow = true;
    zone.add(b);
  }
  const c = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2 * s, 0), lm[0]);
  c.scale.y = 0.6;
  c.position.set(x, 6.8 * s, z);
  zone.add(c);
}

/* ------------------------------ mela props ------------------------------ */

/** Big ghat parasol, the kind the pandas sit under. */
export function parasol(zone, x, z, color = C.saffron, r = 2.2) {
  zone.cyl(0.05, 0.05, 2.6, x, 0, z, C.wood, { seg: 6 });
  zone.solid(x - 0.08, x + 0.08, z - 0.08, z + 0.08, 2.6);
  const top = new THREE.Mesh(new THREE.ConeGeometry(r, 0.8, 12, 1, true), cel({ color, side: THREE.DoubleSide, bands: 2 }));
  top.position.set(x, 2.9, z);
  top.castShadow = true;
  zone.add(top);
}

export function tent(zone, x, z, { w = 4, d = 4, h = 2.2, color = C.cloth, roof = C.saffron, ry = 0 } = {}) {
  zone.box(w, h, d, x, 0, z, color, { ry });
  const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 1.6, 4), mat(roof, 2));
  r.position.set(x, h + 0.8, z);
  r.rotation.y = Math.PI / 4 + ry;
  r.castShadow = true;
  zone.add(r);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.7), flat({ color: 0x5a3a28 }));
  door.position.set(x + Math.sin(ry) * (d / 2 + 0.01), 0.85, z + Math.cos(ry) * (d / 2 + 0.01));
  door.rotation.y = ry;
  zone.add(door);
}

/** Market stall: counter, four poles, a striped canopy and a name board. */
export function stall(zone, x, z, lines, { color = C.red, ry = 0, goods = C.marigold } = {}) {
  const g = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 1), mat(C.wood));
  counter.position.set(0, 0.45, 0.6);
  g.add(counter);
  const r = rngKit(Math.round(x * 13 + z * 7));
  for (let i = 0; i < 6; i++) {
    const item = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.35), mat(r.pick([goods, C.marigold, C.red, 0x7fae5a, 0xf2e2b0])));
    item.position.set(-1.1 + i * 0.44, 1.02, 0.6);
    g.add(item);
  }
  for (const [px, pz] of [[-1.5, 1.1], [1.5, 1.1], [-1.5, -1], [1.5, -1]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 5), mat(C.wood));
    p.position.set(px, 1.25, pz);
    g.add(p);
  }
  const can = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 2.6), mat(color, 2));
  can.position.set(0, 2.55, 0.05);
  can.rotation.x = -0.12;
  can.castShadow = true;
  g.add(can);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 0.1), mat(C.cloth));
  back.position.set(0, 1.2, -1);
  g.add(back);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.7), flat({ map: signTex(lines, { w: 512, h: 120 }), cache: false }));
  b.position.set(0, 2.95, 1.25);
  g.add(b);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  zone.add(g);
  const hw = Math.abs(Math.cos(ry)) * 1.6 + Math.abs(Math.sin(ry)) * 1.2;
  const hd = Math.abs(Math.sin(ry)) * 1.6 + Math.abs(Math.cos(ry)) * 1.2;
  zone.solid(x - hw, x + hw, z - hd, z + hd, 2.6);
  return g;
}

/** Flickering fire: dhuni, aarti flame, or diya. */
export function fire(zone, x, y, z, s = 1) {
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.35 * s, 0.9 * s, 6), flat({ color: 0xffa630 }));
  f.position.set(x, y + 0.45 * s, z);
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.18 * s, 0.5 * s, 6), flat({ color: 0xfff0a0 }));
  core.position.set(x, y + 0.28 * s, z);
  zone.add(f); zone.add(core);
  const ph = Math.random() * 10;
  zone.tick((dt, t) => {
    const k = 0.85 + Math.sin(t * 13 + ph) * 0.1 + Math.sin(t * 7.3 + ph) * 0.08;
    f.scale.set(1, k, 1);
    core.scale.set(1, 2 - k, 1);
  });
}

/** Row of marigold garlands (torans) strung between two points. */
export function toran(zone, ax, az, bx, bz, y = 4) {
  const n = 18;
  const m1 = mat(C.marigold, 2), m2 = mat(C.saffron, 2);
  const geo = new THREE.SphereGeometry(0.13, 6, 4);
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const b = new THREE.Mesh(geo, i % 2 ? m1 : m2);
    b.position.set(ax + (bx - ax) * t, y - Math.sin(t * Math.PI) * 0.8, az + (bz - az) * t);
    pts.push(b.position.clone());
    zone.add(b);
  }
  // the cord they are strung on, tied off at two poles
  zone.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03, 4), mat(0x5a8a3a, 2)));
  for (const [px, pz] of [[ax, az], [bx, bz]]) zone.cyl(0.05, 0.06, y + 0.2, px, 0, pz, C.wood, { seg: 6, solid: true });
}

/* --------------------------- town and lights --------------------------- */

const WALLS = [0xf0d8a8, 0xe8c4c0, 0xc8dce0, 0xf2e2b0, 0xd8e4c8, 0xe0c8a0, 0xf4e8d8, 0xb8d0c8, 0xe8b890];

/**
 * An old Nashik wada / town house facing +z (rotate with ry): a shop on the
 * ground floor with its shutter half up and a board, one or two upper floors
 * with a timber balcony and shuttered windows, and a clay-tile roof.  The
 * windows glow after dark.
 */
export function wada(zone, x, z, { w = 6, d = 7, floors = 2, ry = 0, sign: shopSign = null, seed = 1 } = {}) {
  const r = rngKit(seed * 97 + Math.round(x * 7 + z * 13));
  const g = new THREE.Group();
  const wall = mat(r.pick(WALLS));
  const fh = 3;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, fh * floors, d), wall);
  body.position.y = (fh * floors) / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const wood = mat(0x6a4028), dark = flat({ color: 0x2a1c14 });
  // shopfront: a recess, a half-raised shutter, goods on a plinth and the board
  const open = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, 2.2), zone.light(flat({ color: 0x3a2a1e, cache: false }), 0x3a2a1e, 0xf0c070));
  open.position.set(0, 1.1, d / 2 + 0.01);
  g.add(open);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.9, 0.08), mat(r.pick([0x8a9aa0, 0x5a7a8a, 0x9a6a4a, 0x6a8a6a])));
  shutter.position.set(0, 2.25, d / 2 + 0.05);
  g.add(shutter);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.45, 0.8), mat(0x9a8a7a));
  plinth.position.set(0, 0.22, d / 2 + 0.4);
  g.add(plinth);
  for (let i = 0; i < 5; i++) {
    const it = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), mat(r.pick([C.marigold, C.red, 0x7fae5a, 0xf2e2b0, 0xe85a8a, C.saffron])));
    it.position.set(-w * 0.28 + i * w * 0.14, 0.6, d / 2 + 0.4);
    g.add(it);
  }
  if (shopSign) {
    const b = board(signTex(shopSign, { w: 512, h: 96, bg: r.pick(['#b8321f', '#1f4f7a', '#2f6b3a', '#7a2a5a', '#c8601a']) }), w * 0.8, 0.55);
    if (floors > 1) {
      // hung on two rods from the front edge of the balcony, out in the street where it can be read
      b.position.set(0, 2.62, d / 2 + 1.02);
      for (const sx of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 4), mat(0x3a3a3a)); rod.position.set(sx * w * 0.3, 2.94, d / 2 + 1.02); g.add(rod); }
    } else b.position.set(0, 2.95, d / 2 + 0.08);
    g.add(b);
  }
  // upper floors: windows with shutters and a timber balcony on the first
  for (let f = 1; f < floors; f++) {
    const y = f * fh;
    const n = Math.max(2, Math.floor(w / 1.7));
    for (let i = 0; i < n; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / n);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.2), zone.light(flat({ color: 0x2a1c14, cache: false }), 0x2a1c14, r.chance(0.7) ? 0xffd890 : 0x2a1c14));
      win.position.set(wx, y + 1.5, d / 2 + 0.02);
      g.add(win);
      for (const sx of [-0.45, 0.45]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.05), mat(r.pick([0x2f6b8a, 0x3a7a4a, 0x8a3a2a, 0x6a4028])));
        sh.position.set(wx + sx, y + 1.5, d / 2 + 0.05);
        g.add(sh);
      }
    }
    if (f === 1) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 1.0), wood);
      deck.position.set(0, y + 0.05, d / 2 + 0.5);
      g.add(deck);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), wood);
      rail.position.set(0, y + 0.95, d / 2 + 0.96);
      g.add(rail);
      for (let i = 0; i <= Math.floor(w / 0.35); i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), wood);
        b.position.set(-w / 2 + 0.1 + i * 0.35, y + 0.55, d / 2 + 0.96);
        g.add(b);
      }
      for (const sx of [-w / 2 + 0.1, w / 2 - 0.1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, fh - 0.2, 0.12), wood);
        post.position.set(sx, y + fh / 2, d / 2 + 0.95);
        g.add(post);
      }
      // a little awning of clay tiles over the balcony
      const aw = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.08, 1.3), mat(0xa85a3a));
      aw.position.set(0, y + fh - 0.1, d / 2 + 0.55);
      aw.rotation.x = 0.28;
      g.add(aw);
    }
  }
  // the roof: a ridge running along the frontage, clay tiles
  const H = fh * floors;
  const roofShape = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.4, 0), new THREE.Vector2(d / 2 + 0.4, 0), new THREE.Vector2(0, 1.6)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: w + 0.4, bevelEnabled: false }), mat(r.pick([0xa8583a, 0x9a4a30, 0xb8683a])));
  roof.rotation.y = Math.PI / 2;
  roof.position.set(-w / 2 - 0.2, H, 0);
  roof.castShadow = true;
  g.add(roof);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  zone.add(g);
  zone.glows.push({ x: x + Math.sin(ry) * (d / 2 + 1.2), y: 2.2, z: z + Math.cos(ry) * (d / 2 + 1.2), c: 0xffb860, i: 1.2 });
  const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
  const hw = (c * w + sn * d) / 2, hd = (sn * w + c * d) / 2;
  zone.solid(x - hw, x + hw, z - hd, z + hd, H);
  return g;
}

/** A deepstambh: the stone lamp tower in front of Maharashtrian temples, lit at dusk. */
export function deepstambh(zone, x, z, h = 7, y0 = 0) {
  const stone = mat(0x6a6570);
  zone.cyl(0.55, 0.75, h, x, y0, z, 0, { seg: 8, m: stone, solid: true });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.55, 0.5, 8), stone);
  cap.position.set(x, y0 + h + 0.25, z);
  zone.add(cap);
  const fm = zone.light(flat({ color: 0x8a7a6a, cache: false }), 0x8a7a6a, 0xffb040);
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.1, 0.16), stone, 64);
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.06, 0.16, 5), fm, 64);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  let k = 0;
  for (let ring = 0; ring < 8; ring++) {
    const yy = y0 + 1.2 + ring * ((h - 1.4) / 8);
    const rad = 0.75 - (ring / 8) * 0.2 + 0.12;
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2 + (ring % 2) * 0.39;
      q.setFromAxisAngle(up, -a);
      M.compose(new THREE.Vector3(x + Math.cos(a) * rad, yy, z + Math.sin(a) * rad), q, new THREE.Vector3(1, 1, 1));
      arms.setMatrixAt(k, M);
      M.makeTranslation(x + Math.cos(a) * (rad + 0.12), yy + 0.13, z + Math.sin(a) * (rad + 0.12));
      flames.setMatrixAt(k, M);
      k++;
    }
  }
  zone.add(arms); zone.add(flames);
  zone.glows.push({ x, y: y0 + h * 0.6, z, c: 0xffa040, i: 2.4 });
}

/** A string of bulbs between two points, dull by day, warm at night. */
export function bulbs(zone, ax, az, bx, bz, y = 4.5, n = 30, col = 0xffd870) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 5, 3), zone.light(flat({ color: 0xc8c0b0, cache: false }), 0xc8c0b0, col), n);
  const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    M.makeTranslation(ax + (bx - ax) * t, y - Math.sin(t * Math.PI) * 0.6, az + (bz - az) * t);
    m.setMatrixAt(i, M);
  }
  zone.add(m);
  zone.glows.push({ x: (ax + bx) / 2, y: y - 0.8, z: (az + bz) / 2, c: col, i: 1.0 });
}

/** Street lamp: a pole with a sodium lantern. */
export function streetLamp(zone, x, z, h = 5.5) {
  zone.cyl(0.07, 0.1, h, x, 0, z, 0x5a5a60, { seg: 6, solid: true });
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.08), mat(0x5a5a60));
  arm.position.set(x + 0.45, h, z);
  zone.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.25), zone.light(flat({ color: 0xd0d0c8, cache: false }), 0xd0d0c8, 0xffc060));
  head.position.set(x + 0.9, h - 0.08, z);
  zone.add(head);
  zone.glows.push({ x: x + 0.9, y: h - 0.6, z, c: 0xffb050, i: 1.8 });
}

/** The palkhi: a palanquin with a domed canopy, carried on two poles. Faces +z. */
export function palkhi(zone) {
  const g = new THREE.Group();
  const silver = mat(0xd8d8d0), gold = mat(C.gold, 2), red = mat(C.red, 2);
  for (const sx of [-0.55, 0.55]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 6), mat(0x6a4028));
    pole.rotation.x = Math.PI / 2;
    pole.position.set(sx, 1.62, 0);
    g.add(pole);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 1.3), silver);
  base.position.y = 1.5;
  g.add(base);
  for (const [px, pz] of [[-0.42, -0.55], [0.42, -0.55], [-0.42, 0.55], [0.42, 0.55]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), silver);
    post.position.set(px, 2.05, pz);
    g.add(post);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), silver);
  dome.scale.set(1, 0.8, 1.1);
  dome.position.y = 2.5;
  g.add(dome);
  const kal = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 8), gold);
  kal.position.y = 3.1;
  g.add(kal);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.9), red);
  cloth.position.y = 1.88;
  g.add(cloth);
  const mukhavta = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xe8e8e0));
  mukhavta.position.set(0, 2.05, 0.3);
  g.add(mukhavta);
  for (const m of [mukhavta]) m.scale.set(1, 1.1, 0.6);
  zone.add(g);
  return g;
}
