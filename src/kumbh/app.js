import * as THREE from 'three';
import { Pipeline } from '../core/post.js';
import { buildSky } from '../core/sky.js';
import { setOutlineResolution } from '../core/outline.js';
import { Walker } from './walker.js';
import { SITES, buildSites, BUSY } from './sites.js';
import { Clock, DATE, fmt, within } from './time.js';
import { Sound } from './sound.js';
import { Crowd } from './crowd.js';
import { Realism } from './real.js';
import { pip } from './osmsite.js';

/* ------------------------------------------------------------------ *
 * Nashik Kumbh 2027 -- a digital yatra.  Same painted look as Sakura
 * Crossing (cel materials, depth-ink pass, grade), but a flat world of
 * ten sites you teleport between: number keys, the M map, or the glowing
 * yatra gate behind you at every arrival.
 *
 * Everything runs on one clock: Monday 2 August 2027, the first Amrit
 * Snan.  The sky, the sun, the lamps, who is where and what you hear all
 * follow it, and each site keeps its real daily timetable.
 * ------------------------------------------------------------------ */

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xeadfcc, 60, 230);
const camera = new THREE.PerspectiveCamera(55, 1, 0.2, 600);

const sun = new THREE.DirectionalLight(0xfff0d6, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 260 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.035;
const fill = new THREE.DirectionalLight(0xa9bdf5, 1.0);
const hemi = new THREE.HemisphereLight(0xdcecff, 0xc8a890, 1.05);
scene.add(sun, sun.target, fill, fill.target, hemi);

// a fixed pool of warm point lights that move to the nearest lamps after dark
// (a fixed count, so no shader recompiles as you walk)
const pool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffb060, 0, 14, 1.6); scene.add(l); return l; });

const sky = buildSky(scene, 500);
// stars for the moonless night of Somvati Amavasya
const stars = (() => {
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.acos(Math.random() * 0.95);
    pos.set([Math.sin(v) * Math.cos(u) * 480, Math.cos(v) * 480, Math.sin(v) * Math.sin(u) * 480], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false });
  const p = new THREE.Points(g, m);
  p.renderOrder = -9;
  scene.add(p);
  return p;
})();

/* -------- water: ripples on the surface and a burst of drops when you come up -------- */
const ringGeo = new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2);
const rings = Array.from({ length: 10 }, () => {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, depthWrite: false, fog: true }));
  m.visible = false; scene.add(m); return { m, t: 9, life: 1, size: 1 };
});
let ringK = 0;
function ripple(x, y, z, size = 1, life = 1.6) {
  const r = rings[ringK++ % rings.length];
  r.m.position.set(x, y + 0.02, z); r.t = 0; r.life = life; r.size = size; r.m.visible = true;
}
const DROPS = 60;
const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 5, 3), new THREE.MeshBasicMaterial({ color: 0xdff2ff }), DROPS);
drops.frustumCulled = false; drops.count = 0; scene.add(drops);
const dropV = Array.from({ length: DROPS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3() }));
let dropT = 9;
function splashBurst(x, y, z) {
  dropT = 0; drops.count = DROPS;
  dropV.forEach((d) => { const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.6; d.p.set(x + Math.cos(a) * 0.3, y, z + Math.sin(a) * 0.3); d.v.set(Math.cos(a) * s, 2 + Math.random() * 2.5, Math.sin(a) * s); });
}
const _m4 = new THREE.Matrix4();

const clock = new Clock(18.15);
const zones = buildSites(scene);
const walker = new Walker(camera, canvas);
const pipeline = new Pipeline(renderer, scene, camera);
const sound = new Sound();
const real = new Realism(renderer, scene, camera, sky.dome, { sun, hemi, fill });

/* -------- your own body: look down and there are your feet -------- */
const selfZone = { add: (o) => scene.add(o), crowds: [], tick() {}, heightAt: () => 0, hour: 12, defaultShow: null };
const body = new Crowd(selfZone, 1, 4242);
const me = body.add({ x: 0, z: 0, kind: 'stand', look: 'man', solid: false, show: null });
Object.assign(me, { headless: true, ph: 1.5 });
me.d.prop = null;
Object.assign(me.d, { torso: 0xf6f1e6, arm: 0xf6f1e6, fore: 0xf6f1e6, legs: 0xf2ece0, skirt: 0xf6f1e6, skirtLen: 0.42, sash: 0xf08a24, bag: 0xc8a060, w: 1, s: 1 });
for (const [k, c] of [['torso', 0xf6f1e6], ['skirt', 0xf6f1e6], ['sash', 0xf08a24], ['bag', 0xc8a060]]) body.m[k].setColorAt(0, new THREE.Color(c));
for (const k of ['thigh', 'shin', 'upper', 'fore']) for (const j of [0, 1]) body.m[k].setColorAt(j, new THREE.Color(k === 'upper' || k === 'fore' ? 0xf6f1e6 : 0xf2ece0));
for (const k in body.m) if (body.m[k].instanceColor) body.m[k].instanceColor.needsUpdate = true;
function placeBody(z, t) {
  const p = walker.pos;
  me.x = (walker.camX ?? p.x) + z.ox + Math.sin(walker.yaw) * 0.12;   // a little behind the eye, so the chest is below you rather than around you
  me.z = (walker.camZ ?? p.z) + Math.cos(walker.yaw) * 0.12;
  me.y = walker.feetY - (walker.dip ? Math.max(0, 1.62 - walker.eye) : 0);
  me.face = walker.yaw + Math.PI;
  me.kind = walker.sitting ? 'sit' : walker.dip ? 'pray' : walker.moving > 0.2 ? 'walk' : 'stand';
  me.wPhase = walker.step * Math.PI;
  body.place(0, t);
  for (const k in body.m) body.m[k].instanceMatrix.needsUpdate = true;
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  pipeline.setSize(innerWidth, innerHeight);
  setOutlineResolution(pipeline.size.x, pipeline.size.y);
  real.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

/* --------------------------------- hud --------------------------------- */
const $ = (id) => document.getElementById(id);
let toastT = 0;
function toast(msg, secs = 2.6) { $('toast').textContent = msg; $('toast').classList.add('on'); toastT = secs; }

let current = -1;
let fading = false;
let arrivedAt = 0;
let clockT = 0;
function goTo(i) {
  if (fading || i === current) return;
  if (current < 0) { arrive(i); return; }
  fading = true;
  $('fade').classList.add('on');
  setTimeout(() => {
    arrive(i);
    setTimeout(() => { $('fade').classList.remove('on'); fading = false; }, 120);
  }, 380);
}

function arrive(i) {
  if (current >= 0) zones[current].group.visible = false;
  current = i;
  const z = zones[i];
  z.group.visible = true;
  z.hour = clock.hour;
  walker.enter(z, z.spawn.x, z.spawn.z, z.spawn.yaw);
  z.viewer = walker.pos;
  arrivedAt = clockT;
  const d = SITES[i];
  $('siteName').textContent = d.name;
  $('siteLocal').textContent = `${d.local} · ${d.area}`;
  $('banner').querySelector('.big').textContent = d.local.split(' · ')[0];
  $('banner').querySelector('.small').textContent = d.name;
  $('banner').classList.add('on');
  setTimeout(() => $('banner').classList.remove('on'), 2800);
  $('guideTitle').textContent = d.name;
  $('guideText').textContent = d.blurb;
  $('guidePhotos').href = d.photos;
  $('guideSched').innerHTML = z.events.map((e) => `<li><b>${fmt(e.from)}–${fmt(e.to)}</b> ${e.name}${e.text ? `<span>${e.text}</span>` : ''}</li>`).join('');
  renderMap();
  lastStatus = '';
}

function renderMap() {
  $('mapGrid').innerHTML = '';
  SITES.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'site' + (i === current ? ' here' : '');
    const now = schedule(zones[i], clock.hour).now, live = now && !/closed/i.test(now.name) ? now : null;
    b.innerHTML = `<span class="k">${s.key}</span><span class="n">${s.name}</span><span class="l">${s.local}</span><span class="d">${s.area} · ${s.dist}</span>${live ? `<span class="live">● now: ${live.name}</span>` : ''}`;
    b.onclick = () => { closeMap(); goTo(i); walker.lock(); };
    $('mapGrid').appendChild(b);
  });
}
let mapOpen = false;
function openMap() { renderMap(); mapOpen = true; $('map').classList.remove('hidden'); document.exitPointerLock?.(); }
function closeMap() { mapOpen = false; $('map').classList.add('hidden'); }

let guideOpen = true;
function setGuide(on) { guideOpen = on; $('guide').classList.toggle('on', on); }

/** The event that is on now, and the next one to start, at the current site. */
function schedule(z, h) {
  // when windows overlap, the shortest one is the specific thing happening
  const len = (e) => ((e.to - e.from) % 24 + 24) % 24 || 24;
  const now = z.events.filter((e) => within(h, e.from, e.to)).sort((a, b) => len(a) - len(b))[0];
  let next = null, best = 25;
  for (const e of z.events) {
    if (/closed/i.test(e.name)) continue;
    const wait = (e.from - h + 24) % 24;
    if (wait > 0.01 && wait < best) { best = wait; next = e; }
  }
  return { now, next, wait: best };
}

const api = { toast, bell: () => sound.bigBell(), smallBell: () => sound.smallBell() };

/* ----------------------------- the holy dip ----------------------------- */
const DIPS = ['पहिली डुबकी · first dip · हर हर गंगे', 'दुसरी डुबकी · second dip · हर हर महादेव', 'तिसरी डुबकी · third dip · snan complete 🙏'];
const snans = new Set();
walker.onDip = (n) => {
  const p = walker.pos, z = zones[current];
  toast(DIPS[n - 1], n === 3 ? 4 : 2.2);
  sound.splash(1);
  splashBurst(p.x + z.ox, walker.dip?.waterY ?? p.y, p.z);
  ripple(p.x + z.ox, walker.dip?.waterY ?? p.y, p.z, 2.2, 2.2);
  $('drops').classList.remove('on'); void $('drops').offsetWidth; $('drops').classList.add('on');
  if (n === 3) {
    snans.add(SITES[current].name);
    setTimeout(() => toast(`Snan taken at ${snans.size} holy water${snans.size > 1 ? 's' : ''}: ${[...snans].join(', ')}`, 4), 4200);
  }
};

/* -------------------------------- input -------------------------------- */
walker.onLockChange = (locked) => {
  $('start').classList.toggle('hidden', locked || mapOpen);
  $('cross').classList.toggle('on', locked);
};
walker.onKey = (code) => {
  if (code === 'KeyM' || code === 'Tab') { mapOpen ? (closeMap(), walker.lock()) : openMap(); return; }
  if (code === 'Escape' && mapOpen) { closeMap(); return; }
  if (!walker.locked) return;
  const n = SITES.findIndex((s) => 'Digit' + s.key === code);
  if (n >= 0) goTo(n);
  if (code === 'KeyE' && hovered) hovered.action(api);
  if (code === 'BracketRight') { clock.set(clock.hour + 1); toast(`⏩ ${fmt(clock.hour)}`, 1.2); }
  if (code === 'BracketLeft') { clock.set(clock.hour - 1); toast(`⏪ ${fmt(clock.hour)}`, 1.2); }
  if (code === 'KeyK') { clock.fast = !clock.fast; toast(clock.fast ? 'Time ×20' : 'Time normal', 1.4); }
  if (code === 'KeyJ') {
    const { next } = schedule(zones[current], clock.hour);
    if (next) { clock.set(next.from - 0.04); toast(`Jumped to ${fmt(next.from)} · ${next.name}`, 2.6); }
  }
  if (code === 'KeyN') { const night = clock.night > 0.5; clock.set(night ? 7.2 : 20.2); toast(night ? 'Morning' : 'Night', 1.4); }
  if (code === 'KeyT') toast(sound.toggle() ? '🔇 sound off' : '🔊 sound on', 1.4);
  if (code === 'KeyI') setGuide(!guideOpen);
  if (code === 'KeyR') toast(real.cycle(), 2);
  if (code === 'KeyC') toast(walker.sitting ? 'Sitting · move to crouch-walk · C or Space to stand' : 'Standing', 1.6);
};
$('begin').onclick = () => { sound.start(); walker.lock(); };
canvas.addEventListener('click', () => { sound.start(); if (!walker.locked && !mapOpen) walker.lock(); });
$('mapClose').onclick = () => { closeMap(); walker.lock(); };

/* --------------------------------- loop --------------------------------- */
const timer = new THREE.Clock();
let hovered = null, lastPoi = null, inWater = false, lowHintT = 0, lastStatus = '', wadeT = 0;
const fwd = new THREE.Vector2(), sunDir = new THREE.Vector3(), tmp = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const lookDir = new THREE.Vector3(), lookV = new THREE.Vector3();
let lastSeen = null;

function frame() {
  const dt = Math.min(timer.getDelta(), 1 / 20);
  clockT += dt;
  clock.tick(dt);
  const z = zones[current], h = clock.hour;
  z.hour = h;
  walker.update(dt);
  placeBody(z, clockT);
  for (const fn of z.updaters) fn(dt, clockT, h);

  // the sky and the light follow the clock
  const c = clock.sky(), night = clock.night;
  const u = sky.dome.material.uniforms;
  u.uTop.value.copy(c.top); u.uMid.value.copy(c.mid); u.uHaze.value.copy(c.haze);
  scene.fog.color.copy(c.fog);
  renderer.setClearColor(c.fog, 1);
  sun.color.copy(c.sun); sun.intensity = c.sunI; sun.castShadow = c.sunI > 0.05;
  hemi.intensity = c.hemiI; fill.intensity = c.fillI;
  hemi.color.setHex(night > 0.5 ? 0x8090c8 : 0xdcecff);
  sky.clouds.visible = night < 0.6;
  stars.material.opacity = Math.max(0, night - 0.3) / 0.7;
  stars.visible = night > 0.3;
  for (const L of z.lights) L.m.color.copy(tmp.copy(L.day).lerp(L.night, night));
  // the grade lifts shadows for the painted daytime look; at night that just greys everything out
  const g = pipeline.grade.mat.uniforms;
  g.uLift.value = 0.032 * (1 - night);
  g.uShadowTint.value.setHex(0xada8d0).lerp(tmp.setHex(0x7078a8), night);
  g.uVignette.value = 0.15 + 0.25 * night;
  g.uSaturation.value = 1.12 + 0.15 * night;
  scene.fog.near = 60 - 30 * night;
  scene.fog.far = 230 - 70 * night;

  const p = walker.pos;
  if (night > 0.05) {
    const near = z.glows.map((g) => [g, (g.x - p.x) ** 2 + (g.z - p.z) ** 2]).sort((a, b) => a[1] - b[1]);
    pool.forEach((l, k) => {
      const g = near[k]?.[0];
      l.intensity = g ? g.i * 2.6 * night : 0;
      if (g) { l.position.set(g.x + z.ox, g.y, g.z); l.color.setHex(g.c); }
    });
  } else pool.forEach((l) => { l.intensity = 0; });
  clock.sunDir(sunDir);
  if (z.rot) sunDir.applyAxisAngle(UP, z.rot);   // sites laid out from the map are turned (see osmsite.js); the sky is not
  sun.target.position.set(p.x + z.ox, p.y, p.z);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 90);
  fill.target.position.copy(sun.target.position);
  fill.position.set(p.x + z.ox - sunDir.x * 60, p.y + 26, p.z - 44);
  sky.dome.position.copy(camera.position);
  sky.clouds.position.copy(camera.position);
  stars.position.copy(camera.position);

  sound.update(z, p.x, p.z, h, BUSY(h));

  // nearest point of interest within its radius
  let poi = null, best = 1e9;
  for (const q of z.pois) {
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < q.r && d < best) { best = d; poi = q; }
  }
  if (poi !== lastPoi) {
    lastPoi = poi;
    $('card').classList.toggle('on', !!poi);
    if (poi) { $('cardTitle').textContent = poi.title; $('cardText').textContent = poi.text; }
  }

  // something to press E on: close, and roughly in front
  walker.forward(fwd);
  hovered = null; best = 3.0;
  for (const it of z.interact) {
    const dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dz);
    if (d < best && (d < 0.8 || (dx * fwd.x + dz * fwd.y) / d > 0.35)) { best = d; hovered = it; }
  }
  // standing in holy water deep enough to go under: the snan
  const inside = (w) => (w.poly ? pip(w.poly, p.x, p.z) : p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1);
  const wat = z.water.find(inside);
  walker.waterY = wat ? wat.y : null;
  const depth = wat ? wat.y - p.y : 0;
  if (wat && depth > 0.35 && !walker.dip) hovered = { label: 'Take a holy dip · three dips', action: () => { if (walker.startDip(wat.y)) { sound.splash(0.6); ripple(p.x + z.ox, wat.y, p.z, 1.4); } } };
  // ripples where you wade, and the splash of each step
  if (wat && depth > 0.05 && !walker.dip) {
    wadeT -= dt * Math.hypot(walker.vel.x, walker.vel.z);
    if (wadeT < 0) { wadeT = 0.9; ripple(p.x + z.ox, wat.y, p.z, 0.8 + depth, 1.4); sound.splash(0.25); }
  }
  const under = !!walker.dip?.under;
  $('under').classList.toggle('on', under);
  sound.under(under);
  if (under) { scene.fog.color.setHex(0x2a5a64); scene.fog.near = 0; scene.fog.far = 7; renderer.setClearColor(0x2a5a64, 1); }
  for (const r of rings) {
    if (!r.m.visible) continue;
    r.t += dt;
    const a = r.t / r.life;
    if (a >= 1) { r.m.visible = false; continue; }
    r.m.scale.setScalar(0.3 + a * r.size * 1.6);
    r.m.material.opacity = 0.55 * (1 - a);
  }
  if (dropT < 1.4) {
    dropT += dt;
    dropV.forEach((d, i) => { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); _m4.makeTranslation(d.p.x, d.p.y, d.p.z); drops.setMatrixAt(i, _m4); });
    drops.instanceMatrix.needsUpdate = true;
    if (dropT >= 1.4) drops.count = 0;
  }
  $('prompt').textContent = hovered ? `E · ${hovered.label}` : '';
  $('prompt').classList.toggle('on', !!hovered && walker.locked);

  // stepping into the water
  const wet = !!wat && depth > 0.1;
  if (wet && !inWater) { toast(wat.msg, 3); sound.splash(0.5); }
  inWater = wet;

  if (walker.lowHit) { walker.lowHit = false; if (lowHintT <= 0) { toast('Too low to walk in · press C to crouch', 2.2); lowHintT = 3; } }
  lowHintT -= dt;

  // walk through the yatra gate to go on
  const pt = z.portal;
  if (clockT - arrivedAt > 1.5 && Math.hypot(pt.x - p.x, pt.z - p.z) < 1.2) goTo(pt.to);

  // whatever you are looking straight at, by name
  camera.getWorldDirection(lookDir);
  let seen = null, bestCos = 0.9935;
  for (const L of z.landmarks) {
    lookV.set(L.x + z.ox - camera.position.x, L.y - camera.position.y, L.z - camera.position.z);
    const dist = lookV.length();
    if (dist > 90 || dist < 1) continue;
    const c = lookV.dot(lookDir) / dist;
    const need = Math.min(bestCos, Math.cos(Math.atan(2.5 / dist)));   // a near thing fills more of the view
    if (c > need) { bestCos = c; seen = L; }
  }
  if (seen !== lastSeen) {
    lastSeen = seen;
    $('lookAt').textContent = seen ? seen.name : '';
    $('lookAt').classList.toggle('on', !!seen);
  }

  // the clock line, and an announcement when something starts here
  const sc = schedule(z, h);
  const status = sc.now ? `● Now: ${sc.now.name}` : sc.next ? `Next: ${sc.next.name} at ${fmt(sc.next.from)} · J to jump` : '';
  // true bearing of the view: local yaw 0 looks down -z, and a map-laid site is turned by z.rot
  const bearing = (((Math.PI - walker.yaw + (z.rot || 0)) * 180) / Math.PI % 360 + 540) % 360;
  $('clockTime').textContent = `${fmt(h)}${clock.fast ? ' ⏩' : ''} · facing ${COMPASS[Math.round(bearing / 45) % 8]}`;
  $('clockDate').textContent = DATE;
  if (status !== lastStatus) {
    if (sc.now && lastStatus && !/closed/i.test(sc.now.name)) toast(`${sc.now.name} has begun`, 3.2);
    lastStatus = status;
    $('clockNow').textContent = status;
    $('clockNow').classList.toggle('live', !!sc.now && !/closed/i.test(sc.now.name));
  }

  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }

  real.update(dt, night);
  real.on ? real.render() : pipeline.render();
  requestAnimationFrame(frame);
}

goTo(0);
setGuide(true);
frame();

window.__kumbh = { real, scene, camera, renderer, pipeline, zones, walker, goTo, clock, sound, THREE };
