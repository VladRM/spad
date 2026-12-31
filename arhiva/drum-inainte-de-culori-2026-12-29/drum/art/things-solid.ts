/**
 * The bodies of the things (blender/drum_things.py -> drum/things.glb). Each kind is one geometry drawn many times with one material for all of them; every one of them may be cut along any plane,
 * its edge glows and cools. Glass and the ball of lightning are true spheres worked out per pixel on two triangles (Orbs). The cable is a pipe whose middle line is written anew.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type Material, type Object3D, type Quaternion } from 'three';
import { loadModel, material, type Model } from '../../joc/art/load.ts';
import { clamp, GOLD, LIGHT, mix, V, WHITE, type P3, type Tone } from './things-ink.ts';

const KINDS = ['paint', 'joint', 'metal', 'glow', 'hot', 'cloth', 'live', 'wood', 'cable'] as const;
/** One geometry of all the pieces of a node; `aKind` says what a face is made of. */
export function melt(model: Model, name: string): BufferGeometry {
  const at: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [], index: number[] = [];
  model.part(name).traverse((o: Object3D) => {
    const m = o as Mesh; if (!m.isMesh) return; const g = m.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), i = g.index!, base = at.length / 3, k = Math.max(0, KINDS.indexOf((m.material as Material).name as 'paint'));
    for (let v = 0; v < p.count; v++) { at.push(p.getX(v), p.getY(v), p.getZ(v)); nor.push(n.getX(v), n.getY(v), n.getZ(v)); col.push(c.getX(v), c.getY(v), c.getZ(v)); kind.push(k); } for (let v = 0; v < i.count; v++) index.push(base + i.getX(v));
  });
  const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(at, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('color', f(col, 3)); g.setAttribute('aKind', f(kind, 1)); g.setIndex(index); return g;
}

/** aCut: plane in the space of the model, w = 1 + heat of the edge (0 = whole). aFx: current inside (captive light), white flash, golden heat, share of light blue in the current. */
export function makeBody() {
  const shared = material('paint') as MeshStandardMaterial, uniforms = { uTime: { value: 0 }, uWind: { value: 1 }, uEdge: { value: new Color(...LIGHT) }, uGold: { value: new Color(...GOLD) } };
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: DoubleSide });
  m.onBeforeCompile = (s, gl) => {
    shared.onBeforeCompile.call(m, s, gl); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; attribute vec4 aCut, aFx; attribute vec3 aTint; varying float vKind, vIn; varying vec4 vCut, vFx; varying vec3 vTint; uniform float uTime, uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vKind = aKind; vCut = aCut; vFx = aFx; vTint = aTint; vObj = position; vIn = max(0., -dot(normalize(position + vec3(1e-4)), normal));
        if (abs(aKind - 5.) < .5) { float k = smoothstep(.35, .95, position.y); transformed.z += k * uWind * (sin(position.x * 4.1 + uTime * 11.) * .10 + sin(position.x * 9. - uTime * 17.) * .04); transformed.y += k * uWind * .05 * sin(uTime * 13. + position.x * 6.); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind, vIn; varying vec4 vCut, vFx; varying vec3 vTint; uniform float uTime; uniform vec3 uEdge, uGold;\n#define IS(k) (step(k - .5, vKind) * step(vKind, k + .5))')
      .replace('#include <color_fragment>', `float edge = 0.; if (vCut.w > .5) { float d = dot(vObj, vCut.xyz); if (d < 0.) discard; edge = (1. - smoothstep(.015, .10, d)) * (vCut.w - 1.); }
#include <color_fragment>
float hot = IS(4.), live = IS(6.), rope = IS(8.); diffuseColor.rgb *= rope > .5 ? vec3(1.) : vTint;
if (rope > .5) { float w = fwidth(vTint.x) + .02, b = abs(fract(vTint.x + vTint.y) - .5) * 2.; b = smoothstep(.5 - w, .5 + w, b); hot = b; diffuseColor.rgb = mix(vec3(.030, .024, .060), uGold * vec3(.95, .82, .7), b); }
if (IS(5.) > .5) diffuseColor.rgb *= .74 + .26 * sin(vObj.x * 8. + sin(vObj.y * 6. + uTime * 7.) * .8) + .10 * noise3(vObj * 30.);
if (IS(7.) > .5) { float g = noise3(vObj * vec3(1.6, 13., 13.) + 3.) * .7 + noise3(vObj * vec3(5., 34., 34.)) * .3; diffuseColor.rgb *= .72 + .56 * g; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .92, max(IS(5.), IS(7.))); roughnessFactor = mix(roughnessFactor, .32, max(IS(2.), live)); roughnessFactor = mix(roughnessFactor, .42, rope);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .55 * IS(2.) + .15 * IS(1.);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 cage = mix(vec3(.36, .20, 1.), vec3(.12, .75, 1.), vFx.w); float side = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 3.);
        totalEmissiveRadiance += vec3(.42, .44, .75) * side * .20 * (.6 + .4 * normal.y);
        totalEmissiveRadiance += (cage * (vIn * 1.7 + .10) * (1. - live) * (.25 + diffuseColor.rgb) + cage * live * 1.15) * vFx.x;
        // far away it is lifted out of the violet dusk: brighter, its colours purer, with a peach rim (never gold), so that its shape is read early; near it has its own light
        float away = smoothstep(9., 20., length(vViewPosition)) * (1. - live); vec3 pure = max(vec3(0.), mix(vec3(dot(diffuseColor.rgb, vec3(.3, .5, .2))), diffuseColor.rgb, 1.35));
        totalEmissiveRadiance += away * (pure * .62 + vec3(1., .60, .44) * pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 1.7) * .45);`)
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
        // what shines keeps its exact colour
        float own = hot * vFx.z * (rope > .5 ? .72 : 1.); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uGold * vec3(1., .80, .40), vec3(1., .86, .36), .10 + .7 * vFx.y + .3 * clamp(normal.z, 0., 1.)) * (.80 + .25 * clamp(normal.y * .5 + .5, 0., 1.)), clamp(own, 0., 1.));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.), clamp(vFx.y * (1. - hot), 0., 1.)); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uEdge, vec3(1.), .55), clamp(edge, 0., 1.));`);
    // what shines is seen through the haze
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', 'vec3 clear = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, clear, max(.85 * smoothstep(7., 20., length(vViewPosition)), .75 * clamp(hot * vFx.z + live * vFx.x, 0., 1.)));');
  };
  m.customProgramCacheKey = () => 'drum-things'; return { material: m, uniforms };
}

const M = new Matrix4(), S = V(), W = V();
const lane = (max: number, n: number) => { const a = new InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(DynamicDrawUsage); return a; };
/** Many of one shape, written anew on every picture: put(), then what is special about that one. */
export class Many {
  readonly mesh: InstancedMesh; private readonly cut: InstancedBufferAttribute; private readonly fx: InstancedBufferAttribute; private readonly tint: InstancedBufferAttribute; private n = 0;
  constructor(g: BufferGeometry, m: Material, private readonly max: number, shadow = false) {
    this.cut = lane(max, 4); this.fx = lane(max, 4); this.tint = lane(max, 3); g.setAttribute('aCut', this.cut); g.setAttribute('aFx', this.fx); g.setAttribute('aTint', this.tint);
    this.mesh = new InstancedMesh(g, m, max); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true;
  }
  begin() { this.n = 0; }
  put(p: P3, q: Quaternion, size = 1, tall = size) {
    const i = Math.min(this.n, this.max - 1); this.n = i + 1; this.mesh.setMatrixAt(i, M.compose(p, q, S.set(size, tall, size))); this.cut.setXYZW(i, 0, 0, 0, 0); this.fx.setXYZW(i, 0, 0, 0, 0); this.tint.setXYZ(i, 1, 1, 1); return i;
  }
  sever(i: number, n: P3, heat: number) { this.cut.setXYZW(i, n.x, n.y, n.z, 1 + clamp(heat)); }
  light(i: number, current: number, flash = 0, gold = 0, blue = 0) { this.fx.setXYZW(i, current, flash, gold, blue); }
  color(i: number, c: Tone, k = 1) { this.tint.setXYZ(i, c[0] * k, c[1] * k, c[2] * k); }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (!this.n) return; for (const a of [m.instanceMatrix, this.cut, this.fx, this.tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
}

/** Glass globes and balls of lightning. Far ones first, please: they are not sorted here. */
export enum Orb { globe, half, ball }
export class Orbs {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>; private readonly at: InstancedBufferAttribute; private readonly cut: InstancedBufferAttribute; private readonly fx: InstancedBufferAttribute; private n = 0; private readonly time = { value: 0 };
  constructor(private readonly max: number, order: number) {
    const g = new PlaneGeometry(2, 2); this.at = lane(max, 4); this.cut = lane(max, 4); this.fx = lane(max, 4); g.setAttribute('aAt', this.at); g.setAttribute('aCut', this.cut); g.setAttribute('aFx', this.fx);
    this.mesh = new InstancedMesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uTime: this.time },
      vertexShader: `attribute vec4 aAt, aCut, aFx; varying vec3 vW, vR, vU; varying vec4 vAt, vCut, vFx;
        void main() { vAt = aAt; vCut = aCut; vFx = aFx; vec3 to = normalize(cameraPosition - aAt.xyz); vR = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])); vR = normalize(vR - to * dot(vR, to)); vU = cross(to, vR);
          float d = distance(cameraPosition, aAt.xyz), r = aAt.w * d / sqrt(max(.05, d * d - aAt.w * aAt.w)) * 1.04; vW = aAt.xyz + (vR * position.x + vU * position.y) * r; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      // aFx: strength of the lightning, how excited it is, seed, kind
      fragmentShader: `varying vec3 vW, vR, vU; varying vec4 vAt, vCut, vFx; uniform float uTime;
        float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); } float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
        void over(inout vec4 o, vec3 c, float a) { a = clamp(a, 0., 1.); o = vec4(mix(o.rgb, c, a), a + o.a * (1. - a)); } void add(inout vec4 o, vec3 c, float a) { o.rgb += c * a; o.a = max(o.a, min(1., a * .8)); }
        void main() {
          vec3 rd = normalize(vW - cameraPosition), oc = (cameraPosition - vAt.xyz) / vAt.w; float b = dot(oc, rd), h = b * b - dot(oc, oc) + 1.; float aa = smoothstep(0., fwidth(h) * 1.4 + 1e-4, h); if (h <= 0.) discard; h = sqrt(h);
          vec3 p0 = oc + rd * (-b - h), p1 = oc + rd * (-b + h), m = oc - rd * b; vec2 q = vec2(dot(m, vR), dot(m, vU)); float px = fwidth(q.x) + 1e-4, ndv = max(0., -dot(p0, rd)); vec4 o = vec4(0.);
          if (vFx.w > 1.5) {   // ball of lightning: bright panels, brighter seams, white heart
            float a = uTime * 2.2 + vFx.z, c = cos(a), s = sin(a); vec3 n = vec3(dot(p0, vR), dot(p0, vU), ndv); n.xz = mat2(c, s, -s, c) * n.xz; n.yz = mat2(c, -s, s, c) * n.yz; n = abs(n); float d[7];
            d[0] = dot(n, vec3(0., .5257, .8507)); d[1] = dot(n, vec3(.5257, .8507, 0.)); d[2] = dot(n, vec3(.8507, 0., .5257)); d[3] = dot(n, vec3(.5774)); d[4] = dot(n, vec3(0., .9342, .3568)); d[5] = dot(n, vec3(.3568, 0., .9342)); d[6] = dot(n, vec3(.9342, .3568, 0.));
            float x = 0., y = 0.; for (int i = 0; i < 7; i++) { if (d[i] > x) { y = x; x = d[i]; } else if (d[i] > y) y = d[i]; } float seam = 1. - smoothstep(.014, .045 + px * 1.5, x - y), pulse = .5 + .5 * sin(uTime * 23. + vFx.z);
            vec3 col = mix(vec3(.93, .36, .04), vec3(1., .74, .16), smoothstep(.15, .85, ndv)); col = mix(col, vec3(1., .97, .74), max(seam * .95, pow(ndv, 5.) * (.55 + .3 * pulse))); col = mix(col, vec3(1., .86, .42), pow(1. - ndv, 3.) * .8);
            gl_FragColor = vec4(col, 1.) * aa * vFx.x; return;
          }
          bool cut = vCut.w > .5; float d0 = cut ? dot(p0, vCut.xyz) : 1., d1 = cut ? dot(p1, vCut.xyz) : 1., heat = cut ? vCut.w - 1. : 0.; float k0 = smoothstep(-px, px, d0), k1 = smoothstep(-px, px, d1);
          vec3 rim = mix(vec3(.74, .68, 1.), vec3(.62, .95, 1.), heat), deep = vec3(.15, .09, .38);
          // the far wall, seen from inside
          float f1 = pow(1. - abs(dot(p1, rd)), 2.); over(o, mix(deep, rim, f1 * .7), (.42 + .3 * f1) * (cut ? .55 : 1.) * k1);
          // the lightning that lives in it: five arms from the heart to the glass
          if (vFx.x > .01) {
            float r = length(q), z = floor(uTime * (11. + 8. * vFx.y)) + vFx.z * 7., g = 0., tip = 0.;
            for (int i = 0; i < 5; i++) {
              float s = float(i) + vFx.z, an = float(i) * 1.2566 + vFx.z + uTime * (.55 + .5 * h1(s)) * (h1(s + 3.) > .5 ? 1. : -1.) + (h1(s + z * .37) - .5) * .7, e = .55 + .42 * h1(s * 1.7 + floor(z * .5)); vec2 d = vec2(cos(an), sin(an));
              float al = dot(q, d), pr = dot(q, vec2(-d.y, d.x)), u = clamp(al / e, 0., 1.), bend = ((n1(al * 7. + s * 9. + z * 3.1) - .5) * .46 + (n1(al * 17. - s * 5. + z * 1.7) - .5) * .20) * sin(3.1416 * min(1., u * .92 + .04)), on = smoothstep(-.03, .04, al) * smoothstep(e + .05, e - .05, al), w = max(.024, px * .9);
              g += on * w * (1. + .5 * vFx.y) / (abs(pr - bend) + w * .55) * (1. - .35 * u); tip += exp(-dot(q - d * e, q - d * e) * 70.) * .8;
            }
            float heart = exp(-r * r * 26.) * (1. + .3 * vFx.y), l = min(1.6, g * .62) + heart + tip; vec3 bolt = mix(vec3(.48, .28, 1.), vec3(.95, .92, 1.), smoothstep(.45, 1., l));
            add(o, vec3(.36, .20, .95), .22 * vFx.x * exp(-r * r * 2.2)); over(o, bolt, smoothstep(.08, .8, l) * vFx.x);
          }
          // the near wall: a pale rim, a window in it, a small moon below
          float f0 = pow(1. - ndv, 2.4); over(o, rim, (.05 + .80 * f0) * k0); vec2 w = vec2(q.x * .94 + q.y * .34, q.y * .94 - q.x * .34); float s = px * 1.5 + .02;
          float pane = smoothstep(-.60 - s, -.60 + s, w.x) * smoothstep(-.22 + s, -.22 - s, w.x) * smoothstep(.30 - s, .30 + s, w.y + w.x * w.x * .5) * smoothstep(.74 + s, .74 - s, w.y + w.x * w.x * .5); pane *= 1. - .75 * smoothstep(.03 + s, .03, abs(w.x + .41)) * step(px, .05);
          float moon = smoothstep(.80 - s, .80 + s, r2(q)) * smoothstep(.90 + s, .90 - s, r2(q)) * smoothstep(.55, .9, dot(normalize(q + 1e-4), vec2(.72, -.69)));
          over(o, vec3(1.), (pane * .72 + moon * .5) * k0);
          if (cut) { float e = max(1. - smoothstep(.02, .10, abs(d0)), 1. - smoothstep(.02, .08, abs(d1))); e = max(e * k0, (1. - smoothstep(.02, .08, abs(d1))) * k1); over(o, mix(vec3(.56, .957, 1.), vec3(1.), .5), e * (.35 + .65 * heat)); over(o, vec3(.80, .97, 1.), .28 * heat * max(k0, k1)); }
          else over(o, vec3(.80, .97, 1.), clamp(vFx.y - 1., 0., 1.) * .55);
          gl_FragColor = o * aa;
        }`.replace('void over(', 'float r2(vec2 q) { return length(q); }\nvoid over('),
    }), max);
    const m = this.mesh; m.frustumCulled = false; m.renderOrder = order; m.count = 0; m.visible = false;
  }
  begin(time: number) { this.n = 0; this.time.value = time % 600; }
  /** `normal` in the world, heat of the cut edge. */
  put(kind: Orb, p: P3, r: number, power: number, wild = 0, seed = 0, normal: P3 | null = null, heat = 0) { if (this.n >= this.max) return; const i = this.n++; this.at.setXYZW(i, p.x, p.y, p.z, r); this.fx.setXYZW(i, power, wild, seed, kind); if (normal) this.cut.setXYZW(i, normal.x, normal.y, normal.z, 1 + heat); else this.cut.setXYZW(i, 0, 0, 0, 0); }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const a of [this.at, this.cut, this.fx]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}

// ───────────────────────── two cables in one mesh
const RINGS = 46, SIDES = 8, D = V(), E = V(), F = V();
export class Cables {
  readonly mesh: Mesh; readonly mid = [new Float32Array(RINGS * 3), new Float32Array(RINGS * 3)] as const; readonly count = RINGS; private n = 0; private readonly fx: BufferAttribute;
  constructor(m: Material) {
    const all = RINGS * SIDES * 2, g = new BufferGeometry(), index: number[] = [], tint = new Float32Array(all * 3), kind = new Float32Array(all).fill(8);
    for (let c = 0; c < 2; c++) for (let i = 0; i < RINGS; i++) for (let k = 0; k < SIDES; k++) { const at = (c * RINGS + i) * SIDES; tint.set([i / (RINGS - 1) * 11, Math.min(k, SIDES - k) / SIDES * 0.9, 0], (at + k) * 3); if (i < RINGS - 1) { const x = at + k, y = at + (k + 1) % SIDES; index.push(x, y, x + SIDES, y, y + SIDES, x + SIDES); } }
    const dyn = (n: number) => new BufferAttribute(new Float32Array(all * n), n).setUsage(DynamicDrawUsage); g.setAttribute('position', dyn(3)); g.setAttribute('normal', dyn(3)); g.setAttribute('color', new BufferAttribute(new Float32Array(all * 3).fill(1), 3)); g.setAttribute('aKind', new BufferAttribute(kind, 1)); g.setAttribute('aCut', new BufferAttribute(new Float32Array(all * 4), 4)); g.setAttribute('aFx', this.fx = dyn(4) as BufferAttribute); g.setAttribute('aTint', new BufferAttribute(tint, 3)); g.setIndex(index);
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.receiveShadow = true;
  }
  begin() { this.n = 0; }
  /** Its middle line has been written into mid[nth]; r = radius, gold 0..1 = danger. */
  put(r: number, gold: number, flash: number) {
    const c = this.n++, m = this.mid[c], g = this.mesh.geometry, p = g.getAttribute('position') as BufferAttribute, n = g.getAttribute('normal') as BufferAttribute;
    for (let i = 0; i < RINGS; i++) {
      const x = Math.max(0, i - 1) * 3, y = Math.min(RINGS - 1, i + 1) * 3; D.set(m[y] - m[x], m[y + 1] - m[x + 1], m[y + 2] - m[x + 2]).normalize(); E.set(-D.z, 0, D.x).normalize(); F.crossVectors(E, D);
      for (let q = 0; q < SIDES; q++) { const a = q / SIDES * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), nx = E.x * cs + F.x * sn, ny = E.y * cs + F.y * sn, nz = E.z * cs + F.z * sn, j = (c * RINGS + i) * SIDES + q; n.setXYZ(j, nx, ny, nz); p.setXYZ(j, m[i * 3] + nx * r, m[i * 3 + 1] + ny * r, m[i * 3 + 2] + nz * r); this.fx.setXYZW(j, 0, flash, gold, 0); }
    }
    p.needsUpdate = n.needsUpdate = this.fx.needsUpdate = true;
  }
  end() { this.mesh.visible = this.n > 0; this.mesh.geometry.setDrawRange(0, this.n * (RINGS - 1) * SIDES * 6); }
}

// ───────────────────────── splinters: glass, stone, wood
interface Chip { p: P3; v: P3; axis: P3; turn: number; spin: number; age: number; life: number; size: number; tall: number; color: Tone; shine: number }
export class Chips {
  readonly many: Many; private readonly list: Chip[] = []; private next = 0;
  constructor(g: BufferGeometry, m: Material, private readonly count: number) { this.many = new Many(g, m, count); for (let i = 0; i < count; i++) this.list.push({ p: V(), v: V(), axis: V(0, 1, 0), turn: 0, spin: 0, age: 0, life: 0, size: 0, tall: 0, color: WHITE, shine: 0 }); }
  burst(p: P3, n: number, color: Tone, speed: number, up: number, on: number, size: number, life: number, shine: number, spread = 0.3) {
    for (let i = 0; i < n; i++) {
      const c = this.list[this.next]; this.next = (this.next + 1) % this.count; W.set(Math.random() * 2 - 1, Math.random() * 1.6 - 0.6, Math.random() * 2 - 1).normalize(); c.p.copy(p).addScaledVector(W, spread); c.v.copy(W).multiplyScalar(speed * (0.4 + Math.random() * 0.8)); c.v.y += up; c.v.z += on;
      c.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); c.turn = Math.random() * 6; c.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 12); c.age = 0; c.life = life * (0.7 + Math.random() * 0.6); c.size = size * (0.5 + Math.random() * 0.8); c.tall = c.size * (1.2 + Math.random() * 1.3); c.color = color; c.shine = shine;
    }
  }
  draw(q: Quaternion, dt: number) {
    for (const c of this.list) {
      if (c.life <= 0) continue; c.age += dt; if (c.age >= c.life) { c.life = 0; continue; }
      c.v.y -= 13 * dt; c.p.addScaledVector(c.v, dt); c.turn += c.spin * dt; if (c.p.y < 0.06 && c.v.y < 0) { c.p.y = 0.06; c.v.y *= -0.38; c.v.x *= 0.6; c.v.z *= 0.6; c.spin *= 0.55; }
      const k = clamp((c.life - c.age) / 0.25), i = this.many.put(c.p, q.setFromAxisAngle(c.axis, c.turn), c.size * k, c.tall * k); this.many.color(i, c.color);
      // glass catches the light now and then
      if (c.shine) { const g = Math.abs(Math.cos(c.turn * 1.3)) ** 6; this.many.light(i, 0, c.shine * mix(0.25, 1, g) * (1 - 0.6 * c.age / c.life)); }
    }
  }
  clear() { for (const c of this.list) c.life = 0; }
}

export async function loadBodies() {
  const model = await loadModel('drum/things'), body = makeBody(), g = (n: string) => melt(model, n), many = (n: string, max: number, shadow = false) => new Many(g(n), body.material, max, shadow);
  return { body, globe: many('globe', 20), post: many('post', 6), pole: many('pole', 3), plug: many('plug', 3), mill: many('mill', 3), wing: many('wing', 3, true), ring: many('ring', 6), chips: new Chips(g('chip'), body.material, 150), cables: new Cables(body.material) };
}
export type Bodies = Awaited<ReturnType<typeof loadBodies>>;
export { Vector3 };
