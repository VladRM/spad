/**
 * What the recruits are painted with: one shader for the whole skinned body (what a face is made of comes with the vertex), and the painted face of the two who have no flame:
 * big shining eyes and a mouth on a dark pane, drawn by a shader from a handful of numbers that hang on springs.
 */
import { BufferGeometry, Color, Mesh, MeshStandardMaterial, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { material, srgb } from '../../joc/art/load.ts';

/** Kinds of surface, in the order of the attribute `aKind`. */
export const KINDS = ['paint', 'joint', 'metal', 'glow', 'hot', 'cloth', 'pane', 'gloss'] as const;
export const GOLD: Color = srgb('#FFC02C'), WHITE = srgb('#FFFFFF');

/** They stand in the night behind the hero: a lift of their own colours and a pale edge all round keep them apart from it. */
export function makeBody() {
  const shared = material('paint') as MeshStandardMaterial, m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.46 });
  const uniforms = { uFlash: { value: 0 }, uHot: { value: 0 }, uGold: { value: GOLD }, uCalm: { value: srgb('#D08A34') }, uGlow: { value: srgb('#FFE3F4') }, uLift: { value: 0.09 }, uRim: { value: 1 }, /** a lamp of his own: place in view space, colour, brightness */ uLamp: { value: new Vector3(0, 0, -50) }, uLampC: { value: srgb('#FF9A2E') }, uLampP: { value: 0 } };
  m.name = 'drum-recruit';
  m.onBeforeCompile = (s, gl) => {
    shared.onBeforeCompile.call(m, s, gl); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; varying float vKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKind; uniform float uFlash, uHot, uLampP, uLift, uRim; uniform vec3 uGold, uLamp, uLampC, uCalm, uGlow;\n#define IS(k) (step(k - .5, vKind) * step(vKind, k + .5))')
      .replace('#include <color_fragment>', `vec3 plain = vColor.rgb;
#include <color_fragment>
float glow = IS(3.), hot = IS(4.), pane = IS(6.); diffuseColor.rgb = mix(diffuseColor.rgb, plain, IS(5.)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uCalm, uGold, uHot), hot); diffuseColor.rgb *= 1. - .6 * glow;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .9, IS(5.)); roughnessFactor = mix(roughnessFactor, .36, IS(2.) + hot * .8); roughnessFactor = mix(roughnessFactor, .1, IS(7.));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .38 * IS(2.) + .08 * IS(1.) + .2 * hot * (1. - uHot);')
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
// what shines keeps its exact colour
float facet = .82 + .34 * clamp(normal.y * .5 + normal.z * .5, 0., 1.);
gl_FragColor.rgb = mix(gl_FragColor.rgb, plain * uGlow * facet, glow); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uGold * vec3(1., .80, .32), uGold + vec3(.14, .18, .14), clamp(normal.z, 0., 1.)) * facet, hot * uHot);
// the inside of the lantern: smoked amber, bright round the flame
if (pane > .5) { float lining = step(plain.r, .1), d = length((vObj - vec3(0., .25, 0.)) * vec3(1.4, 1.2, 1.4)); float g = mix(exp(-d * d * 5.) * smoothstep(.62, .2, vObj.y), .36, lining) * uLampP; gl_FragColor.rgb = mix(vec3(.060, .022, .014), uLampC * vec3(.95, .66, .40), clamp(g * 1.2, 0., 1.)); }
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .98, .93), uFlash);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.6);
      totalEmissiveRadiance += (diffuseColor.rgb * uLift + vec3(.66, .70, .95) * edge * .46 * uRim * (.45 + .55 * clamp(normal.y + .4, 0., 1.))) * (1. - glow);
      vec3 toLamp = uLamp + vViewPosition; float far = length(toLamp), lam = max(0., dot(normal, toLamp / far) * .8 + .2);
      totalEmissiveRadiance += (diffuseColor.rgb * .9 + .035) * uLampC * lam * uLampP * 2.6 / (1. + far * far * 9.);`);
  };
  m.customProgramCacheKey = () => 'drum-recruit'; return { material: m, uniforms };
}
export type BodyLook = ReturnType<typeof makeBody>['uniforms'];

// ───────────────────────── the painted face
/** Eye: width, height, how far the upper lid stays from the middle (1.3 wide open, -1 shut), its slant (+ cross, - sorry), lower lid; laughing arcs, spirals, crosses; pupil. Mouth: width, up, down, smile, teeth, tongue. Red cheeks. */
const PARTS = ['w', 'h', 'lid', 'tilt', 'low', 'arc', 'spin', 'off', 'pupil', 'mw', 'up', 'down', 'smile', 'teeth', 'tongue', 'blush'] as const;
type Part = (typeof PARTS)[number]; const N = PARTS.length, AT = Object.fromEntries(PARTS.map((p, i) => [p, i])) as Record<Part, number>;
export type Look = 'eager' | 'happy' | 'cross' | 'shock' | 'scared' | 'dizzy' | 'tired' | 'sorry' | 'out';
const EAGER: Record<Part, number> = { w: 0.92, h: 1, lid: 1.3, tilt: 0, low: 0, arc: 0, spin: 0, off: 0, pupil: 1, mw: 0.9, up: 0.1, down: 0.55, smile: 0.9, teeth: 0.6, tongue: 0, blush: 0.4 };
const FACES: Record<Look, Partial<Record<Part, number>>> = {
  eager: {}, happy: { arc: 1, mw: 1.15, down: 0.9, tongue: 1, teeth: 0.35, blush: 1 },
  cross: { h: 0.95, lid: 0.5, tilt: 0.62, low: 0.18, pupil: 0.82, mw: 0.95, up: 0.3, down: 0.3, smile: -0.25, teeth: 1, blush: 0 },
  shock: { w: 1.08, h: 1.2, pupil: 0.5, mw: 0.5, up: 0.75, down: 0.75, smile: 0, teeth: 0, tongue: 0.4, blush: 0 }, scared: { w: 1.05, h: 1.12, pupil: 0.55, tilt: -0.3, lid: 1.05, mw: 1, up: 0.28, down: 0.28, smile: -0.7, teeth: 1, blush: 0 },
  dizzy: { w: 1.05, h: 1.08, spin: 1, mw: 0.6, up: 0.1, down: 0.5, smile: -0.4, teeth: 0, tongue: 1, blush: 0.5 }, tired: { h: 0.95, lid: 0.12, tilt: -0.28, low: 0.1, mw: 0.6, up: 0.3, down: 0.5, smile: -0.4, teeth: 0, tongue: 1, blush: 0.7 },
  sorry: { h: 1.05, lid: 0.72, tilt: -0.62, pupil: 1.1, mw: 0.62, up: 0.12, down: 0.12, smile: -0.9, teeth: 0, blush: 1 }, out: { off: 1, mw: 0.55, up: 0.1, down: 0.5, smile: -0.3, teeth: 0, tongue: 1, blush: 0 },
};
const TO = Object.fromEntries(Object.entries(FACES).map(([k, f]) => [k, Float32Array.from(PARTS, (p) => f[p] ?? EAGER[p])])) as Record<Look, Float32Array>;

/** `one`: a single enormous eye, as the great Beetle has. size: half width and height of an eye, units; eyes apart, their height and that of the mouth above the middle `at` of the pane; radius of the head there. */
export interface FaceShape { one: boolean; size: readonly [number, number]; apart: number; eyeY: number; mouthY: number; mouth: number; at: Vector3; r: number }
export class Face {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; mood: Look = 'eager'; lookX = 0; lookY = 0; talk = 0; flash = 0; danger = 0;
  private readonly x = new Float32Array(N); private readonly v = new Float32Array(N); private readonly shown = new Float32Array(N); private last: Look = 'eager'; private blink = 1; private next = 1.4; private wx = 0; private wy = 0; private hot = 0;
  private readonly look = new Vector2(); private readonly calm: Color; private readonly color = new Color();
  constructor(geo: BufferGeometry, o: FaceShape, calm = '#FFF0DC', iris = '#3A2350') {
    this.calm = srgb(calm); this.x.set(TO.eager);
    this.mesh = new Mesh(geo, new ShaderMaterial({
      toneMapped: false, uniforms: { uF: { value: this.shown }, uLook: { value: this.look }, uColor: { value: this.color }, uIris: { value: srgb(iris) }, uFlash: { value: 0 }, uT: { value: 0 }, uSize: { value: new Vector4(...o.size, o.apart, o.eyeY) }, uMouth: { value: new Vector2(o.mouth, o.mouthY) }, uAt: { value: new Vector4(o.at.x, o.at.y, o.at.z, o.r) }, uOne: { value: o.one ? 1 : 0 } },
      vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: /* glsl */ `
        varying vec3 vP, vN, vV; uniform float uF[${N}], uFlash, uT, uOne; uniform vec2 uLook, uMouth; uniform vec4 uSize, uAt; uniform vec3 uColor, uIris;
        ${PARTS.map((p, i) => `#define ${p.toUpperCase()}_ uF[${i}]`).join('\n')}
        float px; float cov(float d) { return clamp(.5 - d / px, 0., 1.); }
        float oval(vec2 p, vec2 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-3); }
        void main() {
          vec2 p = vec2(atan(vP.x - uAt.x, vP.z - uAt.z) * uAt.w, vP.y - uAt.y); px = max(length(vec2(dFdx(p.y), dFdy(p.y))), 1e-4) * 1.25;
          vec3 dark = vec3(.028, .016, .060), c = dark, own = vec3(0.); vec2 S = uSize.xy * vec2(W_, H_);
          for (float s = -1.; s < 2.; s += 2.) {
            if (uOne > .5 && s > 0.) break; float o = uOne > .5 ? 0. : s; vec2 e = p - vec2(o * uSize.z, uSize.w); float inner = uOne > .5 ? .5 * S.x - abs(e.x) : -s * e.x;
            float d = oval(e, S), cut = (e.y - S.y * LID_ + TILT_ * inner) / sqrt(1. + TILT_ * TILT_); float shape = max(max(d, cut), -e.y - S.y * (1. - LOW_) + e.x * e.x * 1.6);
            float open = (1. - step(.5, ARC_)) * (1. - step(.5, OFF_)), a = cov(shape) * open;
            c += uColor * .15 * exp(-max(d, 0.) * 16.) * (1. - OFF_);
            vec3 eye = uColor * (1. - .16 * smoothstep(-.03, 0., shape)); vec2 i = e - uLook * S * vec2(.42, .36); float R = S.y * .50 * PUPIL_;
            eye = mix(eye, uIris, cov(length(i) - R)); eye = mix(eye, vec3(.035, .015, .05), cov(length(i) - R * .60)); eye = mix(eye, vec3(1.), cov(length(i - vec2(-.36, .38) * R) - R * .30)); eye = mix(eye, uColor, .85 * cov(length(i - vec2(.34, -.36) * R) - R * .15));
            if (SPIN_ > .02) { float q = atan(e.y, e.x * (s > 0. ? 1. : -1.)), l = length(e / S), w = fract(l * 2.3 - q / 6.2831853 + uT * 1.4); eye = mix(eye, mix(uColor, uIris * .5, smoothstep(.0, .14, w) * smoothstep(.62, .48, w) * smoothstep(.05, .14, l)), clamp(SPIN_, 0., 1.)); }
            c = mix(c, eye, a);
            // laughing: a thick bow; knocked out: a cross
            float q = e.x / S.x, y = e.y - S.y * .5 * (.6 - q * q * 1.25), sl = 1.25 * S.y * q / S.x, bow = length(vec2(max(abs(e.x) - S.x * .86, 0.), y / sqrt(1. + sl * sl))) - S.y * .20 * (1. - .4 * q * q); c = mix(c, uColor, cov(bow) * step(.5, ARC_) * (1. - step(.5, OFF_)));
            vec2 k = abs(e); float x = max(abs(k.x - k.y) * .7071 - S.y * .15, max(k.x, k.y) - S.y * .72); c = mix(c, uColor * .92, cov(x) * step(.5, OFF_));
            c = mix(c, vec3(1., .33, .42), .55 * BLUSH_ * smoothstep(.055, .012, length((p - vec2(s * (uSize.z * (1. - uOne) + uSize.x * mix(.95, 1.02, uOne)), uMouth.y + .038)) * vec2(1., 1.5)))); if (uOne > .5) c = mix(c, vec3(1., .33, .42), .55 * BLUSH_ * smoothstep(.055, .012, length((p - vec2(-s * uSize.x * 1.02, uMouth.y + .038)) * vec2(1., 1.5))));
          }
          float mw = uMouth.x * MW_, up = max(uMouth.x * UP_ * .5, .003), down = max(uMouth.x * DOWN_ * .5, .003), th = uMouth.x * .13; vec2 m = p - vec2(0., uMouth.y); float q = m.x / mw, y = m.y - SMILE_ * (min(q * q, 1.2) - .4) * uMouth.x * .42;
          vec2 r = vec2(mw, y > 0. ? up : down); float in_ = oval(vec2(m.x, y), r), line = oval(vec2(m.x, y), r + th); c = mix(c, uColor, cov(line)); vec3 hole = vec3(.30, .035, .09); hole = mix(hole, vec3(1., .42, .48), cov(oval(vec2(m.x, y + down * .95), vec2(mw * .62, down * .75))) * TONGUE_);
          float tooth = up * sqrt(max(0., 1. - q * q)) - (up + down) * TEETH_ * .92 - y, gap = min(abs(fract(m.x / (uMouth.x * .46) + .5) - .5) * uMouth.x * .46, 1.) - uMouth.x * .022; vec3 white = mix(vec3(.45, .30, .42), vec3(1., .985, .95), 1. - cov(gap)); hole = mix(hole, white, cov(tooth) * smoothstep(.05, .2, TEETH_)); c = mix(c, hole, cov(in_));
          float g = p.y * .9 + p.x * .55; c += vec3(.50, .46, .80) * .13 * smoothstep(.02, .03, g - .10) * smoothstep(.20, .19, g); float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.); c += vec3(.40, .36, .75) * rim * .6;
          gl_FragColor = vec4(mix(c, vec3(1.), uFlash), 1.);
          #include <colorspace_fragment>
        }`,
    })); this.mesh.name = 'recruit_face'; this.mesh.frustumCulled = false; this.color.copy(this.calm);
  }
  reset() { this.x.set(TO.eager); this.v.fill(0); this.mood = this.last = 'eager'; this.flash = this.hot = this.lookX = this.lookY = this.talk = 0; }
  update(dt: number) {
    dt = Math.min(Math.max(dt, 0), 0.1); const to = TO[this.mood], u = this.mesh.material.uniforms; u.uT.value += dt;
    if (this.mood !== this.last) { if (this.mood === 'shock' || this.mood === 'scared') { this.v[AT.h] += 7; this.v[AT.w] += 4; } this.last = this.mood; this.blink = Math.max(this.blink, 0.5); }
    for (let n = Math.ceil(dt / 0.009), h = dt / Math.max(1, n); n-- > 0;) for (let i = 0; i < N; i++) { this.v[i] += ((to[i] - this.x[i]) * 900 - 34 * this.v[i]) * h; this.x[i] += this.v[i] * h; }
    if ((this.next -= dt) < 0) { this.blink = 0; this.next = 1.2 + Math.random() * 2.6; } this.blink = Math.min(1, this.blink + dt / 0.15); const f = this.shown; f.set(this.x);
    if (this.mood !== 'shock' && this.mood !== 'dizzy') f[AT.lid] = f[AT.lid] * Math.abs(this.blink * 2 - 1) - (1 - Math.abs(this.blink * 2 - 1)); f[AT.down] += this.talk * 0.5; f[AT.up] += this.talk * 0.12;
    const k = 1 - Math.exp(-dt * 20); this.wx += (this.lookX - this.wx) * k; this.wy += (this.lookY - this.wy) * k; this.look.set(this.wx, this.wy); this.hot += (this.danger - this.hot) * (1 - Math.exp(-dt * 22)); this.color.copy(this.calm).lerp(GOLD, this.hot * 0.85); u.uFlash.value = this.flash;
  }
}
