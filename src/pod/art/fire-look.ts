/**
 * How sculpted fire looks and moves; used by the breath and the curtain (things-fire.ts) and by the torch of the third level (src/punte/art/torch.ts).
 * One small picture, made once (LICKS), holds everything: R = curled drops of flame, 0 at the skin .. 1 in the heart, pointed upwards; G = the same, small and many; B = distance to the cracks of a burnt floor; A = soft lumps. It repeats on all sides.
 * It streams upwards in layers of different speed. `lick(e, ...)`: near the root (e = 0) all of it burns, further up only the drops are left, they grow thinner, tear off and are gone at e = 1.
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';

const N = 256;
let made: DataTexture | null = null;
export function licks(): DataTexture {
  if (made) return made; const out = new Uint8Array(N * N * 4), rand = (n: number) => { const s = Math.sin(n * 91.345 + 3.1) * 47453.55; return s - Math.floor(s); }, wrap = (x: number) => x - Math.round(x), ss = (a: number, b: number, x: number) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // drops on a loose brick pattern: x, y of the belly, half width, height, which way the tip curls
  const field = (cols: number, rows: number, seed: number, to: number) => {
    const f = new Float32Array(N * N); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = seed + r * 31 + c, big = 0.68 + 0.5 * rand(k), w = 0.56 / cols * big * 1.25, h = 1.32 / rows * big, x0 = (c + 0.5 * (r % 2) + 0.42 * (rand(k + 50) - 0.5)) / cols, y0 = (r + 0.5 * (rand(k + 90) - 0.5)) / rows, curl = (rand(k + 130) < 0.5 ? -1 : 1) * (0.5 + 0.8 * rand(k + 170)) * w, x1 = Math.ceil((w * 3.2) * N), y1 = Math.ceil(h * 0.35 * N), y2 = Math.ceil(h * N), X0 = Math.round(x0 * N), Y0 = Math.round(y0 * N);
      for (let j = -y1; j <= y2; j++) for (let i = -x1; i <= x1; i++) {
        const y = j / N / h, bend = curl * (0.75 * Math.sin(y * 4.4) * ss(0, 0.5, y) + 0.55 * y * y), x = (i / N - bend) / w, wide = y < 0 ? Math.sqrt(Math.max(0, 1 - (y / 0.33) ** 2)) : (1 - y) ** 1.15 * (1 + 0.9 * y); if (!(wide > 0)) continue;
        const d = 1 - Math.abs(x) / wide; if (d <= 0) continue; const v = d ** 0.8 * Math.min(1, wide * 1.25) * (0.72 + 0.28 * big), at = (((Y0 + j) % N + N) % N) * N + (((X0 + i) % N + N) % N); f[at] = Math.max(f[at]!, v) + 0.18 * Math.min(f[at]!, v);
      } }
    for (let i = 0; i < N * N; i++) out[i * 4 + to] = 255 * Math.min(1, f[i]!);
  };
  field(4, 3, 7, 0); field(7, 5, 400, 1);
  const cells = Array.from({ length: 49 }, (_, i) => [((i % 7) + 0.15 + 0.7 * rand(i + 900)) / 7, (Math.floor(i / 7) + 0.15 + 0.7 * rand(i + 990)) / 7] as const);
  const lump = (x: number, y: number, n: number, s: number) => { const i = Math.floor(x * n), j = Math.floor(y * n), u = ss(0, 1, x * n - i), v = ss(0, 1, y * n - j), g = (a: number, b: number) => rand((a + n) % n + ((b + n) % n) * 57 + s); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N, n = 0.55 * lump(x, y, 5, 1300) + 0.3 * lump(x, y, 11, 1500) + 0.15 * lump(x, y, 23, 1700), X = x + 0.035 * (lump(x, y, 9, 2100) - 0.5), Y = y + 0.035 * (lump(x, y, 9, 2300) - 0.5); let a = 9, b = 9; for (const [p, q] of cells) { const d = Math.hypot(wrap(X - p), wrap(Y - q)); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    out[(j * N + i) * 4 + 2] = 255 * Math.min(1, (b - a) * 9); out[(j * N + i) * 4 + 3] = 255 * n;
  }
  const t = made = new DataTexture(out, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Needs `uniform float time`. burn(h): 0 the skin (deep red) .. 1 the heart (cream); painted, soft inside each colour, clear between them. */
export const LICK = `
  uniform sampler2D licks;
  vec3 burnt(float r, float g, float b) { return pow(vec3(r, g, b), vec3(2.2)); }
  vec3 burn(float h) {
    vec3 c = mix(burnt(.42, .03, .05), burnt(.80, .10, .03), smoothstep(.02, .10, h)); c = mix(c, burnt(.98, .34, .03), smoothstep(.09, .24, h)); c = mix(c, burnt(1., .60, .08), smoothstep(.26, .46, h));
    c = mix(c, burnt(1., .83, .28), smoothstep(.48, .68, h)); return mix(c, burnt(1., .97, .76), smoothstep(.72, .98, h)); }
  // p in units, x across, y along the way of the flames; e 0 root .. 1 end; > 0 = fire, its depth
  float lick(float e, vec2 p, float t, float q) {
    vec2 w = vec2(p.x + (.05 + .13 * e) * sin(p.y * 2.3 - t * 3.6 + p.x * 1.1 + q * 9.), p.y);
    float a = texture2D(licks, vec2(w.x * .250 + q, w.y * .215 - t * .52 + q * 3.7)).r, b = texture2D(licks, vec2(w.x * .310 + q * 5.1 + .06 * a, w.y * .230 - t * .86 + q)).g;
    float up = max(a, b * .80) + .16 * min(a, b);
    return up * (.55 + .6 * e) + mix(1.05, -1.02, pow(clamp(e, 0., 1.), .72)); }
  // the same, but few and big, for fires that are seen from afar: both layers are of the large drops, the small ones only bite into the edge
  float tongues(float e, vec2 p, float t, float q) {
    vec2 w = vec2(p.x + (.05 + .20 * e) * sin(p.y * 1.7 - t * 3.0 + p.x * .9 + q * 9.), p.y);
    float a = texture2D(licks, vec2(w.x * .250 + q, w.y * .215 - t * .50 + q * 3.7)).r, b = texture2D(licks, vec2(w.x * .215 + q * 5.1 + .05 * a, w.y * .190 - t * .72 + q)).r;
    float up = max(a, b * .86) + .10 * min(a, b);
    return up * (.55 + .6 * e) + mix(1.05, -1.02, pow(clamp(e, 0., 1.), .72)); }
  // and their heat: cream at the root, gold, then orange, dark at the tips; only high up has a tongue a dark skin, lower down they melt into one another
  float warmth(float e, float f) { e = clamp(e, 0., 1.); return (.10 + .36 * smoothstep(.0, .75, f)) * mix(1., smoothstep(-.05, .22, f), smoothstep(.15, .6, e)) + .56 * pow(1. - e, 1.25) * mix(1., smoothstep(-.05, .34, f), smoothstep(.1, .6, e)); }
  // a row of drawn flames, one in every unit of x: round valleys between them, an S-shaped body, a thin tip that wags, now and then a drop torn off; e 0 root .. 1 end; > 0 = fire, its depth
  float crest(float x, float e, float t, float q) {
    x += .30 * (texture2D(licks, vec2(x * .16 + q, e * .22 - t * .34 + q)).a - .5) * smoothstep(0., .5, e); float c = floor(x), all = 0.;
    for (float i = -1.; i < 1.5; i++) {
      float n = c + i + q * 57., r = fract(sin(n * 12.9898) * 43758.5453), r2 = fract(r * 57.31), m = c + i + .5 + .34 * (r - .5), h = (.50 + .42 * r2) * (.86 + .14 * sin(t * (4. + 3. * r) + r * 40.)), y = e / h, to = r2 * 7. > 3.5 ? 1. : -1.;
      float bend = .24 * y * sin(y * 3.4 - t * (5. + 2. * r) + r * 30.) + to * .30 * y * y * (1.7 - y), w = y < 1. ? .60 * pow(1. - y, 1.45) * (1. + 1.75 * y) : (1. - y) * .8, u = fract(t * (.8 + .4 * r2) + r * 7.);
      vec2 o = vec2(x - m - bend * .8, (e - h * (.86 + .55 * u)) * 1.1); o.x *= 1. + max(0., o.y) * 5.; float drop = .13 * (1. - u) * smoothstep(0., .25, u) - length(o * vec2(1., .55)); all += exp2(10. * (w - abs(x - m - bend))) + exp2(10. * drop); }
    return log2(all) / 10.; }`;
