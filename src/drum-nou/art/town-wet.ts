/**
 * Stones and wetness, shared by the road, the pavement and the kerbs (town-road.ts).
 *   STONES  one course after the other of slabs with their own length, depth, tilt and rounded corners; everything is filtered by the size of a pixel on the ground, so nothing flickers far away
 *   WET     what the wet stones give back: lights are looked for along the mirrored ray, no second picture is drawn. A light becomes a long upright streak, and every stone, being tilted a little, breaks it
 * The lights that move (the blade, the stolen lights) and who stands on the ground are written into `wet` by view/grade.ts before every picture.
 */
import { Vector3, Vector4, type IUniform } from 'three';
import { SHARP, strip } from './town-paint.ts';

export const ORBS = 6, FEET = 10;
const many = (n: number) => Array.from({ length: n }, () => new Vector4());
export const wet = {
  /** xyz, w = strength 0..1 (0 = none) */ uOrb: { value: many(ORBS) }, /** the sword: hilt, tip */ uHilt: { value: new Vector3() }, uTip: { value: new Vector3() }, uBladeK: { value: 0 },
  /** colour of the stone in this part; the least warm light at the kerbs */ uStone: { value: new Vector3(1, 1, 1) }, uAmber: { value: 0 }, /** where the lower windows really are along the road, r left (x < 0), g right, like uLamps; how far from the middle the fronts stand */ uPanes: { value: strip(SHARP, true) }, uFront: { value: 5.1 },
  /** x, z, radius, how dark 0..1 */ uFeet: { value: many(FEET) },
} satisfies Record<string, IUniform>;
export const WET_UNIFORMS = `uniform vec4 uOrb[${ORBS}], uFeet[${FEET}]; uniform vec3 uHilt, uTip; uniform sampler2D uPanes; uniform float uBladeK, uAmber, uFront; uniform vec3 uStone;`;

/** Needs h1, h2 (LAMPS in town-paint.ts). slab(): `p.x` across a course, `p.y` along the road; `H` depth of a course, `W` length of a stone, `s` which pattern. Gives the way to the edge, sideways outwards, and the number of the stone. */
export const STONES = `
  struct Slab { float d; vec2 n; float id; };
  float cutAt(float i, float s, float loose) { return i + loose * (h1(i * 1.31 + s) - .5); }
  Slab slab(vec2 p, float H, float W, float s, float loose) {
    float r = floor(p.y / H); if (p.y / H < cutAt(r, s, loose)) r -= 1.; else if (p.y / H >= cutAt(r + 1., s, loose)) r += 1.;
    float y0 = cutAt(r, s, loose) * H, y1 = cutAt(r + 1., s, loose) * H, w = W * (.78 + .55 * h1(r * 3.1 + s + 9.)), q = p.x / w + h1(r * 2.7 + s) * 7., s2 = r * 17.3 + s, c = floor(q);
    if (q < cutAt(c, s2, .5)) c -= 1.; else if (q >= cutAt(c + 1., s2, .5)) c += 1.;
    float x0 = (cutAt(c, s2, .5) - q) * w, x1 = (cutAt(c + 1., s2, .5) - q) * w, id = h2(vec2(c, r + s));
    // some are two small ones
    if (id > .84) { float m = mix(y0, y1, .42 + .5 * (id - .84)); if (p.y < m) y1 = m; else y0 = m; id = fract(id * 57.3 + step(m, p.y) * .37); }
    vec2 lo = vec2(-x0, p.y - y0), hi = vec2(x1, y1 - p.y), e = min(lo, hi), side = vec2(lo.x < hi.x ? -1. : 1., lo.y < hi.y ? -1. : 1.); float rad = .07 + .09 * fract(id * 13.7); vec2 k = rad - e, o = max(k, 0.); float l = length(o);
    Slab a; a.d = rad - l - min(max(k.x, k.y), 0.); a.n = side * (l > .0001 ? o / l : k.x > k.y ? vec2(1., 0.) : vec2(0., 1.)); a.id = id; return a; }
  // the share of a pixel of size w that a line of half width g covers at the distance d
  float seam(float d, float g, float w) { return (1. - smoothstep(g - .3 * w, g + .008 + .8 * w, d)) * min(1., (g * 2.6 + .01) / (g * 2.6 + .01 + w * .55)); }`;
export const WET = `
  // light at L seen by the mirrored ray r from p: narrow sideways, tall upwards
  float streak(vec3 p, vec3 r, vec3 L, float wide, float tall) { vec3 l = L - p; float t = length(l); l /= max(t, .001); vec2 h = normalize(l.xz + 1e-4); float a = (r.x * h.y - r.z * h.x) / wide, b = (r.y - l.y) / tall; return exp(-a * a - b * b) * smoothstep(-.1, .2, dot(r.xz, h)); }
  // the point of the blade that lies over the ray
  vec3 onBlade(vec3 p, vec3 r) { vec2 a = uHilt.xz - p.xz, d = uTip.xz - uHilt.xz, n = vec2(r.z, -r.x); float k = dot(d, n); return mix(uHilt, uTip, clamp(abs(k) < .0001 ? .5 : -dot(a, n) / k, 0., 1.)); }
  float under(vec2 p) { float a = 1.; for (int i = 0; i < ${FEET}; i++) { vec4 f = uFeet[i]; if (f.w > 0.) { vec2 q = (p - f.xy) / f.z; a *= 1. - f.w * exp(-dot(q, q) * 1.6); } } return a; }`;
