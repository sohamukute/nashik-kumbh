import * as THREE from 'three';
import { cel, flat } from '../core/toon.js';
import { rngKit } from '../core/util.js';
import {
  C, mat, Zone, ground, water, sign, signTex, shikhara, flag, temple, stairs, compound,
  gateway, tree, banyan, parasol, tent, stall, fire, toran, wada, deepstambh, bulbs, streetLamp, palkhi, plaque,
} from './kit.js';
import { Crowd } from './crowd.js';
import { buildPandavleni } from './caves.js';
import { murti, buddha, stupa, trimbakLinga, linga, hanuman, ghanta, kurma, samai, hundi, chappalStand, rangoli, offerings, cow, doorToran, altar, nagaHood, hangingLamp, carvedAnimal, mandapInterior, sanctumFloor, sanctumInterior } from './deities.js';

const facing = (dir) => (dir > 0 ? 0 : Math.PI);
/** Lamps either side inside the door and a toran over it: what every sanctum has. */
function sanctumDress(zone, o) {
  const { x, y, z, dir, doorZ, h = 5 } = o;
  if (o.w) {
    sanctumFloor(zone, { x, y, z: z + dir * 1.2, dir, w: o.w, d: o.d });
    zone.priests ||= new Crowd(zone, 12, 77);
    sanctumInterior(zone, { ...o, priest: (q) => zone.priests.add({ ...q, kind: 'sit', look: 'priest', show: (hr) => within(hr, 5.5, 21.5) }) });
  }
  for (const sx of [-1, 1]) samai(zone, x + sx * 1.2, y, z + dir * 1.0, false);
  hangingLamp(zone, x, y + h - 0.5, z + dir * 1.9, Math.min(1.6, h - 2.6));
  doorToran(zone, x, y + 2.3, doorZ + dir * 0.3, 1.6, facing(dir));
}
/** Everything at a mandap entrance: the bell, rangoli, footwear stand, hundi. */
function mandapDress(zone, t, { x, dir, shiva = false, shoes = null, y = 0 }) {
  if (t.mw) mandapInterior(zone, t);
  ghanta(zone, x, (t.roof ?? y + 3) - 0.05, t.front - dir * 0.7);
  rangoli(zone, x, y, t.front + dir * 1.3, 1.5);
  hundi(zone, x + 1.6, t.floor, t.front - dir * 1.2, facing(dir));
  if (shiva) kurma(zone, x, t.floor, t.front - dir * 2.4, facing(dir) + Math.PI);
  if (shoes) chappalStand(zone, shoes[0], shoes[1], shoes[2] ?? 0, Math.round(x * 7));
}
import RK from './geo/ramkund.json';
import GEO_KALARAM from './geo/kalaram.json';
import GEO_SITAGUFA from './geo/sitagufa.json';
import GEO_TRIMBAK from './geo/trimbak.json';
import GEO_KUSHAVARTA from './geo/kushavarta.json';
import GEO_MUKTIDHAM from './geo/muktidham.json';
import GEO_TAPOVAN from './geo/tapovan.json';
import { terrain as mapTerrain, streets, houses, frontages, bridgeDeck, footprint, sampler, pip, mapContext } from './osmsite.js';
import { within } from './time.js';

const win = (a, b) => (h) => within(h, a, b);
const any = (...ws) => (h) => ws.some((w) => w(h));
/** How full the mela is at an hour, 0..1.  Amrit Snan day: the ghats fill from 4 am. */
export const BUSY = (h) => (h < 3.5 ? 0.12 : h < 5 ? 0.12 + ((h - 3.5) / 1.5) * 0.88 : h < 11 ? 1 : h < 16 ? 0.72 : h < 21 ? 1 : h < 23.5 ? 1 - ((h - 21) / 2.5) * 0.8 : 0.15);
/** A person shows while the crowd level beats their own threshold, so crowds thin person by person. */
const busy = (h, p) => BUSY(h) > p.thr;
const busyIn = (a, b) => (h, p) => within(h, a, b) && BUSY(h) > p.thr * 0.9;

/* ------------------------------------------------------------------ *
 * The ten stops of the tour.  Facts are from public pilgrim guides and
 * Maharashtra Tourism; where a detail is tradition rather than record
 * the text says so.  Geometry is a stylised reading of each place, not
 * a survey -- the point is the sequence a pilgrim walks through.
 * ------------------------------------------------------------------ */

const img = (q) => 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q);

export const SITES = [
  {
    id: 'ramkund', key: '1', name: 'Ramkund & Godavari Ghats', local: 'रामकुंड · पंचवटी', area: 'Panchavati, Nashik', dist: 'start here',
    blurb: 'The heart of Nashik Kumbh. A stone bathing tank on the Godavari, about 27 m by 12 m, where the river turns. Tradition says Rama bathed here in exile and that drops of amrit fell here when the ocean was churned. The Vaishnav akharas take their Amrit Snan here; every evening the Godavari aarti lights the water.',
    photos: img('Ramkund Nashik ghat'),
  },
  {
    id: 'kalaram', key: '2', name: 'Kalaram Temple', local: 'श्री काळाराम मंदिर', area: 'Panchavati, Nashik', dist: '≈ 0.5 km from Ramkund',
    blurb: 'Built in black stone in the late 18th century under Sardar Rangarao Odhekar, and named for its black stone idol of Rama. Fourteen steps for the fourteen years of exile, 84 pillars for the 84 lakh births, a spire about 70 ft high. In 1930 Dr B.R. Ambedkar led the Kalaram Satyagraha here for the right of Dalits to enter.',
    photos: img('Kalaram temple Nashik'),
  },
  {
    id: 'sitagufa', key: '3', name: 'Sita Gufa & Panchavati', local: 'सीता गुंफा · पंचवटी', area: 'Panchavati, Nashik', dist: '≈ 0.6 km from Ramkund',
    blurb: 'Panchavati means "five banyans". Beside the five trees is Sita Gufa, the cave where tradition says Sita lived in exile and from where Ravana carried her off. The passage is so low that pilgrims bend or crawl in. Inside: idols of Rama, Sita and Lakshmana and a Shivling Sita is said to have worshipped.',
    photos: img('Sita Gufa Panchavati Nashik'),
  },
  {
    id: 'tapovan', key: '4', name: 'Tapovan & Sadhugram', local: 'तपोवन · साधुग्राम', area: 'Tapovan, Nashik', dist: '≈ 3 km from Ramkund',
    blurb: 'The forest grove where sages did tapasya, at the meeting of the Godavari and Kapila. In the Ramayana this is where Lakshmana cut off Shurpanakha\'s nose. During Simhastha it becomes Sadhugram, the tent city of the akharas, and the Shahi Yatra processions set out from here for the ghats.',
    photos: img('Sadhugram Tapovan Nashik Kumbh akhara'),
  },
  {
    id: 'bazaar', key: '5', name: 'Mela Bazaar & Seva', local: 'मेळा बाजार · सेवा', area: 'Mela grounds, Nashik', dist: 'all around the mela',
    blurb: 'The mela is also a fair. Lanes of stalls sell misal pav, sabudana khichdi for fasting days, Nashik grapes and chivda, flowers, rudraksha and puja things. Volunteers run anna-daan kitchens, medical camps and the famous lost and found, where families separated in the crowd find each other again.',
    photos: img('Nashik Kumbh Mela 2015 crowd market'),
  },
  {
    id: 'trimbak', key: '6', name: 'Trimbakeshwar Jyotirlinga', local: 'त्र्यंबकेश्वर', area: 'Trimbak, 28 km from Nashik', dist: '≈ 28 km · teleport',
    blurb: 'One of the twelve Jyotirlingas, at the foot of Brahmagiri. The present black basalt temple was built in the 18th century under Peshwa Balaji Bajirao (Nanasaheb). The linga is unusual: three small faces, for Brahma, Vishnu and Shiva, set in a hollow that stays wet. The Simhastha flag is hoisted here as well as at Ramkund.',
    photos: img('Trimbakeshwar temple'),
  },
  {
    id: 'kushavarta', key: '7', name: 'Kushavarta Kund', local: 'कुशावर्त तीर्थ', area: 'Trimbak', dist: 'next to Trimbakeshwar',
    blurb: 'The sacred tank taken as the source of the Godavari. The story: the river kept vanishing, and Gautama Rishi ringed it with kusha grass to hold it here, hence Kusha-varta. The Shaiva akharas, the Naga sadhus among them, take their Amrit Snan in this kund; the last snan of 2027 is here on 12 September.',
    photos: img('Kushavarta kund Trimbakeshwar'),
  },
  {
    id: 'brahmagiri', key: '8', name: 'Brahmagiri & Gangadwar', local: 'ब्रह्मगिरी · गंगाद्वार', area: 'above Trimbak', dist: 'climb from Trimbak',
    blurb: 'The flat topped Deccan hill above Trimbak where the Godavari is said to first appear. A long stone stairway of several hundred steps climbs to Gangadwar, a small shrine of Goddess Ganga with a spout where water trickles from the rock. Go early, carry water, mind the monkeys.',
    photos: img('Brahmagiri Gangadwar steps Trimbak'),
  },
  {
    id: 'pandavleni', key: '9', name: 'Pandavleni Caves', local: 'पांडवलेणी', area: 'Trirashmi hill, Nashik', dist: '≈ 8 km from Ramkund',
    blurb: 'Twenty-four rock cut Buddhist caves on Trirashmi hill, carved roughly 2nd century BCE to 2nd century CE, with inscriptions naming the donors who paid for them. Cave 18 is a chaitya hall with a stupa; most of the rest are viharas, monks\' dwellings. A good climb and a wide view over the city.',
    photos: img('Pandavleni caves Nashik'),
  },
  {
    id: 'muktidham', key: '0', name: 'Muktidham', local: 'मुक्तिधाम', area: 'Nashik Road', dist: '≈ 7 km from Ramkund',
    blurb: 'A white marble temple from the 1970s, built by the Bytco family. Its walls carry all eighteen chapters of the Bhagavad Gita, and it holds replicas of the twelve Jyotirlingas, so a pilgrim can make a darshan of all twelve in one place. A favourite stop for mela visitors coming in at Nashik Road station.',
    photos: img('Muktidham temple Nashik'),
  },
];

/* ------------------------------ shared ------------------------------ */

/** An unlit colour that still goes dark at night (painted flats have no lighting to do it). */
function nightFlat(zone, day, night = null) {
  const c = new THREE.Color(day);
  return zone.light(flat({ color: day, cache: false }), day, night ?? c.clone().multiplyScalar(0.18).lerp(new THREE.Color(0x101830), 0.5).getHex());
}

/** Painted hills on the horizon, the way the main world does them: flat, unlit. */
function backdrop(zone, { color = 0xb9a98f, far = 0x9fb0b8, mesa = false, seed = 3 } = {}) {
  const r = rngKit(seed);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + r.range(-0.1, 0.1);
    const d = r.range(150, 190);
    const h = r.range(18, mesa ? 46 : 30);
    const rad = r.range(28, 50);
    const m = mesa
      ? new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.7, rad, h, 9), nightFlat(zone, i % 2 ? color : far))
      : new THREE.Mesh(new THREE.ConeGeometry(rad, h, 9), nightFlat(zone, i % 2 ? color : far));
    m.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d);
    zone.add(m);
  }
}

function brahmagiriBackdrop(zone, z = -170) {
  // the long flat topped Deccan trap ridge, in two value layers with a cliff band
  for (const [x, w, h, c] of [[-60, 140, 58, 0x8e9c86], [70, 160, 50, 0x9aa892], [0, 90, 66, 0x7f8f7a]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.42, w * 0.5, h, 12), nightFlat(zone, c));
    m.scale.z = 0.35;
    m.position.set(x, h / 2 - 2, z);
    zone.add(m);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.425, w * 0.43, 6, 12), nightFlat(zone, 0x6f6a64));
    band.scale.z = 0.36;
    band.position.set(x, h - 6, z);
    zone.add(band);
  }
}

/** A Nandi, couchant, facing -z by default. */
function nandi(zone, x, y, z, ry = 0, s = 1, color = 0x4a4650) {
  const g = new THREE.Group();
  const m = mat(color);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.7 * s, 1.7 * s), m);
  body.position.y = 0.45 * s;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.55 * s, 0.6 * s), m);
  head.position.set(0, 0.95 * s, -0.95 * s);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 8, 6), m);
  hump.position.set(0, 0.85 * s, -0.4 * s);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.05 * s, 0.9 * s), mat(C.red, 2));
  cloth.position.set(0, 0.82 * s, 0.1 * s);
  g.add(body, head, hump, cloth);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, 0.3 * s, 5), m);
    horn.position.set(sx * 0.18 * s, 1.3 * s, -0.95 * s);
    g.add(horn);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
}

/** Small open pavilion (chhatri): four posts and a little dome. */
function chhatri(zone, x, y, z, s = 1, color = C.stone) {
  const m = mat(color);
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 1.8 * s, 0.2 * s), m);
    p.position.set(x + px * 0.8 * s, y + 0.9 * s, z + pz * 0.8 * s);
    zone.add(p);
  }
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2 * s, 0.2 * s, 2 * s), m);
  slab.position.set(x, y + 1.9 * s, z);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m);
  dome.position.set(x, y + 2 * s, z);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1 * s, 0.4 * s, 6), mat(C.gold, 2));
  tip.position.set(x, y + 3 * s, z);
  zone.add(slab, dome, tip);
}

/** A trishul planted in the ground. */
function trishul(zone, x, z, h = 2.4) {
  const m = mat(0x8c8c94);
  zone.cyl(0.03, 0.03, h, x, 0, z, 0, { m, seg: 5 });
  for (const sx of [-0.22, 0, 0.22]) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.4, 4), m);
    p.position.set(x + sx, h + 0.2 - Math.abs(sx) * 0.6, z);
    zone.add(p);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.04), m);
  bar.position.set(x, h - 0.05, z);
  zone.add(bar);
  const dam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 8), mat(C.wood));
  dam.rotation.z = Math.PI / 2;
  dam.position.set(x, h - 0.4, z);
  zone.add(dam);
}

/** Simple standing idol: base, robe, head, crown. */
function idol(zone, x, y, z, color, s = 0.6) {
  const g = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.32 * s, 1.1 * s, 8), mat(color, 2));
  robe.position.y = 0.55 * s;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 8, 6), mat(0x34303a));
  head.position.y = 1.25 * s;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 0.3 * s, 6), mat(C.gold, 2));
  crown.position.y = 1.5 * s;
  g.add(robe, head, crown);
  g.position.set(x, y, z);
  zone.add(g);
}

function shivling(zone, x, y, z, s = 1) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * s, 0.5 * s, 0.25 * s, 14), mat(0x3d3a42));
  base.position.set(x, y + 0.125 * s, z);
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.12 * s, 0.4 * s), mat(0x3d3a42));
  spout.position.set(x, y + 0.2 * s, z + 0.55 * s);
  const ling = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.2 * s, 0.45 * s, 12), mat(0x2f2c34));
  ling.position.set(x, y + 0.45 * s, z);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x2f2c34));
  cap.position.set(x, y + 0.67 * s, z);
  const flowers = new THREE.Mesh(new THREE.TorusGeometry(0.22 * s, 0.05 * s, 5, 12), mat(C.marigold, 2));
  flowers.rotation.x = Math.PI / 2;
  flowers.position.set(x, y + 0.3 * s, z);
  zone.add(base, spout, ling, cap, flowers);
}

/** Railing run along x or z (barricades for the darshan queue). */
function railing(zone, ax, az, bx, bz, h = 1.0, y0 = 0) {
  const len = Math.hypot(bx - ax, bz - az);
  const m = mat(0x7d8a96);
  const top = new THREE.Mesh(new THREE.BoxGeometry(ax === bx ? 0.06 : len, 0.06, ax === bx ? len : 0.06), m);
  top.position.set((ax + bx) / 2, y0 + h, (az + bz) / 2);
  zone.add(top);
  const n = Math.ceil(len / 2);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), m);
    p.position.set(ax + (bx - ax) * t, y0 + h / 2, az + (bz - az) * t);
    zone.add(p);
  }
  zone.solid(Math.min(ax, bx) - 0.05, Math.max(ax, bx) + 0.05, Math.min(az, bz) - 0.05, Math.max(az, bz) + 0.05, y0 + h + 0.6);
}

/** Bell for the Naroshankar arch: a lathe profile. */
function bell(zone, x, y, z, s = 1) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector2((0.25 + 0.55 * Math.pow(t, 2.2) + (t > 0.9 ? 0.1 : 0)) * s, (1 - t) * 1.3 * s));
  }
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), cel({ color: 0xb8863a, side: THREE.DoubleSide }));
  const pivot = new THREE.Group();
  b.position.y = -1.3 * s;
  pivot.add(b);
  pivot.position.set(x, y, z);
  zone.add(pivot);
  return pivot;
}

/** Floating diyas drifting downstream; returned so dusk can brighten them. */
function diyas(zone, n, x0, x1, z0, z1, y, seed = 5) {
  const r = rngKit(seed);
  const geo = new THREE.ConeGeometry(0.09, 0.16, 5);
  const m = new THREE.InstancedMesh(geo, flat({ color: 0xffb340, cache: false }), n);
  const leaf = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.12, 0.05, 6), mat(0x6e8f3e, 2), n);
  const items = [];
  const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) items.push({ x: r.range(x0, x1), z: r.range(z0, z1), v: r.range(0.15, 0.35), ph: r.range(0, 6) });
  zone.add(m); zone.add(leaf);
  m.frustumCulled = leaf.frustumCulled = false;
  zone.tick((dt, t) => {
    items.forEach((d, i) => {
      d.x -= d.v * dt;
      if (d.x < x0) d.x = x1;
      const yy = y + Math.sin(t * 1.5 + d.ph) * 0.02;
      M.makeTranslation(d.x, yy + 0.1, d.z); m.setMatrixAt(i, M);
      M.makeTranslation(d.x, yy + 0.02, d.z); leaf.setMatrixAt(i, M);
    });
    m.instanceMatrix.needsUpdate = leaf.instanceMatrix.needsUpdate = true;
  });
  return m;
}

/** Loudspeaker pole and a string of bunting, the sound and colour of a mela. */
function speakerPole(zone, x, z) {
  zone.cyl(0.06, 0.08, 6, x, 0, z, 0x6d6d70, { seg: 6, solid: true });
  for (const ry of [0, Math.PI]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.6, 8, 1, true), mat(0xd8d8d0));
    horn.rotation.set(Math.PI / 2 + 0.3, ry, 0);
    horn.position.set(x, 5.6, z + (ry ? 0.3 : -0.3));
    zone.add(horn);
  }
}

function bunting(zone, ax, az, bx, bz, y = 4.5) {
  const n = 22;
  const cols = [C.saffron, C.marigold, 0xe85a8a, 0x3f9b6e, C.white, C.red];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const s = new THREE.Shape();
    s.moveTo(-0.22, 0); s.lineTo(0.22, 0); s.lineTo(0, -0.45); s.closePath();
    const f = new THREE.Mesh(new THREE.ShapeGeometry(s), cel({ color: cols[i % cols.length], side: THREE.DoubleSide, bands: 2 }));
    f.position.set(ax + (bx - ax) * t, y - Math.sin(t * Math.PI) * 0.7, az + (bz - az) * t);
    f.rotation.y = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
    zone.add(f);
  }
}

/** Akhara camp: gateway with name, tall dharma dhwaja, tents, a dhuni with sadhus. */
function akharaCamp(zone, crowd, cx, cz, name, { look = 'sadhu', flagColor = C.saffron, flip = 1 } = {}) {
  gateway(zone, cx, cz + 9 * flip, { w: 5, h: 4.5, lines: [name], color: C.saffronDeep });
  flag(zone, cx, 0, cz, { pole: 14, color: flagColor, size: 2.4 });
  zone.solid(cx - 0.2, cx + 0.2, cz - 0.2, cz + 0.2, 14);
  for (const [dx, dz, ry] of [[-6, -4, Math.PI / 2], [6, -4, -Math.PI / 2], [-6, 3, Math.PI / 2], [6, 3, -Math.PI / 2], [0, -8, 0]]) {
    tent(zone, cx + dx, cz + dz * flip, { w: 3.6, d: 3.6, h: 2.2, roof: C.saffron, color: C.cloth, ry });
  }
  const fx = cx, fz = cz + 3.5 * flip;
  zone.cyl(0.9, 1.0, 0.25, fx, 0, fz, 0x7a6a5a, { seg: 10 });
  fire(zone, fx, 0.25, fz, 1);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    crowd.add({ x: fx + Math.cos(a) * 2.1, z: fz + Math.sin(a) * 2.1, kind: 'sit', look, face: Math.atan2(-Math.cos(a), -Math.sin(a)) });
  }
  trishul(zone, fx + 1.4, fz - 1.6 * flip);
}

/** A rath for the Shahi Yatra: platform on wheels, canopy, flags, a seated mahant. */
function rath(zone) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 2.6), mat(0xb8862e));
  deck.position.y = 1.1;
  g.add(deck);
  for (const [x, z] of [[-1.8, 1.35], [1.8, 1.35], [-1.8, -1.35], [1.8, -1.35]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 12), mat(C.wood));
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.55, z);
    g.add(w);
  }
  for (const [x, z] of [[-2.2, 1.1], [2.2, 1.1], [-2.2, -1.1], [2.2, -1.1]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), mat(C.gold, 2));
    p.position.set(x, 2.7, z);
    g.add(p);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 4), mat(C.saffron, 2));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.3, 1, 0.75);
  roof.position.y = 4.8;
  g.add(roof);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1), mat(C.red, 2));
  seat.position.set(0, 1.65, 0);
  g.add(seat);
  const guru = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 0.8, 8), mat(C.saffron, 2));
  guru.position.set(0, 2.3, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0x8d5a3b));
  head.position.set(0, 2.85, 0);
  const umb = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.35, 12), mat(C.marigold, 2));
  umb.position.set(0, 3.5, 0);
  g.add(guru, head, umb);
  for (const x of [-2.2, 2.2]) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(1.2, -0.35); s.lineTo(0, -0.7); s.closePath();
    const f = new THREE.Mesh(new THREE.ShapeGeometry(s), cel({ color: C.saffron, side: THREE.DoubleSide }));
    f.position.set(x, 5.5, 0);
    g.add(f);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), mat(C.wood));
    pole.position.set(x, 4.8, 0);
    g.add(pole);
  }
  zone.add(g);
  return g;
}

/** Terrain mesh following zone.base, for the hill site. */
function terrain(zone, size, seg, color) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, zone.base(p.getX(i), p.getZ(i)) - 0.03);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(color, 3));
  m.receiveShadow = true;
  m.userData.ground = true;
  zone.add(m);
}

/** Dutondya Maruti: the two-faced Hanuman standing in the Godavari at Ramkund. Nashik reads its floods off him. */
function dutondyaMaruti(zone, x, z, base = -1.15) {
  zone.box(1.6, 1.0, 1.6, x, base, z, 0x8f8679);
  const g = new THREE.Group();
  const sin = mat(0xe0561e);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.4, 8), sin);
  legs.position.y = 0.7;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 1.3, 8), sin);
  body.position.y = 2.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), sin);
  head.position.y = 3.05;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 8), mat(C.gold, 2));
  crown.position.y = 3.6;
  g.add(legs, body, head, crown);
  // a face on both sides, which is the name: du-tondya, two-mouthed
  for (const sz of [1, -1]) {
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), sin);
    snout.position.set(0, 2.95, sz * 0.36);
    snout.scale.set(1.1, 0.8, 0.8);
    g.add(snout);
  }
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 1.3, 6), sin);
    arm.position.set(sx * 0.66, 1.95, 0);
    arm.rotation.z = sx * 0.12;
    g.add(arm);
  }
  const mace = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat(C.gold, 2));
  mace.position.set(0.75, 1.2, 0.2);
  g.add(mace);
  const garland = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 5, 14), mat(C.marigold, 2));
  garland.rotation.x = Math.PI / 2 - 0.3;
  garland.position.y = 2.45;
  g.add(garland);
  g.position.set(x, base + 1.0, z);
  zone.add(g);
}

/** Ahilyabai Holkar bridge: masonry arches over the river, downstream of Ramkund. Runs along z. */
function holkarBridge(zone, x, z0, z1, deck = 3.6) {
  const stone = mat(0xa89a88), dark = mat(0x8f8270);
  const len = Math.abs(z1 - z0), zc = (z0 + z1) / 2;
  const d = new THREE.Mesh(new THREE.BoxGeometry(9, 0.8, len), stone);
  d.position.set(x, deck - 0.4, zc);
  d.receiveShadow = true;
  zone.add(d);
  zone.solid(x - 4.5, x + 4.5, Math.min(z0, z1), Math.max(z0, z1), deck);
  const span = 8;
  for (let zz = Math.min(z0, z1) + 2; zz < Math.max(z0, z1); zz += span) {
    zone.box(7.6, deck - 0.8 + 1.2, 1.6, x, -1.2, zz, 0x9a8c7a, { m: dark });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(span / 2 - 0.8, 0.5, 6, 14, Math.PI), stone);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(x + 4.55, deck - 3.6, zz + span / 2);
    zone.add(arch);
    const arch2 = arch.clone();
    arch2.position.x = x - 4.55;
    zone.add(arch2);
  }
  for (const sx of [-4.3, 4.3]) {
    const par = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, len), stone);
    par.position.set(x + sx, deck + 0.45, zc);
    zone.add(par);
    for (let zz = Math.min(z0, z1) + 4; zz < Math.max(z0, z1); zz += 12) streetLampAt(zone, x + sx, zz, deck);
  }
  sign(zone, ['अहिल्याबाई होळकर पूल', 'Ahilyabai Holkar Bridge'], x, Math.max(z0, z1) + 0.6, { w: 4, h: 0.9, y: deck + 1.2, posts: false, bg: '#24305e' });
}

function streetLampAt(zone, x, z, y) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 6), mat(0x5a5a60));
  pole.position.set(x, y + 2, z);
  zone.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), zone.light(flat({ color: 0xd0d0c8, cache: false }), 0xd0d0c8, 0xffc060));
  head.position.set(x, y + 4.1, z);
  zone.add(head);
}

/** Auto-rickshaw: black body, yellow hood.  Faces +z. */
function autoRickshaw(zone) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 2.5), mat(0x1e2a24));
  body.position.y = 0.75;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.8, 1.9), mat(0xf2c41e));
  hood.position.set(0, 1.6, -0.2);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.5), mat(0x1e2a24));
  nose.position.set(0, 0.85, 1.35);
  g.add(body, hood, nose);
  for (const [wx, wz] of [[0, 1.4], [-0.6, -0.8], [0.6, -0.8]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.15, 10), mat(0x1a1a1a));
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.25, wz);
    g.add(w);
  }
  zone.add(g);
  return g;
}

/** Wooden river boat, bobbing at a mooring. */
function boat(zone, x, z, y, ry, color = 0x3a6a8a) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.45, 5, 8, 1, false, 0, Math.PI), mat(color));
  hull.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  hull.rotation.order = 'ZXY';
  hull.scale.set(1, 1, 0.6);
  g.add(hull);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.1, 5), mat(0x6a4028));
  rim.position.y = 0.02;
  g.add(rim);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
  const ph = x * 0.3;
  zone.tick((dt, t) => { g.position.y = y + Math.sin(t * 1.2 + ph) * 0.05; g.rotation.z = Math.sin(t * 0.9 + ph) * 0.04; });
}

/** Gate leaves that shut at night: a door mesh plus a collider that only exists while closed. */
function nightDoors(zone, x, z, w, h, closed, ry = 0) {
  const door = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), mat(0x5a3420));
  door.position.set(x, h / 2, z);
  door.rotation.y = ry;
  zone.add(door);
  for (let i = -2; i <= 2; i++) {
    const stud = new THREE.Mesh(new THREE.BoxGeometry(0.08, h * 0.9, 0.24), mat(C.gold, 2));
    stud.position.set(x + Math.cos(ry) * i * (w / 5), h / 2, z - Math.sin(ry) * i * (w / 5));
    stud.rotation.y = ry;
    door.userData.studs = (door.userData.studs || []).concat(stud);
    zone.add(stud);
  }
  const hw = Math.abs(Math.cos(ry)) * w / 2 + 0.15, hd = Math.abs(Math.sin(ry)) * w / 2 + 0.15;
  zone.solid(x - hw, x + hw, z - hd, z + hd, h, undefined, closed);
  zone.tick((dt, t, hour) => {
    const shut = closed(hour);
    door.visible = shut;
    door.userData.studs.forEach((s) => { s.visible = shut; });
  });
}

/**
 * A procession that moves along `path` on a timetable.  keys = [[hour, u], ...]:
 * between two keys u is interpolated; outside the first and last key nobody is
 * there.  Returns the follow handle the crowd's members hang off.
 */
function timetable(zone, path, keys) {
  const f = { path, u: 0, on: false, moving: false, dir: 1 };
  zone.tick((dt, t, h) => {
    f.on = h >= keys[0][0] && h <= keys[keys.length - 1][0];
    if (!f.on) return;
    let k = 0;
    while (k < keys.length - 2 && keys[k + 1][0] < h) k++;
    const [h0, u0] = keys[k], [h1, u1] = keys[k + 1];
    const a = h1 > h0 ? (h - h0) / (h1 - h0) : 0;
    f.u = u0 + (u1 - u0) * Math.min(Math.max(a, 0), 1);
    f.moving = u1 !== u0 && a > 0 && a < 1;
    if (u1 !== u0) f.dir = u1 > u0 ? 1 : -1;
  });
  return f;
}

/** The Monday palkhi of Trimbakeshwar: bearers, drummers, an umbrella and a crowd behind. */
function palkhiProcession(zone, crowd, f) {
  const pk = palkhi(zone);
  const along = Crowd.along;
  zone.tick(() => {
    pk.visible = f.on;
    if (!f.on) return;
    const q = along(f.path, f.u);
    pk.position.set(q.x, zone.heightAt(q.x, q.z, 5), q.z);
    pk.rotation.y = Math.atan2(q.dx, q.dz) + (f.dir < 0 ? Math.PI : 0);
    pk.position.y += f.moving ? Math.abs(Math.sin(performance.now() / 160)) * 0.04 : 0;
  });
  const show = () => f.on;
  for (const [ox, oz] of [[-0.55, 1.9], [0.55, 1.9], [-0.55, -1.9], [0.55, -1.9]]) crowd.add({ x: 0, z: 0, kind: 'carry', look: 'white', follow: f, ox, oz, show });
  for (let i = 0; i < 3; i++) crowd.add({ x: 0, z: 0, kind: 'drum', look: 'white', follow: f, ox: (i - 1) * 0.9, oz: 5, show });
  crowd.add({ x: 0, z: 0, kind: 'walk', look: 'priest', follow: f, ox: 0, oz: 3.2, show });
  const r = crowd.r;
  for (let i = 0; i < 40; i++) crowd.add({ x: 0, z: 0, kind: i % 5 ? 'walk' : 'pray', follow: f, ox: r.range(-2.6, 2.6), oz: -3 - r.range(0, 16), show });
  // the umbrella over the god
  const umb = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.5, 14), mat(C.saffron, 2));
  zone.add(umb);
  zone.tick(() => {
    umb.visible = f.on;
    if (f.on) { umb.position.copy(pk.position); umb.position.y += 3.6; }
  });
  return pk;
}

/* ------------------------------- sites ------------------------------- */

const BUILD = {
  ramkund(z) {
    /* Laid out from OpenStreetMap (geo/ramkund.json, made by tools/osm2site.py), so the
     * river, the kunds, the ghat steps, the streets, the bridge and every mapped building
     * stand where they really are.  Origin: the Ramkund crossing.  The frame is turned
     * 90 degrees (z.rot): local -z is true EAST, +x is SOUTH, +z is WEST, -x is NORTH.
     *
     * The Godavari comes in from the north-west, passes under the Ahilyabai Holkar bridge
     * into the wide pool (Gandhi Talav), and runs on due south in a stone channel some
     * 22 m wide: that channel, with its chain of kunds, is the Ramkund ghat.  The temples
     * stand on the east bank and face west across the water. */
    const geo = RK;
    z.rot = THREE.MathUtils.degToRad(geo.rot);
    const [gx0, gx1, gz0, gz1] = geo.bounds;
    z.bounds = { x0: gx0 + 3, x1: gx1 - 3, z0: gz0 + 3, z1: gz1 - 3 };
    const T = mapTerrain(z, geo);
    streets(z, geo);
    const byName = (n) => geo.buildings.find((b) => b.name === n);
    const fp = (n) => footprint(byName(n).p);
    // the channel's two banks at a given x: walk out from the middle until the water ends
    const bank = (x, from, dir) => { let zz = from; while (T.inWater(x, zz) && Math.abs(zz - from) < 60) zz += dir * 0.25; return zz; };
    const mid = (x) => { for (let zz = -30; zz < 30; zz += 0.5) if (T.inWater(x, zz)) return zz + 5; return 0; };
    const cz0 = mid(14), wBank = bank(14, cz0, 1), eBank = bank(14, cz0, -1);   // west (+z) and east (-z) banks at the kund

    for (const b of geo.bridges) bridgeDeck(z, b.p, { deckY: b.name ? 0.3 : 0.05, span: b.name ? 11 : 30 });

    // ---- Ramkund: the first kund below the crossing, ~27 m of the channel, built 1696 by Chitrarao Khatav
    for (const [x, zz] of [[1.5, eBank - 1.4], [27, eBank - 1.4], [1.5, wBank + 1.4], [27, wBank + 1.4]]) chhatri(z, x, 0, zz, 0.7);
    sign(z, ['रामकुंड', 'RAMKUND'], 14, wBank + 2.2, { w: 4, h: 1.1, y: 1.2, bg: '#7a2a1a', ry: 0 });
    z.box(0.8, 2.0, eBank - wBank + 2, 28, -2.2, (eBank + wBank) / 2, C.stone, { solid: false });   // the low cross-wall closing the kund downstream
    z.poi(14, (eBank + wBank) / 2, 12, 'Ramkund', 'Ramkund is the kund in the stone channel just below this crossing, about 27 m long. Rama is believed to have bathed here. It was built in 1696 by Chitrarao Khatav, a landholder of Khatav in Satara, and repaired by Gopikabai, mother of the Peshwa Madhavrao. It holds the Asthivilaya Tirth, where families immerse the ashes of their dead. During the Amrit Snan the Vaishnav akharas bathe here in procession; walk down the ghat steps and into the water for a holy dip.');

    // ---- Dutondya Maruti on the west steps of the kund, and the Goda aarti platform above him
    const dmZ = wBank - 2.2;
    dutondyaMaruti(z, 9, dmZ, T.base(9, dmZ) - 1.0);
    z.poi(9, wBank + 1, 5, 'Dutondya Maruti', 'The "two-mouthed" Hanuman standing on the Ramkund steps, with a face on each side. He is Nashik\'s flood gauge: when the Godavari rises to his waist the city talks of flood, when it reaches his neck the ghats are under water.');
    const dais = { x: 16, z: wBank + 3.2 };
    z.box(8, 0.4, 2.6, dais.x, 0, dais.z, 0xe8dcc4);
    for (const x of [dais.x - 4.4, dais.x + 4.4]) { z.cyl(0.08, 0.08, 3.2, x, 0.4, dais.z, C.gold, { seg: 6 }); bell(z, x, 3.4, dais.z, 0.25); }
    z.poi(dais.x, dais.z, 5, 'Goda Aarti · 6:30 pm', 'Every evening at about 6:30, and again at 7:30 in the morning, priests stand on this platform above Ramkund and wave tiered brass lamps over the Godavari while bells and conches sound. Pilgrims float leaf-cup diyas down the channel. Press J to jump to the next aarti.');
    const aartiOn = any(win(18.5, 19.3), win(7.5, 8.0));
    z.sounds.push({ kind: 'bells', x: dais.x, z: dais.z, r: 60, when: aartiOn });
    z.sounds.push({ kind: 'conch', x: dais.x, z: dais.z, r: 80, at: [18.5, 7.5] });
    z.glows.push({ x: dais.x, y: 2.4, z: dais.z - 0.6, c: 0xffa030, i: 3 });
    const PARA = [[-6, eBank - 2.2], [6, eBank - 2.2], [22, eBank - 2.2], [36, eBank - 2.2], [-4, wBank + 2.6], [32, wBank + 2.6], [44, wBank + 2.6]];
    const pcol = [C.saffron, C.white, C.red, C.marigold, 0x3f9b6e];
    PARA.forEach(([x, zz], i) => parasol(z, x, zz, pcol[i % pcol.length], 2.0));

    // ---- Ganga-Godavari Mandir at the head of the channel, facing the water to its east
    { const f = fp('Ganga Godavari Mandir');
      temple(z, { x: f.x, z: f.z, w: 4, d: 4, h: 3.2, spire: 5, color: 0xd8c8a8, mandap: false, dir: -1, deity: (zn, o) => {
        const top = altar(zn, { x: o.x, y: o.y, z: o.z, ry: facing(o.dir), w: 1.5, h: 0.6, d: 0.9 });
        murti(zn, { x: o.x, y: top, z: o.z, ry: facing(o.dir), H: 0.9, skin: 0xe8c8a0, dress: 0xf6f1e6, blouse: 0x2f8fb8, goddess: true, hands: ['kalash', 'lotus'], crown: 'goddess', mark: 'kumkum', seat: false });
      } });
      z.poi(f.x, f.z - 3, 5, 'Ganga-Godavari Mandir', 'The small shrine of Ganga-Godavari at the head of the Ramkund channel. Local tradition says its doors open only during Simhastha, once in twelve years, for the length of the mela.'); }

    // ---- Kapaleshwar Mahadev up on its rise east of the channel, its steps coming down to the west
    const kf = fp('Sri Kapaleshwar Mahadev Mandir');
    const kTop = stairs(z, { x: kf.x, zStart: kf.z + kf.d / 2 + 7.2, y0: 0, w: 5, n: 17, rise: 0.2, run: 0.42, dir: -1 });
    z.box(kf.w + 4, kTop, kf.d + 2, kf.x, 0, kf.z, C.stone);
    const kt = temple(z, { x: kf.x, z: kf.z - 1, y: kTop, w: 5, d: 5, h: 4, spire: 9, color: 0xa89884, mandap: true, mandapLen: 4, dir: 1, deity: (zn, o) => { linga(zn, { x: o.x, y: o.y, z: o.z, ry: facing(o.dir), s: 1 }); nagaHood(zn, o.x, o.y + 0.2, o.z, facing(o.dir), 1); sanctumDress(zn, o); } });
    mandapDress(z, kt, { x: kf.x, dir: 1, shiva: true, y: kTop });
    sign(z, ['कपालेश्वर महादेव', 'KAPALESHWAR'], kf.x - 4.5, kf.z + kf.d / 2 + 7.8, { w: 3.6, h: 1, y: 1.2 });
    z.poi(kf.x, kf.z + kf.d / 2 + 5, 6, 'Kapaleshwar Mahadev', 'The Shiva temple on the rise east of Ramkund, up a flight of stone steps from the ghat road. It is unusual for having no Nandi in front of the deity: tradition says Nandi was Shiva\'s guru at this spot, so he does not sit before him here.');

    // ---- Shree Ahilyaram Mandir: the long walled compound on the east bank
    { const f = fp('Shree Ahilyaram Mandir');
      compound(z, { x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2, h: 2.6, color: 0xc8a882, gates: [{ side: 's', at: f.x, w: 3.4 }] });
      temple(z, { x: f.x, z: f.z - 2, w: 5, d: 5, h: 4, spire: 7, color: 0xc0a080, mandap: false, dir: 1 });
      z.poi(f.x, f.z + f.d / 2 + 2, 5, 'Shree Ahilyaram Mandir', 'A Rama temple in a long walled compound on the east bank of the Ramkund channel, associated with the Maratha queen Ahilyabai Holkar, who built ghats and temples all over India.'); }

    // ---- Naroshankar (Rameshwar) temple at the south end of the east bank, and its great bell
    const nf = fp('Rameshwara Temple');
    compound(z, { x0: nf.x - nf.w / 2, x1: nf.x + nf.w / 2, z0: nf.z - nf.d / 2, z1: nf.z + nf.d / 2, h: 2.4, color: 0xc8a882, gates: [{ side: 's', at: nf.x, w: 3.2 }] });
    // the temple on a high platform whose sides are carved with elephants, lions, tigers and monkeys
    z.box(8.4, 1.2, 6, nf.x, 0, nf.z, 0xb89470);
    stairs(z, { x: nf.x, zStart: nf.z + 3 + 2.4, y0: 0, w: 2.4, n: 6, rise: 0.2, run: 0.4, color: 0xc0a080, dir: -1 });
    const kinds = ['elephant', 'lion', 'monkey', 'elephant', 'lion', 'monkey'];
    for (let k = 0; k < 6; k++) {
      carvedAnimal(z, nf.x - 4.25, 0.25, nf.z - 2.4 + k * 0.95, kinds[k], -Math.PI / 2, 0.55, 0xa88460);
      carvedAnimal(z, nf.x + 4.25, 0.25, nf.z - 2.4 + k * 0.95, kinds[5 - k], Math.PI / 2, 0.55, 0xa88460);
    }
    temple(z, { x: nf.x, z: nf.z - 0.5, y: 1.2, w: 5, d: 4, h: 4, spire: 8, color: 0xb89470, mandap: false, dir: 1, deity: (zn, o) => { linga(zn, { x: o.x, y: o.y, z: o.z - 0.3, ry: facing(o.dir), s: 0.9 }); nagaHood(zn, o.x, o.y + 0.2, o.z - 0.3, facing(o.dir), 0.9); } });
    for (const [cx, cz] of [[nf.x - nf.w / 2, nf.z - nf.d / 2], [nf.x + nf.w / 2, nf.z - nf.d / 2], [nf.x - nf.w / 2, nf.z + nf.d / 2], [nf.x + nf.w / 2, nf.z + nf.d / 2]]) chhatri(z, cx, 2.4, cz, 0.75, 0xc8a882);
    // the bell arch over the gate on the river side
    const gz = nf.z + nf.d / 2 + 0.6, bp = mat(0xb89470);
    for (const sx of [-1.8, 1.8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.6, 0.6), bp); p.position.set(nf.x + sx, 2.8, gz); z.add(p); z.solid(nf.x + sx - 0.3, nf.x + sx + 0.3, gz - 0.3, gz + 0.3, 5.6); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.6, 0.8), bp); beam.position.set(nf.x, 5.9, gz); z.add(beam);
    const nbell = bell(z, nf.x, 5.6, gz, 1.15);
    let swing = 0;
    z.tick((dt, t) => { swing *= Math.exp(-0.6 * dt); nbell.rotation.x = Math.sin(t * 3.2) * swing; });
    z.on(nf.x, gz + 1.2, 'Ring the Naroshankar bell', (api) => { swing = 0.35; api.bell(); api.toast('टण्ण्… the great bell rings out over the ghats'); });
    z.poi(nf.x, gz + 1.5, 6, 'Naroshankar Temple & Bell', 'The Rameshwar temple, known as Naroshankar after its builder Naroshankar Rajebahadur, 1747, at the south end of the Ramkund ghat on the east bank. It stands on a high platform carved with elephants, lions, tigers and monkeys. The bronze bell, about six feet across, is said to have come from the Portuguese after the Maratha victory at Vasai in 1739. When flood water reaches the bell, Nashik is in flood. Press E under the arch to ring it.');

    // ---- across the water on the west bank: the samadhi shrine, the memorial dome, the pool's boats
    { const f = fp('Sri Yashwantrao Maharaj Samadhi Mandir');
      z.cyl(3.6, 3.8, 3.2, f.x, 0, f.z, 0xe8dcc4, { seg: 8, solid: true });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf0e8d8)); dome.position.set(f.x, 3.2, f.z); z.add(dome);
      z.poi(f.x, f.z, 6, 'Yashwantrao Maharaj Samadhi', 'The domed samadhi shrine of Yashwantrao Maharaj on the west bank, between the Ramkund channel and the pool.'); }
    { const gx = -75, gzz = 57.5;
      z.cyl(8.2, 8.6, 1.0, gx, 0, gzz, 0xd8ccb4, { seg: 24, solid: true });
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; z.cyl(0.3, 0.3, 4.2, gx + Math.cos(a) * 7.4, 1.0, gzz + Math.sin(a) * 7.4, 0xf0e8d8, { seg: 6 }); }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf4efe4)); dome.position.set(gx, 5.2, gzz); dome.scale.y = 0.55; z.add(dome);
      z.poi(gx, gzz, 10, 'Gandhi Talav', 'The wide pool below the Ahilyabai Holkar bridge is called Gandhi Talav: Mahatma Gandhi\'s ashes were immersed in the Godavari here in 1948. The round domed pavilion stands at its edge, beside the Ramkund channel.'); }
    for (const [x, zz, ry, c] of [[-20, 90, 0.3, 0x3a6a8a], [-30, 104, -0.2, 0xb84a2a], [-46, 120, 0.1, 0x2f7a5a], [-12, 74, 1.4, 0x3a6a8a]]) if (T.inWater(x, zz)) boat(z, x, zz, -2.1, ry, c);
    z.poi(-9.6, 63.9, 5, 'Ram Kund Boating', 'Rowing boats for hire on Gandhi Talav.');

    // ---- Sundar Narayan at the west end of the Holkar bridge, facing east to catch the equinox sunrise
    const snx = -94, snz = 262;
    const st = temple(z, { x: snx, z: snz, w: 6, d: 5, h: 4.5, spire: 7, color: 0xc0a080, mandap: true, mandapLen: 4, dir: -1, deity: (zn, o) => {
      const top = altar(zn, { x: o.x, y: o.y, z: o.z, ry: facing(o.dir), w: 3.4, h: 0.9, d: 1.1 });
      murti(zn, { x: o.x, y: top, z: o.z, ry: facing(o.dir), H: 1.15, arms: 4, hands: ['chakra', 'conch', 'gada', 'lotus'] });
      murti(zn, { x: o.x - 1.1, y: top, z: o.z, ry: facing(o.dir), H: 0.82, goddess: true, dress: 0xc81e2e, blouse: 0xe8b84a, hands: ['lotus', 'varada'], crown: 'goddess', mark: 'kumkum', halo: false });
      murti(zn, { x: o.x + 1.1, y: top, z: o.z, ry: facing(o.dir), H: 0.82, goddess: true, skin: 0xf0e6d8, dress: 0xf6f1e6, blouse: 0xf6f1e6, hands: ['veena', 'varada'], crown: 'goddess', mark: 'kumkum', halo: false });
      sanctumDress(zn, o);
    } });
    mandapDress(z, st, { x: snx, dir: -1 });
    z.poi(snx, snz - 6, 7, 'Sundarnarayan Temple', 'A Vishnu temple of 1756 at the west end of the Ahilyabai Holkar bridge, built by Gangadhar Yashwant Chandrachud. It faces east: around 21 March the rising sun shines straight onto the idol. Sundar Narayan stands four-armed with conch, discus, mace and lotus, Lakshmi on his right and Saraswati with her veena on his left.');
    z.poi(-120, 190, 10, 'Ahilyabai Holkar Bridge', 'The road bridge over the Godavari just upstream of Ramkund, named for the Maratha queen Ahilyabai Holkar. From its parapet you see the pool, the channel and the aarti below.');

    // ---- every other mapped building: the small shrines as shrines, the rest as houses
    const special = new Set(['Ganga Godavari Mandir', 'Sri Kapaleshwar Mahadev Mandir', 'Shree Ahilyaram Mandir', 'Rameshwara Temple', 'Sri Yashwantrao Maharaj Samadhi Mandir']);
    const near = (b, x, zz, r) => { const f = footprint(b.p); return Math.hypot(f.x - x, f.z - zz) < r; };
    const rest = geo.buildings.filter((b) => !special.has(b.name) && !near(b, snx, snz, 9) && !near(b, -75, 57.5, 10) && !near(b, kf.x, kf.z, 16));
    for (const b of rest.filter((b) => b.temple)) {
      const f = footprint(b.p);
      temple(z, { x: f.x, z: f.z, w: Math.max(3, Math.min(6, f.w)), d: Math.max(3, Math.min(6, f.d)), h: 3.2, spire: 4.5, color: 0xd0bc9c, mandap: false, dir: f.z < (eBank + wBank) / 2 ? 1 : -1 });
      if (b.name) z.landmarks.push({ x: f.x, y: 3, z: f.z, name: b.name });
    }
    houses(z, rest.filter((b) => !b.temple), { seed: 21 });
    // and the town the map has not drawn yet, along the real streets
    const allFoot = geo.buildings.map((b) => b.p);
    const keepOut = [[kf.x, kf.z, 18], [nf.x, nf.z, 26], [snx, snz, 12], [-75, 57.5, 12], [dais.x, dais.z, 6]];
    const taken = (x, zz) => T.inWater(x, zz) || T.bankDist(x, zz) < 9 || allFoot.some((p) => pip(p, x, zz)) ||
      keepOut.some(([kx, kz, r]) => Math.hypot(x - kx, zz - kz) < r) || geo.bridges.some((b) => pip(b.p, x, zz));
    const fill = frontages(z, geo, { taken, seed: 33 });
    houses(z, fill.list, { seed: 34 });
    // shop boards on the fronts nearest the ghat
    const shops = [['पूजा साहित्य'], ['प्रसाद भांडार'], ['चहा · नाश्ता'], ['मिठाई'], ['धर्मशाळा'], ['भोजनालय'], ['फोटो स्टुडिओ'], ['तांब्याची भांडी'], ['फुले हार'], ['पुस्तके']];
    fill.list.filter((f) => Math.hypot(f.front.x - 10, f.front.z) < 90).slice(0, 14).forEach((f, i) => sign(z, shops[i % shops.length], f.front.x, f.front.z, { w: 2.6, h: 0.7, y: 2.6, ry: f.front.ry, posts: false }));

    // ---- the ghat's furniture
    deepstambh(z, -2, wBank + 5, 6);
    for (const [x, zz] of [[0, wBank + 7], [30, wBank + 7], [0, eBank - 7], [30, eBank - 7]]) streetLamp(z, x, zz);
    toran(z, 0, eBank - 0.8, 28, eBank - 0.8, 4); toran(z, 0, wBank + 0.8, 28, wBank + 0.8, 4);
    sign(z, ['सिंहस्थ कुंभमेळा २०२७', 'Simhastha Kumbh Mela · Nashik'], 6, wBank + 9, { w: 5, h: 1.5, y: 2.2, ry: 0 });
    for (const x of [-10, 20, 46]) speakerPole(z, x, wBank + 6);
    cow(z, 40, wBank + 10, { range: 8, seed: 31 }); cow(z, -20, eBank - 10, { range: 8, color: 0xc8c0b4, seed: 32 });
    for (const [x, zz] of [[4, wBank + 1.4], [24, wBank + 1.4], [10, eBank - 1.4]]) offerings(z, x, zz, Math.round(x));
    chappalStand(z, kf.x + 3, kf.z + kf.d / 2 + 8.4, 0, 6);
    // no backdrop hills: Panchavati is flat town for a kilometre round, and the real streets run to the zone edge

    // ---- people
    const crowd = new Crowd(z, 900, 101);
    const S = sampler(7);
    const kund = (x, zz) => x > 0 && x < 27 && T.inWater(x, zz);
    const wet = (lo, hi) => (x, zz) => { const y = T.base(x, zz); return T.inWater(x, zz) && y <= lo && y >= hi; };
    for (const [x, zz] of S(70, 0, 27, eBank, wBank, (x, zz) => kund(x, zz) && T.base(x, zz) < -1.9)) crowd.add({ x, z: zz, y: T.base(x, zz), kind: 'bathe' });
    for (const [x, zz] of S(70, 0, 27, eBank, wBank, (x, zz) => kund(x, zz) && T.base(x, zz) < -1.9)) crowd.add({ x, z: zz, y: T.base(x, zz), kind: 'bathe', show: win(4, 10.5) });
    for (const [x, zz] of S(60, -40, 60, eBank, wBank, wet(-0.2, -1.6))) crowd.add({ x, z: zz, y: T.base(x, zz), kind: crowd.r.chance(0.3) ? 'pray' : 'stand', face: zz > cz0 ? 0 : Math.PI });
    for (const [x, zz] of S(130, -6, 40, cz0, wBank, wet(-0.2, -1.7))) crowd.add({ x, z: zz, y: T.base(x, zz), kind: 'sit', face: 0, show: win(18.1, 19.6) });
    for (let i = 0; i < 5; i++) crowd.add({ x: dais.x - 3.2 + i * 1.6, z: dais.z, y: 0.4, kind: 'aarti', look: 'priest', face: 0, show: aartiOn });
    for (let i = 0; i < 3; i++) crowd.add({ x: dais.x - 3 + i * 3, z: dais.z + 1.0, y: 0.4, kind: 'drum', look: 'priest', face: 0, show: aartiOn });
    for (const [x, zz] of PARA) {
      crowd.add({ x, z: zz, kind: 'sit', look: 'priest', face: zz > cz0 ? 0 : Math.PI, show: win(5.5, 20) });
      for (let k = 0; k < 4; k++) { const a = k * 1.4; crowd.add({ x: x + Math.cos(a) * 1.3, z: zz + Math.sin(a) * 1.1, kind: 'sit', face: Math.atan2(-Math.cos(a), -Math.sin(a)), show: win(8, 14) }); }
    }
    crowd.scatter(80, -10, 50, wBank + 1.5, wBank + 12, { kind: 'pray', face: 0, show: win(18.2, 19.5) });
    crowd.scatter(60, -40, 60, wBank + 1.5, wBank + 14, { show: busy });
    crowd.scatter(50, -40, 60, eBank - 14, eBank - 1.5, { show: busy });
    // streams along the real streets nearest the ghat, there and back
    for (const r of geo.roads.filter((r) => !r.bridge && r.p.some(([x, zz]) => Math.hypot(x - 10, zz) < 60)).slice(0, 6)) {
      const path = [...r.p, ...r.p.slice().reverse().map(([x, zz]) => [x + 1.6, zz + 1.6])];
      crowd.stream(30, path, { show: busy });
    }
    // the Vaishnav akharas come down the west bank road to the kund at dawn on snan day
    const akhara = Object.assign([[-40, wBank + 8], [12, wBank + 8], [12, wBank - 1.5], [24, wBank - 1.5], [24, wBank + 6], [-40, wBank + 6]], { spread: 1.4 });
    crowd.stream(120, akhara, { look: 'sadhu', speed: 0.9, show: win(5, 9) });
    crowd.stream(20, akhara, { look: 'naga', speed: 0.9, show: win(5, 9) });
    z.sounds.push({ kind: 'dhol', x: 10, z: wBank + 8, r: 80, when: win(5, 9) });
    const dy = diyas(z, 140, 0, 60, eBank + 2, wBank - 2, -1.78);
    z.tick((dt, t, h) => { dy.visible = within(h, 17.6, 22.5) || within(h, 4, 7.2); });

    z.events = [
      { name: 'Brahma muhurta snan', from: 4, to: 6, text: 'Pre-dawn bathing, the most auspicious hour. The ghats fill in the dark.' },
      { name: 'Vaishnav akhara Amrit Snan', from: 5, to: 9, text: 'Nirmohi, Digambar and Nirvani akharas march down to Ramkund to bathe (procession order and hours are fixed by the mela authority each snan day; shown here as an illustration).' },
      { name: 'Morning Goda aarti', from: 7.5, to: 8 },
      { name: 'Pind daan rituals', from: 8, to: 14, text: 'Families sit with ghat priests to offer pinda for their ancestors.' },
      { name: 'Goda Maha Aarti', from: 18.5, to: 19.3, text: 'Lamps, bells and conches at Ramkund beside Dutondya Maruti. Floating diyas on the river.' },
      { name: 'Diyas on the river', from: 19.3, to: 22.5, text: 'After the aarti, families keep floating leaf-cup lamps; the ghat stays busy late.' },
    ];
    // where the name plates go, and what the crowd turns to look at
    LABELS.ramkund = [
      [14, 0, (eBank + wBank) / 2, 'रामकुंड', 'Ramkund', null],
      [9, 1.5, dmZ, 'दुतोंड्या मारुती', 'Dutondya Maruti', null],
      [nf.x, 7, nf.z, 'नारोशंकर मंदिर', 'Naroshankar Temple', null],
      [kf.x, 9, kf.z, 'कपालेश्वर महादेव', 'Kapaleshwar Mahadev', null],
      [snx, 6, snz, 'सुंदरनारायण मंदिर', 'Sundarnarayan Temple', null],
      [fp('Ganga Godavari Mandir').x, 4, fp('Ganga Godavari Mandir').z, 'गंगा गोदावरी मंदिर', 'Ganga-Godavari Temple', null],
      [-120, 3, 190, 'अहिल्याबाई होळकर पूल', 'Ahilyabai Holkar Bridge', null],
      [dais.x, 1.2, dais.z, 'गोदा आरती', 'Goda Aarti', null],
      [-75, 6, 57.5, 'गांधी तलाव', 'Gandhi Talav', null],
    ];
    z.focus = [14, (eBank + wBank) / 2];
    z.spawn = { x: 26, z: wBank + 7, yaw: 0 };   // on the west bank above the kund, looking east across Ramkund to the temples
  },

  kalaram(z) {
    // Proportions from the Nashik district gazetteer page: built 1782 by Sardar Rangarao Odhekar,
    // a 17 ft wall of plain dressed stone round an enclosure 245 x 105 ft, a separate sabhamandap
    // 75 x 31 x 12 ft open on all sides, the temple 24 x 13 m, standing black stone images about 2 ft tall.
    z.spawn = { x: 0, z: 36, yaw: 0 };
    z.bounds = { x0: -40, x1: 40, z0: -56, z1: 52 };
    ground(z, 240);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(32, 75), mat(0xc9b9a0, 2));
    yard.rotation.x = -Math.PI / 2; yard.position.set(0, 0.01, -12.5);
    z.add(yard);
    const W = 5.2;
    compound(z, { x0: -16, x1: 16, z0: -50, z1: 25, h: W, color: 0x6b6670, gates: [{ side: 's', at: 0, w: 6 }] });
    gateway(z, 0, 25, { w: 6, h: 7, color: 0x5d5862, lines: ['श्री काळाराम मंदिर', 'Shri Kalaram Mandir'] });
    const shut = (h) => !within(h, 5.25, 22);
    nightDoors(z, 0, 25, 6, 6.8, shut);
    z.box(9, 2.4, 1.2, 0, 8.2, 25, 0x6b6670, { solid: false });   // the nagarkhana over the gate
    for (let i = 0; i < 3; i++) shikhara(z, { x: -3 + i * 3, y: 10.6, z: 25, half: 0.7, height: 2, tiers: 3, minis: false, color: 0x6b6670 });
    for (const sx of [-6, 6]) deepstambh(z, sx, 21.5, 6);

    // the cloister: 48 pillars down each long wall, 96 in all, under a flat stone roof
    const pm = mat(0x5d5862);
    for (const side of [-1, 1]) {
      const px = side * 14.4;
      for (let i = 0; i < 48; i++) {
        const pz = -48.6 + i * (71.6 / 47);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 3.2, 8), pm);
        p.position.set(px, 1.6, pz); p.castShadow = true; z.add(p);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.55), pm); cap.position.set(px, 3.15, pz); z.add(cap);
        z.solid(px - 0.21, px + 0.21, pz - 0.21, pz + 0.21, 3.2);
      }
      z.box(2.2, 0.4, 73, side * 15.0, 3.2, -12.5, 0x5d5862, { solid: false });
      z.solid(side * 13.9, side * 16, -49.5, 24.5, 3.6, 3.2);
    }
    z.poi(-13, -10, 3.5, 'The cloister · 96 pillars', 'A pillared verandah runs round the inside of the enclosure wall; local accounts count 96 pillars in it. Pilgrims sit in its shade between darshans, and families eat here after the aarti.');

    // the sabhamandap: a separate hall, open on every side, 23 x 9.5 m and 3.7 m to the roof
    const SM = { z0: -4.5, z1: 18.5, hw: 4.75, h: 3.7 };
    z.box(SM.hw * 2 + 0.4, 0.3, SM.z1 - SM.z0 + 0.4, 0, 0, (SM.z0 + SM.z1) / 2, 0x6d6872);
    for (const px of [-4.4, -1.5, 1.5, 4.4]) for (let k = 0; k <= 8; k++) {
      const pz = SM.z0 + 0.4 + k * ((SM.z1 - SM.z0 - 0.8) / 8);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), pm); base.position.set(px, 0.5, pz); z.add(base);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, SM.h - 0.9, 8), pm); p.position.set(px, 0.7 + (SM.h - 0.9) / 2, pz); p.castShadow = true; z.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.4), pm); cap.position.set(px, SM.h - 0.1, pz); z.add(cap);
      z.solid(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2, SM.h);
    }
    z.box(SM.hw * 2 + 0.8, 0.35, SM.z1 - SM.z0 + 0.8, 0, SM.h, (SM.z0 + SM.z1) / 2, 0x5d5862, { solid: false });
    z.box(SM.hw * 2 + 0.8, 0.5, 0.2, 0, SM.h + 0.35, SM.z0 - 0.3, 0x5d5862, { solid: false });
    z.box(SM.hw * 2 + 0.8, 0.5, 0.2, 0, SM.h + 0.35, SM.z1 + 0.3, 0x5d5862, { solid: false });
    for (const sx of [-1, 1]) z.box(0.2, 0.5, SM.z1 - SM.z0 + 0.8, sx * (SM.hw + 0.3), SM.h + 0.35, (SM.z0 + SM.z1) / 2, 0x5d5862, { solid: false });
    z.solid(-SM.hw - 0.4, SM.hw + 0.4, SM.z0 - 0.4, SM.z1 + 0.4, SM.h + 0.9, SM.h);
    z.poi(0, 7, 5, 'Sabhamandap', 'A separate hall in front of the temple, 75 by 31 feet and 12 feet high, open on all sides. This is where bhajani mandals sing in the afternoon and the kirtan is held at night.');

    // fourteen steps up to a plinth, the temple on it: mandap 15 m, sanctum 9 m, spire to about 70 ft
    const plinth = stairs(z, { x: 0, zStart: -6, y0: 0, w: 6, n: 14, rise: 0.2, run: 0.4, color: 0x6d6872 });
    z.box(16, plinth, 34.8, 0, 0, -29, 0x5d5862);
    for (const sx of [-1, 1]) z.box(0.5, 0.9, 5.6, sx * 3.25, 0, -8.8, 0x5d5862, { solid: false });
    const t = temple(z, { x: 0, z: -36.5, y: plinth, w: 9, d: 9, h: 6, spire: 13, color: C.basalt, mandap: true, mandapLen: 15, dir: 1, deity: (zn, o) => {
      // black stone Rama with bow and arrow; Lakshmana on his right, Sita on his left, each about two feet tall, dressed and crowned
      const top = altar(zn, { x: o.x, y: o.y, z: o.z - 0.3, w: 3.6, h: 1.05, d: 1.3 });
      murti(zn, { x: o.x, y: top, z: o.z - 0.25, H: 0.78, hands: ['arrow', 'bow'], dress: 0xf2c41e });
      murti(zn, { x: o.x - 1.1, y: top, z: o.z - 0.2, H: 0.7, hands: ['arrow', 'bow'], dress: 0xf08a24, halo: false });
      murti(zn, { x: o.x + 1.1, y: top, z: o.z - 0.2, H: 0.67, goddess: true, dress: 0xc81e2e, blouse: 0xe8b84a, hands: ['abhaya', 'varada'], crown: 'goddess', mark: 'kumkum', halo: false });
      sanctumDress(zn, o);
    } });
    mandapDress(z, t, { x: 0, dir: 1, y: plinth, shoes: [7, 29, 0] });
    z.on(0, t.front + 1, 'Take darshan of Kala Ram', (api) => api.toast(within(z.hour, 5.5, 22) ? 'जय श्री राम · the black stone Rama, with Sita and Lakshmana' : 'The sanctum is closed for the night. Darshan opens with the Kakad aarti at 5:30 am.'));
    const kAarti = any(win(5.5, 6.5), win(8, 8.4), win(12.2, 13), win(19, 20));
    z.sounds.push({ kind: 'bells', x: 0, z: t.front, r: 40, when: kAarti });
    z.sounds.push({ kind: 'shehnai', x: 0, z: 25, r: 60, when: win(7, 8) });
    z.sounds.push({ kind: 'bhajan', x: 0, z: 7, r: 45, when: any(win(15, 17), win(20, 22)) });
    z.poi(0, -7, 4, 'Fourteen steps', 'The fourteen steps up to the temple stand for the fourteen years of Rama\'s exile. Count them as you climb.');
    z.poi(0, t.front + 2, 5, 'The black Rama', 'In the sanctum stand Rama, Sita and Lakshmana in black stone, about two feet tall, dressed, crowned and garlanded on a silver altar. The temple was built in 1782 on the site of an older wooden one, where tradition places the exiles\' hut in Panchavati; the work took twelve years with two thousand people employed daily.');

    // the black Hanuman at the entrance, kneeling, hands folded, facing Rama
    z.box(2.6, 0.5, 2.2, 0, 0, 21, 0x5d5862);
    for (const [px, pz] of [[-1.1, 20.1], [1.1, 20.1], [-1.1, 21.9], [1.1, 21.9]]) z.box(0.25, 2.4, 0.25, px, 0.5, pz, 0x5d5862);
    z.box(2.8, 0.3, 2.4, 0, 2.9, 21, 0x5d5862, { solid: false });
    shikhara(z, { x: 0, y: 3.2, z: 21, half: 1.1, height: 2.0, tiers: 3, minis: false, color: 0x5d5862 });
    hanuman(z, { x: 0, y: 0.5, z: 21, ry: Math.PI, H: 1.1 });
    z.poi(0, 23, 2.5, 'Hanuman', 'The black Hanuman at the main entrance, kneeling with folded hands, facing Rama down the length of the enclosure, as the devotee always faces his lord.');

    // behind the temple: the old tree with Dattatreya's footprints on a stone
    tree(z, 11, -45, 1.4);
    z.box(1.4, 0.25, 1.0, 11, 0, -42.6, 0x6a6570);
    for (const sx of [-0.18, 0.18]) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), flat({ color: 0xc81e2e })); f.rotation.x = -Math.PI / 2; f.scale.set(1, 2.1, 1); f.position.set(11 + sx, 0.26, -42.6); z.add(f); }
    for (let i = 0; i < 8; i++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), mat(i % 2 ? C.marigold : 0xc81e2e, 2)); fl.position.set(10.5 + i * 0.13, 0.28, -42.25); z.add(fl); }
    z.poi(11, -42, 3, 'Dattatreya\'s footprints', 'Under a very old tree behind the temple, a stone bears footprint impressions venerated as those of Dattatreya. Pilgrims touch their foreheads to it on the way round.');

    rangoli(z, 0, 0, 27.5, 2);
    for (const x of [-4, 4]) offerings(z, x, 33, x + 40);
    sign(z, ['काळाराम मंदिर सत्याग्रह · १९३०', 'Kalaram Satyagraha 1930 · Dr. B.R. Ambedkar'], 9, 22.5, { w: 4.6, h: 1.3, y: 1.0, bg: '#1f3f7a', border: '#f6f1e6', ry: -0.3 });
    z.poi(9, 21.5, 4, 'Kalaram Satyagraha', 'On 2 March 1930 Dr B.R. Ambedkar led thousands of satyagrahis to this temple to demand entry for Dalits. The satyagraha ran for years and became a landmark of the struggle against untouchability.');
    for (const x of [-10, 10]) tree(z, x, 21, 1);

    // the lanes round the temple: wadas on both flanks and across the street from the gate
    for (const zz of [-42, -32, -22, -12, -2, 8, 18]) { wada(z, -22, zz, { w: 8, d: 7, ry: Math.PI / 2, seed: 21 }); wada(z, 22, zz, { w: 8, d: 7, ry: -Math.PI / 2, seed: 22 }); }
    const ks = [['हार · फुले'], ['प्रसाद'], ['चहा'], ['पूजा साहित्य'], ['मिठाई'], ['फोटो'], ['पुस्तके'], ['भोजन']];
    [-34, -25, -16, -8, 8, 16, 25, 34].forEach((x, i) => wada(z, x, 47, { w: 8, d: 7, ry: Math.PI, sign: ks[i], seed: 23 }));
    for (const x of [-12, 12]) streetLamp(z, x, 33);
    bulbs(z, -16, 25.3, 16, 25.3, 5.5, 40);
    // no backdrop hills here: the real town from the map runs out to the zone edge (buildSites adds it)

    const crowd = new Crowd(z, 520, 202);
    const open = (h, p) => within(h, 5.5, 22) && busy(h, p);
    crowd.stream(130, [[-0.8, 36], [-0.8, t.front + 0.8], [0.8, t.front + 0.8], [0.8, 36]], { speed: 0.7, show: open });
    crowd.scatter(30, -12, -6, -48, -6, { show: open });
    crowd.scatter(30, 6, 12, -48, -6, { show: open });
    crowd.add({ x: 0, z: t.front - 1.5, y: plinth + 0.3, kind: 'aarti', look: 'priest', face: 0, show: kAarti });
    crowd.scatter(30, -2.5, 2.5, t.front - 0.5, t.front + 3, { y: plinth + 0.3, kind: 'pray', face: Math.PI, show: kAarti });
    for (const x of [-1.5, 1.5]) crowd.add({ x, z: 25, y: 10.6, kind: 'drum', look: 'white', face: Math.PI, show: win(7, 8) });
    // bhajani mandal in the sabhamandap in the afternoon; kirtan there at night
    for (let i = 0; i < 18; i++) crowd.add({ x: -3.6 + (i % 2) * 0.9, z: 0 + Math.floor(i / 2) * 1.6, y: 0.3, kind: i < 4 ? 'drum' : 'sit', look: 'white', face: Math.PI / 2, show: win(15, 17) });
    crowd.add({ x: 0, z: -2.6, y: 0.3, kind: 'drum', look: 'white', face: 0, show: win(20, 22) });
    for (let i = 0; i < 70; i++) crowd.add({ x: crowd.r.range(-4, 4), z: crowd.r.range(-1, 17), y: 0.3, kind: 'sit', face: Math.PI, show: win(20, 22) });
    for (let i = 0; i < 24; i++) crowd.add({ x: (i % 2 ? 1 : -1) * 15.1, z: -46 + i * 2.9, kind: 'sit', face: i % 2 ? -Math.PI / 2 : Math.PI / 2, show: open });
    crowd.scatter(70, -34, 34, 29, 42, { show: busy });
    crowd.stream(50, [[-38, 38], [38, 38], [38, 40], [-38, 40]], { show: busy });
    z.events = [
      { name: 'Kakad aarti', from: 5.5, to: 6.5, text: 'The dawn aarti that wakes Rama; the gates open for it.' },
      { name: 'Sanai vadan & Bhupali', from: 7, to: 8, text: 'Shehnai and nagara from the nagarkhana over the gate.' },
      { name: 'Mangal aarti', from: 8, to: 10 },
      { name: 'Mahanyas puja & Maha aarti', from: 10.5, to: 13 },
      { name: 'Bhajans in the sabhamandap', from: 15, to: 17 },
      { name: 'Shej aarti', from: 19, to: 20, text: 'The evening aarti that puts Rama to rest.' },
      { name: 'Kirtan in the sabhamandap', from: 20, to: 22 },
      { name: 'Temple closed', from: 22, to: 5.5 },
    ];
  },

  sitagufa(z) {
    z.spawn = { x: 0, z: 24, yaw: 0 };
    z.bounds = { x0: -45, x1: 45, z0: -45, z1: 45 };
    ground(z, 240, 0xcfae80);
    // the five banyans round the cave
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * Math.PI * 2 + 0.6;
      banyan(z, Math.cos(a) * 20, -8 + Math.sin(a) * 20, 1.15);
    }
    z.poi(15, 8, 6, 'Panchavati: the five banyans', 'Pancha-vati, five banyans. These old trees give the whole quarter its name. In the Ramayana, Rama, Sita and Lakshmana made their forest home here in Dandakaranya.');

    // the cave shrine: walls with a low passage, a chamber behind
    const W = 0xdc8a4a, Wd = 0xc87438;
    z.box(10, 3.6, 0.6, 0, 0, -1.7, W, { solid: false });
    z.solid(-5, -0.75, -2, -1.4, 3.6); z.solid(0.75, 5, -2, -1.4, 3.6);
    for (const sx of [-1, 1]) z.box(0.6, 3.6, 12, sx * 5, 0, -7.7, W);
    z.box(10.6, 3.6, 0.6, 0, 0, -13.7, W);
    // the passage: 0.75 m either side, a lintel at 1.25 m you have to duck under
    for (const sx of [-1, 1]) z.box(0.3, 1.25, 4, sx * 0.9, 0, -3.6, Wd);
    z.box(2.1, 2.35, 4, 0, 1.25, -3.6, Wd, { solid: false });
    z.solid(-1.05, 1.05, -5.6, -1.4, 3.6, 1.25);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.25), flat({ color: 0x1c140e }));
    hole.position.set(0, 0.62, -1.38);
    z.add(hole);
    // roof with a small spire
    z.box(10.6, 0.4, 12.6, 0, 3.6, -7.7, Wd, { solid: false });
    shikhara(z, { x: 0, y: 4, z: -7.7, half: 2.2, height: 4.5, tiers: 4, minis: false, color: W });
    sign(z, ['सीता गुंफा', 'SITA GUFA · crouch (C) to enter'], 0, -1.3, { w: 3.4, h: 0.9, y: 2.3, posts: false });
    // inside: a dim chamber
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 7.4), flat({ color: 0x5a4030 }));
    inside.rotation.x = Math.PI / 2; inside.position.set(0, 3.5, -9.6);
    z.add(inside);
    z.box(5, 0.6, 1.2, 0, 0, -12.6, 0x8a6a50);
    murti(z, { x: 0, y: 0.6, z: -12.6, H: 0.85, hands: ['arrow', 'bow'], seat: false, halo: false });
    murti(z, { x: -1.0, y: 0.6, z: -12.6, H: 0.75, hands: ['arrow', 'bow'], dress: 0xf08a24, seat: false, halo: false });
    murti(z, { x: 1.0, y: 0.6, z: -12.6, H: 0.75, goddess: true, dress: 0xc81e2e, blouse: 0xe8b84a, hands: ['abhaya', 'varada'], crown: 'goddess', mark: 'kumkum', seat: false, halo: false });
    linga(z, { x: -3, y: 0, z: -10, s: 0.8, pot: false });
    for (const x of [-3.8, 3.8]) fire(z, x, 0.9, -12.2, 0.25);
    z.box(0.5, 0.9, 0.5, -3.8, 0, -12.2, 0x6a5040, { solid: false }); z.box(0.5, 0.9, 0.5, 3.8, 0, -12.2, 0x6a5040, { solid: false });
    z.on(0, -11, 'Bow before Rama, Sita and Lakshmana', (api) => api.toast('जय सियाराम · the cave where Sita lived'));
    z.poi(0, -9, 4, 'Inside Sita Gufa', 'Idols of Rama, Sita and Lakshmana, and the Shivling tradition says Sita worshipped every day. Pilgrims come in a line, bow, and go out again on hands and knees.');
    z.poi(0, 1, 4, 'The low passage', 'The way in is barely a metre high. Press C to crouch, then walk through. Pilgrims of every age bend low here, and that bending is part of the visit.');

    // lane of small shops and a sign toward Kalaram
    for (let i = 0; i < 4; i++) stall(z, -14 + i * 9.3, 34, [['हार-फुले', 'कुंकू', 'प्रसाद', 'मूर्ती'][i]], { ry: Math.PI, color: [C.red, C.saffron, 0x3f9b6e, C.marigold][i] });
    sign(z, ['← काळाराम मंदिर', 'Kalaram Temple 300 m'], -24, 22, { w: 3.4, h: 1, y: 1.4, bg: '#2f6b3a' });
    // no backdrop hills here: the real town from the map runs out to the zone edge (buildSites adds it)

    nightDoors(z, 0, -1.25, 1.5, 1.25, (h) => !within(h, 6, 21));
    [-36, -27, 9, 18, 27, 36].forEach((x, i) => wada(z, x, 43, { w: 8, d: 7, ry: Math.PI, sign: [['सीता गुंफा प्रसाद'], ['धर्मशाळा'], ['चहा'], ['पूजा साहित्य'], ['भोजनालय'], ['मूर्ती भांडार']][i], seed: 31 }));
    for (const x of [-20, 20]) streetLamp(z, x, 26);
    bulbs(z, -20, 32, 20, 32, 4.2, 34);
    const crowd = new Crowd(z, 300, 303);
    const open = (h, p) => within(h, 6, 21) && busy(h, p);
    for (let i = 0; i < 22; i++) crowd.add({ x: (i % 2) * 0.6 - 0.3, z: 1 + i * 0.8, kind: i % 3 ? 'stand' : 'pray', face: Math.PI, prop: null, show: open });   // facing the cave mouth, waiting their turn
    crowd.scatter(80, -40, 40, 5, 38, { show: busy });
    crowd.stream(60, [[-30, 28], [30, 28], [30, 30], [-30, 30]], { show: busy });
    crowd.scatter(25, -18, 18, -30, -20, { kind: 'sit', show: busy });
    z.events = [
      { name: 'Sita Gufa darshan', from: 6, to: 21, text: 'The cave is open 6 am to 9 pm; the queue is longest in the morning.' },
      { name: 'Cave closed', from: 21, to: 6 },
    ];
  },

  tapovan(z) {
    z.spawn = { x: -40, z: 22, yaw: -Math.PI / 2 };
    z.bounds = { x0: -68, x1: 68, z0: -40, z1: 50 };
    z.base = (x, zz) => (zz < -26 || (x > 30 && x < 38 && zz < -14) ? -1.0 : zz < -22 ? -(Math.floor(-22 - zz) + 1) * 0.2 : 0);
    ground(z, 260, 0xc9b88a, [{ x0: -130, x1: 130, z0: -130, z1: -22 }, { x0: 30, x1: 38, z0: -21.9, z1: -14 }]);
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(260, 40), mat(0x7f8f80, 2));
    bed.rotation.x = -Math.PI / 2; bed.position.set(0, -1.01, -46);
    z.add(bed);
    const kbed = new THREE.Mesh(new THREE.PlaneGeometry(8, 12), mat(0x7f8f80, 2));
    kbed.rotation.x = -Math.PI / 2; kbed.position.set(34, -1.01, -20);
    z.add(kbed);
    for (let i = 0; i < 4; i++) {
      const top = -(i + 1) * 0.2;
      const st = new THREE.Mesh(new THREE.BoxGeometry(260, top + 1.05, 1), mat(C.stone));
      st.position.set(0, (top - 1.05) / 2, -22 - i - 0.5);
      z.add(st);
    }
    water(z, -130, 130, -70, -24, -0.4, { flow: 0.04 });
    water(z, 30, 38, -26.01, -14, -0.4, { flow: 0, color: 0x7aa8a8 });
    z.box(0.4, 1, 12, 29.8, -1, -20, C.stone, { solid: false }); z.box(0.4, 1, 12, 38.2, -1, -20, C.stone, { solid: false });
    z.water.push({ x0: -130, x1: 130, z0: -70, z1: -26.2, msg: 'The Godavari-Kapila sangam · E for a holy dip', y: -0.4 });
    sign(z, ['गोदावरी-कपिला संगम', 'Godavari · Kapila confluence'], 40, -12, { w: 4, h: 1.1, y: 1, bg: '#1f4f7a' });
    z.poi(34, -24, 7, 'Godavari-Kapila Sangam', 'The Kapila joins the Godavari here. A confluence is a doubly sacred place to bathe, and Tapovan\'s ghats fill up on snan days with pilgrims who cannot get near Ramkund.');

    // Lakshman temple in the grove
    temple(z, { x: -20, z: -14, w: 4.5, d: 4.5, h: 3.4, spire: 6, color: 0xe0b070, mandap: true, mandapLen: 3.5, dir: 1, deity: (zn, o) => { const top = altar(zn, { x: o.x, y: o.y, z: o.z - 0.1, w: 1.6, h: 0.7, d: 0.9 }); murti(zn, { x: o.x, y: top, z: o.z - 0.1, H: 1.0, hands: ['arrow', 'bow'], dress: 0xf08a24, seat: false }); sanctumDress(zn, o); } });
    for (let i = 0; i < 10; i++) tree(z, -66 + (i % 5) * 6 + (i > 4 ? 3 : 0), i > 4 ? -18 : -21, 1.2);
    z.poi(-20, -8, 5, 'Lakshman Temple, Tapovan', 'Tapovan is the grove of tapasya, where sages meditated. In the Ramayana it is where Lakshmana cut off Shurpanakha\'s nose, the event that set the war with Ravana in motion. A Lakshman temple marks the spot.');

    // akhara camps on both sides of the procession road
    const crowd = new Crowd(z, 420, 404);
    const camps = [
      [-40, -2, 'निर्मोही अखाडा', C.saffron], [-10, -2, 'दिगंबर अखाडा', C.saffronDeep], [20, -2, 'निर्वाणी अखाडा', C.marigold],
      [-40, 32, 'खालसा शिबिर', C.red], [-10, 32, 'संत निवास', C.saffron], [20, 32, 'महामंडलेश्वर शिबिर', C.saffronDeep],
    ];
    for (const [x, zz, name, fc] of camps) akharaCamp(z, crowd, x, zz, name, { flagColor: fc, flip: zz > 15 ? -1 : 1 });
    z.poi(-10, 4, 8, 'Sadhugram', 'The tent city of the akharas. Each camp flies its dharma dhwaja on a tall pole; the flag hoisting opens the mela, on 31 October 2026. Inside, sadhus keep a dhuni, a sacred fire that is not allowed to go out, and receive pilgrims who come for blessings and satsang.');

    // the Shahi Yatra road
    const road = new THREE.Mesh(new THREE.PlaneGeometry(260, 10), mat(0xb0a28a, 2));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 15);
    z.add(road);
    for (let x = -60; x <= 60; x += 15) { flag(z, x, 0, 9.5, { pole: 5 }); flag(z, x, 0, 20.5, { pole: 5, color: C.marigold }); }
    bunting(z, -66, 9.5, 66, 9.5, 4.8); bunting(z, -66, 20.5, 66, 20.5, 4.8);
    const raths = [rath(z), rath(z), rath(z)];
    const yatra = win(3, 8);
    const loop = 150;
    z.tick((dt, t, h) => raths.forEach((r, i) => {
      r.visible = yatra(h);
      const x = (((t * 1.3 + i * 50) % loop) + loop) % loop - 75;
      r.position.set(x, 0, 12);
      r.rotation.y = 0;
    }));
    crowd.stream(130, [[-75, 15.5], [75, 15.5]], { look: 'sadhu', speed: 1.3, show: yatra });
    crowd.stream(24, [[-75, 14], [75, 14]], { look: 'naga', speed: 1.3, show: yatra });
    crowd.stream(30, [[-75, 18], [75, 18]], { kind: 'drum', look: 'white', speed: 1.3, show: yatra });
    crowd.scatter(80, -66, 66, 7, 9, { kind: 'pray', face: 0, show: win(2.5, 8.5) });
    crowd.scatter(80, -66, 66, 21, 23, { kind: 'pray', face: Math.PI, show: win(2.5, 8.5) });
    crowd.stream(60, [[-66, 13], [66, 13], [66, 17], [-66, 17]], { show: (h, p) => !yatra(h) && busy(h, p) });
    for (const x of [-60, -40, -20, 0, 20, 40, 60]) crowd.add({ x, z: 9.8, kind: 'stand', look: 'police', face: 0, show: win(2, 9) });
    crowd.scatter(30, -60, 25, -25, -18, { show: busy });
    crowd.scatter(30, 31, 37, -26, -16, { kind: 'bathe', y: -1.0, show: busy });
    // satsang at the Digambar camp: a mahant speaks, the crowd sits
    z.box(3, 0.5, 2, -10, 0, -6.8, 0xe8dcc4);
    const satsang = any(win(9, 12), win(16, 19));
    crowd.add({ x: -10, z: -6.8, y: 0.5, kind: 'drum', look: 'sadhu', face: 0, show: satsang });
    for (let i = 0; i < 45; i++) crowd.add({ x: crowd.r.range(-15, -5), z: crowd.r.range(-4.5, 1.5), kind: 'sit', face: Math.PI, show: satsang });
    for (let x = -60; x <= 45; x += 15) bulbs(z, x, 9.5, x + 15, 9.5, 4.6, 26);
    for (let x = -60; x <= 45; x += 15) bulbs(z, x, 20.5, x + 15, 20.5, 4.6, 26);
    z.sounds.push({ kind: 'dhol', x: 0, z: 15, r: 90, when: yatra });
    z.sounds.push({ kind: 'bhajan', x: -10, z: -2, r: 40, when: satsang });
    z.events = [
      { name: 'Shahi Yatra leaves for the ghat', from: 3, to: 8, text: 'Before dawn on snan day the akharas form up and march out with flags, bands and raths (times here are illustrative).' },
      { name: 'Satsang in the camps', from: 9, to: 12 },
      { name: 'Satsang in the camps', from: 16, to: 19 },
      { name: 'Dhuni fires all night', from: 19, to: 3 },
    ];
    z.poi(0, 15, 6, 'Shahi Yatra', 'Before each Amrit Snan the akharas march to the ghat in strict order: flags, drums and bands, mahants on decorated raths, then columns of sadhus chanting. Nagar Pradakshina, the procession round the city, is on 29 July 2027. Amrit Snan days: 2 Aug, 31 Aug and 11 Sep 2027 (Nashik).');
    // no backdrop hills here: the real town from the map runs out to the zone edge (buildSites adds it)
  },

  bazaar(z) {
    z.spawn = { x: 0, z: 34, yaw: 0 };
    z.bounds = { x0: -48, x1: 48, z0: -48, z1: 48 };
    ground(z, 240, 0xd2b483);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(6, 80), mat(0xbfa27a, 2));
    lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.01, 0);
    z.add(lane);
    const foods = [
      ['मिसळ पाव', 'Misal Pav'], ['साबुदाणा खिचडी', 'Sabudana Khichdi'], ['नाशिकची द्राक्षे', 'Nashik Grapes'], ['चिवडा', 'Nashik Chivda'],
      ['चहा', 'Cutting Chai'], ['वडा पाव', 'Vada Pav'], ['फुले - हार', 'Flowers & Garlands'], ['प्रसाद', 'Prasad'],
      ['रुद्राक्ष माळा', 'Rudraksha'], ['कुंकू - हळद', 'Kumkum & Haldi'], ['पूजा साहित्य', 'Puja Items'], ['बांगड्या', 'Bangles'],
    ];
    const cols = [C.red, C.saffron, 0x3f9b6e, C.marigold, 0x2f8fb8, 0x9a3b7a];
    foods.forEach((f, i) => {
      const side = i % 2 ? 1 : -1;
      stall(z, side * 5.2, 26 - Math.floor(i / 2) * 6.5, f, { ry: -side * Math.PI / 2, color: cols[i % cols.length] });
    });
    z.poi(-5, 22, 5, 'Fasting food', 'On snan days many pilgrims fast, so sabudana khichdi and vada, made of sago, peanuts and potato, are everywhere. Misal pav is Nashik\'s own fiery breakfast.');
    z.poi(5, 9, 5, 'Nashik grapes & chivda', 'Nashik is India\'s grape capital, and its spiced chivda is the snack people carry home.');
    z.poi(-5, -4, 5, 'Puja things', 'Marigold garlands, kumkum and haldi, rudraksha beads, copper lotas to carry Godavari water home.');

    // seva tents
    tent(z, 18, 18, { w: 7, d: 5, h: 2.6, roof: C.white, color: C.white, ry: -Math.PI / 2 });
    sign(z, ['हरवले - सापडले केंद्र', 'Lost & Found'], 14.5, 15, { w: 3.6, h: 1, y: 2.2, bg: '#1f4f7a', ry: -Math.PI / 2 });
    z.poi(14, 18, 5, 'Lost & Found', 'Lost in the crowd is the oldest Kumbh story. Volunteers announce names over loudspeakers, keep lost children safe and reunite families. Note a meeting point with your group before you go to the ghat.');
    tent(z, 18, 4, { w: 7, d: 5, h: 2.6, roof: C.white, color: C.white, ry: -Math.PI / 2 });
    sign(z, ['+ वैद्यकीय मदत', 'Medical Camp'], 14.5, 1, { w: 3.6, h: 1, y: 2.2, bg: '#c83a2c', ry: -Math.PI / 2 });
    tent(z, -18, 18, { w: 7, d: 5, h: 2.6, roof: 0x2f8fb8, color: C.white, ry: Math.PI / 2 });
    sign(z, ['पोलीस मदत केंद्र', 'Police Help Desk'], -14.5, 15, { w: 3.6, h: 1, y: 2.2, bg: '#24305e', ry: Math.PI / 2 });
    z.box(3, 1.1, 1, -14, 0, 4, 0x3a7fb0);
    sign(z, ['पाणपोई', 'Free drinking water'], -14, 5, { w: 2.4, h: 0.7, y: 1.4, bg: '#2f6b8a' });

    // anna-daan under a shamiana
    for (const [x, zz] of [[-28, -14], [-8, -14], [-28, -30], [-8, -30]]) z.cyl(0.1, 0.1, 4, x, 0, zz, C.wood, { seg: 6, solid: true });
    const sham = new THREE.Mesh(new THREE.BoxGeometry(22, 0.15, 18), mat(0xf0c040, 2));
    sham.position.set(-18, 4, -22); z.add(sham);
    sign(z, ['अन्नदान', 'Anna Daan · free meals'], -18, -12.8, { w: 4, h: 1.1, y: 2.6, posts: false });
    const crowd = new Crowd(z, 400, 505);
    for (let r = 0; r < 4; r++) {
      const zz = -16 - r * 4;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.9), mat(0x7a9a50, 2));
      strip.rotation.x = -Math.PI / 2; strip.position.set(-18, 0.02, zz);
      z.add(strip);
      for (let i = 0; i < 16; i++) crowd.add({ x: -26.5 + i * 1.1, z: zz + 0.9, kind: 'sit', face: Math.PI, show: any(win(11, 15), win(19, 22)) });
    }
    z.poi(-18, -22, 9, 'Anna Daan', 'Free meals for all, served in rows on leaf plates by volunteers. Feeding pilgrims is itself a form of worship, and kitchens at the Kumbh serve lakhs of people a day.');

    // the giant wheel
    const wheel = new THREE.Group();
    const wm = mat(0xd84a6a);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(8, 0.18, 6, 32), wm);
    wheel.add(rim);
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 16, 0.12), mat(0xf6f1e6));
      sp.rotation.z = (i / 8) * Math.PI;
      wheel.add(sp);
    }
    const cabs = [];
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 1.4), mat(cols[i % cols.length], 2));
      z.add(c);
      cabs.push(c);
    }
    wheel.position.set(28, 9.5, -24);
    wheel.rotation.y = Math.PI / 2;
    z.add(wheel);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 11, 0.3), mat(0x8a8a90));
      leg.position.set(28, 4.6, -24 + s * 3); leg.rotation.x = s * 0.28;
      z.add(leg);
    }
    z.solid(26.5, 29.5, -28, -20, 3);
    z.tick((dt, t) => {
      wheel.rotation.x = t * 0.15;
      cabs.forEach((c, i) => {
        const a = t * 0.15 + (i / cabs.length) * Math.PI * 2;
        c.position.set(28, 9.5 + Math.sin(a) * 8 - 0.7, -24 + Math.cos(a) * 8);
      });
    });
    z.poi(24, -24, 8, 'Mela rides', 'A Kumbh is a fair as much as a pilgrimage. Giant wheels, toy stalls and magic shows line the outer grounds, and village families make a holiday of it.');

    for (const [x, zz] of [[-3.6, 30], [3.6, 10], [-3.6, -10], [3.6, -30]]) speakerPole(z, x, zz);
    for (let k = 0; k < 6; k++) bunting(z, -4, 30 - k * 9, 4, 30 - k * 9, 4.4);
    backdrop(z, { seed: 51 });
    crowd.stream(150, [[-1.6, 44], [-1.6, -44], [1.6, -44], [1.6, 44]], { speed: 0.9 });
    crowd.scatter(110, -40, 40, -44, 44);
    crowd.scatter(14, 12, 16, 14, 22, { kind: 'stand' });
    for (const zz of [-34, -14, 6, 26]) crowd.add({ x: 2.6, z: zz, kind: 'stand', look: 'police', face: -Math.PI / 2, show: null });
    // the volunteers serving the rows
    for (let k = 0; k < 4; k++) crowd.add({ x: -18, z: -17 - k * 4, kind: 'walk', look: 'white', path: Object.assign([[-27, -17 - k * 4], [-9, -17 - k * 4]], { open: false }), speed: 0.5, show: any(win(11, 15), win(19, 22)) });
    for (let k = 0; k < 6; k++) bulbs(z, -4, 30 - k * 9, 4, 30 - k * 9, 4.0, 18, [0xffd870, 0xff8a70, 0x9ad0ff][k % 3]);
    z.events = [
      { name: 'Stalls open', from: 6, to: 24 },
      { name: 'Anna daan · lunch', from: 11, to: 15, text: 'Free meals in rows on leaf plates.' },
      { name: 'Anna daan · dinner', from: 19, to: 22 },
      { name: 'Lost & found desk', from: 0, to: 24, text: 'Open round the clock through the mela.' },
    ];
  },

  trimbak(z) {
    z.spawn = { x: 0, z: 40, yaw: 0 };
    z.bounds = { x0: -60, x1: 60, z0: -55, z1: 60 };
    ground(z, 260, 0xc8b08a);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), mat(0x9a948c, 2));
    yard.rotation.x = -Math.PI / 2; yard.position.set(0, 0.01, -10);
    z.add(yard);
    // a walled court with a gate on every side; the north one, Uttar Mahadwar, is the palkhi's
    compound(z, { x0: -30, x1: 30, z0: -40, z1: 20, h: 5, color: 0x5a5560, gates: [{ side: 's', at: 0, w: 6 }, { side: 'n', at: 14, w: 5 }, { side: 'e', at: -10, w: 4 }, { side: 'w', at: -10, w: 4 }] });
    gateway(z, 0, 20, { w: 6, h: 7, color: 0x4f4a55, lines: ['श्री त्र्यंबकेश्वर', 'Trimbakeshwar Jyotirlinga'] });
    gateway(z, 14, -40, { w: 5, h: 6, color: 0x4f4a55, lines: ['उत्तर महाद्वार', 'Uttar Mahadwar'], ry: Math.PI });
    gateway(z, 30, -10, { w: 4, h: 5.5, color: 0x4f4a55, ry: Math.PI / 2 });
    gateway(z, -30, -10, { w: 4, h: 5.5, color: 0x4f4a55, ry: -Math.PI / 2 });
    const tShut = (h) => !within(h, 5.25, 21.1);
    nightDoors(z, 0, 20, 6, 6.8, tShut);
    nightDoors(z, 14, -40, 5, 5.8, (h) => tShut(h) && !within(h, 15.8, 18.3));
    nightDoors(z, 30, -10, 4, 5.3, tShut, Math.PI / 2);
    nightDoors(z, -30, -10, 4, 5.3, tShut, Math.PI / 2);
    for (const sx of [-7, 7]) deepstambh(z, sx, 16, 6.5);
    bulbs(z, -30, 20.4, 30, 20.4, 5.2, 50);
    z.box(10, 2.6, 1.2, 0, 8.2, 20, 0x4f4a55, { solid: false });
    for (let i = 0; i < 4; i++) shikhara(z, { x: -3.6 + i * 2.4, y: 10.6, z: 20, half: 0.7, height: 2, tiers: 3, minis: false, color: 0x4f4a55 });

    // plinth, temple, and a second spire over the mandap
    z.box(22, 1.2, 34, 0, 0, -12, 0x6a6570);
    stairs(z, { x: 0, zStart: 7.4, y0: 0, w: 6, n: 6, rise: 0.2, run: 0.4, color: 0x6a6570 });
    const t = temple(z, { x: 0, z: -20, y: 1.2, w: 10, d: 10, h: 7, spire: 17, color: C.basalt, mandap: true, mandapLen: 12, dir: 1, deity: (zn, o) => {
      trimbakLinga(zn, { x: o.x, y: o.y, z: o.z + 1.2, crownOn: (h) => within(h, 16, 17) });
      sanctumDress(zn, { ...o, z: o.z + 0.6 });
    } });
    mandapDress(z, t, { x: 0, dir: 1, shiva: true, y: 1.2, shoes: [-4.2, 23.4, 0] });
    shikhara(z, { x: 0, y: t.roof + 1.8, z: -9, half: 3.2, height: 5, tiers: 5, minis: true, color: C.basalt });
    z.on(0, t.front + 1, 'Offer bilva leaves at the Jyotirlinga', (api) => api.toast(within(z.hour, 5.5, 21) ? 'ॐ नमः शिवाय · Om Namah Shivaya' : 'The temple is closed for the night. It opens at 5:30 am.'));
    const tAarti = any(win(5.5, 6), win(12, 12.5), win(19, 19.5), win(21, 21.3));
    z.sounds.push({ kind: 'bells', x: 0, z: t.front, r: 45, when: tAarti });
    z.poi(0, -3, 3, 'The Jyotirlinga', 'Look through the silver doorway: there is no tall linga here. In a hollow in the floor sit three small lingas, Brahma, Vishnu and Shiva, kept wet by a trickle of water from a pot above. Pilgrim guides say the golden crown of Trimbakeshwar is placed over them for darshan on Mondays from 4 to 5 pm.');
    z.poi(0, 2, 6, 'Trimbakeshwar Jyotirlinga', 'One of the twelve Jyotirlingas, the self manifested lingas of light. Inside, three thumb-sized lingas for Brahma, Vishnu and Shiva sit in a hollow, kept wet by a trickle of water. The black basalt temple you see was built under Peshwa Balaji Bajirao in the 18th century. Press E at the mandap.');

    // Nandi mandap facing the temple
    const nm = mat(C.basalt);
    for (const [px, pz] of [[-1.6, 10.4], [1.6, 10.4], [-1.6, 13.6], [1.6, 13.6]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 0.4), nm);
      p.position.set(px, 1.5, pz); z.add(p);
      z.solid(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2, 3);
    }
    z.box(4, 0.3, 4, 0, 3, 12, C.basalt, { solid: false });
    shikhara(z, { x: 0, y: 3.3, z: 12, half: 1.8, height: 3, tiers: 3, minis: false, color: C.basalt });
    // Nandi in white marble, on a raised platform, gazing at the sanctum
    z.box(2.2, 0.45, 2.6, 0, 0, 12, 0xd8d2c4);
    nandi(z, 0, 0.45, 12, 0, 1.1, 0xf2eee6);
    z.poi(0, 15, 3.5, 'Nandi', 'Shiva\'s bull Nandi sits in his own pavilion, gazing at the sanctum. Pilgrims whisper their wishes in his ear.');

    // queue barricades from the gate
    railing(z, -3, 19, -3, 8); railing(z, 3, 19, 3, 8);
    railing(z, -3, 8, -10, 8); railing(z, 3, 8, 10, 8);

    // Trimbak town round the compound, Brahmagiri behind
    const ts = [['बेल · फुले'], ['प्रसाद · पेढे'], ['रुद्राक्ष'], ['पूजा साहित्य'], ['नारायण नागबली पूजा'], ['भोजनालय'], ['चहा'], ['धर्मशाळा']];
    [28, 36, 44, 52].forEach((zz, i) => { wada(z, -10, zz, { w: 7.5, d: 7, ry: Math.PI / 2, sign: ts[i * 2], seed: 61 }); wada(z, 10, zz, { w: 7.5, d: 7, ry: -Math.PI / 2, sign: ts[i * 2 + 1], seed: 62 }); });
    for (const zz of [-34, -24, -14, 0, 10]) { wada(z, -40, zz, { w: 9, d: 8, ry: Math.PI / 2, seed: 63 }); wada(z, 40, zz, { w: 9, d: 8, ry: -Math.PI / 2, seed: 64 }); }
    for (const zz of [30, 46]) { streetLamp(z, -5.5, zz); streetLamp(z, 5.5, zz); }
    brahmagiriBackdrop(z);
    backdrop(z, { mesa: true, color: 0x9aa892, far: 0x8e9c86, seed: 61 });

    const crowd = new Crowd(z, 560, 606);
    const open = (h, p) => within(h, 5.5, 21) && busy(h, p);
    crowd.stream(110, [[-1.5, 50], [-1.5, 8], [1.5, 8], [1.5, 50]], { speed: 0.5, show: open });
    crowd.scatter(60, -26, -12, -36, 16, { show: open });
    crowd.scatter(60, 12, 26, -36, 16, { show: open });
    crowd.scatter(70, -6, 6, 24, 56, { show: busy });
    crowd.add({ x: 0, z: t.front - 1.5, y: 1.5, kind: 'aarti', look: 'priest', face: 0, show: tAarti });
    crowd.scatter(20, -3, 3, t.front - 0.5, t.front + 2.5, { y: 1.5, kind: 'pray', face: Math.PI, show: tAarti });
    // Monday: the silver five-faced mukhavta goes in the palkhi from the north gate to Kushavarta, about 4 pm
    const pPath = Object.assign([[0, -2], [0, 7.8], [14, 7.8], [14, -40], [14, -56]], { open: true });
    palkhiProcession(z, crowd, timetable(z, pPath, [[15.9, 0], [16.05, 0], [16.4, 1], [16.45, 1]]));
    palkhiProcession(z, crowd, timetable(z, pPath, [[17.7, 1], [18.05, 0], [18.2, 0]]));
    z.sounds.push({ kind: 'dhol', x: 14, z: -16, r: 70, when: any(win(15.9, 16.45), win(17.7, 18.2)) });
    z.poi(14, -36, 5, 'Uttar Mahadwar', 'The north gate. Every Monday at about 4 pm the silver mukhavta, the five-faced mask of Trimbakeshwar, leaves through here in a palkhi for Kushavarta with drums and a following crowd, and comes back by about 6 pm. Press J to jump to it.');
    z.events = [
      { name: 'Temple opens · Kakad aarti', from: 5.5, to: 6 },
      { name: 'Madhyan aarti', from: 12, to: 12.5 },
      { name: 'Monday palkhi leaves for Kushavarta', from: 15.9, to: 16.45, text: 'The silver mukhavta of Trimbakeshwar, carried out of the north gate.' },
      { name: 'Palkhi returns', from: 17.7, to: 18.2 },
      { name: 'Sandhya aarti', from: 19, to: 19.5 },
      { name: 'Shej aarti', from: 21, to: 21.3 },
      { name: 'Temple closed', from: 21.3, to: 5.5 },
    ];
  },

  kushavarta(z) {
    z.spawn = { x: 0, z: 18, yaw: 0 };
    z.bounds = { x0: -45, x1: 45, z0: -45, z1: 45 };
    const cz = -8;
    // five steps of 0.2 down on every side to a bed at -1.0
    z.base = (x, zz) => {
      const d = Math.max(Math.abs(x), Math.abs(zz - cz));
      if (d >= 11) return 0;
      if (d < 8) return -1.0;
      return -(Math.floor((11 - d) / 0.6) + 1) * 0.2;
    };
    ground(z, 240, 0xb8a890, [{ x0: -11, x1: 11, z0: cz - 11, z1: cz + 11 }]);
    const sm = mat(0x8f8679);
    for (let i = 0; i < 5; i++) {
      const outer = 11 - i * 0.6, top = -(i + 1) * 0.2, hgt = top + 1.05;
      for (const [w, d, x, zz] of [[outer * 2, 0.6, 0, cz - outer + 0.3], [outer * 2, 0.6, 0, cz + outer - 0.3], [0.6, outer * 2, -outer + 0.3, cz], [0.6, outer * 2, outer - 0.3, cz]]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), sm);
        s.position.set(x, top - hgt / 2, zz);
        s.receiveShadow = true;
        z.add(s);
      }
    }
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mat(0x6f7a70, 2));
    fl.rotation.x = -Math.PI / 2; fl.position.set(0, -1.02, cz); z.add(fl);
    water(z, -10.2, 10.2, cz - 10.2, cz + 10.2, -0.35, { flow: 0.01, color: 0x6a9a9a });
    z.water.push({ x0: -10, x1: 10, z0: cz - 10, z1: cz + 10, msg: 'Kushavarta, source of the Godavari · E for a holy dip', y: -0.35 });

    // arcaded cloister round the tank, open at the south
    const cm = mat(0x7a7268);
    for (let i = 0; i <= 24; i++) {
      const u = -14 + i * (28 / 24);
      for (const [px, pz] of [[u, cz - 14], [-14, cz + u], [14, cz + u], [u, cz + 14]]) {
        if (pz === cz + 14 && Math.abs(px) < 3) continue;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.45), cm);
        p.position.set(px, 1.6, pz); z.add(p);
        z.solid(px - 0.22, px + 0.22, pz - 0.22, pz + 0.22, 3.2);
      }
    }
    for (const [w, d, x, zz] of [[32, 4, 0, cz - 16], [4, 32, -16, cz], [4, 32, 16, cz]]) z.box(w, 0.5, d, x, 3.2, zz, 0x7a7268, { solid: false });
    z.box(36, 3.7, 0.5, 0, 0, cz - 17.9, 0x6a6258);
    for (const sx of [-1, 1]) z.box(0.5, 3.7, 34, sx * 17.9, 0, cz - 1, 0x6a6258);
    // small temples at the four corners
    for (const [x, zz] of [[-16, cz - 16], [16, cz - 16], [-16, cz + 15], [16, cz + 15]]) {
      z.box(2.6, 1.8, 2.6, x, 3.7, zz, 0x6a6258, { solid: false });
      shikhara(z, { x, y: 5.5, z: zz, half: 1.3, height: 3.2, tiers: 4, minis: false, color: 0x6a6258 });
    }
    bulbs(z, -14, cz + 14.2, 14, cz + 14.2, 3.4, 40);
    for (const sx of [-1, 1]) bulbs(z, sx * 14, cz - 14, sx * 14, cz + 14, 3.4, 40);
    for (let i = 0; i < 5; i++) shikhara(z, { x: -10 + i * 5, y: 3.7, z: cz - 16, half: 1, height: 2.6, tiers: 3, minis: false, color: 0x6a6258 });
    gateway(z, 0, cz + 14.5, { w: 4, h: 4.2, color: 0x6a6258, lines: ['कुशावर्त तीर्थ', 'Kushavarta Tirth'] });
    sign(z, ['श्री पंचदशनाम जुना अखाडा', 'Juna Akhara · Shaiva'], -8, 12, { w: 4.2, h: 1.1, y: 1.6, bg: '#8a2a10' });
    z.poi(0, cz + 12, 6, 'Kushavarta Kund', 'The source of the Godavari, by tradition. Gautama Rishi brought the river down from Brahmagiri; when it kept slipping away he held it here with a ring of kusha grass. Walk down the steps for the dip. Shaiva akharas, including the Naga sadhus, bathe here on Amrit Snan days; Trimbak\'s last snan is on 12 September 2027.');
    z.poi(-8, 13, 4, 'Naga sadhus', 'The Naga sadhus of the Shaiva akharas, ash smeared and carrying tridents, lead the Amrit Snan at Trimbak. Watch respectfully, and do not photograph anyone who does not want it.');

    const crowd = new Crowd(z, 560, 707);
    const naga = win(4, 9.5);
    crowd.scatter(60, -7.5, 7.5, cz - 7.5, cz + 7.5, { kind: 'bathe', y: -1.0, look: 'naga', show: naga });
    crowd.stream(40, [[1, 40], [1, cz + 2], [-1, cz + 2], [-1, 40]], { look: 'naga', speed: 0.8, show: win(4, 8) });
    crowd.stream(30, [[2.5, 40], [2.5, cz + 4], [-2.5, cz + 4], [-2.5, 40]], { kind: 'drum', look: 'sadhu', speed: 0.8, show: win(4, 8) });
    crowd.scatter(45, -7.5, 7.5, cz - 7.5, cz + 7.5, { kind: 'bathe', y: -1.0, show: (h, p) => !naga(h) && busy(h, p) });
    for (let i = 0; i < 50; i++) {
      const a = crowd.r.range(0, Math.PI * 2), d = crowd.r.range(8.4, 10.6);
      const x = Math.cos(a) * d, zz = cz + Math.sin(a) * d;
      crowd.add({ x, z: zz, y: z.base(x, zz), kind: crowd.r.chance(0.5) ? 'sit' : 'pray', face: Math.atan2(-x, -(zz - cz)) });
    }
    crowd.scatter(30, -13, 13, cz - 13, cz - 12, { kind: 'sit', look: 'sadhu', face: 0, show: null });
    crowd.scatter(60, -40, 40, 10, 42);
    for (const x of [-12, -4, 4, 12]) crowd.add({ x, z: cz + 12.5, kind: 'stand', look: 'police', face: Math.PI, show: win(3.5, 10) });
    // the palkhi comes in at about 4:30, sits at the kund's edge for the puja, and goes back
    const kPath = Object.assign([[0, 44], [0, 9], [0, 4.6]], { open: true });
    palkhiProcession(z, crowd, timetable(z, kPath, [[16.25, 0], [16.5, 1], [17.35, 1]]));
    palkhiProcession(z, crowd, timetable(z, kPath, [[17.36, 1], [17.6, 0]]));
    crowd.add({ x: 1.6, z: 4.2, kind: 'aarti', look: 'priest', face: Math.PI, show: win(16.55, 17.3) });
    z.sounds.push({ kind: 'dhol', x: 0, z: 10, r: 70, when: any(win(16.25, 16.55), win(17.36, 17.6)) });
    z.sounds.push({ kind: 'bells', x: 0, z: 4, r: 40, when: win(16.55, 17.3) });
    z.sounds.push({ kind: 'conch', x: 0, z: 0, r: 70, at: [4, 16.55] });
    z.events = [
      { name: 'Shaiva akhara Amrit Snan', from: 4, to: 9.5, text: 'Naga sadhus and the Shaiva akharas march in with drums and bathe first (illustrative hours; the mela authority fixes them each snan).' },
      { name: 'Public snan', from: 9.5, to: 21 },
      { name: 'Trimbakeshwar palkhi arrives', from: 16.25, to: 16.5, text: 'Monday: the silver mukhavta is brought to the kund.' },
      { name: 'Puja of the mukhavta at the kund', from: 16.55, to: 17.3 },
      { name: 'Palkhi returns to the temple', from: 17.36, to: 17.6 },
    ];
    for (let i = 0; i < 8; i++) trishul(z, -12 + i * 3.4, cz - 12.4);
    brahmagiriBackdrop(z, -150);
    backdrop(z, { mesa: true, color: 0x9aa892, far: 0x8e9c86, seed: 71 });
    for (let i = 0; i < 10; i++) z.box(6, 5 + (i % 3) * 2, 6, (i % 2 ? 1 : -1) * 30, 0, -30 + Math.floor(i / 2) * 12, [0xe8c8a0, 0xd8e4e8, 0xf0d0c0][i % 3]);
  },

  brahmagiri(z) {
    z.spawn = { x: 0, z: 34, yaw: 0 };
    z.bounds = { x0: -26, x1: 26, z0: -84, z1: 44 };
    const climb = (zz) => (zz > 10 ? 0 : zz > -60 ? (10 - zz) * 0.55 : 38.5);
    z.base = (x, zz) => climb(zz) + Math.max(0, Math.abs(x) - 8) * 0.9;
    terrain(z, 220, 110, 0x93a46c);
    // stone stairway, drawn as steps over the slope
    const sm = mat(0xa89c8c);
    for (let zz = 10; zz > -60; zz -= 0.5) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(3, 0.32, 0.52), sm);
      s.position.set(0, climb(zz - 0.25) - 0.1, zz - 0.25);
      s.receiveShadow = true;
      z.add(s);
    }
    for (const sx of [-1.6, 1.6]) {
      for (let zz = 10; zz > -60; zz -= 4) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1, 0.08), mat(0x7d8a96));
        p.position.set(sx, climb(zz) + 0.5, zz); z.add(p);
      }
      const rl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, Math.hypot(70, 38.5)), mat(0x7d8a96));
      rl.position.set(sx, 19.25 + 1, -25); rl.rotation.x = Math.atan2(38.5, 70); z.add(rl);
    }
    // rest shelters part way
    for (const zz of [-15, -40]) { chhatri(z, 4.5, climb(zz) + Math.max(0, 4.5 - 8) * 0.9, zz, 1.2, 0xc0b4a0); }
    z.poi(0, -15, 5, 'The stairway', 'Several hundred steps cut and laid up the face of Brahmagiri. Pilgrims climb barefoot, chanting, stopping at the rest pavilions. Hold Shift to run up, if you have the legs.');

    // Gangadwar at the top
    const top = 38.5;
    temple(z, { x: 0, z: -72, y: top, w: 4, d: 4, h: 3, spire: 4.5, color: 0xd8b880, mandap: true, mandapLen: 3, dir: 1, deity: (zn, o) => {
      const top = altar(zn, { x: o.x, y: o.y, z: o.z, w: 1.5, h: 0.6, d: 0.9 });
      murti(zn, { x: o.x, y: top, z: o.z, H: 0.9, skin: 0xe8c8a0, dress: 0xf6f1e6, blouse: 0x2f8fb8, goddess: true, hands: ['kalash', 'lotus'], crown: 'goddess', mark: 'kumkum', seat: false });
      sanctumDress(zn, o);
    } });
    z.box(5, 0.5, 3, -6, top, -70, 0x8f8679);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.8), mat(0xb8a080));
    spout.position.set(-6, top + 1.4, -71.6); z.add(spout);
    const trickle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 5), flat({ color: 0xbfe0f0 }));
    trickle.position.set(-6, top + 0.95, -71.2); z.add(trickle);
    z.box(1.2, 4, 3, -6, top, -73.2, 0x7a7466);
    z.on(-6, -69.5, 'Cup your hands at the spout', (api) => api.toast('गंगा माता की जय · the first water of the Godavari'));
    z.poi(-3, -68, 6, 'Gangadwar', 'The shrine of Ganga at the top. Water seeps from the rock through a cow-mouth spout; this, tradition says, is where the Godavari first appears before vanishing and rising again at Kushavarta below. Press E at the spout.');
    // Gorakhnath cave mouth
    z.box(8, 6, 4, 10, top, -76, 0x6f6a60);
    const cave = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.2), flat({ color: 0x1c140e }));
    cave.position.set(10, top + 1.1, -73.99); z.add(cave);
    sign(z, ['गोरक्षनाथ गुंफा', 'Gorakhnath Cave'], 10, -72.5, { w: 3, h: 0.8, y: 2.4 });
    z.poi(10, -71, 4, 'Gorakhnath Cave', 'A cave where the Nath yogi Gorakhnath is said to have meditated, kept by the Nath sect.');
    // view back down: the town far below
    for (let i = 0; i < 26; i++) z.box(5, 4 + (i % 3) * 2, 5, -40 + (i % 9) * 10, 0, 60 + Math.floor(i / 9) * 10, [0xe8c8a0, 0xd8e4e8, 0xf0d0c0, 0xf2e2b0][i % 4], { solid: false });
    backdrop(z, { mesa: true, color: 0x9aa892, far: 0x8e9c86, seed: 81 });

    const crowd = new Crowd(z, 220, 808);
    const day = (h, p) => within(h, 5, 18.5) && busy(h, p);
    crowd.stream(80, [[-0.7, 12], [-0.7, -60], [0.7, -60], [0.7, 12]], { speed: 0.6, show: day });
    crowd.scatter(25, -6, 6, -80, -62, { show: day });
    crowd.scatter(25, -12, 12, 14, 40, { show: busy });
    crowd.add({ x: -4, z: -71, y: 38.5, kind: 'sit', look: 'priest', face: Math.PI / 2, show: win(5.5, 18) });
    z.events = [
      { name: 'Climb at first light', from: 5, to: 9, text: 'Cool, quiet, and the sunrise over the Trimbak valley from the top.' },
      { name: 'Hot midday climb', from: 11, to: 15.5 },
      { name: 'Come down before dark', from: 17.5, to: 19, text: 'The stairway is not lit.' },
    ];
    // langurs
    const lm = mat(0xb8b0a4);
    const monkeys = [];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.25, 7, 5), lm); b.position.y = 0.3; b.scale.y = 1.3;
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), mat(0x2a2624)); h.position.y = 0.68;
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.9, 4), lm); tail.position.set(0, 0.35, 0.4); tail.rotation.x = 1.2;
      g.add(b, h, tail);
      const zz = -5 - i * 9, x = i % 2 ? 2.1 : -2.1;
      g.position.set(x, climb(zz), zz);
      z.add(g); monkeys.push(g);
    }
    z.tick((dt, t) => monkeys.forEach((m, i) => { m.rotation.y = Math.sin(t * 0.7 + i) * 1.2; }));
  },

  pandavleni(z) {
    buildPandavleni(z);
  },

  muktidham(z) {
    z.spawn = { x: 0, z: 36, yaw: 0 };
    z.bounds = { x0: -45, x1: 45, z0: -45, z1: 45 };
    ground(z, 240, 0x9bb36f);
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(50, 60), mat(0xe8e2d6, 2));
    pave.rotation.x = -Math.PI / 2; pave.position.set(0, 0.01, -4); z.add(pave);
    const P = 1.2;
    stairs(z, { x: 0, zStart: 12.4, y0: 0, w: 8, n: 6, rise: 0.2, run: 0.4, color: 0xf0ece4 });
    z.box(26, P, 28, 0, 0, -3.4, 0xf0ece4);
    const t = temple(z, { x: 0, z: -9, y: P, w: 12, d: 12, h: 8, spire: 14, color: C.marble, mandap: true, mandapLen: 9, dir: 1, gold: C.gold, frame: C.gold, deity: (zn, o) => {
      const top = altar(zn, { x: o.x, y: o.y, z: o.z - 0.3, w: 2.6, h: 1.0, d: 1.2 });
      murti(zn, { x: o.x, y: top, z: o.z - 0.3, H: 1.45, skin: 0x2a3a6a, dress: 0xf2c41e, hands: ['flute'], crown: 'peacock' });
      sanctumDress(zn, o);
    } });
    mandapDress(z, t, { x: 0, dir: 1, y: P, shoes: [8, 16, 0] });
    for (const sx of [-1, 1]) shikhara(z, { x: sx * 9, y: P, z: -11, half: 2, height: 7, tiers: 5, minis: false, color: C.marble });
    z.on(0, t.front + 1, 'Take darshan', (api) => api.toast('हरि ॐ · darshan at Muktidham'));
    z.poi(0, 8, 6, 'Muktidham', 'White Makrana marble, built in the 1970s by the Bytco family. Inside, the walls carry all eighteen chapters of the Bhagavad Gita, and paintings of Krishna\'s life.');
    // Gita panels along the walk
    for (let i = 0; i < 6; i++) {
      sign(z, ['श्रीमद्भगवद्गीता', 'अध्याय ' + ['१', '२', '३', '४', '५', '६'][i]], i < 3 ? -16 : 16, 6 - (i % 3) * 7, { w: 2.4, h: 1.4, y: 0.6, bg: '#f3ead6', fg: '#7a2a1a', border: '#c8a050', ry: i < 3 ? Math.PI / 2 : -Math.PI / 2 });
    }
    // twelve Jyotirlinga replicas in an arc behind
    const J = ['सोमनाथ', 'मल्लिकार्जुन', 'महाकालेश्वर', 'ओंकारेश्वर', 'केदारनाथ', 'भीमाशंकर', 'काशी विश्वनाथ', 'त्र्यंबकेश्वर', 'वैद्यनाथ', 'नागेश्वर', 'रामेश्वरम', 'घृष्णेश्वर'];
    J.forEach((n, i) => {
      const a = Math.PI + 0.25 + (i / 11) * (Math.PI - 0.5);
      const x = Math.cos(a) * 26, zz = -12 + Math.sin(a) * 18;
      z.box(2.4, 2.2, 2.4, x, 0, zz, C.marble);
      { const dl = Math.hypot(x, zz + 12); linga(z, { x: x - (x / dl) * 1.8, y: 0, z: zz - ((zz + 12) / dl) * 1.8, ry: Math.atan2(-x, -(zz + 12)), s: 0.5, pot: false }); }
      shikhara(z, { x, y: 2.2, z: zz, half: 1.2, height: 2.6, tiers: 3, minis: false, color: C.marble });
      const dl = Math.hypot(x, zz + 12);
      sign(z, [n], x - (x / dl) * 1.25, zz - ((zz + 12) / dl) * 1.25, { w: 2, h: 0.5, y: 0.2, posts: false, bg: '#7a2a1a', ry: Math.atan2(-x, -(zz + 12)) });
    });
    z.poi(0, -28, 12, 'Twelve Jyotirlingas', 'Replicas of all twelve Jyotirlingas, from Somnath to Grishneshwar, so that a pilgrim who cannot travel to all of them can make the round here. Trimbakeshwar, the real one, is 35 km away.');
    // fountain and garden
    z.cyl(3, 3.2, 0.6, 0, 0, 24, 0xe8e2d6, { seg: 16, solid: true });
    const fw = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.05, 16), flat({ color: C.water }));
    fw.position.set(0, 0.6, 24); z.add(fw);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2, 8), flat({ color: 0xd8eef6, transparent: true, opacity: 0.8 }));
    jet.position.set(0, 1.6, 24); z.add(jet);
    for (let i = 0; i < 12; i++) tree(z, (i % 2 ? 1 : -1) * (20 + (i % 3) * 4), 30 - Math.floor(i / 2) * 9, 1);
    // no backdrop hills here: the real town from the map runs out to the zone edge (buildSites adds it)
    // the marble lit up at night: bulbs along the plinth and the mandap
    bulbs(z, -13, 10.7, 13, 10.7, 1.4, 40, 0xfff0c0);
    for (const sx of [-1, 1]) bulbs(z, sx * 13, 10.7, sx * 13, -17.5, 1.4, 40, 0xfff0c0);
    bulbs(z, -7.2, 6.1, 7.2, 6.1, P + 5, 30, 0xfff0c0);
    for (const x of [-10, 10]) streetLamp(z, x, 30);
    const crowd = new Crowd(z, 260, 1010);
    const open = (h, p) => within(h, 6, 21) && busy(h, p);
    crowd.stream(70, [[-1.5, 40], [-1.5, -1], [1.5, -1], [1.5, 40]], { speed: 0.6, show: open });
    crowd.scatter(80, -22, 22, -30, 34, { show: open });
    crowd.scatter(30, -30, 30, 26, 42, { show: busy });
    z.events = [{ name: 'Darshan (approx.)', from: 6, to: 21 }, { name: 'Lit up after dark', from: 19.2, to: 23 }];
  },
};

/**
 * Names for the things you look at: [x, y, z, Marathi, English, plaque?].  Every entry shows
 * up under the clock when you look straight at it; those with a plaque spot also get a stone
 * plaque at eye level by their entrance.
 */
const LABELS = {
  ramkund: [
    [0, 0, -20, 'रामकुंड', 'Ramkund', [4.5, 1.8, 0]],
    [-6, 2.5, -9.6, 'दुतोंड्या मारुती', 'Dutondya Maruti', [-12.6, 1.4, 0]],
    [35, 6, 9, 'नारोशंकर मंदिर', 'Naroshankar Temple', [32.2, 2.0, 0]],
    [0, 7, 33, 'कपालेश्वर महादेव', 'Kapaleshwar Mahadev', null],
    [-40, 5, 8, 'सुंदरनारायण मंदिर', 'Sundarnarayan Temple', [-34.8, 0.8, 0]],
    [-22, 3, 5, 'गंगा गोदावरी मंदिर', 'Ganga-Godavari Temple', null],
    [53, 4, -20, 'अहिल्याबाई होळकर पूल', 'Ahilyabai Holkar Bridge', null],
    [-6, 1, -0.5, 'गोदा आरती · सीता घाट', 'Goda Aarti · Sita Ghat', null],
  ],
  kalaram: [
    [0, 14, -36, 'श्री काळाराम मंदिर', 'Shri Kalaram Mandir', [4.6, 27.2, 0]],
    [0, 2, 7, 'सभामंडप', 'Sabhamandap', null],
    [0, 1.2, 21, 'हनुमान', 'Hanuman shrine', null],
    [11, 0.5, -42.6, 'दत्त पादुका', 'Dattatreya\'s footprints', [12.9, -42.6, Math.PI / 2]],
    [9, 1.6, 22.5, 'काळाराम सत्याग्रह', 'Kalaram Satyagraha, 1930', null],
  ],
  sitagufa: [[0, 2, -6, 'सीता गुंफा', 'Sita Gufa', [2.6, 0.6, 0]], [15, 5, 8, 'पंचवटी · पाच वड', 'Panchavati, the five banyans', null]],
  tapovan: [[-20, 4, -14, 'लक्ष्मण मंदिर', 'Lakshman Temple', [-16.4, -7.4, 0]], [34, 0, -24, 'गोदावरी-कपिला संगम', 'Godavari-Kapila sangam', null], [0, 3, 15, 'शाही मिरवणूक मार्ग', 'Shahi Yatra road', null]],
  bazaar: [[18, 2, 18, 'हरवले-सापडले केंद्र', 'Lost & Found', null], [-18, 2, -22, 'अन्नदान', 'Anna Daan kitchen', null], [28, 9, -24, 'आकाश पाळणा', 'Giant wheel', null], [18, 2, 4, 'वैद्यकीय मदत', 'Medical camp', null]],
  trimbak: [[0, 12, -20, 'श्री त्र्यंबकेश्वर ज्योतिर्लिंग', 'Trimbakeshwar Jyotirlinga', [4.6, 22.6, 0]], [0, 1.5, 12, 'नंदी', 'Nandi', null], [14, 4, -40, 'उत्तर महाद्वार', 'Uttar Mahadwar', null]],
  kushavarta: [[0, 0, -8, 'कुशावर्त तीर्थ', 'Kushavarta Kund', [3.6, 8.2, 0]]],
  brahmagiri: [[0, 40, -72, 'गंगाद्वार', 'Gangadwar', [2.6, -65, 0]], [10, 40, -74, 'गोरक्षनाथ गुंफा', 'Gorakhnath Cave', null], [0, 10, -15, 'ब्रह्मगिरी पायऱ्या', 'Brahmagiri stairway', null]],
  pandavleni: [[37, 24, -22, 'लेणी ३ · गौतमीपुत्र विहार', 'Cave 3 · Gautamiputra vihara', null], [-8, 24, -22, 'लेणी १० · नहपान विहार', 'Cave 10 · Nahapana vihara', null], [-55.5, 26, -22, 'लेणी १८ · चैत्य', 'Cave 18 · Chaitya', null], [-67.5, 24, -22, 'लेणी २०', 'Cave 20', null]],
  muktidham: [[0, 9, -9, 'मुक्तिधाम', 'Muktidham', [5.5, 13, 0]], [0, 1, -28, 'बारा ज्योतिर्लिंग', 'The twelve Jyotirlingas', null]],
};

const FOCUS = {
  ramkund: [0, -18], kalaram: [0, -30], sitagufa: [0, -4], tapovan: [0, 15], bazaar: [0, 0],
  trimbak: [0, -15], kushavarta: [0, -8], brahmagiri: [0, -60], pandavleni: [0, -22], muktidham: [0, -9],
};

/*
 * Where each hand-built site really stands.  GEO: the town round it from
 * OpenStreetMap (tools/osm2site.py), each extract turned so the site's front
 * (+z in its builder) faces the way the real entrance does, origin on the
 * builder's own origin.  ROT: sites with no town round them (a hill, a
 * scarp) only need that turn, so the sun and the compass are right.
 *   Kalaram, Trimbakeshwar  - face east          (270)
 *   Sita Gufa               - opens east on its street (279)
 *   Kushavarta              - entered from the north, off the bazaar (180)
 *   Muktidham               - fronts Taran Talav Road to the south (0)
 *   Tapovan                 - the Godavari runs along its south side (180)
 *   Pandavleni              - the caves face NNE off Trirashmi hill (207)
 *   Brahmagiri              - the climb heads south-west from Trimbak (225)
 */
const GEO = { kalaram: GEO_KALARAM, sitagufa: GEO_SITAGUFA, trimbak: GEO_TRIMBAK, kushavarta: GEO_KUSHAVARTA, muktidham: GEO_MUKTIDHAM, tapovan: GEO_TAPOVAN };
const ROT = { pandavleni: 207, brahmagiri: 225 };

/** Build every site; each sits 1000 m apart along x so fog hides the others. */
export function buildSites(scene) {
  return SITES.map((def, i) => {
    const zone = new Zone(scene, def, i * 1000);
    zone.defaultShow = busy;
    zone.focus = FOCUS[def.id];          // what idle people turn to look at
    zone.landmarks = [];
    zone.sounds = [];
    BUILD[def.id](zone);
    if (GEO[def.id]) {
      // the hand-built site keeps the ground it was designed on; the real town goes round it
      const b = zone.bounds, ctx = mapContext(zone, GEO[def.id], { keep: [[b.x0, b.x1, b.z0, b.z1]], seed: i * 7 + 3 });
      zone.bounds = ctx.bounds;
    }
    if (ROT[def.id] !== undefined) zone.rot = THREE.MathUtils.degToRad(ROT[def.id]);
    // anything built after a crowd was placed may have landed on someone: check them all again
    for (const c of zone.crowds) for (const p of c.people) {
      if (p.path || p.follow || p.y < 0) continue;
      const fy = c.fit(p.x, p.z, p.y);
      if (fy === null) p.show = () => false;
      else if (fy > p.y + 0.3) p.y = fy;
    }
    for (const [x, y, zz, mr, en, pl] of LABELS[def.id] || []) {
      zone.landmarks.push({ x, y, z: zz, name: `${mr} · ${en}` });
      if (pl) plaque(zone, pl[0], pl[1], pl[2], [mr, en]);
    }
    // the yatra gate home: walk through it to go on to the next stop
    const next = SITES[(i + 1) % SITES.length];
    const s = zone.spawn;
    const bx = s.x + Math.sin(s.yaw) * 5, bz = s.z + Math.cos(s.yaw) * 5;
    const ry = s.yaw;
    gateway(zone, bx, bz, { w: 3.2, h: 3.6, color: 0xe0a040, lines: ['पुढे → ' + next.local.split(' · ')[0], 'Next: ' + next.name], ry });
    zone.portal = { x: bx, z: bz, to: (i + 1) % SITES.length };
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), flat({ color: 0xffe2a0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    glow.position.set(bx, 1.8, bz);
    glow.rotation.y = ry;
    zone.add(glow);
    zone.tick((dt, t) => { glow.material.opacity = 0.25 + Math.sin(t * 2) * 0.1; });
    return zone;
  });
}
