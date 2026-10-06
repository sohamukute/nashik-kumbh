import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

/* ------------------------------------------------------------------ *
 * Realistic mode (R).  The painted look and this one share every mesh;
 * what changes is how light reaches them:
 *   - every cel material is swapped for a PBR MeshStandardMaterial with
 *     the same colour and map, so shading is smooth and physically based
 *   - the sky dome itself is baked into a PMREM environment, so stone,
 *     brass and water pick up the real sky colour of the hour
 *   - ACES filmic tone mapping, ground-truth AO in the corners and under
 *     people, a soft bloom on lamps and flames, SMAA in place of the ink
 * Swap back with R; the original materials are kept untouched.
 * ------------------------------------------------------------------ */

const swapped = new Map();     // toon material (+ surface kind) -> standard material
const original = new WeakMap(); // mesh -> its material as built

/* -------- stone and earth: CC0 scans from Poly Haven (polyhaven.com), in public/tex --------
 * Projected triplanar from world position, because every box here has
 * 0..1 UVs per face and a texture on those would stretch with the box.
 * Only the scan's brightness is used, so the palette stays as it is and
 * the stone just gets grain, pits and joints; its normal map gives relief. */
const loader = new THREE.TextureLoader();
const tex = (name, srgb) => {
  const t = loader.load(`./tex/${name}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const SURF = {
  stone: { side: 'rock_surface', top: 'stone_floor', sideScale: 0.4, topScale: 0.33 },
  earth: { side: 'red_laterite_soil_stones', top: 'red_laterite_soil_stones', sideScale: 0.3, topScale: 0.25 },
};
const texCache = {};
const T = (n, kind) => (texCache[n + kind] ??= tex(`${n}_${kind}`, kind === 'Diffuse'));

function triplanar(m, kind, strength) {
  const S = SURF[kind];
  const u = {
    tSideC: { value: T(S.side, 'Diffuse') }, tSideN: { value: T(S.side, 'nor_gl') },
    tTopC: { value: T(S.top, 'Diffuse') }, tTopN: { value: T(S.top, 'nor_gl') },
    uSideScale: { value: S.sideScale }, uTopScale: { value: S.topScale },
    uStr: { value: strength }, uNStr: { value: 0.9 * strength },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTpPos;\nvarying vec3 vTpNrm;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 tpW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          tpW = instanceMatrix * tpW;
        #endif
        vTpPos = (modelMatrix * tpW).xyz;
        vTpNrm = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vTpPos; varying vec3 vTpNrm;
        uniform sampler2D tSideC, tSideN, tTopC, tTopN;
        uniform float uSideScale, uTopScale, uStr, uNStr;
        float tpLuma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
        vec3 tpW() { vec3 b = pow(abs(normalize(vTpNrm)), vec3(4.0)); return b / (b.x + b.y + b.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 b = tpW();
          vec2 ux = vTpPos.zy * uSideScale, uy = vTpPos.xz * uTopScale, uz = vTpPos.xy * uSideScale;
          float l = tpLuma(texture2D(tSideC, ux).rgb) * b.x + tpLuma(texture2D(tTopC, uy).rgb) * b.y + tpLuma(texture2D(tSideC, uz).rgb) * b.z;
          // divide by the scan's own average (its 1x1 mip) so the grain neither darkens nor lightens the palette
          float mean = tpLuma(textureLod(tSideC, vec2(0.5), 12.0).rgb) * (1.0 - b.y) + tpLuma(textureLod(tTopC, vec2(0.5), 12.0).rgb) * b.y;
          diffuseColor.rgb *= clamp(mix(1.0, l / max(mean, 0.02), uStr), 0.35, 1.6);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 N = normalize(vTpNrm), b = tpW();
          vec2 ux = vTpPos.zy * uSideScale, uy = vTpPos.xz * uTopScale, uz = vTpPos.xy * uSideScale;
          vec2 nx = (texture2D(tSideN, ux).xy * 2.0 - 1.0) * uNStr;
          vec2 ny = (texture2D(tTopN, uy).xy * 2.0 - 1.0) * uNStr;
          vec2 nz = (texture2D(tSideN, uz).xy * 2.0 - 1.0) * uNStr;
          // whiteout-style blend (Ben Golus, "Normal Mapping for a Triplanar Shader")
          vec3 wx = vec3(nx + N.zy, N.x).zyx, wy = vec3(ny + N.xz, N.y).xzy, wz = vec3(nz + N.xy, N.z);
          vec3 wn = normalize(wx * b.x + wy * b.y + wz * b.z);
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }`);
  };
  m.customProgramCacheKey = () => 'tp_' + kind;
}

function pbr(src, kind) {
  const key = kind ? src.uuid + kind : src;
  if (swapped.has(key)) return swapped.get(key);
  const m = new THREE.MeshStandardMaterial({
    color: src.color, map: src.map, alphaMap: src.alphaMap,
    transparent: src.transparent, opacity: src.opacity, side: src.side,
    alphaTest: src.alphaTest, depthWrite: src.depthWrite, fog: src.fog,
    vertexColors: src.vertexColors, flatShading: false,
    emissive: src.emissive, emissiveIntensity: src.emissiveIntensity,
    roughness: 0.82, metalness: 0,
  });
  // polished metal reads as metal: brass bells, silver altars, gold crowns
  const hsl = src.color.getHSL({});
  if (hsl.s > 0.45 && hsl.l > 0.45 && hsl.h > 0.09 && hsl.h < 0.17) { m.metalness = 0.85; m.roughness = 0.32; }
  else if (hsl.s < 0.08 && hsl.l > 0.72) { m.roughness = 0.55; }   // marble and lime plaster have a sheen
  // grain at full strength on stone, earth and plaster; faint on painted, dyed or polished things
  if (kind && !src.map && m.metalness === 0) triplanar(m, kind, kind === 'earth' ? 1.3 : hsl.s < 0.35 ? 0.85 : 0.3);
  swapped.set(key, m);
  return m;
}

function waterMat(src) {
  if (swapped.has(src)) return swapped.get(src);
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(src.color).multiplyScalar(0.55), map: src.map, side: src.side,
    roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.9,
  });
  swapped.set(src, m);
  return m;
}

export class Realism {
  constructor(renderer, scene, camera, skyDome, { sun, hemi, fill }) {
    Object.assign(this, { renderer, scene, camera, sun, hemi, fill, on: false });
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(skyDome.geometry, skyDome.material));
    this.envT = 9;

    const c = this.composer = new EffectComposer(renderer);
    c.addPass(new RenderPass(scene, camera));
    this.ao = new GTAOPass(scene, camera, 1, 1);
    this.ao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.6, thickness: 1.0, scale: 1.0, samples: 8 });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    this.ao.blendIntensity = 0.85;
    this.ao.enabled = false;   // re-renders the whole scene for normals: doubles the frame in a crowd, so it is the 'high' step only
    c.addPass(this.ao);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 1.0);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    c.addPass(new SMAAPass());
  }

  setSize(w, h) {
    this.composer.setSize(w, h);
    this.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2));   // ponytail: AO at half res, it is soft anyway; full res costs ~10 ms in a crowd
  }

  /** painted -> realistic -> realistic + ambient occlusion -> painted.  Returns a label. */
  cycle() {
    if (this.on && !this.ao.enabled) { this.ao.enabled = true; return 'Realistic light, high (ambient occlusion) · R for painted'; }
    this.ao.enabled = false;
    return this.toggle() ? 'Realistic light · R again for high' : 'Painted look · R for realistic';
  }

  toggle() {
    this.on = !this.on;
    const r = this.renderer;
    r.toneMapping = this.on ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    r.toneMappingExposure = 0.64;   // ACES on a pale Deccan ground and sky ran hot; this keeps whites from clipping
    r.shadowMap.type = this.on ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    r.shadowMap.needsUpdate = true;
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (!this.on) { if (original.has(o)) o.material = original.get(o); return; }
      if (!original.has(o)) original.set(o, o.material);
      const m = original.get(o);
      if (o.userData.water) o.material = waterMat(m);
      else if (m.isMeshToonMaterial) o.material = pbr(m, o.isInstancedMesh ? null : o.userData.ground ? 'earth' : 'stone');
    });
    if (!this.on) this.scene.environment = null;
    this.envT = 9;
    return this.on;
  }

  /** Re-bake the sky into the environment every couple of seconds; it changes with the clock. */
  update(dt, night) {
    if (!this.on) return;
    this.envT += dt;
    if (this.envT > 2) {
      this.envT = 0;
      this.env?.dispose();
      this.env = this.pmrem.fromScene(this.envScene, 0, 1, 1000).texture;
      this.scene.environment = this.env;
    }
    // the sky now lights from every direction, so the old flat ambient
    // terms would only wash it out; and real air is clearer than a painting
    this.scene.environmentIntensity = 0.45 * (1 - 0.8 * night);
    this.sun.intensity *= 1.7;
    this.hemi.intensity *= 0.25;
    this.fill.intensity *= 0.2;
    const f = this.scene.fog;
    if (f.far > 20) { f.near *= 2.4; f.far *= 2.4; }
    this.bloom.strength = 0.8 * night * night;   // glow is for lamps after dark; by day it only fogs white cloth and sky
  }

  render() { this.composer.render(); }
}
