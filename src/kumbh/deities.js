import * as THREE from 'three';
import { cel, flat } from '../core/toon.js';
import { rngKit } from '../core/util.js';
import { C, mat, signTex } from './kit.js';
import { stoneMat, relief, reliefGeometry } from './sculpt.js';
const lotusGeo = (size) => reliefGeometry('lotus', size, size, 0.08);

/* ------------------------------------------------------------------ *
 * The gods in the sanctums, and the small things round every shrine.
 *
 * A murti is built facing +z at the origin of a group and then placed:
 * pedestal (simhasana), golden arch behind (prabhavali), dhoti or sari,
 * two or four arms holding their attributes, the large silver eyes of a
 * Maharashtrian temple idol, a Vaishnava namam or a red kumkum mark,
 * a crown, gold ornaments and a marigold garland.  Proportions follow
 * temple sculpture loosely, not anatomy.
 * ------------------------------------------------------------------ */

const GOLD = 0xe8b84a, SILVER = 0xd0d0d4;
const m = (c, b = 3) => mat(c, b);

function add(g, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(geo, typeof color === 'object' ? color : m(color));
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz);
  o.castShadow = true;
  g.add(o);
  return o;
}

/* ------------------------------- attributes ------------------------------- */
function item(kind, H) {
  const g = new THREE.Group();
  const s = H / 1.3;
  switch (kind) {
    case 'bow':
      add(g, new THREE.TorusGeometry(0.55 * s, 0.018 * s, 5, 20, 1.6), 0x6a3a1a, 0, 0, 0.05 * s, 0, Math.PI / 2, -0.8);
      add(g, new THREE.CylinderGeometry(0.004 * s, 0.004 * s, 1.0 * s, 3), 0xf6f1e6, 0, 0, -0.18 * s);
      break;
    case 'arrow':
      add(g, new THREE.CylinderGeometry(0.008 * s, 0.008 * s, 0.75 * s, 4), 0x8a5a2a, 0, 0.1 * s, 0);
      add(g, new THREE.ConeGeometry(0.025 * s, 0.08 * s, 4), SILVER, 0, 0.5 * s, 0);
      break;
    case 'conch':
      add(g, new THREE.ConeGeometry(0.05 * s, 0.16 * s, 7), 0xf6f1e6, 0, 0.06 * s, 0, 0, 0, 0.4);
      add(g, new THREE.SphereGeometry(0.05 * s, 7, 5), 0xf6f1e6, 0, -0.01 * s, 0);
      break;
    case 'chakra':
      add(g, new THREE.TorusGeometry(0.09 * s, 0.015 * s, 5, 16), GOLD, 0, 0.1 * s, 0);
      for (let i = 0; i < 4; i++) add(g, new THREE.BoxGeometry(0.17 * s, 0.01 * s, 0.01 * s), GOLD, 0, 0.1 * s, 0, 0, 0, (i * Math.PI) / 4);
      break;
    case 'mace':
      add(g, new THREE.CylinderGeometry(0.015 * s, 0.015 * s, 0.55 * s, 6), GOLD, 0, -0.15 * s, 0);
      add(g, new THREE.SphereGeometry(0.07 * s, 8, 6), GOLD, 0, -0.45 * s, 0);
      break;
    case 'lotus':
      add(g, new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.2 * s, 4), 0x3a7a3a, 0, 0.05 * s, 0);
      for (let i = 0; i < 8; i++) add(g, new THREE.SphereGeometry(0.035 * s, 5, 4), 0xf090b0, Math.cos(i * 0.785) * 0.04 * s, 0.17 * s, Math.sin(i * 0.785) * 0.04 * s, 0, 0, 0, 0.6, 1.4, 0.6);
      break;
    case 'flute':
      add(g, new THREE.CylinderGeometry(0.012 * s, 0.012 * s, 0.42 * s, 6), 0x7a4a1a, 0.14 * s, 0, 0, 0, 0, Math.PI / 2);
      break;
    case 'veena':
      add(g, new THREE.CylinderGeometry(0.02 * s, 0.02 * s, 0.8 * s, 6), 0x6a3a1a, 0, 0, 0.1 * s, 0, 0, 0.9);
      add(g, new THREE.SphereGeometry(0.1 * s, 8, 6), 0xb87a3a, -0.28 * s, -0.22 * s, 0.1 * s);
      add(g, new THREE.SphereGeometry(0.07 * s, 8, 6), 0xb87a3a, 0.3 * s, 0.24 * s, 0.1 * s);
      break;
    case 'kalash':
      add(g, new THREE.SphereGeometry(0.08 * s, 8, 6), 0xc89038, 0, 0.05 * s, 0);
      add(g, new THREE.CylinderGeometry(0.03 * s, 0.04 * s, 0.06 * s, 8), 0xc89038, 0, 0.13 * s, 0);
      break;
    case 'gada':
      return item('mace', H);
  }
  return g;
}

/**
 * A standing (or kneeling) idol.  arms: 2 or 4.  hands: attribute names for
 * [right, left] or, with four arms, [rightUpper, leftUpper, rightLower, leftLower];
 * 'abhaya' is the raised open palm of blessing, 'varada' the lowered giving hand.
 */
export function murti(zone, { x, y, z, ry = 0, H = 1.3, skin = 0x2e2b33, dress = 0xf2c41e, blouse = null, goddess = false, arms = 2, hands = ['abhaya', 'varada'], crown = 'mukut', seat = true, halo = true, garland = true, mark = 'namam', kneel = false, monkey = false }) {
  const g = new THREE.Group();
  const s = H / 1.3;
  const sk = stoneMat(skin), gold = m(GOLD, 2), cloth = stoneMat(dress);
  let y0 = 0;
  if (seat) {
    add(g, new THREE.BoxGeometry(0.75 * s, 0.22 * s, 0.5 * s), SILVER, 0, 0.11 * s, 0);
    add(g, new THREE.BoxGeometry(0.8 * s, 0.04 * s, 0.55 * s), GOLD, 0, 0.23 * s, 0);
    add(g, new THREE.BoxGeometry(0.6 * s, 0.05 * s, 0.03 * s), 0xc81e2e, 0, 0.12 * s, 0.255 * s);
    y0 = 0.25 * s;
  }
  if (halo) {
    add(g, new THREE.TorusGeometry(0.5 * s, 0.035 * s, 5, 24, Math.PI * 1.25), gold, 0, y0 + 0.78 * s, -0.16 * s, 0, 0, -Math.PI * 0.125);
    for (let i = 0; i < 9; i++) { const a = -Math.PI * 0.125 + (i / 8) * Math.PI * 1.25; add(g, new THREE.SphereGeometry(0.04 * s, 5, 4), GOLD, Math.cos(a) * 0.5 * s, y0 + 0.78 * s + Math.sin(a) * 0.5 * s, -0.16 * s); }
  }
  // lower body
  const hip = y0 + (kneel ? 0.28 : 0.62) * s;
  if (goddess) {
    // the sari falls in a bell from the waist, its pleats gathered in front
    const skirt = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; skirt.push(new THREE.Vector2((0.21 - 0.07 * Math.pow(u, 0.8)) * s, u * (hip - y0))); }
    add(g, new THREE.LatheGeometry(skirt, 20), cloth, 0, y0, 0);
    for (let k = -2; k <= 2; k++) add(g, new THREE.CapsuleGeometry(0.012 * s, (hip - y0) * 0.75, 3, 6), cloth, k * 0.025 * s, y0 + (hip - y0) * 0.45, 0.17 * s - Math.abs(k) * 0.01 * s);
    add(g, new THREE.CylinderGeometry(0.212 * s, 0.215 * s, 0.05 * s, 10), GOLD, 0, y0 + 0.03 * s, 0);
  } else if (kneel) {
    add(g, new THREE.CylinderGeometry(0.07 * s, 0.06 * s, 0.4 * s, 7), dress, -0.1 * s, y0 + 0.14 * s, 0.05 * s, Math.PI / 2.2, 0, 0);
    add(g, new THREE.CylinderGeometry(0.07 * s, 0.06 * s, 0.32 * s, 7), dress, 0.11 * s, y0 + 0.2 * s, 0.12 * s, 0.2, 0, 0);
  } else {
    for (const sx of [-1, 1]) add(g, new THREE.CapsuleGeometry(0.07 * s, (hip - y0) * 0.8, 4, 10), cloth, sx * 0.08 * s, (hip + y0) / 2, 0);
    for (let k = -2; k <= 2; k++) add(g, new THREE.CapsuleGeometry(0.012 * s, (hip - y0) * 0.78, 3, 6), cloth, k * 0.022 * s, (hip + y0) / 2, 0.075 * s);   // the dhoti's pleats down the front
    for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.08 * s, 0.04 * s, 0.14 * s), sk, sx * 0.08 * s, y0 + 0.02 * s, 0.04 * s);
  }
  add(g, new THREE.TorusGeometry(0.135 * s, 0.022 * s, 4, 14), GOLD, 0, hip + 0.02 * s, 0, Math.PI / 2);     // waist belt
  // torso
  const chest = hip + 0.36 * s;
  const tp = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12; tp.push(new THREE.Vector2((0.115 + 0.045 * Math.sin(u * Math.PI * 0.85) + (u > 0.85 ? -0.12 * (u - 0.85) / 0.15 : 0)) * s, u * 0.4 * s)); }
  add(g, new THREE.LatheGeometry(tp, 20), blouse ? stoneMat(blouse) : sk, 0, hip - 0.02 * s, 0, 0, 0, 0, 1, 1, 0.75);
  add(g, new THREE.TorusGeometry(0.1 * s, 0.02 * s, 4, 14), GOLD, 0, chest - 0.04 * s, 0.03 * s, Math.PI / 2 - 0.5);
  add(g, new THREE.TorusGeometry(0.075 * s, 0.015 * s, 4, 12), GOLD, 0, chest - 0.01 * s, 0.03 * s, Math.PI / 2 - 0.35);
  if (garland) {
    add(g, new THREE.TorusGeometry(0.17 * s, 0.035 * s, 5, 18), C.marigold, 0, chest - 0.18 * s, 0.05 * s, Math.PI / 2 - 0.25, 0, 0, 1, 2.0, 1);
    add(g, new THREE.TorusGeometry(0.13 * s, 0.025 * s, 5, 18), 0xc81e3a, 0, chest - 0.12 * s, 0.07 * s, Math.PI / 2 - 0.25, 0, 0, 1, 1.6, 1);
  }
  // arms: shoulder pivot -> elbow pivot -> hand item
  const arm = (side, up, out, el, kind, sy = 0) => {
    const sh = new THREE.Group();
    sh.position.set(-side * 0.17 * s, chest - 0.04 * s - sy, 0);   // facing +z, the right hand is on -x
    sh.rotation.set(up, 0, -side * out);
    add(sh, new THREE.CapsuleGeometry(0.042 * s, 0.2 * s, 4, 10), sk, 0, -0.13 * s, 0);
    add(sh, new THREE.TorusGeometry(0.045 * s, 0.012 * s, 4, 10), GOLD, 0, -0.08 * s, 0, Math.PI / 2);
    const elb = new THREE.Group();
    elb.position.y = -0.26 * s;
    elb.rotation.x = el;
    add(elb, new THREE.CapsuleGeometry(0.035 * s, 0.18 * s, 4, 10), sk, 0, -0.12 * s, 0);
    add(elb, new THREE.TorusGeometry(0.036 * s, 0.012 * s, 4, 10), GOLD, 0, -0.2 * s, 0, Math.PI / 2);
    const hand = add(elb, new THREE.CapsuleGeometry(0.026 * s, 0.035 * s, 3, 8), sk, 0, -0.27 * s, 0, 0, 0, 0, 1.15, 1, 0.55);
    if (kind === 'abhaya' || kind === 'varada') {
      // four fingers and a thumb: raised in blessing, or held down open in giving
      for (let f = 0; f < 4; f++) add(elb, new THREE.CapsuleGeometry(0.0065 * s, 0.04 * s, 2, 5), sk, (f - 1.5) * 0.013 * s, -0.315 * s, 0.004 * s);
      add(elb, new THREE.CapsuleGeometry(0.007 * s, 0.03 * s, 2, 5), sk, -0.034 * s * side, -0.28 * s, 0.006 * s, 0, 0, side * 0.7);
    }
    if (kind && kind !== 'abhaya' && kind !== 'varada' && kind !== 'namaskar') {
      const it = item(kind, H);
      it.position.y = -0.3 * s;
      it.rotation.x = -el - up;
      elb.add(it);
    }
    if (kind === 'abhaya') hand.rotation.x = -0.2;
    sh.add(elb);
    g.add(sh);
  };
  if (kneel || hands[0] === 'namaskar') {
    arm(-1, -0.35, -0.28, -1.75); arm(1, -0.35, -0.28, -1.75);
  } else if (arms === 4) {
    arm(1, -0.4, 0.75, -1.5, hands[0], -0.02 * s); arm(-1, -0.4, 0.75, -1.5, hands[1], -0.02 * s);
    arm(1, -0.25, 0.25, hands[2] === 'abhaya' ? -1.7 : -0.5, hands[2], 0.08 * s); arm(-1, -0.25, 0.25, hands[3] === 'abhaya' ? -1.7 : -0.5, hands[3], 0.08 * s);
  } else if (hands[0] === 'flute') {
    arm(1, -1.1, -0.5, -1.4, 'flute'); arm(-1, -1.2, -0.7, -1.2);
  } else {
    arm(1, hands[0] === 'abhaya' ? -0.2 : -0.35, 0.18, hands[0] === 'abhaya' ? -1.8 : -0.6, hands[0]);
    arm(-1, hands[1] === 'bow' ? -0.1 : -0.25, 0.22, hands[1] === 'varada' ? -0.4 : -0.9, hands[1]);
  }
  // head
  const hy = chest + 0.17 * s;
  add(g, new THREE.CylinderGeometry(0.045 * s, 0.05 * s, 0.08 * s, 7), sk, 0, chest + 0.04 * s, 0);
  add(g, new THREE.SphereGeometry(0.1 * s, 20, 16), sk, 0, hy, 0, 0, 0, 0, 0.92, 1.12, 0.95);
  add(g, new THREE.SphereGeometry(0.05 * s, 12, 8), sk, 0, hy - 0.075 * s, 0.04 * s, 0, 0, 0, 1, 0.8, 0.9);   // chin and cheeks
  for (const sx of [-1, 1]) add(g, new THREE.TorusGeometry(0.03 * s, 0.006 * s, 3, 10, Math.PI * 0.8), flat({ color: 0x0a0808 }), sx * 0.04 * s, hy + 0.045 * s, 0.088 * s, 0, 0, Math.PI * 0.1);   // brows
  add(g, new THREE.TorusGeometry(0.02 * s, 0.006 * s, 3, 10, Math.PI), flat({ color: 0xa81e2e }), 0, hy - 0.05 * s, 0.09 * s, 0, 0, Math.PI);   // a gentle smile
  if (monkey) add(g, new THREE.SphereGeometry(0.065 * s, 8, 6), sk, 0, hy - 0.04 * s, 0.08 * s, 0, 0, 0, 1.1, 0.8, 0.9);
  else add(g, new THREE.BoxGeometry(0.025 * s, 0.05 * s, 0.03 * s), sk, 0, hy - 0.01 * s, 0.095 * s);
  // the large silver eyes with black pupils, the idol's gaze
  for (const sx of [-1, 1]) {
    add(g, new THREE.SphereGeometry(0.03 * s, 8, 6), flat({ color: 0xf8f8f4 }), sx * 0.04 * s, hy + 0.02 * s, 0.085 * s, 0, 0, 0, 1.5, 0.9, 0.5);
    add(g, new THREE.SphereGeometry(0.013 * s, 6, 5), flat({ color: 0x0a0808 }), sx * 0.04 * s, hy + 0.02 * s, 0.1 * s);
  }
  add(g, new THREE.BoxGeometry(0.05 * s, 0.01 * s, 0.01 * s), flat({ color: 0xc81e2e }), 0, hy - 0.055 * s, 0.093 * s);
  if (mark === 'namam') {
    for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.01 * s, 0.07 * s, 0.01 * s), flat({ color: 0xf8f8f4 }), sx * 0.016 * s, hy + 0.075 * s, 0.092 * s);
    add(g, new THREE.BoxGeometry(0.009 * s, 0.07 * s, 0.012 * s), flat({ color: 0xd8201e }), 0, hy + 0.075 * s, 0.094 * s);
  } else if (mark === 'kumkum') add(g, new THREE.SphereGeometry(0.012 * s, 6, 5), flat({ color: 0xc8102e }), 0, hy + 0.05 * s, 0.095 * s);
  for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.025 * s, 6, 5), GOLD, sx * 0.1 * s, hy - 0.04 * s, 0);
  if (crown === 'mukut') {
    add(g, new THREE.CylinderGeometry(0.085 * s, 0.1 * s, 0.1 * s, 12), gold, 0, hy + 0.13 * s, 0);
    add(g, new THREE.CylinderGeometry(0.05 * s, 0.085 * s, 0.14 * s, 12), gold, 0, hy + 0.25 * s, 0);
    add(g, new THREE.ConeGeometry(0.03 * s, 0.12 * s, 8), gold, 0, hy + 0.38 * s, 0);
    for (let i = 0; i < 6; i++) add(g, new THREE.SphereGeometry(0.014 * s, 5, 4), i % 2 ? 0xc81e2e : 0x1f8f5a, Math.cos(i * 0.6 + 0.3) * 0.09 * s, hy + 0.13 * s, Math.sin(i * 0.6 + 0.3) * 0.09 * s);
  } else if (crown === 'goddess') {
    add(g, new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.13 * s, 12), gold, 0, hy + 0.13 * s, 0);
    add(g, new THREE.ConeGeometry(0.03 * s, 0.09 * s, 8), gold, 0, hy + 0.24 * s, 0);
    add(g, new THREE.SphereGeometry(0.105 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), dress, 0, hy + 0.005 * s, -0.02 * s, 0, 0, 0, 1.05, 1.15, 1.1);
  } else if (crown === 'peacock') {
    add(g, new THREE.CylinderGeometry(0.09 * s, 0.1 * s, 0.07 * s, 12), gold, 0, hy + 0.1 * s, 0);
    add(g, new THREE.SphereGeometry(0.05 * s, 8, 6), 0x1f7a6a, 0.04 * s, hy + 0.22 * s, -0.02 * s, 0, 0, -0.3, 0.6, 1.6, 0.25);
    add(g, new THREE.SphereGeometry(0.02 * s, 6, 5), 0x1a3a8a, 0.05 * s, hy + 0.24 * s, -0.005 * s);
  } else if (crown === 'hair') add(g, new THREE.SphereGeometry(0.105 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x1a1412, 0, hy + 0.01 * s, -0.01 * s);
  if (monkey) add(g, new THREE.TorusGeometry(0.35 * s, 0.03 * s, 5, 16, Math.PI * 1.2), sk, -0.1 * s, hip + 0.1 * s, -0.25 * s, 0, Math.PI / 2, 0);
  // the dressing a temple idol wears: a lotus pedestal under the feet, an uttariya
  // over one shoulder, a long gold necklace with a pendant, armlets, anklets and a waist sash
  if (!kneel) {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.05 * s, 5, 4), 0xf0a0b8, Math.cos(a) * 0.17 * s, y0 + 0.02 * s, Math.sin(a) * 0.13 * s, 0, 0, 0, 1.3, 0.5, 0.8); }
    for (const sx of [-1, 1]) add(g, new THREE.TorusGeometry(0.06 * s, 0.012 * s, 4, 10), GOLD, sx * 0.08 * s, y0 + 0.07 * s, 0.02 * s, Math.PI / 2);
  }
  add(g, new THREE.TorusGeometry(0.17 * s, 0.022 * s, 4, 18), goddess ? 0xe8b84a : 0xc81e2e, 0, hip + 0.2 * s, 0, Math.PI / 2, 0, 0.55, 1, 1.5, 0.78);   // uttariya
  add(g, new THREE.TorusGeometry(0.11 * s, 0.01 * s, 4, 16), GOLD, 0, chest - 0.12 * s, 0.06 * s, Math.PI / 2 - 0.15, 0, 0, 1, 2.2, 1);
  add(g, new THREE.SphereGeometry(0.03 * s, 6, 5), 0xc81e2e, 0, chest - 0.34 * s, 0.11 * s);   // the pendant, a ruby
  add(g, new THREE.TorusGeometry(0.15 * s, 0.03 * s, 4, 14), dress, 0, hip - 0.02 * s, 0.01 * s, Math.PI / 2, 0, 0, 1, 1, 0.8);   // the waist sash
  add(g, new THREE.BoxGeometry(0.07 * s, 0.25 * s, 0.02 * s), dress, 0.06 * s, hip - 0.15 * s, 0.13 * s, 0, 0, 0.1);   // its falling end
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
  zone.solid(x - 0.45 * s, x + 0.45 * s, z - 0.35 * s, z + 0.35 * s, y + H);
  return g;
}

/** The Buddha, seated: dhyana (hands in the lap) or dharmachakra (teaching, at the chest). */
export function buddha(zone, { x, y, z, ry = 0, H = 1.6, color = 0x8a6e54, mudra = 'dhyana', throne = true, halo = true }) {
  const g = new THREE.Group();
  const s = H / 1.6, c = m(color);
  let y0 = 0;
  if (throne) {
    add(g, new THREE.BoxGeometry(1.3 * s, 0.5 * s, 0.8 * s), c, 0, 0.25 * s, 0);
    for (const sx of [-1, 1]) {   // a lion each side of the seat
      add(g, new THREE.BoxGeometry(0.18 * s, 0.3 * s, 0.25 * s), c, sx * 0.5 * s, 0.25 * s, 0.33 * s);
      add(g, new THREE.SphereGeometry(0.1 * s, 6, 5), c, sx * 0.5 * s, 0.45 * s, 0.4 * s);
    }
    y0 = 0.5 * s;
  }
  add(g, new THREE.SphereGeometry(0.42 * s, 12, 8), c, 0, y0 + 0.12 * s, 0.05 * s, 0, 0, 0, 1.2, 0.35, 0.8);   // crossed legs
  add(g, new THREE.CylinderGeometry(0.24 * s, 0.3 * s, 0.6 * s, 12), c, 0, y0 + 0.5 * s, 0, 0, 0, 0, 1, 1, 0.72);
  add(g, new THREE.TorusGeometry(0.27 * s, 0.03 * s, 4, 16), c, 0, y0 + 0.62 * s, 0, Math.PI / 2, 0, 0.5, 1, 1.4, 0.7);  // the robe over one shoulder
  const arm = (side) => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.27 * s, y0 + 0.74 * s, 0);
    const up = mudra === 'dhyana' ? -0.15 : -0.35, el = mudra === 'dhyana' ? -1.2 : -1.9;
    sh.rotation.set(up, 0, side * 0.15);
    add(sh, new THREE.CylinderGeometry(0.07 * s, 0.06 * s, 0.34 * s, 7), c, 0, -0.17 * s, 0);
    const e = new THREE.Group(); e.position.y = -0.34 * s; e.rotation.set(el, 0, -side * (mudra === 'dhyana' ? 0.9 : 0.6));
    add(e, new THREE.CylinderGeometry(0.055 * s, 0.05 * s, 0.3 * s, 7), c, 0, -0.15 * s, 0);
    add(e, new THREE.BoxGeometry(0.09 * s, 0.11 * s, 0.04 * s), c, 0, -0.34 * s, 0);
    sh.add(e); g.add(sh);
  };
  arm(-1); arm(1);
  const hy = y0 + 1.0 * s;
  add(g, new THREE.CylinderGeometry(0.07 * s, 0.08 * s, 0.12 * s, 8), c, 0, y0 + 0.86 * s, 0);
  add(g, new THREE.SphereGeometry(0.16 * s, 12, 10), c, 0, hy, 0, 0, 0, 0, 0.9, 1.1, 0.95);
  add(g, new THREE.SphereGeometry(0.08 * s, 8, 6), c, 0, hy + 0.18 * s, -0.01 * s);           // ushnisha
  for (let i = 0; i < 14; i++) { const a = i * 0.9, r = 0.15 * s; add(g, new THREE.SphereGeometry(0.025 * s, 4, 3), c, Math.cos(a) * r * 0.8, hy + 0.06 * s + (i % 3) * 0.03 * s, Math.sin(a) * r * 0.6 - 0.02 * s); }  // curls
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.03 * s, 0.14 * s, 0.03 * s), c, sx * 0.15 * s, hy - 0.06 * s, 0);   // long earlobes
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.04 * s, 0.008 * s, 0.01 * s), flat({ color: 0x3a2a20 }), sx * 0.05 * s, hy + 0.01 * s, 0.14 * s);   // eyes half closed
  if (halo) add(g, new THREE.CylinderGeometry(0.42 * s, 0.42 * s, 0.05 * s, 24), c, 0, hy + 0.02 * s, -0.2 * s, Math.PI / 2, 0, 0);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
  zone.solid(x - 0.65 * s, x + 0.65 * s, z - 0.45 * s, z + 0.45 * s, y + H);
  return g;
}

/** A stupa: drum, hemispherical anda, the railed harmika and the stepped capital. */
export function stupa(zone, { x, y, z, r = 0.85, h = 1.9, color = 0x8a6e54 }) {
  const c = m(color);
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(r, r, h, 20), c, 0, h / 2, 0);
  add(g, new THREE.TorusGeometry(r, 0.04, 4, 24), c, 0, h * 0.85, 0, Math.PI / 2);
  for (let i = 0; i < 20; i++) add(g, new THREE.BoxGeometry(0.04, 0.22, 0.04), c, Math.cos(i * 0.314) * (r + 0.02), h * 0.72, Math.sin(i * 0.314) * (r + 0.02));   // the carved rail band
  add(g, new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, h, 0);
  add(g, new THREE.BoxGeometry(r * 0.55, r * 0.35, r * 0.55), c, 0, h + r + r * 0.15, 0);
  for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(r * (0.6 + k * 0.1), 0.06, r * (0.6 + k * 0.1)), c, 0, h + r + r * 0.35 + k * 0.06, 0);
  g.position.set(x, y, z);
  zone.add(g);
  zone.solid(x - r, x + r, z - r, z + r, y + h + r);
  return g;
}

/** Trimbakeshwar's linga: a hollow in the floor holding three thumb-sized lingas, kept wet. */
export function trimbakLinga(zone, { x, y, z, crownOn }) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.75, 0.8, 0.18, 16), SILVER, 0, 0.09, 0);
  add(g, new THREE.CylinderGeometry(0.42, 0.42, 0.2, 16), flat({ color: 0x1a2428 }), 0, 0.09, 0);   // the hollow
  const wat = add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.02, 16), flat({ color: 0x5a8a9a }), 0, 0.16, 0);
  for (const [lx, lz] of [[-0.12, 0.05], [0.12, 0.05], [0, -0.1]]) add(g, new THREE.CylinderGeometry(0.035, 0.04, 0.08, 8), 0x2a282e, lx, 0.18, lz);
  for (let i = 0; i < 14; i++) add(g, new THREE.BoxGeometry(0.07, 0.01, 0.04), i % 3 ? 0x3a7a2a : C.marigold, Math.cos(i * 0.45) * 0.55, 0.19, Math.sin(i * 0.45) * 0.55, 0, i, 0);   // bilva leaves and flowers on the rim
  // the abhisheka pot dripping water on the lingas
  add(g, new THREE.CylinderGeometry(0.003, 0.003, 1.1, 6), 0x9a9a9a, 0, 1.3, 0);
  add(g, new THREE.ConeGeometry(0.16, 0.24, 10), 0xc89038, 0, 1.75, 0, Math.PI);
  add(g, new THREE.CylinderGeometry(0.006, 0.006, 1.1, 4), flat({ color: 0xbfe0f0 }), 0, 0.72, 0);
  // the golden five-faced crown, placed on the linga for darshan on Mondays 4-5 pm
  const crown = new THREE.Group();
  add(crown, new THREE.CylinderGeometry(0.3, 0.42, 0.45, 12), m(GOLD, 2), 0, 0.42, 0);
  add(crown, new THREE.ConeGeometry(0.2, 0.35, 12), m(GOLD, 2), 0, 0.82, 0);
  for (let i = 0; i < 5; i++) { const a = i * 1.257; add(crown, new THREE.SphereGeometry(0.07, 8, 6), m(GOLD, 2), Math.cos(a) * 0.33, 0.45, Math.sin(a) * 0.33); add(crown, new THREE.SphereGeometry(0.025, 5, 4), i % 2 ? 0xc81e2e : 0x1f8f5a, Math.cos(a) * 0.33, 0.58, Math.sin(a) * 0.33); }
  g.add(crown);
  g.position.set(x, y, z);
  zone.add(g);
  zone.tick((dt, t, h) => { crown.visible = crownOn(h); wat.position.y = 0.16 + Math.sin(t * 2) * 0.004; });
  zone.solid(x - 0.8, x + 0.8, z - 0.8, z + 0.8, y + 0.6);
  return g;
}

/** A Shiva linga on its yoni pitha, with flowers and a dripping pot. */
export function linga(zone, { x, y, z, ry = 0, s = 1, color = 0x2f2c34, pot = true }) {
  const g = new THREE.Group();
  const c = m(color);
  add(g, new THREE.CylinderGeometry(0.45 * s, 0.5 * s, 0.25 * s, 16), c, 0, 0.125 * s, 0);
  add(g, new THREE.BoxGeometry(0.2 * s, 0.12 * s, 0.45 * s), c, 0, 0.2 * s, 0.58 * s);
  add(g, new THREE.CylinderGeometry(0.17 * s, 0.19 * s, 0.42 * s, 14), c, 0, 0.45 * s, 0);
  add(g, new THREE.SphereGeometry(0.17 * s, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, 0.66 * s, 0);
  for (const dy of [0.5, 0.56, 0.62]) add(g, new THREE.BoxGeometry(0.3 * s, 0.012 * s, 0.01 * s), flat({ color: 0xf6f1e6 }), 0, dy * s, 0.175 * s);   // tripundra of ash
  add(g, new THREE.SphereGeometry(0.02 * s, 5, 4), flat({ color: 0xc8102e }), 0, 0.56 * s, 0.18 * s);
  add(g, new THREE.TorusGeometry(0.22 * s, 0.045 * s, 5, 14), C.marigold, 0, 0.27 * s, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) add(g, new THREE.BoxGeometry(0.08 * s, 0.01 * s, 0.05 * s), 0x3a7a2a, Math.cos(i) * 0.33 * s, 0.26 * s, Math.sin(i) * 0.33 * s, 0, i, 0);
  if (pot) {
    add(g, new THREE.CylinderGeometry(0.003, 0.003, 1.2 * s, 4), 0x9a9a9a, 0, 1.5 * s, 0);
    add(g, new THREE.ConeGeometry(0.14 * s, 0.22 * s, 10), 0xc89038, 0, 2.0 * s, 0, Math.PI);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
  zone.solid(x - 0.5 * s, x + 0.5 * s, z - 0.5 * s, z + 0.8 * s, y + 0.7 * s);
  return g;
}

/** Hanuman, kneeling with folded hands, facing his lord (the black Hanuman at Kalaram's gate). */
export function hanuman(zone, { x, y, z, ry = 0, H = 1.3, skin = 0x2e2b33 }) {
  return murti(zone, { x, y, z, ry, H, skin, dress: 0xc81e2e, kneel: true, monkey: true, crown: 'mukut', halo: false, mark: 'kumkum' });
}

/* ------------------------------- shrine details ------------------------------- */

/** A brass ghanta hanging from a chain at the mandap entrance. Press E to ring. */
export function ghanta(zone, x, y, z, api) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), 0x6a6a6a, 0, -0.3, 0);
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(0.04 + 0.13 * t * t, -t * 0.28)); }
  const bellM = add(g, new THREE.LatheGeometry(pts, 14), cel({ color: 0xc89038, side: THREE.DoubleSide }), 0, -0.6, 0);
  g.position.set(x, y, z);
  zone.add(g);
  let swing = 0;
  zone.tick((dt, t) => { swing *= Math.exp(-1.2 * dt); g.rotation.x = Math.sin(t * 7) * swing; });
  zone.on(x, z + 0.6, 'Ring the temple bell', (a) => { swing = 0.35; a.smallBell?.(); a.toast('ठण्… the bell announces you to the god'); });
  return bellM;
}

/** The kurma, a stone tortoise carved in the mandap floor of a Shiva temple, facing the linga. */
export function kurma(zone, x, y, z, ry = 0) {
  const g = new THREE.Group();
  add(g, new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x5a5560, 0, 0, 0, 0, 0, 0, 1, 0.35, 1.25);
  add(g, new THREE.SphereGeometry(0.07, 6, 5), 0x5a5560, 0, 0.02, 0.36);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) add(g, new THREE.SphereGeometry(0.06, 5, 4), 0x5a5560, sx * 0.24, 0.01, sz * 0.24, 0, 0, 0, 1, 0.4, 1.3);
  g.position.set(x, y + 0.01, z);
  g.rotation.y = ry;
  zone.add(g);
}

/** Samai: the tall brass oil lamp, five wicks burning. */
export function samai(zone, x, y, z, glow = true) {
  const g = new THREE.Group();
  const b = m(0xc89038, 2);
  add(g, new THREE.CylinderGeometry(0.16, 0.2, 0.06, 12), b, 0, 0.03, 0);
  add(g, new THREE.CylinderGeometry(0.025, 0.03, 0.9, 8), b, 0, 0.5, 0);
  add(g, new THREE.CylinderGeometry(0.17, 0.08, 0.06, 12), b, 0, 0.95, 0);
  add(g, new THREE.ConeGeometry(0.05, 0.14, 8), b, 0, 1.1, 0);
  const fl = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    fl.push(add(g, new THREE.ConeGeometry(0.02, 0.07, 5), flat({ color: 0xffb030 }), Math.cos(a) * 0.14, 1.02, Math.sin(a) * 0.14));
  }
  g.position.set(x, y, z);
  zone.add(g);
  const ph = x * 3;
  zone.tick((dt, t) => fl.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(t * 12 + ph + i) * 0.25; }));
  if (glow) zone.glows.push({ x, y: y + 1.2, z, c: 0xffa030, i: 1.4 });
  zone.solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2, y + 1.2);
}

/** Donation box (hundi) with its brass slot and a painted sign. */
export function hundi(zone, x, y, z, ry = 0) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.6, 0.9, 0.45), 0x6a3a1a, 0, 0.45, 0);
  add(g, new THREE.BoxGeometry(0.3, 0.02, 0.06), 0xc89038, 0, 0.91, 0);
  add(g, new THREE.BoxGeometry(0.12, 0.12, 0.03), 0xc89038, 0, 0.6, 0.235);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), flat({ map: signTex(['दान पेटी'], { w: 256, h: 100, bg: '#8a1e1e' }), cache: false }));
  plate.position.set(0, 0.35, 0.226);
  g.add(plate);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
  zone.solid(x - 0.35, x + 0.35, z - 0.3, z + 0.3, y + 0.9);
}

/** The footwear stand outside a temple, rows of chappals, and a sign asking you to leave yours. */
export function chappalStand(zone, x, z, ry = 0, seed = 1) {
  const r = rngKit(seed);
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) add(g, new THREE.BoxGeometry(2.4, 0.04, 0.35), 0x6a5a4a, 0, 0.3 + k * 0.35, 0);
  for (const sx of [-1.2, 1.2]) add(g, new THREE.BoxGeometry(0.06, 1.1, 0.35), 0x6a5a4a, sx, 0.55, 0);
  const cols = [0x3a2a1e, 0x6a3a1a, 0x1a1a1a, 0xc8a060, 0x8a1e3a, 0x2a4a8a, 0xd8d0c0];
  const sole = new THREE.BoxGeometry(0.09, 0.025, 0.24);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) {
    if (r.chance(0.25)) continue;
    const c = r.pick(cols);
    for (const dx of [-0.05, 0.05]) add(g, sole, c, -1.05 + i * 0.26 + dx, 0.335 + k * 0.35, 0, 0, r.range(-0.2, 0.2), 0);
  }
  // and the ones left on the ground anyway
  for (let i = 0; i < 10; i++) { const c = r.pick(cols); add(g, sole, c, r.range(-1.4, 1.4), 0.013, r.range(0.4, 1.3), 0, r.range(0, 3), 0); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), flat({ map: signTex(['पादत्राणे येथे काढावीत', 'Leave footwear here'], { w: 512, h: 128, bg: '#1f4f7a' }), cache: false }));
  s.position.set(0, 1.35, 0.18);
  g.add(s);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  zone.add(g);
  const c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
  zone.solid(x - (c * 1.25 + sn * 0.2), x + (c * 1.25 + sn * 0.2), z - (sn * 1.25 + c * 0.2), z + (sn * 1.25 + c * 0.2), 1.2);
}

let rangoliCache = null;
/** A rangoli drawn in coloured powder at a doorway. */
export function rangoli(zone, x, y, z, size = 1.4) {
  if (!rangoliCache) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    g.translate(128, 128);
    const ring = (r, n, col, petal) => {
      g.fillStyle = col;
      for (let i = 0; i < n; i++) {
        g.save(); g.rotate((i / n) * Math.PI * 2);
        g.beginPath(); g.ellipse(r, 0, petal, petal * 0.45, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    };
    g.fillStyle = '#f6f1e6'; g.beginPath(); g.arc(0, 0, 124, 0, Math.PI * 2); g.fill();
    ring(100, 16, '#d8285a', 20); ring(72, 12, '#f2b81e', 18); ring(48, 8, '#1f8f5a', 16); ring(26, 8, '#2a4a9a', 10);
    g.fillStyle = '#e8601a'; g.beginPath(); g.arc(0, 0, 12, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    for (const r of [60, 88, 116]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    rangoliCache = new THREE.CanvasTexture(cv);
    rangoliCache.colorSpace = THREE.SRGBColorSpace;
  }
  const d = new THREE.Mesh(new THREE.CircleGeometry(size / 2, 32), cel({ map: rangoliCache, transparent: true, cache: false, bands: 2 }));
  d.rotation.x = -Math.PI / 2;
  d.position.set(x, y + 0.012, z);
  zone.add(d);
}

/** A flower-seller's basket of marigolds and roses, with coconuts and a stack of leaf plates. */
export function offerings(zone, x, z, seed = 2) {
  const r = rngKit(seed);
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.4, 0.3, 0.22, 12), 0xb88a4a, 0, 0.11, 0);
  for (let i = 0; i < 22; i++) add(g, new THREE.SphereGeometry(0.05, 5, 4), r.pick([C.marigold, C.saffron, 0xc8102e, 0xf6f1e6]), r.range(-0.3, 0.3), 0.24, r.range(-0.3, 0.3));
  for (let i = 0; i < 5; i++) add(g, new THREE.SphereGeometry(0.08, 7, 5), 0x7a5030, 0.55 + (i % 3) * 0.16, 0.08 + Math.floor(i / 3) * 0.12, (i % 2) * 0.1, 0, 0, 0, 1, 1.15, 1);
  add(g, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 12), 0x5a8a3a, -0.6, 0.06, 0);
  g.position.set(x, 0, z);
  zone.add(g);
  zone.solid(x - 0.45, x + 0.8, z - 0.4, z + 0.4, 0.3);
}

/** A cow, white or grey zebu with a hump; wanders slowly within a box. */
export function cow(zone, x, z, { range = 6, color = 0xf0ebe0, seed = 3 } = {}) {
  const r = rngKit(seed);
  const g = new THREE.Group();
  const c = m(color);
  add(g, new THREE.BoxGeometry(0.5, 0.55, 1.35), c, 0, 0.95, 0);
  add(g, new THREE.SphereGeometry(0.17, 7, 5), c, 0, 1.28, 0.38);                            // hump
  add(g, new THREE.BoxGeometry(0.26, 0.3, 0.42), c, 0, 1.05, 0.85, -0.5, 0, 0);             // head
  add(g, new THREE.BoxGeometry(0.2, 0.18, 0.18), 0x8a7a70, 0, 0.92, 1.05, -0.5, 0, 0);       // muzzle
  for (const sx of [-1, 1]) {
    add(g, new THREE.ConeGeometry(0.03, 0.22, 5), 0x4a3a30, sx * 0.1, 1.32, 0.78, 0, 0, sx * -0.6);   // horns
    add(g, new THREE.BoxGeometry(0.16, 0.05, 0.08), c, sx * 0.17, 1.12, 0.78, 0, 0, sx * 0.4);       // ears
  }
  add(g, new THREE.BoxGeometry(0.32, 0.25, 0.1), c, 0, 0.7, 0.55);                               // dewlap
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const leg = new THREE.Group(); leg.position.set(sx * 0.18, 0.72, sz * 0.5);
    add(leg, new THREE.CylinderGeometry(0.055, 0.045, 0.72, 6), c, 0, -0.36, 0);
    add(leg, new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6), 0x2a2420, 0, -0.7, 0);
    g.add(leg); legs.push(leg);
  }
  add(g, new THREE.CylinderGeometry(0.02, 0.015, 0.7, 4), c, 0, 0.75, -0.72, 0.3, 0, 0);       // tail
  add(g, new THREE.TorusGeometry(0.15, 0.025, 4, 10), C.saffron, 0, 1.0, 0.8, Math.PI / 2 - 0.4);   // a garland someone gave her
  zone.add(g);
  const sol = zone.solid(x - 0.5, x + 0.5, z - 0.8, z + 0.8, 1.4);
  let tx = x, tz = z, cx = x, cz = z, face = r.range(0, 6), wait = r.range(0, 5);
  zone.tick((dt, t) => {
    if (wait > 0) { wait -= dt; legs.forEach((l) => { l.rotation.x = 0; }); }
    else {
      const dx = tx - cx, dz = tz - cz, d = Math.hypot(dx, dz);
      if (d < 0.2) { tx = x + r.range(-range, range); tz = z + r.range(-range / 4, range / 4); wait = r.range(4, 12); }
      else {
        const want = Math.atan2(dx, dz);
        face += Math.atan2(Math.sin(want - face), Math.cos(want - face)) * Math.min(1, dt * 1.5);
        cx += Math.sin(face) * 0.35 * dt; cz += Math.cos(face) * 0.35 * dt;
        legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 4 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.3; });
      }
    }
    g.position.set(cx, zone.heightAt(cx, cz, 0.5), cz);
    g.rotation.y = face;
    Object.assign(sol, { x0: cx - 0.6, x1: cx + 0.6, z0: cz - 0.6, z1: cz + 0.6 });
  });
}

/** Marigold toran across a doorway. */
export function doorToran(zone, x, y, z, w, ry = 0) {
  const g = new THREE.Group();
  const n = Math.round(w / 0.12);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    add(g, new THREE.SphereGeometry(0.06, 5, 4), i % 2 ? C.marigold : C.saffron, -w / 2 + t * w, -Math.sin(t * Math.PI) * 0.18, 0);
    if (i % 3 === 0) add(g, new THREE.ConeGeometry(0.05, 0.22, 4), 0x3a7a2a, -w / 2 + t * w, -0.16 - Math.sin(t * Math.PI) * 0.18, 0, Math.PI);   // mango leaves
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
}

/**
 * The raised silver altar of a sanctum: a two-tier pedestal with gold
 * bands and an embossed front, and behind it a tall silver arch
 * (prabhavali) with a kirtimukha at its crown and marigold strands
 * hanging from it.  Returns the height the gods stand at.
 */
export function altar(zone, { x, y, z, ry = 0, w = 3, h = 1.0, d = 1.2 }) {
  const g = new THREE.Group();
  const sil = m(SILVER, 2), gold = m(GOLD, 2), dark = m(0x9a9aa4);
  add(g, new THREE.BoxGeometry(w + 0.3, h * 0.45, d + 0.2), sil, 0, h * 0.225, 0);
  add(g, new THREE.BoxGeometry(w, h * 0.55, d), sil, 0, h * 0.45 + h * 0.275, -0.05);
  for (const yy of [h * 0.45, h - 0.02]) add(g, new THREE.BoxGeometry(w + 0.34, 0.05, d + 0.24), gold, 0, yy, 0);
  // embossed front: a row of lotus medallions
  const n = Math.max(3, Math.round(w / 0.45));
  for (let i = 0; i < n; i++) {
    const px = -w / 2 + (i + 0.5) * (w / n);
    add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), dark, px, h * 0.72, d / 2 - 0.03, Math.PI / 2);
    add(g, new THREE.SphereGeometry(0.04, 6, 4), gold, px, h * 0.72, d / 2 + 0.0);
  }
  add(g, new THREE.BoxGeometry(w * 0.6, 0.12, 0.04), m(0xc81e2e), 0, h * 0.22, (d + 0.2) / 2 + 0.01);   // a red cloth over the lower step
  // the arch behind
  const ah = 2.0, aw = w + 0.3;
  add(g, new THREE.BoxGeometry(aw, ah, 0.08), m(0xb8b8c0, 2), 0, h + ah / 2, -d / 2 + 0.02);
  add(g, new THREE.TorusGeometry(aw / 2 - 0.08, 0.06, 6, 28, Math.PI), gold, 0, h + ah - aw / 2 + 0.1, -d / 2 + 0.08);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.12, ah - aw / 2 + 0.1, 0.1), gold, sx * (aw / 2 - 0.08), h + (ah - aw / 2 + 0.1) / 2, -d / 2 + 0.08);
  add(g, new THREE.SphereGeometry(0.16, 10, 8), gold, 0, h + ah + 0.02, -d / 2 + 0.06, 0, 0, 0, 1, 1, 0.5);   // kirtimukha
  for (let i = 0; i < 7; i++) add(g, new THREE.SphereGeometry(0.06, 6, 5), i % 2 ? 0xc81e2e : 0x1f8f5a, Math.cos(Math.PI * (i + 0.5) / 7) * (aw / 2 - 0.08), h + ah - aw / 2 + 0.1 + Math.sin(Math.PI * (i + 0.5) / 7) * (aw / 2 - 0.08), -d / 2 + 0.14);
  // marigold strands hanging down the arch's front
  const bead = new THREE.SphereGeometry(0.045, 5, 4);
  for (const sx of [-1, -0.33, 0.33, 1]) for (let k = 0; k < 9; k++) add(g, bead, k % 2 ? C.marigold : C.saffron, sx * (aw / 2 - 0.25), h + ah - 0.25 - k * 0.11, -d / 2 + 0.18);
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
  const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
  zone.solid(x - (c * (w + 0.3) + s * (d + 0.2)) / 2, x + (c * (w + 0.3) + s * (d + 0.2)) / 2, z - (s * (w + 0.3) + c * (d + 0.2)) / 2, z + (s * (w + 0.3) + c * (d + 0.2)) / 2, y + h);
  // a small silver chhatra over the middle of the altar, on its rod from the arch
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.55, 5), sil, 0, h + ah - 0.25, -d / 2 + 0.3, 0.5, 0, 0);
  add(g, new THREE.ConeGeometry(0.42, 0.22, 16, 1, true), cel({ color: SILVER, side: THREE.DoubleSide, cache: false }), 0, h + ah - 0.5, -d / 2 + 0.45);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.02, 4, 3), GOLD, Math.cos(a) * 0.41, h + ah - 0.62, -d / 2 + 0.45 + Math.sin(a) * 0.41); }
  return y + h;
}

/** A brass oil lamp hanging on a chain from the sanctum ceiling. */
export function hangingLamp(zone, x, yTop, z, len = 1.6) {
  const g = new THREE.Group();
  const b = m(0xc89038, 2);
  for (let k = 0; k < Math.round(len / 0.08); k++) add(g, new THREE.TorusGeometry(0.025, 0.007, 3, 6), b, 0, -k * 0.08, 0, 0, (k % 2) * Math.PI / 2, 0);
  add(g, new THREE.SphereGeometry(0.14, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), b, 0, -len - 0.02, 0);
  add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12), b, 0, -len, 0);
  const fl = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; fl.push(add(g, new THREE.ConeGeometry(0.018, 0.06, 5), flat({ color: 0xffb030 }), Math.cos(a) * 0.12, -len + 0.05, Math.sin(a) * 0.12)); }
  g.position.set(x, yTop, z);
  zone.add(g);
  zone.tick((dt, t) => { g.rotation.z = Math.sin(t * 0.6 + x) * 0.02; fl.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(t * 11 + i) * 0.25; }); });
  zone.glows.push({ x, y: yTop - len, z, c: 0xffa030, i: 1.1 });
}

/** A carved animal for friezes and capitals: elephant, lion, bull, horse, monkey. Faces +z. */
export function carvedAnimal(zone, x, y, z, kind = 'elephant', ry = 0, s = 1, color = 0x8a8478) {
  const g = new THREE.Group();
  const c = m(color);
  if (kind === 'monkey') {
    add(g, new THREE.SphereGeometry(0.12 * s, 6, 5), c, 0, 0.2 * s, 0, 0, 0, 1, 1.3, 0.9);
    add(g, new THREE.SphereGeometry(0.08 * s, 6, 5), c, 0, 0.42 * s, 0.03 * s);
    add(g, new THREE.TorusGeometry(0.12 * s, 0.015 * s, 3, 8, Math.PI), c, 0, 0.2 * s, -0.12 * s, 0, Math.PI / 2, 0);
  } else {
    add(g, new THREE.BoxGeometry(0.26 * s, 0.22 * s, 0.5 * s), c, 0, 0.3 * s, 0);
    const big = kind === 'elephant';
    add(g, big ? new THREE.SphereGeometry(0.15 * s, 7, 5) : new THREE.BoxGeometry(0.14 * s, 0.16 * s, 0.18 * s), c, 0, (big ? 0.42 : 0.44) * s, 0.3 * s);
    if (big) { add(g, new THREE.CylinderGeometry(0.04 * s, 0.025 * s, 0.32 * s, 5), c, 0, 0.24 * s, 0.4 * s); for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.02 * s, 0.16 * s, 0.12 * s), c, sx * 0.14 * s, 0.44 * s, 0.26 * s); }
    if (kind === 'lion') add(g, new THREE.SphereGeometry(0.13 * s, 7, 5), c, 0, 0.46 * s, 0.26 * s, 0, 0, 0, 1.2, 1.2, 0.7);
    if (kind === 'bull') for (const sx of [-1, 1]) add(g, new THREE.ConeGeometry(0.02 * s, 0.1 * s, 4), c, sx * 0.06 * s, 0.56 * s, 0.32 * s, 0, 0, -sx * 0.6);
    for (const [lx, lz] of [[-0.09, 0.18], [0.09, 0.18], [-0.09, -0.18], [0.09, -0.18]]) add(g, new THREE.BoxGeometry(0.06 * s, 0.2 * s, 0.06 * s), c, lx * s, 0.1 * s, lz * s);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
}

/** The five-hooded silver naga that rises over a linga. */
export function nagaHood(zone, x, y, z, ry = 0, s = 1) {
  const g = new THREE.Group();
  const sil = m(SILVER, 2);
  add(g, new THREE.TorusGeometry(0.4 * s, 0.05 * s, 6, 18, Math.PI * 1.1), sil, 0, 0.25 * s, -0.05 * s, 0, 0, -0.05);   // the coils
  add(g, new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.9 * s, 8), sil, 0, 0.45 * s, -0.42 * s, -0.25, 0, 0);          // the body rising behind
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.32;
    add(g, new THREE.SphereGeometry(0.11 * s, 8, 6), sil, Math.sin(a) * 0.32 * s, 0.98 * s - Math.abs(i) * 0.04 * s, -0.3 * s + Math.cos(a) * 0.18 * s, 0, a, 0, 1, 1.3, 0.35);
    for (const ex of [-0.03, 0.03]) add(g, new THREE.SphereGeometry(0.012 * s, 4, 3), flat({ color: 0xc81e2e }), Math.sin(a) * 0.32 * s + ex * s, 1.0 * s - Math.abs(i) * 0.04 * s, -0.3 * s + Math.cos(a) * 0.18 * s + 0.045 * s);
  }
  g.position.set(x, y, z);
  g.rotation.y = ry;
  zone.add(g);
}

/* ------------------------------ interiors ------------------------------ */

const texCache = {};
function canvasTex(key, w, h, draw, repeat = null) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  texCache[key] = t;
  return t;
}

/** The black-and-white marble checker of a Maharashtrian temple floor. */
function tileTex() {
  return canvasTex('tile', 128, 128, (g) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#2c2a30' : '#ece8e0';
      g.fillRect(i * 64, j * 64, 64, 64);
    }
    g.strokeStyle = 'rgba(120,110,100,.5)'; g.lineWidth = 2;
    for (let k = 0; k <= 128; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 128); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(128, k); g.stroke(); }
  }, true);
}

/** A carved lotus rosette for the centre of a mandap ceiling. */
function rosetteTex() {
  return canvasTex('rosette', 256, 256, (g) => {
    g.translate(128, 128);
    g.fillStyle = '#5a5058'; g.beginPath(); g.arc(0, 0, 126, 0, Math.PI * 2); g.fill();
    for (const [n, r, len, col] of [[16, 70, 52, '#8a8088'], [12, 45, 38, '#b0a6aa'], [8, 22, 24, '#d8c8a0']]) {
      g.fillStyle = col;
      for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * Math.PI * 2); g.beginPath(); g.ellipse(r, 0, len, len * 0.36, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    }
    g.fillStyle = '#e8b84a'; g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3a3238'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 120, 0, Math.PI * 2); g.stroke();
  });
}

/** A framed devotional picture of the kind hung in every temple hall. */
function paintingTex(kind) {
  return canvasTex('paint' + kind, 192, 256, (g, w, h) => {
    g.fillStyle = '#c8a040'; g.fillRect(0, 0, w, h);
    g.fillStyle = kind ? '#2a3a7a' : '#8a1e1e'; g.fillRect(14, 14, w - 28, h - 28);
    const grd = g.createRadialGradient(w / 2, 92, 10, w / 2, 92, 70);
    grd.addColorStop(0, '#fff2b0'); grd.addColorStop(1, 'rgba(255,220,120,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(w / 2, 92, 70, 0, Math.PI * 2); g.fill();
    g.fillStyle = kind ? '#3a4a8a' : '#2e2b33';
    g.beginPath(); g.arc(w / 2, 86, 20, 0, Math.PI * 2); g.fill();                       // head
    g.beginPath(); g.moveTo(w / 2 - 34, 210); g.lineTo(w / 2 - 22, 108); g.lineTo(w / 2 + 22, 108); g.lineTo(w / 2 + 34, 210); g.fill();
    g.fillStyle = '#f2c41e'; g.fillRect(w / 2 - 30, 150, 60, 60);                         // the yellow dhoti
    g.fillStyle = '#e8b84a'; g.beginPath(); g.moveTo(w / 2 - 14, 68); g.lineTo(w / 2, 40); g.lineTo(w / 2 + 14, 68); g.fill();   // crown
    g.fillStyle = '#f6b928';
    for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(22 + i * 11, 26, 4, 0, Math.PI * 2); g.fill(); }   // a garland on the frame
  });
}

/** Everything inside a mandap: floor, carpet, ceiling rosette, bells, festoons, pictures, lamps, the puja stool. */
export function mandapInterior(zone, t, { doorW = 1.8 } = {}) {
  const { x, dir, mz0, mz1, mw, floor, roof } = t;
  const len = Math.abs(mz1 - mz0), zc = (mz0 + mz1) / 2;
  const tex = tileTex().clone(); tex.needsUpdate = true; tex.repeat.set(mw / 1.2, len / 1.2);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(mw - 0.1, len - 0.1), cel({ map: tex, cache: false, bands: 3 }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(x, floor + 0.006, zc); fl.receiveShadow = true;
  zone.add(fl);
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len - 0.3), mat(0xa81e2a, 2));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(x, floor + 0.012, zc);
  zone.add(carpet);
  for (const sx of [-0.5, 0.5]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.07, len - 0.3), mat(0xe8b84a, 2)); b.rotation.x = -Math.PI / 2; b.position.set(x + sx, floor + 0.014, zc); zone.add(b); }
  // the ceiling: a lotus rosette over the middle, bells hanging down the centre line
  const ros = new THREE.Mesh(new THREE.CircleGeometry(Math.min(mw, len) * 0.28, 32), flat({ map: rosetteTex(), cache: false }));
  ros.rotation.x = Math.PI / 2; ros.position.set(x, roof - 0.02, zc);
  zone.add(ros);
  const pts = [];
  for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push(new THREE.Vector2(0.03 + 0.08 * u * u, -u * 0.16)); }
  const bellGeo = new THREE.LatheGeometry(pts, 10), bm = cel({ color: 0xc89038, side: THREE.DoubleSide });
  for (let k = 1; k < 5; k++) {
    const bz = mz0 + (mz1 - mz0) * (k / 5);
    for (const sx of [-1.4, 1.4]) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 3), mat(0x6a6a6a)); ch.position.set(x + sx, roof - 0.35, bz); zone.add(ch);
      const b = new THREE.Mesh(bellGeo, bm); b.position.set(x + sx, roof - 0.7, bz); zone.add(b);
    }
  }
  // marigold festoons swagged between the front pillars, mango leaves hanging off them
  const fz = mz1 - dir * 0.4;
  const nb = 26;
  for (let i = 0; i <= nb; i++) {
    const u = i / nb, px = x - mw / 2 + 0.3 + u * (mw - 0.6), py = roof - 0.25 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.35;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 5, 4), mat(i % 2 ? 0xf6b928 : 0xf08a24, 2)); b.position.set(px, py, fz); zone.add(b);
    if (i % 3 === 0) { const lf = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 4), mat(0x3a7a2a)); lf.rotation.x = Math.PI; lf.position.set(px, py - 0.14, fz); zone.add(lf); }
  }
  // pictures on the sanctum's front wall, either side of the door
  for (const [sx, k] of [[-1, 0], [1, 1]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), flat({ map: paintingTex(k), cache: false }));
    p.position.set(x + sx * (doorW / 2 + 0.95), floor + 1.75, mz0 + dir * 0.09);
    if (dir < 0) p.rotation.y = Math.PI;
    zone.add(p);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 0.05), mat(0x8a5a2a)); fr.position.set(x + sx * (doorW / 2 + 0.95), floor + 1.75, mz0 + dir * 0.06); zone.add(fr);
  }
  // carved creeper bands up both sides of the sanctum door, the kirtimukha over it, dancers along the front beam
  const ry = dir > 0 ? 0 : Math.PI, stone = 0x8a8478;
  for (const sx of [-1, 1]) relief(zone, 'creeper', x + sx * (doorW / 2 + 0.33), floor + 1.25, mz0 + dir * 0.1, 2.2, 0.32, ry, stone, 0.04).rotation.set(0, ry, Math.PI / 2);
  relief(zone, 'kirtimukha', x, floor + 2.75, mz0 + dir * 0.1, 0.9, 0.6, ry, stone, 0.07);
  relief(zone, 'figures', x, roof - 0.32, mz1 + dir * 0.22, mw - 0.4, 0.5, ry, stone, 0.05);
  // tall brass lamp stands at the sanctum door, and the puja stool with its thali
  for (const sx of [-1, 1]) samai(zone, x + sx * (doorW / 2 + 0.35), floor, mz0 + dir * 0.6);
  const st = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.45), mat(0x6a3a1a)); top.position.y = 0.35; st.add(top);
  for (const [lx, lz] of [[-0.3, -0.18], [0.3, -0.18], [-0.3, 0.18], [0.3, 0.18]]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.33, 0.05), mat(0x6a3a1a)); lg.position.set(lx, 0.165, lz); st.add(lg); }
  const th = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.03, 16), mat(0xd8a840, 2)); th.position.y = 0.4; st.add(th);
  const co = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6), mat(0x7a5030)); co.position.set(0.1, 0.48, 0); st.add(co);
  for (const [dx, dz] of [[-0.1, 0.08], [-0.12, -0.06]]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.03, 6), mat(0xb8683a)); d.position.set(dx, 0.43, dz); st.add(d); const f = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 5), flat({ color: 0xffb030 })); f.position.set(dx, 0.47, dz); st.add(f); }
  const kk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), mat(0xc8102e)); kk.position.set(0.02, 0.43, 0.12); st.add(kk);
  st.position.set(x - 1.3, floor, mz0 + dir * 1.6);
  zone.add(st);
}

/** Inside the sanctum: marble underfoot and a carpet of petals before the altar. */
export function sanctumFloor(zone, { x, y, z, dir, w, d }) {
  const tex = tileTex().clone(); tex.needsUpdate = true; tex.repeat.set(w / 1.0, d / 1.0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, d - 0.05), cel({ map: tex, cache: false }));
  fl.rotation.x = -Math.PI / 2; fl.position.set(x, y + 0.005, z - dir * 0.0);
  zone.add(fl);
  const r = rngKit(Math.round(x * 13 + z * 7));
  const petal = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 4, 3), mat(0xffffff, 2), 160);
  const M = new THREE.Matrix4(), col = new THREE.Color(), cols = [0xf6b928, 0xf08a24, 0xc81e3a, 0xf6f1e6, 0xe85a8a];
  for (let i = 0; i < 160; i++) {
    M.makeScale(1, 0.35, 1).setPosition(x + r.range(-1.6, 1.6), y + 0.012, z + dir * r.range(0.2, 1.6));
    petal.setMatrixAt(i, M); petal.setColorAt(i, col.setHex(r.pick(cols)));
  }
  zone.add(petal);
}

/**
 * Everything that crowds a working garbhagriha: carved walls (rows of dancers and
 * musicians, creeper bands), a carved lotus on the ceiling, oil-lamp niches, a silk
 * canopy over the gods, the purna kalash, conch and hand bell, heaps of flowers and
 * fruit, incense smoke, garland strands, and the pujari by the altar.
 */
export function sanctumInterior(zone, { x, y, z, dir, w, d, h, doorZ, color = 0x5d5862, priest = null }) {
  const back = z - dir * 0.9, front = doorZ - dir * 0.25;
  const D = Math.abs(front - back), zc = (front + back) / 2;
  const stone = color === 0xf4f0e8 ? 0xe8e2d6 : 0x8a8478;
  const ceilY = y + h - 0.5;
  // the side walls: a register of dancers and musicians, a creeper band above, lamp niches below
  for (const side of [-1, 1]) {
    const wx = x + side * (w / 2 - 0.02), ry = -side * Math.PI / 2;
    relief(zone, 'figures', wx, y + 1.75, zc, D * 0.82, 0.95, ry, stone, 0.06);
    relief(zone, 'creeper', wx, y + Math.min(2.75, ceilY - 0.45), zc, D * 0.82, 0.38, ry, stone, 0.04);
    for (let k = 0; k < 3; k++) {
      const nz = zc + (k - 1) * (D * 0.28);
      const nic = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36), flat({ color: 0x1e1612 }));
      nic.position.set(wx - side * 0.01, y + 0.95, nz); nic.rotation.y = ry; zone.add(nic);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 4, 10, Math.PI), stoneMat(stone));
      arch.position.set(wx - side * 0.02, y + 1.13, nz); arch.rotation.y = ry; zone.add(arch);
      const diya = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.03, 8), m(0xb8683a)); diya.position.set(wx - side * 0.08, y + 0.8, nz); zone.add(diya);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 5), flat({ color: 0xffb030 })); fl.position.set(wx - side * 0.08, y + 0.84, nz); zone.add(fl);
    }
  }
  // the carved lotus on the ceiling
  const lot = new THREE.Mesh(reliefGeometryLotus(Math.min(w, D) * 0.75), stoneMat(stone));
  lot.rotation.x = Math.PI / 2; lot.position.set(x, ceilY - 0.01, zc);
  zone.add(lot);
  // a silk canopy swagged over the altar, with a fringe
  const silk = [0xc81e2e, 0xf08a24, 0xe8b84a];
  for (let k = 0; k < 3; k++) {
    const sw = new THREE.Mesh(new THREE.TorusGeometry(w * 0.16, 0.05, 5, 16, Math.PI), cel({ color: silk[k], flat: false, side: THREE.DoubleSide, cache: false }));
    sw.rotation.z = Math.PI;
    sw.position.set(x + (k - 1) * w * 0.3, ceilY - 0.25, back + dir * 0.35);
    zone.add(sw);
  }
  for (let i = 0; i < 24; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.09, 4), m(0xe8b84a, 2)); f.rotation.x = Math.PI; f.position.set(x - w * 0.45 + i * (w * 0.9 / 23), ceilY - 0.12, back + dir * 0.35); zone.add(f); }
  // garland strands hanging at the corners
  const bead = new THREE.SphereGeometry(0.04, 5, 4);
  for (const [cx, cz] of [[-1, 0.25], [1, 0.25], [-1, 0.75], [1, 0.75]]) for (let k = 0; k < 14; k++) {
    const b = new THREE.Mesh(bead, m(k % 3 === 2 ? 0xf6f1e6 : k % 2 ? C.marigold : C.saffron, 2));
    b.position.set(x + cx * (w / 2 - 0.25), ceilY - 0.1 - k * 0.09, back + dir * cz * D);
    zone.add(b);
  }
  // the purna kalash: a copper pot, mango leaves fanned in its mouth, a coconut on top
  for (const side of [-1, 1]) {
    const kx = x + side * (w / 2 - 0.55), kz = back + dir * 0.6;
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.16, 0.18, 0.25, 12), m(0x9a9aa4), 0, 0.125, 0);
    add(g, new THREE.SphereGeometry(0.17, 14, 10), stoneMat(0xb8683a), 0, 0.42, 0);
    add(g, new THREE.CylinderGeometry(0.07, 0.1, 0.1, 12), stoneMat(0xb8683a), 0, 0.6, 0);
    for (let k = 0; k < 7; k++) add(g, new THREE.SphereGeometry(0.05, 6, 4), stoneMat(0x3a7a2a), Math.cos(k * 0.9) * 0.08, 0.68, Math.sin(k * 0.9) * 0.08, 0.6, k * 0.9, 0, 0.6, 2.2, 0.25);
    add(g, new THREE.SphereGeometry(0.09, 10, 8), stoneMat(0x7a5030), 0, 0.78, 0, 0, 0, 0, 1, 1.2, 1);
    add(g, new THREE.TorusGeometry(0.17, 0.02, 4, 14), m(0xc81e2e), 0, 0.42, 0, Math.PI / 2);   // the red thread round its belly
    g.position.set(kx, y, kz);
    zone.add(g);
  }
  // offerings before the altar: flowers heaped on silver plates, coconuts, a bunch of bananas, the conch, the bell, camphor
  const r = rngKit(Math.round(x * 31 + z * 17));
  for (const sx of [-0.7, 0, 0.7]) {
    const pz = back + dir * 2.0;
    add(zone.group, new THREE.CylinderGeometry(0.22, 0.2, 0.025, 16), m(SILVER, 2), x + sx, y + 0.013, pz);
    for (let i = 0; i < 26; i++) { const a = r.range(0, 6.3), rr = r.range(0, 0.17); add(zone.group, new THREE.SphereGeometry(0.035, 5, 4), r.pick([C.marigold, C.saffron, 0xc81e3a, 0xf6f1e6, 0xe85a8a]), x + sx + Math.cos(a) * rr, y + 0.04 + (0.17 - rr) * 0.5, pz + Math.sin(a) * rr); }
  }
  for (let i = 0; i < 3; i++) add(zone.group, new THREE.SphereGeometry(0.08, 9, 7), stoneMat(0x7a5030), x - 1.2 + i * 0.17, y + 0.08, back + dir * 2.3, 0, 0, 0, 1, 1.2, 1);
  for (let i = 0; i < 6; i++) add(zone.group, new THREE.CapsuleGeometry(0.025, 0.14, 3, 6), stoneMat(0xf2d02a), x + 1.1 + i * 0.05, y + 0.06, back + dir * 2.3, 0, 0, 1.1 - i * 0.08);
  const conch = new THREE.Group();
  add(conch, new THREE.CylinderGeometry(0.05, 0.07, 0.08, 8), m(SILVER, 2), 0, 0.04, 0);
  add(conch, new THREE.ConeGeometry(0.06, 0.2, 10), stoneMat(0xf6f1e6), 0, 0.14, 0, 0, 0, Math.PI / 2.3);
  conch.position.set(x + 0.45, y, back + dir * 2.45); zone.add(conch);
  const bell = new THREE.Group();
  add(bell, new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m(0xc89038, 2), 0, 0.06, 0);
  add(bell, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), m(0xc89038, 2), 0, 0.16, 0);
  add(bell, new THREE.SphereGeometry(0.025, 6, 5), m(0xc89038, 2), 0, 0.23, 0);
  bell.position.set(x - 0.45, y, back + dir * 2.45); zone.add(bell);
  // incense: sticks in a holder, smoke curling up and thinning
  const ix = x + side2(dir) * 0.95, iz = back + dir * 2.5;
  add(zone.group, new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), m(0xc89038, 2), ix, y + 0.04, iz);
  for (let k = 0; k < 3; k++) add(zone.group, new THREE.CylinderGeometry(0.004, 0.004, 0.3, 3), m(0x5a2a1a), ix + (k - 1) * 0.02, y + 0.22, iz, 0, 0, (k - 1) * 0.15);
  const puffs = [];
  const pm = new THREE.MeshBasicMaterial({ color: 0xeee8e0, transparent: true, opacity: 0.35, depthWrite: false });
  for (let k = 0; k < 10; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), pm.clone()); zone.add(p); puffs.push({ p, t: k / 10 }); }
  zone.tick((dt, t) => puffs.forEach((q) => {
    q.t = (q.t + dt * 0.12) % 1;
    q.p.position.set(ix + Math.sin(q.t * 9 + t) * 0.06 * q.t, y + 0.38 + q.t * 1.4, iz + Math.cos(q.t * 7) * 0.04 * q.t);
    q.p.scale.setScalar(0.6 + q.t * 2.2);
    q.p.material.opacity = 0.32 * (1 - q.t);
  }));
  // the pujari, sitting by the altar through the open hours
  if (priest) priest({ x: x + side2(dir) * -(w / 2 - 0.9), z: back + dir * 1.0, y, face: Math.atan2(side2(dir) * (w / 2 - 0.9), -dir * 0.1) });
}
const side2 = (dir) => (dir > 0 ? 1 : -1);

function reliefGeometryLotus(size) {
  return lotusGeo(size);
}
