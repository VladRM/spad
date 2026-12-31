/**
 * The living flame that is the face of the Lantern (contract: Flame in ../look.ts). Two cards, no textures: the body with its face is
 * solid and writes depth (so cage, glass and dust sort correctly whatever they are), the second carries halo, sparks and smoke.
 * The card turns to the camera, but what is painted on it is a round body: every pixel finds its place on the skin and the face is drawn
 * there, tongues stand around the axis. Seen from aside the face comes a little towards the camera, as in a cartoon, and stays readable.
 * Colours are painted as the screen shows them, without tone mapping: neither exposure nor power can burn the features out.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Sphere, Vector2, Vector3, type IUniform } from 'three';
import { clamp, damp } from '../../act/view/fx/glsl.ts';
import type { Flame, Mood } from '../look.ts';

/** The numbers of a face, in the order of uF in the shader; lengths in units, at power 1. */
const PARTS = ['open', 'size', 'lid', 'lidTilt', 'low', 'arc', 'iris', 'spiral', 'browY', 'browTilt', 'browArch', 'brow', 'mouthW', 'up', 'down', 'smile', 'teeth', 'tongue', 'hang', 'mouthX', 'mouthY', 'eyeY', 'browOdd', 'eyeOdd', 'tall', 'wild', 'wide', 'high', 'life', 'wisp', 'droop', 'cheek'] as const;
type Part = (typeof PARTS)[number]; const N = PARTS.length, at = (p: Part) => PARTS.indexOf(p);
const PROUD: Record<Part, number> = { open: 1, size: 0.96, lid: 0.6, lidTilt: 0.36, low: 0.1, arc: 1, iris: 1, spiral: 0, browY: 0.277, browTilt: 0.38, browArch: 4, brow: 0.0125, mouthW: 0.09, up: 0.012, down: 0.062, smile: 0.7, teeth: 0.018, tongue: 1, hang: 0, mouthX: 0, mouthY: 0.103, eyeY: 0.206, browOdd: 0.006, eyeOdd: 0, tall: 1, wild: 1, wide: 1, high: 1, life: 1, wisp: 0, droop: 0, cheek: 0.6 };
const FACES: Record<Mood, Partial<Record<Part, number>>> = {
  proud: {},
  furious: { lid: 0.3, lidTilt: 0.72, low: 0.2, iris: 0.86, browY: 0.243, browTilt: 0.72, browArch: -2, brow: 0.0155, mouthW: 0.086, up: 0.05, down: 0.026, smile: -0.75, teeth: 0.02, mouthY: 0.078, eyeY: 0.192, browOdd: 0, tall: 1.25, wild: 1.6, wide: 1.04, cheek: 0 },
  shocked: { size: 1.24, lid: 1.4, lidTilt: 0, low: 0, iris: 0.62, browY: 0.306, browTilt: -0.35, browArch: 5, brow: 0.0105, mouthW: 0.046, up: 0.042, down: 0.032, smile: -0.35, teeth: 0.011, mouthY: 0.077, eyeY: 0.2, browOdd: 0, tall: 0.3, wild: 0.5, wide: 0.98, high: 1.04, wisp: 1, cheek: 0 },
  dizzy: { size: 1.12, lid: 1.4, lidTilt: 0, low: 0, spiral: 1, browY: 0.296, browTilt: -0.42, browArch: 3, brow: 0.0105, mouthW: 0.062, up: 0.012, down: 0.02, smile: -0.3, teeth: 0, hang: 1, mouthX: 0.01, mouthY: 0.09, browOdd: 0.012, eyeOdd: 0.09, tall: 0.85, wild: 1.5, droop: 0.4, cheek: 0.3 },
  laugh: { open: 0, arc: 1, browY: 0.276, browTilt: 0.05, browArch: 7, mouthW: 0.1, up: 0.012, down: 0.082, smile: 1, teeth: 0.022, mouthY: 0.129, eyeY: 0.208, browOdd: 0, tall: 1.05, wild: 1.2, high: 1.03, cheek: 1 },
  tired: { lid: 0.02, lidTilt: -0.22, low: 0.15, iris: 0.95, browY: 0.258, browTilt: -0.42, browArch: 2, brow: 0.011, mouthW: 0.05, up: 0.005, down: 0.007, smile: -0.5, teeth: 0, tongue: 0, mouthY: 0.092, eyeY: 0.18, tall: 0.5, wild: 0.6, high: 0.92, droop: 1, cheek: 0 },
  out: { open: 0, arc: -1, size: 0.86, eyeY: 0.085, browY: 0.2, mouthW: 0.03, up: 0.002, down: 0.002, smile: 0, teeth: 0, tongue: 0, mouthY: 0.05, tall: 0.1, wild: 0.4, wide: 0.7, high: 0.6, life: 0, cheek: 0 },
};
const TARGET = Object.fromEntries(Object.entries(FACES).map(([m, f]) => [m, Float32Array.from(PARTS, (p) => f[p] ?? PROUD[p])])) as Record<Mood, Float32Array>;

const VERTEX = `
uniform vec2 uBend, uTip; uniform vec3 uLook; uniform float uPush;
varying vec2 vP; flat varying float vYaw, vPitch, vFace; flat varying vec2 vBend;
void main() {
  // Turned to the camera around the axis of the lantern, and a little up or down.
  vec3 to = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - vec3(0., .22, 0.); float yaw = atan(to.x, to.z), rise = atan(to.y, length(to.xz)), tilt = clamp(rise * .7, -.45, .45);
  vec3 side = vec3(cos(yaw), 0., -sin(yaw)), front = vec3(sin(yaw), 0., cos(yaw)), up = vec3(0., cos(tilt), 0.) - front * sin(tilt);
  vP = position.xy; vYaw = yaw; vPitch = sin(rise); vBend = vec2(dot(side.xz, uBend), dot(side.xz, uTip));
  float a = abs(yaw); vFace = yaw * (.46 + .54 * smoothstep(1.05, 2.4, a)) - uLook.z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(0., .22, 0.) + side * position.x + up * (position.y - .22) + front * uPush, 1.);
}`;
const SHAPE = `
precision highp float;
uniform vec4 uF[8]; uniform float uT, uSize, uTall, uGold, uFlash; uniform vec3 uLook;
varying vec2 vP; flat varying float vYaw, vPitch, vFace; flat varying vec2 vBend;
#define EYE_OPEN uF[0].x
#define LIFE uF[7].x
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float oval(vec2 p, vec2 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-3); }
vec3 linear(vec3 c) { return mix(c / 12.92, pow((max(c, 0.) + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
/** One tongue around the axis: az, distance from it, foot, half width, height, phase. slim < 1 = the brighter strand inside. */
float lick(vec2 p, float az, float r, float y0, float w, float h, float ph, float slim) {
  float wild = uF[6].y, x0 = r * sin(az - vYaw); h *= uTall * (.86 + .14 * sin(uT * (3.1 + ph) + ph * 5.)) * slim; h = min(h, .625 / uSize - y0);
  float t = (p.y - y0) / h, k = clamp(t, 0., 1.), c = x0 * (1. - .3 * k) + (.036 * (.5 + .5 * wild) * sin(k * 5.2 - uT * (4. + wild) + ph * 2.) + .03 * sin(ph * 7.) * k) * smoothstep(0., .5, k) + vBend.y * k * k * .7;
  float lim = .165 / uSize; c = c / pow(1. + pow(abs(c) / lim, 4.), .25);
  w *= slim * pow(1. - k, .9) * (1. + 1.1 * k * (1. - k)); float d = (abs(p.x - c) - w) * .88; return t > 1. ? length(vec2(p.x - c, p.y - y0 - h)) : t < 0. ? length(vec2(p.x - x0, p.y - y0)) - w : d;
}
float tongues(vec2 p, float slim) {
  float k = .02 * slim, d = lick(p, .25, .02, .2, .088, .345, 1., slim); d = smin(d, lick(p, -1.25, .118, .16, .046, .23, 2.3, slim), k); d = smin(d, lick(p, 1.2, .121, .17, .042, .21, 3.7, slim), k);
  d = smin(d, lick(p, -2.6, .12, .17, .045, .28, 5.2, slim), k); return smin(d, lick(p, 2.5, .12, .17, .042, .26, 6.1, slim), k);
}
/** p is bent back to where it would stand upright. */
vec2 upright(vec2 p) { p /= uSize; float h = clamp(p.y / .4, 0., 1.); p.x -= vBend.x * h * h * .55; p.x += .005 * uF[6].y * sin(p.y * 40. - uT * 9.) * smoothstep(.16, .4, p.y); return p; }
vec2 radii() { return vec2(.178 * uF[6].z, .172 * uF[6].w); }
float bodyOf(vec2 p) { vec2 r = radii(), q = p - vec2(0., r.y - .012); if (q.y < 0.) q.y *= .82; return oval(q, r); }
`;
const BODY = SHAPE + `
float px; float cov(float d) { return clamp(.5 - d / px, 0., 1.); }
void paint(inout vec3 c, vec3 with_, float a) { c = mix(c, with_, a); }
const vec3 INK = vec3(.23, .065, .03), CREAM = vec3(1., .975, .90);
/** f: place on the skin, units; e: glowing eyes when there is no flame. */
void face(vec2 f, inout vec3 c, inout float alpha) {
  float live = smoothstep(.25, .7, LIFE);
  for (float s = -1.; s < 2.; s += 2.) {
    float size = uF[0].y * (1. + uF[5].w * s), open = max(EYE_OPEN, .02); vec2 r = vec2(.053, .060) * size, e = f - vec2(s * .067, uF[5].y); float inner = -s * e.x;
    float d = oval(e, vec2(r.x, r.y * open)), cut = (e.y - r.y * uF[0].z + uF[0].w * inner) / sqrt(1. + uF[0].w * uF[0].w); d = max(d, cut); d = max(d, -e.y - r.y * (1. - uF[1].x) + e.x * e.x * 3.);
    float shown = smoothstep(.1, .25, open) * live, spin = uF[1].w;
    paint(c, INK, cov(d - .0085) * shown); vec3 eye = CREAM * (1. - .16 * smoothstep(-.012, 0., cut)); 
    vec2 i = e - vec2(uLook.x * .021 - s * .004, uLook.y * .02 - .004) * size; float ir = .031 * uF[1].z, id = length(i) - ir;
    paint(eye, vec3(.42, .17, .05), cov(id)); paint(eye, vec3(.10, .03, .02), cov(id + ir * .42)); paint(eye, vec3(1.), cov(length(i - vec2(-.011, .013) * uF[1].z) - .0085 * uF[1].z));
    if (spin > .01) { float a = atan(e.y, e.x * s), l = length(e) / size, w = fract(l / .027 - a / 6.2831853 + uT * 1.3); paint(eye, mix(CREAM, INK, smoothstep(.0, .14, w) * smoothstep(.60, .46, w) * smoothstep(.002, .008, l)), clamp(spin, 0., 1.)); }
    paint(c, eye, cov(d) * shown);
    // Closed: a thick arc; when the flame is out it is all that glows.
    float q = e.x / r.x, bow = uF[1].y * .032, y = e.y - bow * (.55 - q * q), sl = 2. * bow * q / r.x, th = .0095 * (1. - .45 * q * q) + .004 * (1. - live) * (1. - q * q), arc = length(vec2(max(abs(e.x) - r.x * .92, 0.), y / sqrt(1. + sl * sl))) - th;
    float a = cov(arc) * (1. - smoothstep(.1, .25, open)); vec3 ember = mix(vec3(1., .47, .08), vec3(1., .80, .34), smoothstep(0., -.009, arc)); paint(c, mix(ember, INK, live), a); alpha = max(alpha, a * (1. - live));
    vec2 b = f - vec2(s * .069, uF[2].x + uF[5].z * s); inner = -s * b.x; float line = -uF[2].y * inner - uF[2].z * inner * inner, bs = uF[2].y + 2. * uF[2].z * inner, bt = uF[2].w * (.82 + .3 * smoothstep(-.05, .04, inner));
    paint(c, INK, cov(length(vec2(max(abs(inner) - .046, 0.), (b.y - line) / sqrt(1. + bs * bs))) - bt) * live);
    paint(c, vec3(1., .30, .10), .38 * uF[7].w * live * smoothstep(.034, .008, length((f - vec2(s * .122, .142)) * vec2(1., 1.35))));
  }
  vec2 m = f - vec2(uF[4].w, uF[5].x); m.y -= m.x * uF[4].w * 14.; float q = m.x / uF[3].x, y = m.y - uF[3].w * (min(q * q, 1.15) - .4) * .05, up = max(uF[3].y, .002), down = max(uF[3].z, .002), d = oval(vec2(m.x, y), vec2(uF[3].x, y > 0. ? up : down)), line_ = oval(vec2(m.x, y), vec2(uF[3].x, y > 0. ? up : down) + .0085);
  paint(c, INK, cov(line_) * live); vec3 in_ = vec3(.36, .045, .03);
  float t = oval(vec2(m.x, y + down * 1.02), vec2(uF[3].x * .68, down * .72)); paint(in_, vec3(.93, .30, .16), cov(t) * uF[4].y); paint(in_, vec3(1., .47, .28), cov(t + .012) * uF[4].y * .5);
  paint(in_, CREAM, cov(up * sqrt(max(0., 1. - q * q)) - uF[4].x - y) * smoothstep(.002, .008, uF[4].x)); paint(c, in_, cov(d) * live);
  float hang = uF[4].z; if (hang > .05) { vec2 o = m - vec2(uF[3].x * .3, -down - .012 * hang); o.x += .004 * sin(uT * 5.); float h = oval(o, vec2(.027, .036) * hang); h = max(h, o.y - .024); paint(c, INK, cov(h - .008) * live); paint(c, mix(vec3(.93, .30, .16), vec3(.70, .14, .08), cov(abs(o.x) - .003) * step(-.014, o.y)), cov(h) * live); }
}
void main() {
  vec2 p = upright(vP); px = length(vec2(dFdx(vP.y), dFdy(vP.y))) / uSize * 1.25;
  float life = LIFE, outer = tongues(p, 1.), inner = tongues(p - vec2(.006, -.012), .66), body = bodyOf(p), d = smin(body, outer, .035);
  // Frightened: the crown is gone, one small flame hangs in the air.
  float wisp = uF[7].y; if (wisp > .05) { vec2 o = p - vec2(.012 + .01 * sin(uT * 7.), .40 + .008 * sin(uT * 5.)); float k = clamp(o.y / .1, 0., 1.); float w = (abs(o.x - .018 * sin(k * 5. - uT * 6.) * k) - .024 * wisp * pow(1. - k, .8)) * .85; w = o.y > .1 ? length(o - vec2(0., .1)) : o.y < 0. ? length(o) - .024 * wisp : w; d = min(d, w); inner = min(inner, w + .012); }
  d += (1. - life) * .19; float alpha = cov(d), e = -d;
  vec3 rim = mix(vec3(.86, .20, .02), vec3(1., .50, .03), uGold), mid = mix(vec3(1., .43, .05), vec3(1., .72, .12), uGold), core = mix(vec3(1., .59, .13), vec3(1., .83, .24), uGold), hot = mix(vec3(1., .71, .25), vec3(1., .92, .45), uGold);
  float low = smoothstep(.42, .16, p.y); vec3 c = mix(rim, mid, smoothstep(.002, .022, e)); c = mix(c, core, smoothstep(.018, .07, e) * mix(.45, 1., low)); c = mix(c, mix(core, hot, .5), cov(inner) * .85 * smoothstep(.0, .012, e) * smoothstep(.16, .26, p.y));
  c = mix(c, hot, .9 * exp(-dot((p - vec2(0., .13)) * vec2(1., .9), (p - vec2(0., .13)) * vec2(1., .9)) * 70.) * smoothstep(.0, .05, e));
  c = mix(c, vec3(1., .985, .93), uFlash * .88);
  vec2 r = radii(); float h = (p.y - r.y) / r.y, R = r.x * sqrt(max(.55, 1. - h * h)), a = asin(clamp(p.x / R, -1., 1.)) + vFace; a -= 6.2831853 * floor(a / 6.2831853 + .5);
  if (abs(a) < 1.42) face(vec2(a * R / (.75 + .25 * R / r.x), p.y + vPitch * .025 - uLook.y * .010), c, alpha);
  if (alpha < .03) discard;
  gl_FragColor = vec4(linear(c), alpha);
  #include <colorspace_fragment>
}`;
const AIR = SHAPE + `
uniform vec3 uLight; uniform float uGlow, uSmoke, uAge, uBurst;
void main() {
  vec2 p = upright(vP); float d = smin(bodyOf(p), tongues(p, 1.), .08), edge = smoothstep(.24, .15, abs(vP.x)) * smoothstep(.66, .52, vP.y) * smoothstep(0., .03, vP.y);
  vec4 o = vec4(uLight * uGlow * .5 * exp(-max(d, 0.) * 17.) * edge, 0.);
  for (float i = 0.; i < 6.; i++) { // Sparks: a few always, all of them when he is lit or goes out.
    float t = uT * (.55 + .3 * hash(i)) + hash(i + 9.), n = floor(t), k = fract(t), burst = step(2.5, i) * uBurst; vec2 s = vec2((hash(n + i * 7.) - .5) * .30 + .02 * sin(k * 9. + i), .22 + k * .38);
    o.rgb += mix(uLight, vec3(1., .9, .6), .4) * max(step(i, 2.5) * .8 * min(uGlow, 1.), burst) * smoothstep(.0075, .002, length(vP - s)) * smoothstep(0., .1, k) * smoothstep(1., .6, k);
  }
  if (uSmoke > .01) {
    float y = vP.y - .1, k = y / .5, c = .052 * sin(y * 13. - uT * 1.5) * smoothstep(0., .25, k) + .012 * sin(y * 29. - uT * 2.3) * k, sl = .052 * 13. * cos(y * 13. - uT * 1.5), w = mix(.010, .036, k), q = abs(vP.x - c) / sqrt(1. + sl * sl * .5) / w;
    float a = uSmoke * smoothstep(1., .55, q) * (.55 + .45 * smoothstep(.2, .85, q)) * smoothstep(0., .06, k) * smoothstep(1.05, .5, k) * smoothstep(uAge * .55, uAge * .55 - .1, y) * .62; o = vec4(mix(o.rgb, vec3(.70, .64, .66), a), a);
  }
  gl_FragColor = vec4(linear(o.rgb), o.a);
  #include <colorspace_fragment>
}`;

const ORANGE = new Color('#FF7A1E'), GOLD = new Color('#FFC02C'), WHITE = new Color('#FFF4DC');

export function makeFlame(): Flame {
  const face = new Float32Array(N), speed = new Float32Array(N), bend = new Vector2(), bendV = new Vector2(), tip = new Vector2(), tipV = new Vector2(), look = new Vector3(), light = ORANGE.clone();
  const U = { uF: { value: face }, uT: { value: 0 }, uSize: { value: 1 }, uTall: { value: 1 }, uGold: { value: 0 }, uFlash: { value: 0 }, uLook: { value: look }, uBend: { value: bend }, uTip: { value: tip }, uLight: { value: new Color() }, uGlow: { value: 1 }, uSmoke: { value: 0 }, uAge: { value: 0 }, uBurst: { value: 0 } } satisfies Record<string, IUniform>;
  const card = new BufferGeometry(); card.setAttribute('position', new BufferAttribute(new Float32Array([-0.24, 0, 0, 0.24, 0, 0, 0.24, 0.66, 0, -0.24, 0.66, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]); card.boundingSphere = new Sphere(new Vector3(0, 0.33, 0), 0.42);
  const solid = new ShaderMaterial({ uniforms: { ...U, uPush: { value: 0.02 } }, vertexShader: VERTEX, fragmentShader: BODY, toneMapped: false, alphaToCoverage: true });
  const air = new ShaderMaterial({ uniforms: { ...U, uPush: { value: -0.01 } }, vertexShader: VERTEX, fragmentShader: AIR, toneMapped: false, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const root = new Group(); root.name = 'flame'; for (const m of [solid, air]) { const x = new Mesh(card, m); x.name = m === solid ? 'flame_body' : 'flame_air'; x.castShadow = x.receiveShadow = false; root.add(x); }

  const OPEN = at('open'), UP = at('up'), DOWN = at('down'), WIDE = at('mouthW'), HIGH = at('high'), MOUTH = at('mouthY'), LIFE = at('life'), pose = new Float32Array(N);
  let mood: Mood = 'proud', power = 1, shown = 1, blink = 1, next = 1.5, twice = false, dart = 0.6, dx = 0, dy = 0, wx = 0, wy = 0, smokeAge = 9;
  const reset = () => { pose.set(TARGET.proud); face.set(pose); speed.fill(0); bend.set(0, 0); bendV.set(0, 0); tip.set(0, 0); tipV.set(0, 0); look.set(0, 0, 0); mood = 'proud'; power = shown = 1; blink = 1; next = 1.5; dart = 0.6; dx = dy = wx = wy = 0; smokeAge = 9; U.uT.value = 0; U.uGold.value = U.uFlash.value = U.uSmoke.value = U.uBurst.value = 0; U.uSize.value = U.uTall.value = 1; U.uGlow.value = 1; light.copy(ORANGE); };
  const pull = (x: Vector2, v: Vector2, tx: number, ty: number, w: number, z: number, h: number) => { v.x += (w * w * (tx - x.x) - 2 * z * w * v.x) * h; v.y += (w * w * (ty - x.y) - 2 * z * w * v.y) * h; x.x += v.x * h; x.y += v.y * h; };
  reset();
  return {
    root, light, get power() { return shown; },
    update(o, dt) {
      dt = clamp(dt, 0, 0.1); const to = TARGET[o.mood]; U.uT.value += dt * (o.mood === 'tired' ? 0.6 : o.mood === 'furious' ? 1.35 : 1);
      if (o.mood !== mood) {
        // Every change is felt in the whole body; going out and being lit again are small events.
        speed[HIGH] += o.mood === 'shocked' ? 5 : o.mood === 'furious' ? 4 : o.mood === 'tired' || o.mood === 'dizzy' ? -3 : 2.5;
        if (o.mood === 'out') { smokeAge = 0; U.uBurst.value = 1; } else if (mood === 'out') { U.uBurst.value = 1; speed[LIFE] += 14; speed[HIGH] += 6; next = 0.35; } mood = o.mood;
      }
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, lx = clamp(o.leanX, -0.16, 0.16), lz = clamp(o.leanZ, -0.16, 0.16);
      for (let s = 0; s < n && dt > 0; s++) {
        for (let i = 0; i < N; i++) { const w = i === LIFE && !to[i] ? 13 : 30; speed[i] += w * (w * (to[i] - pose[i]) - (w < 30 ? 1.8 : 1.2) * speed[i]) * h; pose[i] += speed[i] * h; }
        pull(bend, bendV, lx, lz, 22, 0.55, h); pull(tip, tipV, lx, lz, 12, 0.32, h);
      }
      if (bend.length() > 0.12) bend.setLength(0.12); if (tip.length() > 0.14) tip.setLength(0.14);
      power = damp(power, clamp(o.power, 0, 1.4), 14, dt); const T = U.uT.value, life = clamp(pose[LIFE], 0, 1.15), over = Math.max(0, power - 1);
      U.uSize.value = (0.72 + 0.28 * Math.min(1, power) + 0.24 * over) * (1 + 0.012 * Math.sin(T * 11)); U.uTall.value = Math.max(0.1, pose[at('tall')]) * (0.4 + 0.6 * power) * (1 - 0.25 * pose[at('droop')]);
      U.uGold.value = damp(U.uGold.value, clamp(o.danger), 22, dt); U.uFlash.value = clamp(o.flash);

      // Blinks, now and then two; eyes that wander a little when nothing calls them.
      if ((next -= dt) < 0) { blink = 0; next = !twice && Math.random() < 0.25 ? 0.24 : 1.8 + Math.random() * 3; twice = next < 1; } blink = Math.min(1, blink + dt / 0.16);
      if ((dart -= dt) < 0) { dart = 0.5 + Math.random() * 1.4; const free = o.mood === 'furious' ? 0.08 : o.mood === 'shocked' ? 0.14 : 0.28; dx = (Math.random() * 2 - 1) * free; dy = (Math.random() * 2 - 1) * free * 0.6; }
      wx = damp(wx, clamp(clamp(o.lookX, -1, 1) + dx, -1, 1), 24, dt); wy = damp(wy, clamp(clamp(o.lookY, -1, 1) + dy, -1, 1), 24, dt); look.set(wx, wy, damp(look.z, clamp(o.lookX, -1, 1) * 0.32, 12, dt));

      face.set(pose); const lid = Math.abs(blink * 2 - 1), t = clamp(o.talk); if (o.mood !== 'dizzy' && o.mood !== 'shocked') face[OPEN] *= lid * lid * (3 - 2 * lid);
      face[MOUTH] += t * 0.01 * life; face[DOWN] += t * 0.026 * life; face[UP] += t * 0.008 * life; face[WIDE] *= 1 - 0.14 * t; face[LIFE] = life;
      smokeAge += dt; U.uAge.value = smokeAge; U.uSmoke.value = damp(U.uSmoke.value, o.mood === 'out' ? 1 : 0, o.mood === 'out' ? 6 : 9, dt); U.uBurst.value = damp(U.uBurst.value, 0, 2.6, dt);
      const flicker = 1 + 0.05 * Math.sin(T * 13) + 0.035 * Math.sin(T * 29 + 1); shown = clamp(power * Math.min(1, life) * flicker + 0.04, 0, 1.4); U.uGlow.value = shown;
      light.copy(ORANGE).lerp(GOLD, U.uGold.value).lerp(WHITE, U.uFlash.value * 0.7); U.uLight.value.copy(light).convertLinearToSRGB();
    }, reset,
  };
}
