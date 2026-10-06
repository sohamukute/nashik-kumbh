import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cel, flat } from '../core/toon.js';
import { rngKit } from '../core/util.js';

/* ------------------------------------------------------------------ *
 * Pilgrims, with bodies.
 *
 * Every body part is one InstancedMesh shared by the whole crowd, so a
 * crowd of any size costs a fixed couple of dozen draw calls.  Limbs
 * have two segments (thigh/shin, upper arm/forearm) so knees and elbows
 * bend; heads carry a face (eyes, brows, mouth) and a tilak; clothes
 * are a sari with a contrasting border, a kurta, a dhoti, a monk's robe.
 *
 *   base   = T(x, y, z) . Ry(face) . S(s)        local +z is forward
 *   pelvis = base . T(0, hip, 0) . Rx(lean)
 *   thigh  = pelvis . T(+-0.09, 0, 0) . Rz(splay) . Rx(swing);  shin = thigh . T(0, -0.43, 0) . Rx(knee)
 *   upper  = pelvis . T(+-0.2, 0.47, 0) . Rx(swing) . Rz(out);  fore = upper . T(0, -0.29, 0) . Rx(elbow)
 *
 * Looks are clothing presets, kinds are behaviours (stand, walk, sit,
 * pray, bathe, aarti, carry, drum).  `show(hour, person)` hides a person
 * outside their time window.  Far people update every third frame.
 * Each person's world position is kept (wx, wz, vis) so the walker can
 * bump into them, and walkers stop rather than walk through you.
 * ------------------------------------------------------------------ */

const SKIN = [0x8d5a3b, 0xa56b45, 0x6e4430, 0xb57a52, 0x7b4b33, 0x94603f, 0xc08a60, 0x5e3a28];
const SARI = [0xd8285a, 0x2f8f5a, 0xf2b81e, 0x7a2a8a, 0xe8601a, 0x1f6fb0, 0xc81e2e, 0x0f8f8f, 0xf06aa0, 0x9a6a1e, 0x5a2a6e, 0x2a9a3a, 0x8a1e3a, 0x2a4a9a];
const BORDER = [0xe8b84a, 0xd8a030, 0xc81e2e, 0x1f6f3a, 0xf6f1e6, 0x2a3a8a];
const BLOUSE = [0x2a3a8a, 0xc81e2e, 0x1f6f3a, 0xf2b81e, 0x7a2a5a, 0xe8e0d0, 0x3a1e5a];
const KURTA = [0xf6f1e6, 0xece6d6, 0xf3e7cf, 0xdfe8f0, 0xf0e0c8, 0xe8d8e8, 0xd8e8d0, 0xf6f1e6, 0xc8d8e8, 0xf2c8a0, 0x9ab0c8, 0xb8c8a0];
const HAIR = 0x1a1412;

function geo() {
  const thigh = new THREE.CylinderGeometry(0.078, 0.062, 0.43, 7).translate(0, -0.215, 0);
  const shin = mergeGeometries([
    new THREE.CylinderGeometry(0.06, 0.045, 0.4, 7).translate(0, -0.2, 0),
    new THREE.BoxGeometry(0.085, 0.05, 0.21).translate(0, -0.42, 0.05),
  ]);
  const upper = new THREE.CylinderGeometry(0.05, 0.043, 0.29, 7).translate(0, -0.145, 0);
  const fore = mergeGeometries([
    new THREE.CylinderGeometry(0.042, 0.034, 0.25, 7).translate(0, -0.125, 0),
    new THREE.BoxGeometry(0.055, 0.09, 0.03).translate(0, -0.3, 0),
  ]);
  const torso = mergeGeometries([
    new THREE.CylinderGeometry(0.17, 0.145, 0.42, 9).translate(0, 0.27, 0),
    new THREE.CylinderGeometry(0.145, 0.16, 0.08, 9).translate(0, 0.03, 0),
    new THREE.SphereGeometry(0.17, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.32, 0.85).translate(0, 0.48, 0),
  ]);
  torso.scale(1, 1, 0.74);
  const skirt = new THREE.CylinderGeometry(0.165, 0.25, 1, 11).translate(0, -0.5, 0);
  skirt.scale(1, 1, 0.82);
  const border = new THREE.CylinderGeometry(0.255, 0.258, 0.07, 11).scale(1, 1, 0.82);
  const head = mergeGeometries([
    new THREE.SphereGeometry(0.1, 10, 8).scale(0.95, 1.15, 1),
    new THREE.CylinderGeometry(0.045, 0.05, 0.12, 7).translate(0, -0.14, -0.005),
    new THREE.BoxGeometry(0.026, 0.045, 0.03).translate(0, -0.01, 0.1),
    new THREE.SphereGeometry(0.022, 5, 4).translate(0.092, -0.005, 0), new THREE.SphereGeometry(0.022, 5, 4).translate(-0.092, -0.005, 0),
  ]);
  const face = mergeGeometries([
    new THREE.SphereGeometry(0.013, 5, 4).scale(1.3, 0.8, 0.6).translate(0.034, 0.018, 0.09),
    new THREE.SphereGeometry(0.013, 5, 4).scale(1.3, 0.8, 0.6).translate(-0.034, 0.018, 0.09),
    new THREE.BoxGeometry(0.032, 0.007, 0.01).translate(0.034, 0.042, 0.093),
    new THREE.BoxGeometry(0.032, 0.007, 0.01).translate(-0.034, 0.042, 0.093),
    new THREE.BoxGeometry(0.034, 0.008, 0.01).translate(0, -0.05, 0.088),
  ]);
  const tilak = new THREE.BoxGeometry(0.012, 0.03, 0.01).translate(0, 0.07, 0.097);
  const hats = {
    topi: new THREE.CylinderGeometry(0.02, 0.1, 0.075, 4, 1).rotateY(Math.PI / 4).scale(0.75, 1, 1.25).translate(0, 0.11, -0.01),
    pheta: mergeGeometries([new THREE.CylinderGeometry(0.125, 0.115, 0.12, 12).translate(0, 0.1, -0.01), new THREE.TorusGeometry(0.11, 0.025, 4, 12).rotateX(Math.PI / 2).translate(0, 0.07, -0.01), new THREE.SphereGeometry(0.06, 6, 4).translate(0.06, 0.15, 0.05), new THREE.BoxGeometry(0.06, 0.26, 0.015).translate(0.03, -0.05, -0.12)]),
    bun: mergeGeometries([new THREE.SphereGeometry(0.106, 9, 7).scale(1, 1.1, 1.05).translate(0, 0.022, -0.012), new THREE.SphereGeometry(0.05, 6, 4).translate(0, -0.03, -0.115), new THREE.CylinderGeometry(0.03, 0.018, 0.34, 5).translate(0, -0.22, -0.12)]),
    pallu: new THREE.SphereGeometry(0.128, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.64).scale(1, 1.15, 1.1).translate(0, 0.02, -0.022),
    jata: mergeGeometries([new THREE.SphereGeometry(0.108, 9, 7).scale(1, 1.1, 1).translate(0, 0.015, -0.01), new THREE.SphereGeometry(0.08, 7, 5).scale(1, 1.5, 1).translate(0, 0.18, -0.01), new THREE.CylinderGeometry(0.095, 0.05, 0.45, 7).translate(0, -0.2, -0.09)]),
    cap: mergeGeometries([new THREE.CylinderGeometry(0.108, 0.108, 0.07, 12).translate(0, 0.1, 0), new THREE.BoxGeometry(0.16, 0.012, 0.1).translate(0, 0.07, 0.1)]),
    hair: new THREE.SphereGeometry(0.106, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.46).scale(1, 1.1, 1.05).translate(0, 0.022, -0.012),
    shikha: mergeGeometries([new THREE.SphereGeometry(0.103, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.2).translate(0, 0.02, 0), new THREE.ConeGeometry(0.02, 0.08, 4).translate(0, 0.13, -0.05)]),
  };
  const beard = new THREE.ConeGeometry(0.07, 0.19, 7).rotateX(Math.PI).translate(0, -0.12, 0.055);
  const sash = new THREE.TorusGeometry(0.2, 0.05, 4, 18).rotateX(Math.PI / 2).scale(1, 1.6, 0.7).rotateZ(0.55);
  const garland = new THREE.TorusGeometry(0.16, 0.03, 5, 14).rotateX(Math.PI / 2 - 0.5).scale(1, 1.4, 0.75);
  const pot = mergeGeometries([new THREE.SphereGeometry(0.13, 9, 6).scale(1, 0.85, 1).translate(0, 0.22, 0), new THREE.CylinderGeometry(0.06, 0.08, 0.08, 9).translate(0, 0.35, 0), new THREE.TorusGeometry(0.065, 0.015, 4, 10).rotateX(Math.PI / 2).translate(0, 0.39, 0)]);
  const bag = mergeGeometries([new THREE.BoxGeometry(0.26, 0.3, 0.07), new THREE.BoxGeometry(0.03, 0.5, 0.02).translate(0, 0.38, 0)]);
  const lamp = mergeGeometries([new THREE.ConeGeometry(0.06, 0.16, 6).translate(0, 0.12, 0), new THREE.SphereGeometry(0.09, 6, 4).translate(0, 0.08, 0)]);
  // things people carry: an elder's stick, a puja thali with its diya, a phone, a tour leader's flag
  const stick = new THREE.CylinderGeometry(0.015, 0.018, 1.0, 5).translate(0, -0.45, 0);
  const thali = mergeGeometries([new THREE.CylinderGeometry(0.15, 0.13, 0.025, 14), new THREE.SphereGeometry(0.035, 5, 4).translate(0.05, 0.03, 0), new THREE.SphereGeometry(0.04, 5, 4).translate(-0.05, 0.03, 0.03), new THREE.CylinderGeometry(0.025, 0.02, 0.03, 6).translate(0, 0.025, -0.06)]);
  const tflame = new THREE.ConeGeometry(0.012, 0.045, 5).translate(0, 0.065, -0.06);
  const phone = new THREE.BoxGeometry(0.07, 0.14, 0.012);
  const flagp = mergeGeometries([new THREE.CylinderGeometry(0.012, 0.012, 2.2, 5).translate(0, 0.9, 0), new THREE.BoxGeometry(0.01, 0.35, 0.5).translate(0, 1.85, 0.26)]);
  return { thigh, shin, upper, fore, torso, skirt, border, head, face, tilak, hats, beard, sash, garland, pot, bag, lamp, stick, thali, tflame, phone, flagp };
}
let G = null;

const PAIR = new Set(['thigh', 'shin', 'upper', 'fore']);

export class Crowd {
  constructor(zone, max = 400, seed = 1) {
    G ||= geo();
    this.zone = zone;
    this.max = max;
    this.people = [];
    this.r = rngKit(seed);
    this.frame = 0;
    const mk = (g, n, m, shadow = true) => {
      const mesh = new THREE.InstancedMesh(g, m || cel({ color: 0xffffff, cache: false }), n);
      mesh.castShadow = shadow;
      mesh.frustumCulled = false;
      mesh.count = 0;
      zone.add(mesh);
      return mesh;
    };
    this.m = {};
    for (const k of ['thigh', 'shin', 'upper', 'fore']) this.m[k] = mk(G[k], max * 2);
    for (const k of ['torso', 'skirt', 'head', 'beard', 'sash', 'garland', 'pot', 'bag', 'stick', 'thali', 'phone', 'flagp']) this.m[k] = mk(G[k], max);
    this.m.tflame = mk(G.tflame, max, flat({ color: 0xffb030, cache: false }), false);
    this.m.border = mk(G.border, max, null, false);
    this.m.face = mk(G.face, max, flat({ color: 0xffffff, cache: false }), false);
    this.m.tilak = mk(G.tilak, max, flat({ color: 0xffffff, cache: false }), false);
    this.m.lamp = mk(G.lamp, max, flat({ color: 0xffb030, cache: false }), false);
    for (const k in G.hats) this.m['hat_' + k] = mk(G.hats[k], max);
    this._B = new THREE.Matrix4(); this._P = new THREE.Matrix4(); this._H = new THREE.Matrix4();
    this._L = new THREE.Matrix4(); this._K = new THREE.Matrix4(); this._T = new THREE.Matrix4(); this._R = new THREE.Matrix4();
    this._RH = new THREE.Matrix4();
    this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
    zone.crowds.push(this);
    zone.tick((dt, t) => this.update(dt, t));
  }

  /** Clothing preset -> colours and parts. */
  _dress(look) {
    const r = this.r;
    const skin = r.pick(SKIN);
    if (look === 'pilgrim') look = r.pick(['man', 'man', 'woman', 'woman', 'woman', 'elder', 'child', 'man', 'woman', 'woman', 'elder']);
    const d = {
      skin, look, arm: skin, fore: skin, legs: 0xf2ece0, torso: r.pick(KURTA), skirt: null, skirtLen: 0, border: null,
      hat: null, hatC: 0, beard: null, sash: null, garland: null, pot: false, bag: null, tilak: null,
      s: r.range(0.94, 1.06), w: r.range(0.92, 1.12), lean: 0,
    };
    if (look === 'child') {
      const girl = r.chance(0.5);
      Object.assign(d, girl ? this._dress('woman') : this._dress('man'));
      d.s = r.range(0.55, 0.72); d.w = 0.95; d.hat = girl ? 'bun' : 'hair'; d.hatC = HAIR; d.pot = false; d.bag = null; d.look = 'child';
      return d;
    }
    switch (look) {
      case 'woman': {
        const sari = r.pick(SARI);
        Object.assign(d, { torso: r.pick(BLOUSE), skirt: sari, skirtLen: 0.84, border: r.pick(BORDER), legs: sari, sash: sari, hat: r.chance(0.42) ? 'pallu' : 'bun', s: r.range(0.88, 0.99), w: r.range(0.92, 1.15), tilak: 0xc8102e });
        d.fore = skin; d.arm = skin;
        d.hatC = d.hat === 'pallu' ? sari : HAIR;
        d.pot = d.hat === 'bun' && r.chance(0.12);
        if (r.chance(0.2)) d.bag = r.pick([0xc8a060, 0x9a3a2a, 0x3a6a5a]);
        if (r.chance(0.15)) d.garland = 0xf6b928;
        break;
      }
      case 'elder':
        Object.assign(d, { torso: 0xf6f1e6, legs: 0xf6f1e6, skirt: 0xf6f1e6, skirtLen: 0.4, hat: r.chance(0.7) ? 'topi' : 'pheta', beard: r.chance(0.4) ? 0xd8d4cc : null, lean: 0.14, tilak: r.pick([0xf08a24, 0xc8102e, null]) });
        d.hatC = d.hat === 'topi' ? 0xfafafa : r.pick([0xf6f1e6, 0xf08a24, 0xd8285a]);
        d.arm = d.fore = d.torso;
        if (r.chance(0.3)) d.bag = 0xc8a060;
        break;
      case 'sadhu':
        Object.assign(d, { torso: r.chance(0.5) ? skin : r.pick([0xf08a24, 0xe8742a]), legs: 0xf08a24, skirt: r.pick([0xf08a24, 0xd8601a, 0xe8742a]), skirtLen: 0.66, hat: 'jata', hatC: r.pick([0x2a1e18, 0x3a2a20, 0x6a5a4a]), beard: r.pick([0x2a1e18, 0x6a5a4a, 0xbab0a0]), sash: r.pick([0xf6b928, 0xd8601a, 0xc83a2c]), garland: r.chance(0.5) ? 0x6a3a1a : null, tilak: 0xf6f1e6 });
        break;
      case 'naga': {
        const ash = r.pick([0xc9c4bc, 0xbdb7ae, 0xd3cec6]);
        Object.assign(d, { skin: ash, arm: ash, fore: ash, torso: ash, legs: ash, skirt: 0xe8742a, skirtLen: 0.12, hat: 'jata', hatC: 0x6a5e52, beard: 0x6a5e52, garland: 0xf6b928, tilak: 0xc8102e });
        break;
      }
      case 'priest':
        Object.assign(d, { torso: skin, legs: 0xf8f4ea, skirt: 0xf8f4ea, skirtLen: 0.66, border: 0xc81e2e, sash: 0xf8f4ea, hat: 'shikha', hatC: HAIR, tilak: 0xf08a24 });
        break;
      case 'monk':
        Object.assign(d, { torso: 0x8a2a2a, legs: 0x8a2a2a, skirt: 0x8a2a2a, skirtLen: 0.82, sash: 0xc87a2a, hat: null, s: r.range(0.92, 1.0) });
        break;
      case 'police':
        Object.assign(d, { torso: 0xb8a070, arm: 0xb8a070, fore: 0xb8a070, legs: 0xa89060, hat: 'cap', hatC: 0x2a3a6a });
        break;
      case 'white':
        Object.assign(d, { torso: 0xf6f1e6, arm: 0xf6f1e6, fore: 0xf6f1e6, legs: 0xf6f1e6, skirt: 0xf6f1e6, skirtLen: 0.42, hat: r.chance(0.6) ? 'topi' : 'pheta', tilak: 0xf08a24 });
        d.hatC = d.hat === 'topi' ? 0xfafafa : r.chance(0.5) ? 0xf08a24 : 0xf6f1e6;
        break;
      default: // man
        d.arm = d.fore = d.torso;
        d.skirt = d.torso; d.skirtLen = r.chance(0.7) ? 0.4 : 0;
        d.legs = r.pick([0xf2ece0, 0xf2ece0, 0x3a3a48, 0x5a4a3a, 0xd8d0c0, 0x2a3a5a]);
        d.hat = r.pick(['topi', 'topi', 'pheta', 'hair', 'hair', 'hair']);
        d.hatC = d.hat === 'topi' ? 0xfafafa : d.hat === 'pheta' ? r.pick([0xf08a24, 0xf6f1e6, 0xd8285a, 0xf2b81e]) : HAIR;
        if (r.chance(0.2)) d.sash = r.pick([0xf08a24, 0xd8601a, 0xf6f1e6]);
        if (r.chance(0.15)) d.beard = HAIR;
        if (r.chance(0.3)) d.tilak = r.pick([0xc8102e, 0xf08a24]);
        if (r.chance(0.25)) d.bag = r.pick([0xc8a060, 0x6a4a3a, 0x3a5a8a]);
    }
    if (d.prop === undefined) {
      d.prop = d.look === 'elder' && r.chance(0.35) ? 'stick'
        : d.look === 'woman' && !d.pot && r.chance(0.2) ? 'thali'
          : (d.look === 'man' || d.look === 'woman') && r.chance(0.12) ? 'phone' : null;
    }
    return d;
  }

  /**
   * Where can a person stand at (x, z)?  On the ground, or on top of a real platform
   * (a plinth, a terrace: big and under 3.2 m); never inside a wall, a pillar or a prop.
   * Returns the height, or null if the spot is inside something.
   */
  fit(x, z, y = 0) {
    const zone = this.zone;
    const base = zone.base(x, z);
    let top = Math.max(base, y);
    for (const s of zone.solids) {
      if (s.bottom !== undefined || x < s.x0 - 0.2 || x > s.x1 + 0.2 || z < s.z0 - 0.2 || z > s.z1 + 0.2) continue;
      if (s.when && !s.when(12)) continue;
      if (s.top <= top + 0.45) { if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) top = Math.max(top, s.top); continue; }
      const area = (s.x1 - s.x0) * (s.z1 - s.z0);
      const inside = x > s.x0 + 0.3 && x < s.x1 - 0.3 && z > s.z0 + 0.3 && z < s.z1 - 0.3;
      if (area > 20 && s.top - base < 3.4 && inside) top = Math.max(top, s.top);
      else return null;
    }
    return top;
  }

  add({ x, z, y = 0, kind = 'stand', look = 'pilgrim', path = null, speed = 1.1, face = null, s = null, show, follow = null, ox = 0, oz = 0, solid = true, prop, autoY = true }) {
    if (show === undefined) show = this.zone.defaultShow ?? null;
    const i = this.people.length;
    if (i >= this.max) return null;
    // nobody stands inside a plinth or a wall: lift them onto it, or don't place them
    if (autoY && !path && !follow && y >= 0 && this.zone.solids) {
      const fy = this.fit(x, z, y);
      if (fy === null) return null;
      y = fy;
    }
    const r = this.r;
    const d = this._dress(look);
    if (prop !== undefined) d.prop = prop;
    if (kind === 'bathe' || kind === 'aarti' || kind === 'carry' || kind === 'drum' || kind === 'sit') d.prop = d.prop === 'flag' ? 'flag' : null;
    const p = { x, z, y, kind, path, show, follow, ox, oz, solid, thr: r.next(), speed: speed * r.range(0.8, 1.2), t: r.range(0, 1), ph: r.range(0, 10), face: face ?? r.range(0, Math.PI * 2), s: s ?? d.s, d, wx: x, wz: z, vis: true, zeroed: false };
    this.people.push(p);
    const c = (k, idx, hex) => this.m[k].setColorAt(idx, this._c.setHex(hex ?? 0));
    for (const j of [0, 1]) { c('thigh', i * 2 + j, d.legs); c('shin', i * 2 + j, d.look === 'naga' || (d.skirtLen > 0.6 && d.look !== 'woman' && d.look !== 'monk') ? d.skin : d.legs); c('upper', i * 2 + j, d.arm); c('fore', i * 2 + j, d.fore); }
    c('torso', i, d.torso); c('skirt', i, d.skirt ?? d.legs); c('border', i, d.border ?? d.skirt ?? 0);
    c('head', i, d.skin); c('face', i, 0x1a100c); c('tilak', i, d.tilak ?? 0xc8102e); c('beard', i, d.beard); c('sash', i, d.sash);
    c('garland', i, d.garland); c('pot', i, 0xc89038); c('bag', i, d.bag); c('lamp', i, 0xffb030);
    c('stick', i, 0x6a4a2a); c('thali', i, 0xd8a840); c('phone', i, 0x1a1a22); c('flagp', i, r.pick([0xf08a24, 0xd8601a, 0xf6b928, 0xc81e2e])); c('tflame', i, 0xffb030);
    for (const k in G.hats) c('hat_' + k, i, d.hatC || HAIR);
    for (const k in this.m) {
      const mesh = this.m[k];
      mesh.count = PAIR.has(k) ? (i + 1) * 2 : i + 1;
      mesh.instanceColor.needsUpdate = true;
    }
    this.place(i, 0);
    return p;
  }

  scatter(n, x0, x1, z0, z1, opts = {}) {
    const r = this.r, focus = this.zone.focus;
    const idle = (opts.kind ?? 'stand') === 'stand' && opts.face === undefined;
    let placed = 0, tries = 0;
    while (placed < n && tries < n * 6) {
      tries++;
      const cx = r.range(x0, x1), cz = r.range(z0, z1);
      if (idle && r.chance(0.55)) {
        // a knot of two to four people talking, facing the middle of the knot
        const m = Math.min(n - placed, r.int(2, 4));
        for (let j = 0; j < m; j++) {
          const a = (j / m) * Math.PI * 2 + r.range(-0.3, 0.3), rad = r.range(0.45, 0.7);
          const px = cx + Math.cos(a) * rad, pz = cz + Math.sin(a) * rad;
          if (this.add({ ...opts, x: px, z: pz, face: Math.atan2(cx - px, cz - pz), kind: j === 0 || r.chance(0.4) ? 'talk' : 'stand' })) placed++;
        }
      } else {
        const face = opts.face ?? (focus && r.chance(0.7) ? Math.atan2(focus[0] - cx, focus[1] - cz) + r.range(-0.4, 0.4) : undefined);
        if (this.add({ ...opts, x: cx, z: cz, face })) placed++;
      }
    }
  }

  stream(n, path, opts = {}) {
    const r = this.r;
    let k = 0, t = r.next();
    while (k < n) {
      const size = Math.min(n - k, r.pick([1, 1, 2, 2, 3, 4, 5, 6]));
      const off = r.range(-0.9, 0.9), speed = (opts.speed ?? 1.1) * r.range(0.85, 1.15);
      const pilgrims = (opts.look ?? 'pilgrim') === 'pilgrim';
      for (let j = 0; j < size; j++) {
        const lead = pilgrims && size >= 5 && j === 0 && r.chance(0.5);   // a tour party follows a flag
        const kid = pilgrims && j > 0 && r.chance(0.18);
        const p = this.add({ x: path[0][0], z: path[0][1], kind: 'walk', path, ...opts, speed, look: kid ? 'child' : opts.look, prop: lead ? 'flag' : opts.prop });
        if (p) { p.t = t + j * (0.9 / (path.len || 60)) * r.range(0.6, 1.4); p.off = off + (j % 2 ? 0.45 : -0.45) * (j > 0 ? 1 : 0); p.speed = speed; }
        k++;
      }
      t += (1 / n) * size * r.range(0.6, 1.6);
    }
  }

  /** Position on a polyline at fraction u (looping unless open). */
  static along(path, u) {
    if (!path.len) {
      path.seg = []; path.len = 0;
      const n = path.open ? path.length - 1 : path.length;
      for (let k = 0; k < n; k++) {
        const a = path[k], b = path[(k + 1) % path.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        path.seg.push(l); path.len += l;
      }
    }
    let d = (path.open ? Math.min(Math.max(u, 0), 0.9999) : ((u % 1) + 1) % 1) * path.len;
    let k = 0;
    while (d > path.seg[k] && k < path.seg.length - 1) { d -= path.seg[k]; k++; }
    const a = path[k], b = path[(k + 1) % path.length];
    const l = path.seg[k] || 1;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    return { x: a[0] + dx * (d / l), z: a[1] + dz * (d / l), dx: dx / l, dz: dz / l };
  }

  _hide(i) {
    for (const k in this.m) {
      if (PAIR.has(k)) { this.m[k].setMatrixAt(i * 2, this._zero); this.m[k].setMatrixAt(i * 2 + 1, this._zero); }
      else this.m[k].setMatrixAt(i, this._zero);
    }
  }

  place(i, t) {
    const p = this.people[i], d = p.d, M = this.m;
    if (p.show && !p.show(this.zone.hour, p)) {
      p.vis = false;
      if (!p.zeroed) { this._hide(i); p.zeroed = true; }
      return;
    }
    p.vis = true; p.zeroed = false;
    let x = p.x, z = p.z, y = p.y, face = p.face;
    let hip = 0.85, lean = d.lean, sway = 0, splay = 0, skirtK = 1, lamp = false;
    let tL = 0, tR = 0, kL = 0.04, kR = 0.04;
    let uL = 0.03, uR = 0.03, oL = 0.07, oR = 0.07, eL = -0.15, eR = -0.15;
    let look = 0, nod = 0;
    const w = p.wPhase ?? t * 6.2 * p.speed + p.ph;   // the player's own body is driven by their step count
    let striding = p.kind === 'walk';
    if (p.follow) {
      const f = p.follow, q = Crowd.along(f.path, f.u);
      x = q.x - q.dz * p.ox + q.dx * p.oz;
      z = q.z + q.dx * p.ox + q.dz * p.oz;
      face = Math.atan2(q.dx, q.dz) + (f.dir < 0 ? Math.PI : 0);
      p.ly = this.zone.heightAt(x, z, p.ly ?? p.y);
      y = p.ly;
      striding = !!f.moving;
    } else if (p.kind === 'walk' && p.path) {
      const q = Crowd.along(p.path, p.t);
      const off = (p.off || 0) * (p.path.spread ?? 1.2);
      x = q.x - q.dz * off; z = q.z + q.dx * off;
      face = Math.atan2(q.dx, q.dz);
      p.ly = this.zone.heightAt(x, z, p.ly ?? p.y);
      y = p.ly;
      if (p.blocked) striding = false;
    }
    const stride = () => {
      tL = Math.sin(w) * 0.42; tR = -tL;
      kL = 0.1 + Math.max(0, -Math.cos(w)) * 0.65; kR = 0.1 + Math.max(0, Math.cos(w)) * 0.65;
      uL = -tL * 0.65; uR = -tR * 0.65; eL = -0.25 - Math.max(0, -uL) * 0.5; eR = -0.25 - Math.max(0, -uR) * 0.5;
      y += Math.abs(Math.cos(w)) * 0.022;
      lean += 0.04;
    };
    switch (p.kind) {
      case 'walk':
        if (striding) stride();
        else look = Math.sin(t * 0.4 + p.ph) * 0.5;
        break;
      case 'sit':
        hip = 0.15; tL = tR = -1.5; splay = 0.62; kL = kR = 2.5; skirtK = 0.3; lean = 0.1;
        uL = uR = -0.35; oL = oR = 0.05; eL = eR = -0.9;
        sway = Math.sin(t * 0.7 + p.ph) * 0.02; look = Math.sin(t * 0.25 + p.ph) * 0.35;
        break;
      case 'pray':
        uL = uR = -0.3; oL = oR = -0.22; eL = eR = -1.75; nod = 0.18;
        sway = Math.sin(t * 0.8 + p.ph) * 0.02;
        break;
      case 'bathe': {
        const c = (t * 0.32 + p.ph) % 1;
        const dip = c < 0.14 ? Math.sin((c / 0.14) * Math.PI) : 0;
        y -= dip * 0.95;
        if (dip > 0.1) { uL = uR = -2.6; oL = oR = -0.1; eL = eR = -0.3; }
        else if (c > 0.5 && c < 0.75) { uL = uR = -1.1; oL = oR = -0.15; eL = eR = -0.5; nod = -0.3; }
        else { uL = uR = -0.3; oL = oR = -0.22; eL = eR = -1.75; nod = 0.15; }
        skirtK = 0.6;
        break;
      }
      case 'aarti': {
        const a = t * 1.6 + p.ph * 0.1;
        uR = -1.25 + Math.sin(a) * 0.5; oR = 0.15 + Math.cos(a) * 0.35; eR = -0.6;
        uL = -0.5 + Math.sin(t * 14) * 0.05; oL = 0.1; eL = -1.1;
        lamp = true; nod = -0.12;
        break;
      }
      case 'carry':
        uL = uR = -2.7; oL = oR = 0.1; eL = eR = -0.7;
        if (striding) { tL = Math.sin(w) * 0.32; tR = -tL; kL = 0.1 + Math.max(0, -Math.cos(w)) * 0.5; kR = 0.1 + Math.max(0, Math.cos(w)) * 0.5; }
        break;
      case 'drum':
        uL = -0.35; uR = -0.35; oL = oR = 0.2;
        eL = -1.3 + Math.max(0, Math.sin(t * 9 + p.ph)) * 0.7; eR = -1.3 + Math.max(0, -Math.sin(t * 9 + p.ph)) * 0.7;
        y += Math.abs(Math.sin(t * 4.5 + p.ph)) * 0.035;
        if (striding) { tL = Math.sin(w) * 0.3; tR = -tL; kL = 0.1 + Math.max(0, -Math.cos(w)) * 0.5; kR = 0.1 + Math.max(0, Math.cos(w)) * 0.5; }
        break;
      case 'talk':
        // talking: the hand moves with the words, the head nods
        sway = Math.sin(t * 0.9 + p.ph) * 0.02;
        uR = -0.45 + Math.sin(t * 2.1 + p.ph) * 0.25; oR = 0.15; eR = -1.2 + Math.sin(t * 3.3 + p.ph) * 0.35;
        nod = Math.sin(t * 2.6 + p.ph) * 0.07;
        look = Math.sin(t * 0.5 + p.ph) * 0.25;
        break;
      default:
        sway = Math.sin(t * 0.9 + p.ph) * 0.025;
        kL = 0.04 + Math.max(0, Math.sin(t * 0.3 + p.ph)) * 0.12;
        look = Math.sin(t * 0.35 + p.ph) * 0.6;
        if (p.ph % 3 < 1) { uL = -0.25; oL = -0.1; eL = -1.3; }
    }
    // what they carry shapes how they hold their arms
    if (d.prop === 'stick') { uR = -0.25 + (striding ? Math.sin(w) * 0.15 : 0); oR = 0.12; eR = -0.35; lean += 0.08; }
    else if (d.prop === 'thali') { uL = uR = -0.3; oL = oR = -0.18; eL = eR = -1.25; }
    else if (d.prop === 'phone') {
      if (p.kind === 'stand' && p.ph % 2 < 1) { uR = -1.75; oR = 0.35; eR = -0.6; look = 0.5; nod = -0.1; }   // a selfie with the temple behind
      else { uR = -0.3; oR = -0.05; eR = -1.55; nod = 0.38; look = 0; }                                    // head down over the screen
    } else if (d.prop === 'flag') { uR = -2.3; oR = 0.1; eR = -0.4; }
    // when you come close, people notice you
    const v = this.zone.viewer;
    if (v && !p.headless && p.kind !== 'aarti' && p.kind !== 'bathe' && p.kind !== 'carry') {
      const dx = v.x - x, dz = v.z - z, dd = dx * dx + dz * dz;
      if (dd < 12) {
        let rel = Math.atan2(dx, dz) - face;
        rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        if (Math.abs(rel) < 2) look = Math.max(-1.0, Math.min(1.0, rel)) * (1 - dd / 14) + look * (dd / 14);
      }
    }
    if (d.pot && (p.kind === 'walk' || p.kind === 'stand')) { uR = -2.9; oR = 0.15; eR = -0.6; }

    const B = this._B, P = this._P, H = this._H, L = this._L, K = this._K, T = this._T, R = this._R;
    this._q.setFromAxisAngle(this._v.set(0, 1, 0), face);
    B.compose(this._v.set(x, y, z), this._q, this._s.set(p.s * d.w, p.s, p.s * d.w));
    P.copy(B).multiply(T.makeTranslation(0, hip, 0)).multiply(R.makeRotationX(lean + sway)).multiply(T.makeRotationZ(sway * 0.5));
    p.wx = x; p.wz = z;

    for (const [j, side, sw, kn] of [[0, -1, tL, kL], [1, 1, tR, kR]]) {
      L.copy(P).multiply(T.makeTranslation(side * 0.09, 0, 0)).multiply(R.makeRotationZ(-side * splay)).multiply(T.makeRotationX(sw));
      M.thigh.setMatrixAt(i * 2 + j, L);
      K.copy(L).multiply(T.makeTranslation(0, -0.43, 0)).multiply(R.makeRotationX(kn));
      M.shin.setMatrixAt(i * 2 + j, K);
    }
    const len = d.skirt != null ? d.skirtLen * skirtK : 0;
    if (len > 0.01) {
      const sit = p.kind === 'sit';
      L.copy(P).multiply(T.makeTranslation(0, 0.06, 0)).multiply(R.makeScale(sit ? 1.5 : 1, len, sit ? 1.3 : 1));
      M.skirt.setMatrixAt(i, L);
      if (d.border != null && len > 0.3) { L.multiply(T.makeTranslation(0, -1 + 0.035 / len, 0)).multiply(R.makeScale(1, 1 / len, 1)); M.border.setMatrixAt(i, L); }
      else M.border.setMatrixAt(i, this._zero);
    } else { M.skirt.setMatrixAt(i, this._zero); M.border.setMatrixAt(i, this._zero); }
    M.torso.setMatrixAt(i, P);
    for (const [j, side, sw, out, el] of [[0, -1, uL, oL, eL], [1, 1, uR, oR, eR]]) {
      L.copy(P).multiply(T.makeTranslation(side * 0.2, 0.47, 0)).multiply(R.makeRotationX(sw)).multiply(T.makeRotationZ(side * out));
      M.upper.setMatrixAt(i * 2 + j, L);
      K.copy(L).multiply(T.makeTranslation(0, -0.29, 0)).multiply(R.makeRotationX(el));
      M.fore.setMatrixAt(i * 2 + j, K);
      if (j === 1) {
        this._RH.copy(K).multiply(T.makeTranslation(0, -0.31, 0));
        if (lamp) { H.copy(K).multiply(T.makeTranslation(0, -0.33, 0)).multiply(R.makeRotationX(-(sw + el))); M.lamp.setMatrixAt(i, H); }
        else M.lamp.setMatrixAt(i, this._zero);
      }
    }
    H.copy(P).multiply(T.makeTranslation(0, 0.68, 0.01)).multiply(R.makeRotationY(look)).multiply(T.makeRotationX(nod));
    if (p.headless) H.copy(this._zero);   // your own head is where the camera is
    M.head.setMatrixAt(i, H); M.face.setMatrixAt(i, H);
    M.tilak.setMatrixAt(i, d.tilak != null ? H : this._zero);
    for (const k in G.hats) M['hat_' + k].setMatrixAt(i, k === d.hat ? H : this._zero);
    M.beard.setMatrixAt(i, d.beard != null ? H : this._zero);
    if (d.pot) { L.copy(H).multiply(T.makeTranslation(0, -0.02, 0)); M.pot.setMatrixAt(i, L); } else M.pot.setMatrixAt(i, this._zero);
    L.copy(P).multiply(T.makeTranslation(0, 0.3, 0));
    M.sash.setMatrixAt(i, d.sash != null ? L : this._zero);
    L.copy(P).multiply(T.makeTranslation(0, 0.5, 0.02));
    M.garland.setMatrixAt(i, d.garland != null ? L : this._zero);
    if (d.bag != null) { L.copy(P).multiply(T.makeTranslation(0.2, 0.05, -0.05)).multiply(R.makeRotationZ(-0.15)); M.bag.setMatrixAt(i, L); }
    else M.bag.setMatrixAt(i, this._zero);
    // props: held in the right hand, or carried at the chest
    const z0 = this._zero, RH = this._RH;
    if (d.prop === 'stick') { L.copy(B).multiply(T.makeTranslation(0.32, 1.0, 0.28)).multiply(R.makeRotationX(0.12)); M.stick.setMatrixAt(i, L); } else M.stick.setMatrixAt(i, z0);
    if (d.prop === 'thali') { L.copy(P).multiply(T.makeTranslation(0, 0.3, 0.36)); M.thali.setMatrixAt(i, L); M.tflame.setMatrixAt(i, L); } else { M.thali.setMatrixAt(i, z0); M.tflame.setMatrixAt(i, z0); }
    if (d.prop === 'phone') { L.copy(RH).multiply(T.makeTranslation(0, -0.04, 0.03)); M.phone.setMatrixAt(i, L); } else M.phone.setMatrixAt(i, z0);
    if (d.prop === 'flag') { L.copy(B).multiply(T.makeTranslation(0.3, 0.5, 0.15)); M.flagp.setMatrixAt(i, L); } else M.flagp.setMatrixAt(i, z0);
  }

  update(dt, t) {
    this.frame++;
    const v = this.zone.viewer;
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      if (p.kind === 'walk' && p.path && !p.follow) {
        p.blocked = !!v && p.vis && (p.wx - v.x) ** 2 + (p.wz - v.z) ** 2 < 0.8;
        if (!p.blocked) p.t += (dt * p.speed) / (p.path.len || 50);
      }
      if (v && p.vis && !p.follow && (i + this.frame) % 3 && (p.wx - v.x) ** 2 + (p.wz - v.z) ** 2 > 1600) continue;
      this.place(i, t);
    }
    for (const k in this.m) this.m[k].instanceMatrix.needsUpdate = true;
  }
}
