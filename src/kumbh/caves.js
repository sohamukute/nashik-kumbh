import * as THREE from 'three';
import { cel, flat } from '../core/toon.js';
import { rngKit } from '../core/util.js';
import { C, mat, sign, signTex, tree } from './kit.js';
import { buddha, stupa } from './deities.js';
import { Crowd } from './crowd.js';

/* ------------------------------------------------------------------ *
 * Pandavleni: the Trirashmi caves (Nasik Caves), rebuilt from the
 * descriptions in Fergusson & Burgess as quoted in the Wikipedia article
 * on the Nasik Caves.  What is modelled, and to what source:
 *
 *  - a row of caves cut into a basalt scarp about 22 m up the hill, all
 *    facing east (+z here), reached by a zigzag stair from the foot;
 *  - Cave 3, Gautamiputra vihara (c. 150 CE): hall 41 x 46 ft with a bench
 *    round three sides, 18 cells (7 right, 6 back, 5 left), a veranda of six
 *    octagonal columns without bases standing on a bench, behind a carved
 *    screen held up by three dwarfs on each side of the steps; bell capitals
 *    of five thin members carrying four animals each (bulls, elephants,
 *    horses, sphinxes); a Sanchi-style door with six panels a side, the Bodhi
 *    tree, stupa and wheel over it and a dvarapala each side holding flowers;
 *  - Cave 10, Nahapana vihara (c. 120 CE): the same plan with finer, taller
 *    capitals like Karla's, 16 cells, Ushavadata's inscription over the door;
 *  - Cave 18, the chaitya: hall 38'10" x 21'7", nave 25'4" x 10' and 23'3"
 *    high, five octagonal pillars with Karla-pattern pot bases each side, five
 *    without bases round the stupa, a stupa drum 5.5 ft across and 6'3" high
 *    with a small dome and heavy capital, a great horseshoe window over a
 *    carved doorway, pilasters with animal capitals either side;
 *  - Cave 20, a large vihara with a big seated Buddha and attendants in its
 *    shrine; the rest are small viharas and cells, with rock-cut cisterns.
 * ------------------------------------------------------------------ */

const ROCK = 0x8f7458, ROCKD = 0x7a6248, ROCKL = 0xa3876a, INSIDE = 0x5e4a38;
const T = 22;          // the terrace and cave floors
const FACE = -22;      // the scarp face
const TOP = 38;        // top of the scarp

const sm = (t) => t * t * (3 - 2 * t);

function add(zone, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(geo, typeof color === 'object' ? color : mat(color));
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz);
  o.castShadow = o.receiveShadow = true;
  zone.add(o);
  return o;
}

/** A carved standing figure in the rock: dvarapala, attendant, worshipper. */
function figure(zone, x, y, z, h = 1.8, ry = 0, color = ROCKL, flowers = false) {
  const s = h / 1.8;
  add(zone, new THREE.CylinderGeometry(0.17 * s, 0.24 * s, 0.9 * s, 8), color, x, y + 0.45 * s, z, 0, ry);
  add(zone, new THREE.CylinderGeometry(0.2 * s, 0.16 * s, 0.55 * s, 8), color, x, y + 1.17 * s, z, 0, ry);
  add(zone, new THREE.SphereGeometry(0.13 * s, 8, 6), color, x, y + 1.56 * s, z);
  add(zone, new THREE.CylinderGeometry(0.1 * s, 0.14 * s, 0.22 * s, 8), color, x, y + 1.75 * s, z);   // the turban of the period
  for (const sx of [-1, 1]) add(zone, new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.55 * s, 6), color, x + Math.cos(ry) * sx * 0.25 * s, y + 1.05 * s, z - Math.sin(ry) * sx * 0.25 * s, 0, 0, sx * 0.15);
  if (flowers) add(zone, new THREE.SphereGeometry(0.1 * s, 6, 5), color, x + Math.cos(ry) * 0.3 * s, y + 1.45 * s, z + 0.12 * s);
}

/** A crouching dwarf (gana) holding up the screen. */
function dwarf(zone, x, y, z) {
  add(zone, new THREE.SphereGeometry(0.2, 8, 6), ROCKL, x, y + 0.22, z, 0, 0, 0, 1, 1.1, 0.9);
  add(zone, new THREE.SphereGeometry(0.11, 7, 5), ROCKL, x, y + 0.5, z + 0.03);
  for (const sx of [-1, 1]) add(zone, new THREE.CylinderGeometry(0.04, 0.04, 0.3, 5), ROCKL, x + sx * 0.18, y + 0.62, z, 0, 0, sx * 0.4);
}

/** A small quadruped for the capitals: bull, elephant, horse or sphinx, with a rider. */
function beast(zone, x, y, z, kind, ry) {
  const g = new THREE.Group();
  const c = mat(ROCKL);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.42), c); body.position.y = 0.2; g.add(body);
  const head = new THREE.Mesh(kind === 'elephant' ? new THREE.SphereGeometry(0.1, 6, 5) : new THREE.BoxGeometry(0.1, 0.12, 0.14), c);
  head.position.set(0, kind === 'sphinx' ? 0.38 : 0.3, 0.24); g.add(head);
  if (kind === 'elephant') { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.22, 5), c); t.position.set(0, 0.18, 0.31); g.add(t); }
  for (const [lx, lz] of [[-0.06, 0.15], [0.06, 0.15], [-0.06, -0.15], [0.06, -0.15]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), c); l.position.set(lx, 0.07, lz); g.add(l); }
  const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.2, 6), c); rider.position.set(0, 0.38, -0.02); g.add(rider);
  const rh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), c); rh.position.set(0, 0.51, -0.02); g.add(rh);
  g.position.set(x, y, z); g.rotation.y = ry;
  zone.add(g);
}

/** An octagonal Satavahana column: pot base (or none), shaft, bell capital, five slabs, four animals. */
function column(zone, x, y, z, h, { base = true, fine = false } = {}) {
  const c = mat(ROCKL);
  let y0 = y;
  if (base) {
    add(zone, new THREE.BoxGeometry(0.62, 0.25, 0.62), ROCKL, x, y + 0.125, z);
    add(zone, new THREE.SphereGeometry(0.33, 10, 7), c, x, y + 0.48, z, 0, 0, 0, 1, 0.75, 1);   // the pot (purna-ghata)
    y0 = y + 0.72;
  }
  const capH = fine ? 1.0 : 0.75;
  const shaft = h - (y0 - y) - capH;
  add(zone, new THREE.CylinderGeometry(0.24, 0.26, shaft, 8), c, x, y0 + shaft / 2, z);
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.24 + 0.16 * Math.pow(t, fine ? 2.2 : 1.4), t * capH * 0.45)); }
  add(zone, new THREE.LatheGeometry(pts, 12), cel({ color: ROCKL, side: THREE.DoubleSide }), x, y0 + shaft, z);   // the bell
  let yy = y0 + shaft + capH * 0.45;
  for (let k = 0; k < 5; k++) { add(zone, new THREE.BoxGeometry(0.62 + k * 0.08, 0.05, 0.62 + k * 0.08), ROCKL, x, yy + 0.025, z); yy += 0.06; }
  const kinds = ['bull', 'elephant', 'horse', 'sphinx'];
  for (let k = 0; k < 4; k++) {
    const sx = k % 2 ? 1 : -1, sz = k < 2 ? 1 : -1;
    beast(zone, x + sx * 0.22, yy - 0.02, z + sz * 0.2, kinds[(k + Math.round(x)) % 4], sz > 0 ? 0 : Math.PI);
  }
  zone.solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3, y + h);
}

/** Brahmi text on a dressed panel: the opening of an inscription. */
function inscription(zone, x, y, z, w, h, text, ry = 0) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * h / w);
  const g = c.getContext('2d');
  g.fillStyle = '#a3876a'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#4a3828';
  g.font = `${Math.round(c.height / 4.2)}px "Noto Sans Brahmi", serif`;
  g.textBaseline = 'middle';
  const lines = text.split('\n');
  lines.forEach((t, i) => g.fillText(t, 30, (c.height / (lines.length + 1)) * (i + 1), c.width - 60));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat({ map: tex, cache: false }));
  m.position.set(x, y, z); m.rotation.y = ry;
  zone.add(m);
}

/** A dark cell doorway on a wall, with its plain frame. */
function cellDoor(zone, x, y, z, ry) {
  const d = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), flat({ color: 0x1e1610 }));
  d.position.set(x, y + 0.9, z); d.rotation.y = ry;
  zone.add(d);
  const f = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.04), mat(ROCKD));
  f.position.set(x - Math.sin(ry) * 0.01, y + 1.0, z - Math.cos(ry) * 0.01); f.rotation.y = ry;
  zone.add(f);
}

/* ------------------------------------------------------------------ */

export function buildPandavleni(z) {
  z.spawn = { x: 6, z: 34, yaw: 0 };
  z.bounds = { x0: -72, x1: 64, z0: -45, z1: 46 };
  // the hill: a rising slope to the cave terrace, falling off at the ends
  const rise = (zz) => (zz >= 18 ? 0 : zz >= -16 ? T * sm((18 - zz) / 34) : T);
  const fall = (x) => (x > 62 ? Math.max(0, 1 - (x - 62) / 20) : x < -70 ? Math.max(0, 1 - (-70 - x) / 20) : 1);
  z.base = (x, zz) => rise(zz) * fall(x);

  // terrain mesh, toned: scrub on the slope, the dressed terrace
  const geo = new THREE.PlaneGeometry(240, 120, 120, 60);
  geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), zz = P.getZ(i) - 4; P.setZ(i, zz); P.setY(i, (zz < FACE ? T : z.base(x, zz)) - 0.03); }
  geo.computeVertexNormals();
  add(z, geo, mat(0xa89a6a, 3), 0, 0, 0).receiveShadow = true;
  const terrace = add(z, new THREE.BoxGeometry(134, 0.3, 6.4), ROCKL, -4, T - 0.27, FACE + 3.1);
  terrace.receiveShadow = true;

  // the scarp: rock columns between caves, roofs over them, a back mass, the hill above
  const caves = [
    { no: 1, x: 56, w: 3, d: 4, h: 2.6 }, { no: 2, x: 50, w: 5, d: 6, h: 3.0, kind: 'v' },
    { no: 3, x: 37, w: 12.5, d: 14, h: 4.2, kind: 'v3' },
    { no: 4, x: 27, w: 3, d: 4, h: 2.6 }, { no: 5, x: 22.5, w: 3, d: 4, h: 2.6 }, { no: 6, x: 18, w: 3, d: 4, h: 2.6 },
    { no: 7, x: 13.5, w: 3, d: 5, h: 2.8 }, { no: 8, x: 8, w: 5, d: 6, h: 3.0, kind: 'v' },
    { no: 9, x: 2.5, w: 3, d: 4, h: 2.6 },
    { no: 10, x: -8, w: 12.5, d: 14, h: 4.2, kind: 'v10' },
    { no: 11, x: -18, w: 3, d: 4, h: 2.6 }, { no: 12, x: -23, w: 5, d: 6, h: 3.0, kind: 'v' },
    { no: 13, x: -28.5, w: 3, d: 4, h: 2.6 }, { no: 14, x: -32.5, w: 3, d: 4, h: 2.6 },
    { no: 15, x: -37.5, w: 5, d: 6, h: 3.0, kind: 'v' }, { no: 16, x: -42.5, w: 3, d: 4, h: 2.6 },
    { no: 17, x: -48, w: 6, d: 7, h: 3.2, kind: 'v' },
    { no: 18, x: -55.5, w: 6.6, d: 11.8, h: 7.1, kind: 'chaitya' },
    { no: 19, x: -61.5, w: 3, d: 4, h: 2.6 },
    { no: 20, x: -67.5, w: 7, d: 10, h: 3.6, kind: 'v20' },
  ];
  caves.sort((a, b) => b.x - a.x);
  const BACK = -64;
  const rockBox = (x0, x1, y0, y1, z0, z1, col = ROCK) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w < 0.05 || h < 0.05 || d < 0.05) return;
    add(z, new THREE.BoxGeometry(w, h, d), col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    z.solid(x0, x1, z0, z1, y1);
  };
  let edge = 62;
  for (const c of caves) {
    const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2;
    rockBox(x1, edge, T - 0.4, TOP, BACK, FACE, ROCK);                         // pillar of rock between caves
    rockBox(x0, x1, T + c.h, TOP, BACK, FACE, ROCK);                            // the rock over the cave
    rockBox(x0, x1, T - 0.4, T + c.h, BACK, FACE - c.d, INSIDE);                // the back wall
    add(z, new THREE.BoxGeometry(c.w, 0.1, c.d), 0x7a6450, c.x, T + 0.02, FACE - c.d / 2);   // worn floor
    edge = x0;
  }
  rockBox(-74, edge, T - 0.4, TOP, BACK, FACE, ROCK);
  // the hill above the scarp, and strata on its face
  // the rounded top of Trirashmi hill behind the scarp
  for (const [hx, hz, r, h, col] of [[-30, -48, 30, 13, 0x9a9466], [8, -52, 34, 17, 0x8e8a5e], [42, -46, 26, 10, 0xa29c6c], [-58, -44, 20, 8, 0x989262]]) add(z, new THREE.IcosahedronGeometry(1, 2), col, hx, TOP - 1, hz, 0, 0, 0, r, h, r * 0.7);
  for (const y of [T + 9.5, T + 12.5, TOP - 0.6]) add(z, new THREE.BoxGeometry(136, 0.35, 0.3), ROCKD, -6, y, FACE + 0.12);
  const rr = rngKit(919);
  for (let i = 0; i < 26; i++) { const b = add(z, new THREE.IcosahedronGeometry(rr.range(1.2, 3), 0), rr.pick([ROCK, ROCKD, ROCKL]), rr.range(-70, 60), TOP + rr.range(0, 2), rr.range(FACE - 14, FACE - 3), rr.range(0, 3), rr.range(0, 3), 0, 1, 0.6, 1); b.castShadow = true; }
  for (let i = 0; i < 18; i++) tree(z, rr.range(-66, 58), rr.range(FACE - 26, FACE - 8), rr.range(0.8, 1.3));
  // scrub, boulders and young trees on the slope below
  for (let i = 0; i < 40; i++) {
    const x = rr.range(-70, 62), zz = rr.range(-14, 16);
    if (Math.abs(x) < 16) continue;
    if (i % 3) add(z, new THREE.IcosahedronGeometry(rr.range(0.4, 1.0), 0), i % 2 ? C.leafDark : 0x8a8a4a, x, z.base(x, zz) + 0.3, zz, 0, 0, 0, 1.3, 0.7, 1.3);
    else tree(z, x, zz, rr.range(0.7, 1.1));
  }

  for (const c of caves) {
    const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2;
    if (c.kind === 'chaitya') { chaitya(z, c); continue; }
    if (c.kind === 'v3' || c.kind === 'v10') { greatVihara(z, c); continue; }
    // small vihara or cell: a door in a dressed front wall, a veranda for the larger ones
    const v = c.kind ? 1.6 : 0;
    if (v) for (const px of [c.x - c.w / 4, c.x + c.w / 4]) column(z, px, T, FACE - 0.6, c.h, { base: false });
    const wz = FACE - v - 0.3;
    const dw = 1.2;
    rockBox(x0, c.x - dw / 2, T, T + c.h, wz - 0.3, wz + 0.3, ROCKL);
    rockBox(c.x + dw / 2, x1, T, T + c.h, wz - 0.3, wz + 0.3, ROCKL);
    add(z, new THREE.BoxGeometry(dw, c.h - 2.2, 0.6), ROCKL, c.x, T + 2.2 + (c.h - 2.2) / 2, wz);
    z.solid(c.x - dw / 2, c.x + dw / 2, wz - 0.3, wz + 0.3, T + c.h, T + 2.2);
    if (c.kind) for (const sx of [-1, 1]) cellDoor(z, c.x + sx * (c.w / 2 - 0.05), T, FACE - v - 2.6, sx < 0 ? Math.PI / 2 : -Math.PI / 2);
    plate(z, c.no, c.x, FACE + 0.4);
  }
  // Cave 20's shrine: the great seated Buddha with standing attendants
  const c20 = caves.find((c) => c.no === 20);
  buddha(z, { x: c20.x, y: T, z: FACE - c20.d + 1.4, H: 2.4, mudra: 'dharma', color: 0x9a7e60 });
  figure(z, c20.x - 1.7, T, FACE - c20.d + 1.2, 2.0, 0, ROCKL, true);
  figure(z, c20.x + 1.7, T, FACE - c20.d + 1.2, 2.0, 0, ROCKL, true);
  z.glows.push({ x: c20.x, y: T + 1.5, z: FACE - c20.d + 3, c: 0xffb050, i: 1.6 });
  z.poi(c20.x, FACE + 1, 4, 'Cave 20', 'A large vihara whose shrine holds a big seated Buddha teaching, with an attendant standing on either side. Images like these were cut into several of the Nasik caves in a later phase, when the older aniconic halls were adapted for Mahayana worship.');

  // rock-cut cisterns along the terrace, the "cisterns" Ushavadata's inscription speaks of
  for (const cx of [44, -1.5, -44]) {
    add(z, new THREE.BoxGeometry(2.4, 0.08, 1.6), flat({ color: 0x3a5a5a }), cx, T - 0.15, FACE + 1.4);
    for (const [w, d, ox, oz] of [[2.6, 0.15, 0, -0.85], [2.6, 0.15, 0, 0.85], [0.15, 1.8, -1.25, 0], [0.15, 1.8, 1.25, 0]]) add(z, new THREE.BoxGeometry(w, 0.35, d), ROCKL, cx + ox, T + 0.02, FACE + 1.4 + oz);
    z.solid(cx - 1.3, cx + 1.3, FACE + 0.5, FACE + 2.3, T + 0.2);
  }
  z.poi(-1.5, FACE + 2, 3, 'Rock-cut cistern', 'Water tanks cut into the rock beside the caves. Ushavadata\'s inscription in Cave 10 records that he "caused this cave to be made and these cisterns" on the Trirashmi hill.');

  // the terrace edge: a railing with a gap where the stair arrives
  const railM = mat(0x6a6a72);
  for (const [a, b] of [[-72, 2.2], [6.2, 62]]) {
    const len = b - a;
    add(z, new THREE.BoxGeometry(len, 0.06, 0.06), railM, (a + b) / 2, T + 1.0, -15.7);
    for (let x = a; x <= b; x += 2) add(z, new THREE.BoxGeometry(0.06, 1.0, 0.06), railM, x, T + 0.5, -15.7);
    z.solid(a, b, -15.85, -15.55, T + 1.5);
  }

  // the stair: a zigzag of stone treads up the slope, with a rail on the outside
  const path = [[8, 22], [-10, 10], [12, 0], [-8, -8], [4, -15.8]];
  const tread = mat(0xb8a888);
  for (let k = 0; k < path.length - 1; k++) {
    const [ax, az] = path[k], [bx, bz] = path[k + 1];
    const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 0.42);
    const ry = Math.atan2(bx - ax, bz - az);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = ax + (bx - ax) * t, zz = az + (bz - az) * t;
      add(z, new THREE.BoxGeometry(2.2, 0.18, 0.44), tread, x, z.base(x, zz) + 0.02, zz, 0, ry);
      if (i % 5 === 0) add(z, new THREE.BoxGeometry(0.06, 0.95, 0.06), railM, x + Math.cos(ry) * 1.15, z.base(x, zz) + 0.5, zz - Math.sin(ry) * 1.15);
    }
  }

  // at the foot: the ASI gate, the ticket window, the Phalke Smarak arch next door
  add(z, new THREE.BoxGeometry(1.0, 3, 1.0), 0x8a7a6a, 3, 1.5, 26); add(z, new THREE.BoxGeometry(1.0, 3, 1.0), 0x8a7a6a, 13, 1.5, 26);
  z.solid(2.5, 3.5, 25.5, 26.5, 3); z.solid(12.5, 13.5, 25.5, 26.5, 3);
  add(z, new THREE.BoxGeometry(11, 0.6, 1.0), 0x8a7a6a, 8, 3.3, 26);
  sign(z, ['पांडवलेणी · त्रिरश्मी लेणी', 'Pandavleni (Trirashmi) Caves · ASI'], 8, 26.6, { w: 6, h: 0.9, y: 2.5, posts: false, bg: '#1f3f7a', border: '#f6f1e6' });
  z.box(3, 2.6, 2.4, 18, 0, 28, 0xd8c8a8);
  sign(z, ['तिकीट', 'Tickets'], 18, 29.25, { w: 1.6, h: 0.5, y: 1.6, posts: false, bg: '#1f3f7a' });
  sign(z, ['भारतीय पुरातत्व सर्वेक्षण', 'Centrally Protected Monument · open approx. 8 am – 6 pm', 'No climbing on the carvings · No graffiti'], -2, 28, { w: 4.6, h: 1.5, y: 0.8, bg: '#1f3f7a', border: '#f6f1e6' });
  sign(z, ['दादासाहेब फाळके स्मारक →', 'Dadasaheb Phalke Smarak, at the foot of the hill'], 30, 34, { w: 4.4, h: 1.0, y: 1.2, bg: '#7a2a1a', ry: -0.4 });
  for (const x of [-30, -20, 22, 34, 44]) tree(z, x, 38 + (x % 3), 1.2);

  // POIs
  z.poi(6, 24, 6, 'Pandavleni', 'Twenty-four Buddhist caves cut into the east face of Trirashmi hill from the 1st century BCE to the 3rd century CE. Inscriptions record gifts by Satavahana and Western Kshatrapa royalty and by local merchants. "Pandavleni", caves of the Pandavas, is a later popular name.');
  z.poi(4, -14, 4, 'The terrace', 'The caves open onto a ledge along the scarp, all facing east, so the morning sun reaches into the halls. Walk left for the great viharas, right for the chaitya.');

  // people: visitors, school groups, monks; monks chanting in the chaitya before the stupa
  const crowd = new Crowd(z, 260, 909);
  const open = (h, p) => h >= 8 && h < 18 && p.thr < 0.9;
  crowd.stream(50, path.slice(), { speed: 0.55, show: open });
  crowd.stream(40, [[-66, -18.5], [56, -18.5], [56, -17], [-66, -17]], { speed: 0.5, show: open });
  crowd.scatter(30, -60, 50, -20.5, -16.5, { kind: 'stand', show: open });
  crowd.scatter(10, 32, 42, -32, -26, { kind: 'stand', show: open });
  crowd.scatter(8, -13, -3, -32, -26, { kind: 'stand', show: open });
  const ch = caves.find((c) => c.no === 18);
  for (let i = 0; i < 6; i++) crowd.add({ x: ch.x - 0.9 + (i % 3) * 0.9, z: FACE - 5.5 - Math.floor(i / 3) * 0.9, y: T, kind: 'sit', look: 'monk', face: Math.PI, show: (h) => h >= 8.5 && h < 11 });
  crowd.scatter(14, -66, 56, -19.5, -17, { look: 'monk', kind: 'stand', show: (h) => h >= 8 && h < 17 });
  crowd.scatter(30, -20, 30, 24, 42, { show: (h, p) => p.thr < 0.7 });
  z.sounds.push({ kind: 'chant', x: ch.x, z: FACE - 5, r: 30, when: (h) => h >= 8.5 && h < 11 });

  // the site gate shuts outside hours
  z.events = [
    { name: 'Caves open (approx.)', from: 8, to: 18 },
    { name: 'Monks chanting in the chaitya', from: 8.5, to: 11, text: 'Visiting Buddhist monks often sit before the stupa in Cave 18.' },
    { name: 'Site gate closed', from: 18, to: 8 },
  ];
  return crowd;
}

function plate(z, no, x, zz) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), flat({ map: signTex(['लेणी ' + no, 'Cave ' + no], { w: 256, h: 100, bg: '#1f3f7a', border: '#f6f1e6' }), cache: false }));
  m.position.set(x + 1.2, T + 1.6, zz);
  z.add(m);
}

/** Caves 3 and 10: the great viharas. */
function greatVihara(z, c) {
  const three = c.kind === 'v3';
  const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2;
  const V = 3.2;                 // veranda depth
  const wz = FACE - V - 0.35;    // the hall's front wall
  // the veranda: six columns on a bench, pilasters at the ends
  if (three) {
    // the carved screen in front, with three dwarfs each side of the steps
    for (const [a, b] of [[x0, c.x - 0.9], [c.x + 0.9, x1]]) {
      add(z, new THREE.BoxGeometry(b - a, 0.85, 0.5), ROCKL, (a + b) / 2, T + 0.43, FACE - 0.25);
      z.solid(a, b, FACE - 0.5, FACE, T + 0.85);
      for (let k = 0; k < 3; k++) dwarf(z, a + (b - a) * (k + 0.5) / 3, T, FACE + 0.05);
      // the rail pattern carved along it
      for (let x = a + 0.2; x < b; x += 0.35) add(z, new THREE.BoxGeometry(0.05, 0.4, 0.04), ROCKD, x, T + 0.55, FACE + 0.01);
    }
  }
  for (let k = 0; k < 6; k++) {
    const px = x0 + 0.9 + (k * (c.w - 1.8)) / 5;
    if (three && Math.abs(px - c.x) < 0.9) continue;
    column(z, px, three ? T + 0.85 : T, FACE - 0.9, c.h - (three ? 0.85 : 0), { base: !three, fine: !three });
  }
  // architrave and frieze with the carved animal string-course and rail
  add(z, new THREE.BoxGeometry(c.w, 0.45, 0.6), ROCKL, c.x, T + c.h + 0.22, FACE - 0.6);
  for (let x = x0 + 0.3; x < x1; x += 0.6) beast(z, x, T + c.h + 0.45, FACE - 0.4, ['bull', 'elephant', 'horse', 'sphinx'][Math.floor((x - x0) / 0.6) % 4], 0);
  for (let x = x0 + 0.15; x < x1; x += 0.3) add(z, new THREE.BoxGeometry(0.06, 0.45, 0.06), ROCKD, x, T + c.h + 1.0, FACE - 0.35);
  add(z, new THREE.BoxGeometry(c.w, 0.08, 0.2), ROCKD, c.x, T + c.h + 1.25, FACE - 0.35);
  // the hall's front wall, with the great door
  const dw = 1.7, dh = 3.0;
  for (const [a, b] of [[x0, c.x - dw / 2], [c.x + dw / 2, x1]]) {
    add(z, new THREE.BoxGeometry(b - a, c.h, 0.7), ROCKL, (a + b) / 2, T + c.h / 2, wz);
    z.solid(a, b, wz - 0.35, wz + 0.35, T + c.h);
  }
  add(z, new THREE.BoxGeometry(dw, c.h - dh, 0.7), ROCKL, c.x, T + dh + (c.h - dh) / 2, wz);
  z.solid(c.x - dw / 2, c.x + dw / 2, wz - 0.35, wz + 0.35, T + c.h, T + dh);
  // door jambs: six carved panels each side, little groups of figures in each
  for (const sx of [-1, 1]) {
    add(z, new THREE.BoxGeometry(0.45, dh + 0.3, 0.1), ROCKD, c.x + sx * (dw / 2 + 0.22), T + (dh + 0.3) / 2, wz + 0.38);
    for (let k = 0; k < 6; k++) for (let f = 0; f < 3; f++) add(z, new THREE.CylinderGeometry(0.035, 0.05, 0.28, 5), ROCKL, c.x + sx * (dw / 2 + 0.1 + f * 0.11), T + 0.2 + k * 0.5, wz + 0.45);
  }
  if (three) {
    // over the door: the Bodhi tree, the stupa and the wheel, with worshippers; dvarapalas either side
    const ly = T + dh + 0.55, lz = wz + 0.4;
    add(z, new THREE.BoxGeometry(3.4, 0.9, 0.08), ROCKD, c.x, ly, lz);
    add(z, new THREE.CylinderGeometry(0.04, 0.06, 0.35, 5), ROCKL, c.x - 1.1, ly - 0.15, lz + 0.08);
    add(z, new THREE.SphereGeometry(0.25, 7, 5), ROCKL, c.x - 1.1, ly + 0.15, lz + 0.08, 0, 0, 0, 1.2, 0.9, 0.4);
    add(z, new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), ROCKL, c.x, ly - 0.2, lz + 0.06, 0, 0, 0, 1, 1.1, 0.4);
    add(z, new THREE.BoxGeometry(0.12, 0.1, 0.06), ROCKL, c.x, ly + 0.12, lz + 0.08);
    add(z, new THREE.TorusGeometry(0.2, 0.03, 5, 16), ROCKL, c.x + 1.1, ly, lz + 0.08);
    for (let k = 0; k < 8; k++) add(z, new THREE.BoxGeometry(0.38, 0.02, 0.02), ROCKL, c.x + 1.1, ly, lz + 0.08, 0, 0, (k * Math.PI) / 8);
    for (const fx of [-1.5, -0.55, 0.55, 1.5]) figure(z, c.x + fx, ly - 0.42, lz + 0.1, 0.42, 0, ROCKL);
    for (const sx of [-1, 1]) figure(z, c.x + sx * (dw / 2 + 0.9), T, wz + 0.6, 1.9, 0, ROCKL, true);
  } else {
    // Ushavadata's inscription over the door, in Brahmi
    inscription(z, c.x, T + dh + 0.55, wz + 0.37, 3.6, 0.7, '𑀲𑀺𑀥𑀁 𑀭𑀸𑀚𑁆𑀜𑁄 𑀔𑀳𑀭𑀸𑀢𑀲 𑀔𑀢𑀧𑀲 𑀦𑀳𑀧𑀸𑀦𑀲\n𑀚𑀸𑀫𑀸𑀢𑀭𑁂𑀡 𑀤𑀻𑀦𑀻𑀓𑀧𑀼𑀢𑁂𑀡 𑀉𑀲𑀪𑀤𑀸𑀢𑁂𑀦');
  }
  // inside: a bench round three sides, cell doors (3: 7 right, 6 back, 5 left; 10: 5/6/5), a stupa or Buddha at the back
  const hz0 = wz - 0.35, hz1 = FACE - c.d;
  const depth = hz0 - hz1;
  for (const [w, d, x, zz] of [[0.6, depth, x0 + 0.3, (hz0 + hz1) / 2], [0.6, depth, x1 - 0.3, (hz0 + hz1) / 2], [c.w, 0.6, c.x, hz1 + 0.3]]) {
    add(z, new THREE.BoxGeometry(w, 0.45, d), ROCKL, x, T + 0.22, zz);
    z.solid(x - w / 2, x + w / 2, zz - d / 2, zz + d / 2, T + 0.45);
  }
  const [nR, nB, nL] = three ? [7, 6, 5] : [5, 6, 5];
  for (let k = 0; k < nR; k++) cellDoor(z, x0 + 0.02, T + 0.45, hz0 - (k + 0.5) * (depth / nR), Math.PI / 2);
  for (let k = 0; k < nL; k++) cellDoor(z, x1 - 0.02, T + 0.45, hz0 - (k + 0.5) * (depth / nL), -Math.PI / 2);
  for (let k = 0; k < nB; k++) {
    const px = x0 + 0.8 + (k + 0.5) * ((c.w - 1.6) / nB);
    if (Math.abs(px - c.x) < 1.4) continue;
    cellDoor(z, px, T + 0.45, hz1 + 0.02, 0);
  }
  if (three) {
    // a stupa carved in relief on the back wall, with attendant figures
    add(z, new THREE.CylinderGeometry(0.9, 0.9, 1.6, 16, 1, false, -Math.PI / 2, Math.PI), ROCKL, c.x, T + 1.25, hz1 + 0.02);
    add(z, new THREE.SphereGeometry(0.9, 16, 8, -Math.PI / 2, Math.PI, 0, Math.PI / 2), ROCKL, c.x, T + 2.05, hz1 + 0.02);
    add(z, new THREE.BoxGeometry(0.5, 0.4, 0.3), ROCKL, c.x, T + 3.1, hz1 + 0.15);
    for (const sx of [-1, 1]) figure(z, c.x + sx * 1.5, T + 0.45, hz1 + 0.3, 1.6, 0, ROCKL, true);
    z.poi(c.x, FACE + 1, 6, 'Cave 3 · Gautamiputra vihara', 'Dedicated to the Sangha around 150 CE by Queen Gotami Balasiri, mother of the Satavahana king Gautamiputra Satakarni. Six octagonal columns stand on a bench behind a carved screen held up by dwarfs; their bell capitals carry bulls, elephants, horses and sphinxes. Over the Sanchi-style door: the Bodhi tree, the stupa and the wheel, with a doorkeeper on each side holding flowers. Inside, a 41 by 46 ft hall with a bench round three sides and eighteen monks\' cells.');
  } else {
    buddha(z, { x: c.x, y: T + 0.45, z: hz1 + 1.1, H: 1.8, mudra: 'dhyana', color: 0x9a7e60 });
    z.glows.push({ x: c.x, y: T + 1.4, z: hz1 + 2.6, c: 0xffb050, i: 1.4 });
    z.poi(c.x, FACE + 1, 6, 'Cave 10 · Nahapana vihara', 'Cut around 120 CE for Ushavadata, son-in-law of the Western Kshatrapa king Nahapana, who paid 3,000 gold coins for the cave and for the monks\' food and clothing. Its column capitals are so like those of the great chaitya at Karla, also his gift, that the two are thought to be the same workshop\'s. The inscription over the door is the earliest known use of Sanskrit, in a hybrid form, in western India.');
    z.poi(c.x + 4.5, wz + 1, 2.5, 'Dakhamitra\'s cell', '"Success! This cell, the gift of Dakhamitra, wife of Ushavadata, son of Dinika, and daughter of king Nahapana, the Kshaharata Kshatrapa." Inscription No. 11, over a cell door in Cave 10.');
  }
  plate(z, c.no, c.x + c.w / 2 - 1.5, FACE + 0.4);
}

/** Cave 18: the chaitya hall. */
function chaitya(z, c) {
  const x0 = c.x - c.w / 2, x1 = c.x + c.w / 2;
  const H = c.h;              // 23'3" to the crown of the vault
  const nave = 3.05, aisle = (c.w - nave) / 2;
  const hz1 = FACE - c.d;     // the back of the apse
  const apseC = hz1 + nave / 2 + aisle;
  // the façade: a horseshoe window over a carved doorway, pilasters with animal capitals either side
  const wy = T + 4.4, wr = 2.1;
  const dw = 1.4, dh = 3.0;
  const fz = FACE - 0.3;
  // facade wall, with the door and the window cut out of it (built round them)
  for (const [a, b] of [[x0, c.x - wr], [c.x + wr, x1]]) { add(z, new THREE.BoxGeometry(b - a, H, 0.6), ROCKL, (a + b) / 2, T + H / 2, fz); z.solid(a, b, fz - 0.3, fz + 0.3, T + H); }
  for (const [a, b] of [[c.x - wr, c.x - dw / 2], [c.x + dw / 2, c.x + wr]]) { add(z, new THREE.BoxGeometry(b - a, wy - 0.4 - T, 0.6), ROCKL, (a + b) / 2, T + (wy - 0.4 - T) / 2, fz); z.solid(a, b, fz - 0.3, fz + 0.3, wy - 0.4); }
  add(z, new THREE.BoxGeometry(dw, wy - 0.4 - T - dh, 0.6), ROCKL, c.x, T + dh + (wy - 0.4 - T - dh) / 2, fz);
  z.solid(c.x - dw / 2, c.x + dw / 2, fz - 0.3, fz + 0.3, wy - 0.4, T + dh);
  add(z, new THREE.BoxGeometry(2 * wr, 0.3, 0.6), ROCKL, c.x, wy - 0.25, fz);
  // the great arch: horseshoe ribs, the wooden-style lattice in it, the projecting hood
  add(z, new THREE.TorusGeometry(wr, 0.22, 6, 24, Math.PI * 1.2), ROCKL, c.x, wy, fz + 0.35, 0, 0, -Math.PI * 0.1);
  add(z, new THREE.TorusGeometry(wr + 0.4, 0.15, 6, 24, Math.PI * 1.2), ROCKD, c.x, wy, fz + 0.45, 0, 0, -Math.PI * 0.1);
  for (let k = -3; k <= 3; k++) add(z, new THREE.BoxGeometry(0.07, Math.sqrt(Math.max(0.1, wr * wr - (k * 0.5) ** 2)) + 0.2, 0.08), 0x6a4a30, c.x + k * 0.5, wy + Math.sqrt(Math.max(0.1, wr * wr - (k * 0.5) ** 2)) / 2 - 0.1, fz + 0.1);
  for (const yy of [0.6, 1.3]) add(z, new THREE.BoxGeometry(2 * Math.sqrt(wr * wr - yy * yy), 0.07, 0.08), 0x6a4a30, c.x, wy + yy, fz + 0.1);
  const back = new THREE.Mesh(new THREE.CircleGeometry(wr, 24, 0, Math.PI), flat({ color: 0x2a1e14 }));
  back.position.set(c.x, wy, fz - 0.2); back.rotation.y = Math.PI; z.add(back);
  // the doorway's carved frame, with trisulas and shields
  for (const sx of [-1, 1]) {
    add(z, new THREE.BoxGeometry(0.3, dh, 0.1), ROCKD, c.x + sx * (dw / 2 + 0.15), T + dh / 2, fz + 0.35);
    add(z, new THREE.BoxGeometry(0.1, 0.4, 0.06), ROCKL, c.x + sx * 0.9, T + dh + 0.45, fz + 0.4);
    for (const ox of [-0.12, 0, 0.12]) add(z, new THREE.BoxGeometry(0.04, 0.18, 0.04), ROCKL, c.x + sx * 0.9 + ox, T + dh + 0.72, fz + 0.4);
    add(z, new THREE.CylinderGeometry(0.16, 0.16, 0.04, 10), ROCKL, c.x + sx * 0.45, T + dh + 0.5, fz + 0.4, Math.PI / 2);
  }
  add(z, new THREE.BoxGeometry(dw + 0.6, 0.3, 0.12), ROCKD, c.x, T + dh + 0.15, fz + 0.36);
  // the hooded snake over the door, which Fergusson used to date it
  add(z, new THREE.SphereGeometry(0.18, 8, 6), ROCKL, c.x, T + dh + 0.55, fz + 0.42, 0, 0, 0, 1.4, 1.1, 0.4);
  for (const sx of [-1, 1]) {
    add(z, new THREE.BoxGeometry(0.5, H - 1, 0.25), ROCKL, c.x + sx * (c.w / 2 + 0.35), T + (H - 1) / 2, FACE + 0.05);
    beast(z, c.x + sx * (c.w / 2 + 0.35) - 0.15, T + H - 1, FACE + 0.1, 'elephant', 0);
    beast(z, c.x + sx * (c.w / 2 + 0.35) + 0.15, T + H - 1, FACE + 0.1, 'bull', 0);
  }
  // the hall: five octagonal pillars with pot bases each side, five without round the stupa
  const zs = [];
  for (let k = 0; k < 5; k++) zs.push(fz - 1.6 - k * ((c.d - nave / 2 - aisle - 2) / 5));
  for (const sx of [-1, 1]) for (const pz of zs) column(z, c.x + sx * (nave / 2 + 0.15), T, pz, H - 2.0, { base: true });
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * (k / 4);
    const px = c.x + Math.cos(a) * (nave / 2 + 0.15), pz = apseC - Math.sin(a) * (nave / 2 + 0.15);
    add(z, new THREE.CylinderGeometry(0.24, 0.26, H - 2.0, 8), ROCKL, px, T + (H - 2.0) / 2, pz);
    z.solid(px - 0.28, px + 0.28, pz - 0.28, pz + 0.28, T + H - 2);
  }
  // the barrel vault over the nave with its ribs, and the half dome over the apse
  const vaultLen = fz - apseC;
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(nave / 2 + 0.3, nave / 2 + 0.3, vaultLen, 20, 1, true, -Math.PI / 2, Math.PI), cel({ color: ROCKL, side: THREE.BackSide, cache: false }));
  vault.rotation.x = Math.PI / 2;
  vault.position.set(c.x, T + H - 2.0, apseC + vaultLen / 2);
  z.add(vault);
  for (let zz = apseC + 0.4; zz < fz; zz += 0.75) add(z, new THREE.TorusGeometry(nave / 2 + 0.22, 0.07, 5, 16, Math.PI), 0x6a4a30, c.x, T + H - 2.0, zz);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(nave / 2 + 0.3, 16, 8, Math.PI, Math.PI, 0, Math.PI / 2), cel({ color: ROCKL, side: THREE.BackSide, cache: false }));
  dome.position.set(c.x, T + H - 2.0, apseC);
  z.add(dome);
  // the aisles' flat ceilings
  for (const sx of [-1, 1]) add(z, new THREE.BoxGeometry(aisle, 0.2, c.d), INSIDE, c.x + sx * (nave / 2 + aisle / 2), T + H - 2.0, FACE - c.d / 2);
  // the stupa: drum 5.5 ft across and 6'3" high, a small dome and a heavy capital
  stupa(z, { x: c.x, y: T, z: apseC, r: 0.84, h: 1.9, color: ROCKL });
  for (const sx of [-1, 1]) { add(z, new THREE.ConeGeometry(0.03, 0.08, 5), flat({ color: 0xffb030 }), c.x + sx * 0.5, T + 0.35, apseC + 1.0); add(z, new THREE.CylinderGeometry(0.05, 0.06, 0.3, 6), 0xc89038, c.x + sx * 0.5, T + 0.15, apseC + 1.0); }
  for (let i = 0; i < 10; i++) add(z, new THREE.SphereGeometry(0.04, 5, 4), i % 2 ? C.marigold : 0xf6f1e6, c.x - 0.45 + i * 0.1, T + 0.05, apseC + 0.95);
  z.glows.push({ x: c.x, y: T + 1.0, z: apseC + 2.0, c: 0xffb050, i: 1.5 });
  inscription(z, c.x + nave / 2 + 0.15, T + 2.2, zs[1] + 0.29, 0.5, 0.4, '𑀫𑀳𑀸𑀳𑀓𑀼𑀲𑀺𑀭𑀺', 0);
  z.poi(c.x, FACE + 1, 6, 'Cave 18 · the Chaitya', 'The only chaitya hall at Nasik and one of its oldest caves, perhaps 1st century BCE. Behind the great horseshoe window, a nave 25 ft long and 23 ft high runs to a stupa: five octagonal pillars with pot bases down each side, five more round the stupa. The ornament up the doorway matches the north gateway at Sanchi; an inscription names Maha Hakusiri.');
  z.poi(c.x, apseC + 2.5, 3, 'The stupa', 'A drum 5½ ft across and 6¼ ft high, a small dome, and a very heavy capital. Monks walked round it, chanting; the aisles behind the pillars are the path of circumambulation.');
  plate(z, c.no, c.x - c.w / 2 + 0.6, FACE + 0.4);
}
