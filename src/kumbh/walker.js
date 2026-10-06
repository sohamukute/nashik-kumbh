import * as THREE from 'three';
import { clamp } from '../core/util.js';

/* ------------------------------------------------------------------ *
 * First-person pilgrim for the Kumbh tour.  Flat world (no planet), so
 * this is its own small walker rather than core/player.js:
 *   WASD walk, Shift run, Space jump, C sit (move while sitting = crouch
 *   walk, which is how you get into Sita Gufa), arrows turn too.
 * Position is zone-local; the camera adds the zone's x offset.
 * ------------------------------------------------------------------ */

const EYE = 1.62, EYE_SIT = 0.92, RADIUS = 0.32, STEP = 0.42, GRAVITY = 16, JUMP = 6.0;

export class Walker {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.zone = null;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.grounded = true;
    this.yaw = 0;
    this.pitch = 0;
    this.sitting = false;
    this.eye = EYE;
    this.bob = 0;
    this.keys = new Set();
    this.locked = false;
    this.onLockChange = null;
    this.onKey = null;
    this.dip = null;          // {t, n, waterY}: the three dips of a snan
    this.waterY = null;       // surface height when standing in water, else null
    // a pilgrim's pace: 1.5 m/s walking (two steps a second), 4.2 m/s running
    this.walkSpeed = 1.5;
    this.runSpeed = 4.2;
    this.step = 0;            // steps taken, fractional: drives the bob and the legs you see
    this.feetY = 0;           // the feet as drawn: follows pos.y smoothly over steps

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch = clamp(this.pitch - e.movementY * 0.0022, -1.2, 1.1);
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom;
      if (!this.locked) this.keys.clear();
      this.onLockChange?.(this.locked);
    });
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyC') this.sitting = !this.sitting;
      if (e.code === 'Space' && this.locked) {
        if (this.sitting) this.sitting = false;
        else if (this.grounded) { this.vy = JUMP; this.grounded = false; }
      }
      this.onKey?.(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  lock() { this.dom.requestPointerLock?.(); }

  enter(zone, x, z, yaw) {
    this.zone = zone;
    this.pos.set(x, zone.heightAt(x, z, 0.5), z);
    this.feetY = this.pos.y;
    this.camX = x; this.camZ = z;
    this.yaw = yaw;
    this.pitch = 0;
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.sitting = false;
  }

  /** Start a snan: three dips under and up, with folded hands. */
  startDip(waterY) {
    if (this.dip) return false;
    this.dip = { t: 0, n: 0, waterY, under: 0 };
    this.sitting = false;
    return true;
  }

  _people() {
    // bump into pilgrims: each visible person is a 0.24 m disc
    const p = this.pos;
    for (const c of this.zone.crowds) for (const q of c.people) {
      if (!q.vis || !q.solid) continue;
      const dx = p.x - q.wx, dz = p.z - q.wz;
      if (dx > 0.6 || dx < -0.6 || dz > 0.6 || dz < -0.6) continue;
      const d = Math.hypot(dx, dz), m = RADIUS + 0.24;
      if (d < m && d > 1e-4) { p.x = q.wx + (dx / d) * m; p.z = q.wz + (dz / d) * m; }
    }
  }

  _resolve(feetY) {
    const p = this.pos, r = RADIUS;
    const head = feetY + (this.sitting ? 1.15 : 1.85);
    for (const c of this.zone.solids) {
      if (c.when && !c.when(this.zone.hour)) continue;
      if (c.bottom === undefined && c.top <= feetY + STEP) continue;
      if (c.bottom !== undefined && (c.bottom >= head || c.top <= feetY + STEP)) continue;
      const x0 = c.x0 - r, x1 = c.x1 + r, z0 = c.z0 - r, z1 = c.z1 + r;
      if (p.x <= x0 || p.x >= x1 || p.z <= z0 || p.z >= z1) continue;
      if (c.bottom !== undefined && c.bottom < 2) this.lowHit = true;   // a lintel you could duck under
      const dxL = p.x - x0, dxR = x1 - p.x, dzL = p.z - z0, dzR = z1 - p.z;
      const m = Math.min(dxL, dxR, dzL, dzR);
      if (m === dxL) p.x = x0; else if (m === dxR) p.x = x1; else if (m === dzL) p.z = z0; else p.z = z1;
    }
  }

  update(dt) {
    const k = this.keys, z = this.zone;
    let fwd = 0, side = 0;
    if (this.locked) {
      if (k.has('KeyW') || k.has('ArrowUp')) fwd += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) fwd -= 1;
      if (k.has('KeyD')) side += 1;
      if (k.has('KeyA')) side -= 1;
      if (k.has('ArrowLeft')) this.yaw += 2.2 * dt;
      if (k.has('ArrowRight')) this.yaw -= 2.2 * dt;
    }
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    // wading: the deeper the water, the slower you go
    const depth = this.waterY !== null ? Math.max(0, this.waterY - this.pos.y) : 0;
    const wade = depth > 0.15 ? Math.max(0.4, 1 - depth * 0.7) : 1;
    let speed = (this.sitting ? 1.1 : run ? this.runSpeed : this.walkSpeed) * wade;
    if (this.dip) { fwd = 0; side = 0; speed = 0; }

    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let wx = fx * fwd + rx * side, wz = fz * fwd + rz * side;
    const l = Math.hypot(wx, wz);
    if (l > 0) { wx = (wx / l) * speed; wz = (wz / l) * speed; }
    // ease into a walk and out of it: about a third of a second either way
    const a = 1 - Math.exp(-(this.grounded ? (l ? 6.5 : 8) : 2.5) * dt);
    this.vel.x += (wx - this.vel.x) * a;
    this.vel.z += (wz - this.vel.z) * a;

    const sx = this.vel.x * dt, sz = this.vel.z * dt;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(sx), Math.abs(sz)) / 0.15));
    for (let i = 0; i < n; i++) {
      this.pos.x += sx / n; this._resolve(this.pos.y);
      this.pos.z += sz / n; this._resolve(this.pos.y);
    }
    this._people();
    this._resolve(this.pos.y);
    const b = z.bounds;
    this.pos.x = clamp(this.pos.x, b.x0, b.x1);
    this.pos.z = clamp(this.pos.z, b.z0, b.z1);

    // vertical: follow the ground down steps, fall off ledges, land from jumps
    const g = z.heightAt(this.pos.x, this.pos.z, this.pos.y);
    if (this.vy <= 0 && this.grounded && this.pos.y - g < 0.5) {
      this.pos.y = g;   // physics stands exactly on the tread; the camera smooths it below
      this.vy = 0;
    } else {
      this.vy -= GRAVITY * dt;
      this.pos.y += this.vy * dt;
      this.grounded = false;
      if (this.pos.y <= g) { this.pos.y = g; this.vy = 0; this.grounded = true; }
    }

    const moving = Math.hypot(this.vel.x, this.vel.z);
    let eyeTarget = this.sitting ? EYE_SIT : EYE;
    this.dipTilt = 0;
    if (this.dip) {
      // one dip = 0.5 s going down, 0.7 s under, 0.6 s coming up, 0.9 s to breathe; three of them
      const D = this.dip;
      D.t += dt;
      const c = D.t - D.n * 2.7;
      const under = Math.max(0.15, D.waterY - this.pos.y - 0.3);   // eye this far above the feet is under the surface
      let a = 0;
      if (c < 0.5) a = c / 0.5; else if (c < 1.2) a = 1; else if (c < 1.8) a = 1 - (c - 1.2) / 0.6; else a = 0;
      a = a * a * (3 - 2 * a);
      eyeTarget = EYE + (Math.min(under, EYE) - EYE) * a;
      this.eye = eyeTarget;
      this.dipTilt = a * 0.35;
      D.under = this.pos.y + this.eye < D.waterY ? 1 : 0;
      if (c >= 2.7) { D.n++; this.onDip?.(D.n); if (D.n >= 3) this.dip = null; }
    }
    this.eye += (eyeTarget - this.eye) * (1 - Math.exp(-10 * dt));
    // the drawn feet ease over each tread instead of snapping, fast while falling so a drop still lands
    this.feetY = this.grounded ? this.feetY + (this.pos.y - this.feetY) * (1 - Math.exp(-9 * dt)) : this.pos.y;
    // one gentle rise and fall per step: stride 0.75 m walking, 1.3 m running
    const stride = run ? 1.3 : 0.75;
    if (this.grounded) this.step += (dt * moving) / stride;
    const amp = this.grounded ? Math.min(moving / this.walkSpeed, 1) * (run ? 0.022 : 0.01) : 0;
    this.moving = moving;
    const bob = (1 - Math.cos(this.step * Math.PI * 2)) * 0.5 * amp;

    const cam = this.camera;
    // the camera glides after the body, so a nudge off a pillar or a pilgrim is a drift, not a jolt
    const glide = 1 - Math.exp(-25 * dt);
    if (!this.camX || Math.abs(this.camX - this.pos.x) > 2 || Math.abs(this.camZ - this.pos.z) > 2) { this.camX = this.pos.x; this.camZ = this.pos.z; }
    this.camX += (this.pos.x - this.camX) * glide;
    this.camZ += (this.pos.z - this.camZ) * glide;
    cam.position.set(this.camX + z.ox, this.feetY + this.eye - bob, this.camZ);
    cam.rotation.set(this.pitch - (this.dipTilt || 0), this.yaw, 0, 'YXZ');
  }

  forward(out = new THREE.Vector2()) { return out.set(-Math.sin(this.yaw), -Math.cos(this.yaw)); }
}
