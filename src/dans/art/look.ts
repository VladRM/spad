/** What everything on the bridge shares: where things stand, the hour of the day, the silence of STAI; the light of the lanterns on the stone; the seam of light round the figures; a mason who cuts chamfered stones. */
import { BufferAttribute, BufferGeometry, Color, MeshStandardMaterial, Vector3, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import { srgb } from '../../comun/load.ts';

/** The hero stands at z = from - pos * way, the beetle `gap` before him. The bridge runs from `near` (his edge) to `far` (the gate). Lantern posts every `step` at x = +-side. */
export const PLACE = { from: 11.6, way: 25, gap: 7.1, near: 12.4, far: -20.5, step: 4.4, side: 5.35, wide: 4.75, low: -2.7 } as const;
export const zOf = (pos: number) => PLACE.from - PLACE.way * pos;
/** Written by the stage for every picture. night 0 sunset .. 1 night; hush 0..1: STAI; glow: how bright the lanterns burn; mid: z between the two, where blue lanterns become golden; pulse: 1 on the beat, sinks. */
export const air = { time: { value: 0 }, night: { value: 0 }, hush: { value: 0 }, glow: { value: 0.6 }, mid: { value: 0 }, pulse: { value: 0 }, rim: { value: new Color('#FFB070') }, rimTo: { value: new Vector3(0.5, 0.4, -0.75).normalize() } };
export const BLUE = srgb('#8FF4FF'), GOLD = srgb('#FFC02C'), WARM = srgb('#FFB04A');
export const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
/** Colour of a lantern at this z: the player's side of the bridge burns blue, the beetle's golden. */
export const LANTERN = `uniform float uMid, uGlow, uHush, uPulse; vec3 lanternHue(float z) { return mix(vec3(1., .52, .14), vec3(.22, .78, 1.), smoothstep(-.8, .8, z - uMid)); }`;
export const lanternU = { uMid: air.mid, uGlow: air.glow, uHush: air.hush, uPulse: air.pulse };

/** Stone: grain, stains and moss from the place in the world; the lanterns throw their pools on it. */
export function stone(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }); m.name = 'stone';
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, lanternU);
    s.vertexShader = 'varying vec3 vAt, vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz; vUp = normal;');
    s.fragmentShader = `varying vec3 vAt, vUp; ${LANTERN}
      float h1(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 91.7); }
      float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 sp = abs(vUp.y) > .6 ? vAt.xz : abs(vUp.x) > .6 ? vAt.zy : vAt.xy; float grain = ns(sp * 9.) * .5 + ns(sp * 27.) * .5, stain = ns(sp * .8 + 7.);
        diffuseColor.rgb *= .62 + .20 * grain + .20 * stain;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.40, .9, grain);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float cell = (floor(vAt.z / ${PLACE.step.toFixed(2)}) + .5) * ${PLACE.step.toFixed(2)}, on = uGlow * (1. - uHush) * (1. + .22 * uPulse), sum = 0.; vec3 pool = vec3(0.);
          for (int k = -1; k < 2; k++) { float z = cell + float(k) * ${PLACE.step.toFixed(2)}; vec3 hue = lanternHue(z); for (int e = -1; e < 2; e += 2) { vec3 to = vec3(float(e) * ${(PLACE.side - 0.25).toFixed(2)}, 1.9, z) - vAt; float d = dot(to, to), l = max(0., dot(normalize(to), normalize(vUp))); pool += hue * (.25 + .9 * l) / (1. + d * .55 + d * d * .05); } }
          totalEmissiveRadiance += diffuseColor.rgb * pool * on * 3.4 * (.7 + .5 * grain); }`);
  };
  return m;
}

/** The seam of low light round a figure, with the hour of the day. Gives back a material of its own. */
export function rimmed<M extends Material>(base: M, more = 1): M {
  const m = base.clone() as M, before = base.onBeforeCompile, key = base.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uRim = air.rim; s.uniforms.uRimTo = air.rimTo; s.fragmentShader = 'uniform vec3 uRim, uRimTo;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 E = normalize(vViewPosition), T = normalize((viewMatrix * vec4(uRimTo, 0.)).xyz); float e = 1. - saturate(dot(normal, E)); outgoingLight = mix(outgoingLight, uRim, ${(0.85 * more).toFixed(2)} * smoothstep(.45, .8, e) * smoothstep(-.35, .3, dot(normal, T))); }\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `${key}|dans-rim${more}`; return m;
}

/** Cuts stones and lays them into one geometry. All flat faces. */
export class Mason {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly c: number[] = [];
  private readonly a = new Vector3(); private readonly b = new Vector3(); private readonly q = new Vector3(); private turnY = 0; private ox = 0; private oy = 0; private oz = 0;
  /** From here on everything is turned about y and moved. */
  at(x = 0, y = 0, z = 0, turn = 0) { this.ox = x; this.oy = y; this.oz = z; this.turnY = turn; return this; }
  face(col: Color, ...v: Vector3[]) {
    this.a.copy(v[1]).sub(v[0]); this.b.copy(v[v.length - 1]).sub(v[0]); this.q.crossVectors(this.a, this.b); if (this.q.lengthSq() < 1e-12) { this.a.copy(v[2]).sub(v[1]); this.q.crossVectors(this.a, this.b); } this.q.normalize(); const co = Math.cos(this.turnY), si = Math.sin(this.turnY), t = (x: Vector3, to: number[], move: boolean) => to.push(x.x * co + x.z * si + (move ? this.ox : 0), x.y + (move ? this.oy : 0), -x.x * si + x.z * co + (move ? this.oz : 0));
    for (let i = 1; i + 1 < v.length; i++) for (const x of [v[0], v[i], v[i + 1]]) { t(x, this.p, true); t(this.q, this.n, false); this.c.push(col.r, col.g, col.b); }
  }
  /** A block with chamfered edges; `top` < 1 narrows it upwards. */
  block(x: number, y: number, z: number, sx: number, sy: number, sz: number, bevel: number, col: Color, top = 1, topZ = top) {
    const e = Math.min(bevel, sx * 0.45, sy * 0.45, sz * 0.45), X = sx / 2, Y = sy / 2, Z = sz / 2, light = _l.copy(col).multiplyScalar(1.16);
    const P = (ax: number, ay: number, az: number, kx: number, ky: number, kz: number) => { const h = (ay * (Y - ky * e) + Y) / sy, w = 1 + (top - 1) * h, d = 1 + (topZ - 1) * h; return new Vector3(x + ax * (X - kx * e) * w, y + ay * (Y - ky * e), z + az * (Z - kz * e) * d); };
    for (const s of [1, -1]) { // six faces
      const o = (l: Vector3[]) => (s > 0 ? l : l.reverse());
      this.face(col, ...o([P(-1, s, 1, 1, 0, 1), P(1, s, 1, 1, 0, 1), P(1, s, -1, 1, 0, 1), P(-1, s, -1, 1, 0, 1)])); this.face(col, ...o([P(s, -1, 1, 0, 1, 1), P(s, -1, -1, 0, 1, 1), P(s, 1, -1, 0, 1, 1), P(s, 1, 1, 0, 1, 1)])); this.face(col, ...o([P(-1, -1, s, 1, 1, 0), P(1, -1, s, 1, 1, 0), P(1, 1, s, 1, 1, 0), P(-1, 1, s, 1, 1, 0)]));
    }
    if (e < 1e-3) return;
    for (const a of [1, -1]) for (const b of [1, -1]) { const o = (l: Vector3[]) => (a * b > 0 ? l : l.reverse());
      this.face(light, ...o([P(-1, a, b, 1, 1, 0), P(1, a, b, 1, 1, 0), P(1, a, b, 1, 0, 1), P(-1, a, b, 1, 0, 1)])); this.face(light, ...o([P(a, b, 1, 1, 0, 1), P(a, b, 1, 0, 1, 1), P(a, b, -1, 0, 1, 1), P(a, b, -1, 1, 0, 1)])); this.face(light, ...o([P(a, -1, b, 0, 1, 1), P(a, 1, b, 0, 1, 1), P(a, 1, b, 1, 1, 0), P(a, -1, b, 1, 1, 0)].reverse()));
      for (const c of [1, -1]) { const t = [P(a, b, c, 1, 0, 1), P(a, b, c, 0, 1, 1), P(a, b, c, 1, 1, 0)]; this.face(light, ...(a * b * c > 0 ? t.reverse() : t)); } }
  }
  /** A round bar from a to b. */
  bar(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, col: Color, sides = 6, r2 = r) {
    const d = new Vector3(bx - ax, by - ay, bz - az).normalize(), u = new Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), w = d.clone().cross(u), ring = (x: number, y: number, z: number, q: number) => Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2; return new Vector3(x, y, z).addScaledVector(u, Math.cos(a) * q).addScaledVector(w, Math.sin(a) * q); });
    const A = ring(ax, ay, az, r), B = ring(bx, by, bz, r2); for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.face(col, A[i], A[j], B[j], B[i]); } this.face(col, ...B); this.face(col, ...A.slice().reverse());
  }
  build() { const g = new BufferGeometry(); for (const [k, v] of [['position', this.p], ['normal', this.n], ['color', this.c]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(v), 3)); return g; }
}
const _l = new Color();
