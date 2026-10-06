import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 * The day.  The tour runs on Monday 2 August 2027, the first Amrit
 * Snan (Ashadh Somvati Amavasya), so the Monday palkhi at Trimbak falls
 * on the same day.  Sunrise and sunset are Nashik's in early August,
 * about 06:12 and 19:05.
 *
 * Hours are a float 0..24.  One real second is one game minute by
 * default; `fast` runs it twenty times quicker.
 * ------------------------------------------------------------------ */

export const SUNRISE = 6.2, SUNSET = 19.08;
export const DATE = 'Mon 2 Aug 2027 · First Amrit Snan';

// sky keys: [hour, top, mid, haze, fog, sun colour, sun intensity, hemi intensity, fill intensity]
const KEYS = [
  [0, 0x0b1230, 0x1c2550, 0x2a3060, 0x141a34, 0x6070a0, 0.0, 0.28, 0.12],
  [4.8, 0x0e1638, 0x232c5a, 0x3a3a66, 0x1a2040, 0x6070a0, 0.0, 0.28, 0.12],
  [5.7, 0x2d3a6e, 0x8a6a8a, 0xe89a70, 0x9a7a80, 0xff9a60, 0.4, 0.5, 0.3],
  [6.6, 0x5a8ac0, 0xe0b8a0, 0xf6c890, 0xe0c4a8, 0xffc890, 1.4, 0.85, 0.7],
  [8.5, 0x6fa8dc, 0xc4def0, 0xf6e4c8, 0xeadfcc, 0xfff0d6, 2.2, 1.05, 1.0],
  [16.5, 0x6fa8dc, 0xc4def0, 0xf6e4c8, 0xeadfcc, 0xfff0d6, 2.2, 1.05, 1.0],
  [18.3, 0x4a6ea8, 0xe0a890, 0xf8b070, 0xe0b090, 0xffb070, 1.5, 0.8, 0.65],
  [19.1, 0x2d3a6e, 0xc47c70, 0xf4a65c, 0xb07a70, 0xff8a50, 0.6, 0.55, 0.4],
  [19.9, 0x141c44, 0x3a3462, 0x6a4a6a, 0x2a2848, 0x7080b0, 0.0, 0.26, 0.14],
  [24, 0x0b1230, 0x1c2550, 0x2a3060, 0x141a34, 0x6070a0, 0.0, 0.28, 0.12],
];

const ca = new THREE.Color(), cb = new THREE.Color();
const mix = (a, b, t, out) => out.copy(ca.setHex(a)).lerp(cb.setHex(b), t);

export class Clock {
  constructor(hour = 17.5) {
    this.hour = hour;
    this.rate = 1 / 60;      // game hours per real second
    this.fast = false;
    this.paused = false;
    this.c = { top: new THREE.Color(), mid: new THREE.Color(), haze: new THREE.Color(), fog: new THREE.Color(), sun: new THREE.Color() };
  }
  tick(dt) {
    if (!this.paused) this.hour = (this.hour + dt * this.rate * (this.fast ? 20 : 1)) % 24;
  }
  set(h) { this.hour = ((h % 24) + 24) % 24; }
  /** 0 at full day, 1 at full night: used to light lamps. */
  get night() {
    const h = this.hour;
    if (h > SUNRISE + 0.6 && h < SUNSET - 0.4) return 0;
    if (h >= SUNSET + 0.6 || h <= SUNRISE - 0.4) return 1;
    return h < 12 ? 1 - (h - (SUNRISE - 0.4)) : (h - (SUNSET - 0.4));
  }
  /** Sun direction: rises in the east (+x), sets in the west, a bit to the south (+z). */
  sunDir(out) {
    const f = (this.hour - SUNRISE) / (SUNSET - SUNRISE);
    const a = Math.PI * Math.min(Math.max(f, -0.1), 1.1);
    return out.set(Math.cos(a), Math.max(Math.sin(a), 0.12), 0.35).normalize();
  }
  sky() {
    const h = this.hour;
    let k = 0;
    while (k < KEYS.length - 2 && KEYS[k + 1][0] <= h) k++;
    const A = KEYS[k], B = KEYS[k + 1];
    const t = (h - A[0]) / (B[0] - A[0]);
    const c = this.c;
    mix(A[1], B[1], t, c.top); mix(A[2], B[2], t, c.mid); mix(A[3], B[3], t, c.haze);
    mix(A[4], B[4], t, c.fog); mix(A[5], B[5], t, c.sun);
    c.sunI = A[6] + (B[6] - A[6]) * t;
    c.hemiI = A[7] + (B[7] - A[7]) * t;
    c.fillI = A[8] + (B[8] - A[8]) * t;
    return c;
  }
}

export const fmt = (h) => {
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const ap = hh < 12 ? 'am' : 'pm';
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${ap}`;
};

/** Is hour h inside [a, b), allowing windows that cross midnight. */
export const within = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
