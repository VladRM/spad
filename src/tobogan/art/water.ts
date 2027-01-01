/**
 * The water: the canal, the basin and the waves the crab throws. Painted by metres of canal, so it rushes past; it knows the banks (foam), the hero (a wake that opens behind him), the crab (it boils round his legs), the steps (it falls white) and the shadows of both.
 */
import { CanvasTexture, Color, CustomBlending, DataTexture, DoubleSide, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector3, Vector4, type Texture } from 'three';
import { random } from '../../comun/util.ts';
import { GRADE } from '../../drum-nou/view/grade.ts';
import { WIDE, type SlideView } from '../types.ts';
import type { Air } from '../view/part.ts';
import { GLSL } from '../view/way.ts';
import { TERRACE } from './world.ts';

/** Tileable: r = thin strands, g = broad sheets, b = torn foam (after src/cascada/art/water.ts). */
export function streaks(): Texture {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, img = g.createImageData(W, H), rnd = random(9), ch = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)];
  const add = (a: Float32Array, n: number, l0: number, l1: number, w0: number, w1: number, k0: number, k1: number, wave: number) => { for (let s = 0; s < n; s++) { const x = rnd() * W, y = rnd() * H, l = l0 + rnd() * (l1 - l0), w = w0 + rnd() * (w1 - w0), k = k0 + rnd() * (k1 - k0), ph = rnd() * 6.28, m = Math.ceil(w * 2.4); for (let j = -l | 0; j < l; j++) { const cx = x + wave * Math.sin(j * 0.035 + ph), e = (1 - (j / l) ** 2) ** 2 * k, row = ((y + j + H * 4 | 0) % H) * W; for (let i = -m; i <= m; i++) a[row + ((cx + i + W * 4 | 0) % W)] += e * Math.exp(-i * i / (w * w)); } } };
  add(ch[0], 330, 30, 190, 0.8, 2.4, 0.25, 0.8, 1.5); add(ch[1], 90, 90, 250, 6, 17, 0.2, 0.55, 5); add(ch[2], 700, 5, 26, 2, 7, 0.15, 0.55, 3);
  for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) img.data[i * 4 + k] = 255 * Math.min(1, ch[k][i] * [0.8, 0.62, 0.5][k]); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}
/** Tileable: r = net of light on the bottom (caustics), g b = slope of small waves, a = foam as lace (the higher, the longer it stays when foam thins out). */
function ripples(): Texture {
  const S = 256, d = new Uint8Array(S * S * 4), rnd = random(23), cells = (n: number) => { const p = Array.from({ length: n * n }, () => [rnd(), rnd()]); return (x: number, y: number) => { // distance to the edge between two cells, 0 on it
    const u = x * n, v = y * n, a = Math.floor(u), b = Math.floor(v); let f1 = 9, f2 = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = p[((b + j + n) % n) * n + (a + i + n) % n], e = Math.hypot(a + i + q[0] - u, b + j + q[1] - v); if (e < f1) { f2 = f1; f1 = e; } else if (e < f2) f2 = e; } return f2 - f1; }; };
  const net = cells(6), big = cells(7), small = cells(17), waves = Array.from({ length: 26 }, (_, i) => { const r = 2 + i * 0.55, g = rnd() * 6.283; return [Math.round(Math.cos(g) * r), Math.round(Math.sin(g) * r), rnd() * 6.283, 1 / (1.5 + r * 0.5)]; });
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, T = 6.283, wu = u + 0.018 * Math.sin(T * (v * 3 + 0.2)) + 0.012 * Math.sin(T * (v * 5 + u * 2)), wv = v + 0.018 * Math.sin(T * (u * 3 + 0.6)) + 0.012 * Math.sin(T * (u * 4 - v * 3)); let gx = 0, gy = 0; for (const [a, b, ph, k] of waves) { const c = Math.cos(T * (a * u + b * v) + ph) * k; gx += c * a; gy += c * b; }
    const i = (y * S + x) * 4, W = (q: number) => q - Math.floor(q), n = Math.max(0, 1 - net(W(wu), W(wv)) * 2.3); d[i] = 255 * n ** 2.2; d[i + 1] = Math.max(0, Math.min(255, 127.5 + gx * 9)); d[i + 2] = Math.max(0, Math.min(255, 127.5 + gy * 9)); d[i + 3] = 255 * Math.max(0, Math.min(1, 0.62 * (1 - Math.min(1, big(W(wu), W(wv)) * 1.7)) + 0.38 * (1 - Math.min(1, small(W(wu), W(wv)) * 1.8)))); }
  const t = new DataTexture(d, S, S); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const NOISE = 'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }';
const LONG = 150, BACK = 9, WAVES = 2;
/** A wave, cut from the side: [towards the hero, height, s]. s: 0..1 from its foot up the hollow face to under the lip, 1..2 round the lip to the top, 2..3 down the back. */
const CUT = [[1.5, 0, 0], [1.12, 0.05, 0.1], [0.74, 0.13, 0.22], [0.42, 0.27, 0.36], [0.22, 0.46, 0.52], [0.18, 0.65, 0.68], [0.3, 0.81, 0.82], [0.5, 0.84, 0.92], [0.72, 0.73, 1], [0.79, 0.77, 1.1], [0.7, 0.9, 1.3], [0.48, 1.0, 1.55], [0.18, 1.05, 1.8], [-0.14, 1.02, 2], [-0.6, 0.78, 2.25], [-1.15, 0.4, 2.55], [-1.7, 0.12, 2.8], [-2.2, 0, 3]] as const;
function ribbon() { // the cut drawn through its points, across the canal; normal = across the cut
  const N = 52, W = 110, g = new PlaneGeometry(1, 1, W, N), p = g.attributes.position, cut = new Float32Array(p.count * 3), slope = new Float32Array(p.count * 2), at = (f: number) => { const i = Math.min(CUT.length - 2, Math.floor(f)), t = f - i, P = [i - 1, i, i + 1, i + 2].map((j) => CUT[Math.max(0, Math.min(CUT.length - 1, j))]); return [0, 1, 2].map((k) => { const [a, b, c, d] = P.map((q) => q[k]); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }); };
  for (let r = 0; r <= N; r++) { const f = r / N * (CUT.length - 1), c = at(f), a = at(Math.max(0, f - 0.05)), b = at(Math.min(CUT.length - 1, f + 0.05)), dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; for (let i = 0; i <= W; i++) { const n = r * (W + 1) + i; cut.set(c, n * 3); slope.set([dy / l, -dz / l], n * 2); } } // (towards him, up)
  g.setAttribute('cut', new Float32BufferAttribute(cut, 3)); g.setAttribute('slope', new Float32BufferAttribute(slope, 2)); return g;
}
/** Its height. */
export const WAVE = { high: 1.16 };

export class Water {
  readonly tex = streaks(); private readonly rip = ripples(); readonly canal: Mesh; readonly basin: Mesh; readonly waves: Mesh[] = []; private readonly u;
  constructor(way: Air['way']) {
    const u = this.u = { ...way.u, tex: { value: this.tex }, rip: { value: this.rip }, hero: { value: new Vector4() }, crab: { value: new Vector4() }, power: { value: 1 }, glint: { value: 0 }, shield: { value: new Vector3() } }, plane = new PlaneGeometry(WIDE * 2 + 0.7, LONG, 10, 300); plane.rotateX(-Math.PI / 2); plane.translate(0, 0, BACK - LONG / 2);
    const swell = 'float swell(vec2 p) { return .055 * sin(p.y * .9 + p.x * .7) + .04 * sin(p.y * 1.7 - p.x * 1.3 + 2.) + .03 * sin(p.y * 3.1 + p.x * 2.1); }';
    const paint = `
      const vec3 SUN = vec3(.40, .46, -.79); // where the sky has it
      float foam(float k, float lace) { return smoothstep(0., .30, lace - 1.04 + k * 1.15); }
      vec3 heaven(vec3 r) { return mix(vec3(.66, .84, .94), vec3(.13, .42, .82), smoothstep(.02, .55, r.y)); }
      // p = where it is in the world, q = where on the running water, flow = how much it is drawn out along z, bank = foam it is given from outside, shoal 0 deep .. 1 shallow
      vec3 water(vec2 p, vec2 q, vec2 flow, float bank, float shoal, float steepK, float away, float ring) {
        vec2 w = q; w.x += .20 * sin(q.y * .21) + .09 * sin(q.y * .53 + q.x); vec2 a = w * flow; vec4 r1 = texture2D(rip, a * .27 + vec2(.011, .05) * uT), r2 = texture2D(rip, a.yx * vec2(.41, .37) + vec2(-.06, .023) * uT), lc = texture2D(rip, a * .36 + .3);
        float broad = texture2D(tex, vec2(w.x * .06, w.y * .010)).g, thin = texture2D(tex, vec2(w.x * .075, w.y * .010 - uT * .03), .6).r, lace = lc.a, web = min(r1.r, r2.r) * 2.1 + .22 * r1.r;
        vec2 sl = (r1.gb - .5) * 1.1 + (r2.bg - .5) * .9; sl.y += ring; vec3 N = normalize(vec3(-sl.x * .27, 1., -sl.y * .27)), V = normalize(cameraPosition - at);
        // body: turquoise where it is shallow, deep in the middle; the net of light lies on the bottom
        vec3 col = mix(vec3(.006, .185, .310), vec3(.035, .560, .610), clamp(shoal + .34 * (broad - .45) + .30 * sl.y, 0., 1.)); col += vec3(.10, .62, .58) * web * (.20 + .55 * shoal) * smoothstep(60., 8., away);
        // the sky lies on it, more the flatter one looks; the sun breaks into sparks
        float nv = max(dot(N, V), 0.), fr = .03 + .80 * pow(1. - nv, 4.); vec3 R = reflect(-V, N); R.y = abs(R.y); col = mix(col, heaven(R), min(.40, fr) * (1. - .6 * steepK)); float sp = max(dot(R, SUN), 0.); col += (vec3(1., .84, .52) * 1.1 * smoothstep(.990, .9985, sp) * smoothstep(.35, .7, lace + .3 * r2.r) + vec3(.9, .60, .28) * .16 * pow(sp, 18.)) * (1. - steepK);
        // foam: along the banks, a few long threads that show how fast it runs, white where it falls
        float k = bank + .28 * smoothstep(.55, 1.15, thin + .35 * broad) * (.5 + lace) + steepK * (.55 + .8 * thin);
        // the hero's wake: two arms that open behind him, torn foam between them; none while he is in the air
        vec2 h = p - hero.xy; float on = hero.z, arm = abs(abs(h.x) - (.26 + .34 * max(0., h.y + .35))), behind = smoothstep(-.55, .1, h.y), fade = smoothstep(8., .5, h.y); k += on * behind * fade * (1.0 * smoothstep(.30, .02, arm) + .52 * smoothstep(.34 + .34 * h.y, 0., abs(h.x)));
        // round the crab it boils, and his legs draw lines
        vec2 c = p - crab.xy; float r = length(c * vec2(.62, 1.)); k += crab.z * (.95 * smoothstep(3.3, 1.5, r) + .6 * smoothstep(.6, .0, abs(abs(c.x) - 2.4 - .22 * max(0., c.y))) * smoothstep(0., 1., c.y) * smoothstep(8., 1., c.y));
        float f = foam(clamp(k, 0., 1.25), lace); col = mix(col, vec3(.16, .70, .74), .45 * clamp(k, 0., 1.)); col = mix(col, mix(vec3(.50, .86, .90), vec3(.95, 1., 1.), smoothstep(.25, .8, f + .25 * (lace - .5))), f * .94);
        col += vec3(.10, .75, .95) * shield.x * exp(-dot(h, h) * .22) * (.35 + .8 * f + .5 * broad);
        float sh = max(hero.w * smoothstep(.75, .15, length(h * vec2(1., .8))), .75 * crab.w * smoothstep(3.3, 1.2, length(c * vec2(.75, 1.4)))); col *= 1. - .50 * sh; return col;
      }`;
    const head = `${GRADE}\n${GLSL}\nuniform sampler2D tex, rip; uniform vec4 hero, crab; uniform vec3 shield; varying vec3 at; varying vec3 w0; ${NOISE}\n${paint}`, tail = 'col = roadGrade(col); gl_FragColor = vec4(col, 1.);\n#include <colorspace_fragment>\n';
    this.canal = new Mesh(plane, new ShaderMaterial({ uniforms: u, vertexShader: `${GLSL} varying vec3 at, w0; ${swell} void main() { vec3 p = (modelMatrix * vec4(position, 1.)).xyz; w0 = p; float edge = smoothstep(${(WIDE + 0.35).toFixed(2)}, 3.4, abs(p.x)); p.y += swell(vec2(p.x, p.z - uRun)) * (.35 + .65 * edge) + .16 * (1. - edge); p.x *= 1. - .0 * edge; p = bent(p); at = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `${head} void main() { if (w0.z < uEnd - 1.1 && gone(gl_FragCoord.xy)) discard; float away = -w0.z, bank = 1.10 * smoothstep(3.85, 4.95, abs(w0.x) + .60 * (vn(vec2((w0.z - uRun) * .55, uT * .7 + w0.x)) - .5)); float ax = abs(w0.x); vec3 col = water(w0.xz, vec2(w0.x, w0.z - uRun), vec2(1., .42), bank, smoothstep(1.3, 4.5, ax + .5 * sin((w0.z - uRun) * .17)), steep(w0.z), away, 0.); col = mix(col, mist.rgb, smoothstep(45., 135., away) * .92); ${tail} }` })); this.canal.frustumCulled = false; this.canal.renderOrder = -4;
    // the basin: calm rings, always in front of where the canal ends
    const round = new PlaneGeometry(150, 110, 60, 60); round.rotateX(-Math.PI / 2); round.translate(0, 0, -55);
    this.basin = new Mesh(round, new ShaderMaterial({ uniforms: u, vertexShader: `${GLSL} varying vec3 at, w0; ${swell} void main() { vec3 p = position; p.z += uEnd; w0 = p; p.y += level(p.z) - .16 + swell(vec2(p.x + uT * .4, p.z + uT * .8)) * .8; at = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `${head} void main() { if (!gone(gl_FragCoord.xy)) discard; vec2 o = w0.xz - vec2(0., uEnd - 6.6), c = w0.xz - crab.xy; float rt = length(o) - ${TERRACE.toFixed(2)}, rc = length(c * vec2(.72, 1.)), fall = smoothstep(5., 0., -(w0.z - uEnd)) * smoothstep(7., 4., abs(w0.x));
      // rings: from the crab's legs, and back from the terrace
      float ring = crab.z * .55 * sin(rc * 4.2 - uT * 4.) * smoothstep(11., 2.5, rc) * smoothstep(1., 2.4, rc) + .28 * sin(rt * 5. + uT * 1.6) * smoothstep(3.4, .3, rt), edge = smoothstep(.75, .05, rt + .12 * sin(atan(o.y, o.x) * 17. + uT)) + .42 * smoothstep(.30, .05, abs(rt - 1.25 - .12 * sin(uT * .9)));
      vec3 col = water(w0.xz, w0.xz + vec2(.25, .12) * uT, vec2(1., .8), max(fall, edge) + .30 * crab.z * smoothstep(.75, 1., sin(rc * 4.2 - uT * 4.)) * smoothstep(7., 3., rc), .14 + .7 * smoothstep(4., 0., rt), 0., -w0.z, ring); col = mix(col, mist.rgb, smoothstep(30., 95., length(w0.xz)) * .95); ${tail} }` })); this.basin.frustumCulled = false; this.basin.renderOrder = -4;
    // waves: a breaker across the canal; hollow in front, its lip thrown over towards him, lower and torn where it meets the banks
    const wave = ribbon(), vs = `${GLSL} attribute vec3 cut; attribute vec2 slope; uniform vec4 at_; uniform float k; varying vec3 q, at, nn; varying float end; ${NOISE} void main() { float s = cut.z, x = position.x * at_.w, side = abs(position.x) * 2., lump = vn(vec2(x * .7 + 3., uT * 1.1)) - .5, curl = vn(vec2(x * 1.1 + 9., uT * .9)), teeth = vn(vec2(x * 3.6, uT * 3.)) - .5; end = side;
      float top = ${WAVE.high.toFixed(2)} * (1. + .22 * lump) * k * mix(1., .30, smoothstep(.80, 1., side) * smoothstep(.80, 1., side)), lip = smoothstep(.72, 1., s) * smoothstep(1.9, 1.05, s); vec2 c = cut.xy; c += lip * vec2(.20 * (curl - .5), -.10 * curl + .09 * teeth) + vec2(.16 * lump - .35 * side * side, 0.);
      q = vec3(x, s, c.y); nn = vec3(-.5 * lump, slope.y, slope.x); vec3 p = bent(vec3(at_.x + x, at_.y + c.y * top + .07, at_.z + c.x * mix(.6, 1., k))); at = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
    for (let i = 0; i < WAVES; i++) { const m = new Mesh(wave, new ShaderMaterial({ uniforms: { ...u, at_: { value: new Vector4() }, k: { value: 0 }, gold: { value: 1 } }, side: DoubleSide, transparent: true, depthWrite: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: vs,
      fragmentShader: `${GRADE}\n${GLSL}\nuniform sampler2D tex, rip; uniform vec4 at_; uniform float k, gold; varying vec3 q, at, nn; varying float end; ${NOISE}
      void main() { float x = q.x, s = q.y, up = clamp(s, 0., 1.), bow = x + .30 * up * up * sin(x * .8), front = step(s, 1.0), back = smoothstep(1.9, 2.3, s);
        // strands are drawn up the hollow face and over the lip
        float st = texture2D(tex, vec2(bow * .10, s * .17 - uT * .36)).r, st2 = texture2D(tex, vec2(bow * .21 + .4, s * .22 - uT * .5)).r, b = texture2D(tex, vec2(x * .05, s * .12 - uT * .2)).g; vec4 r = texture2D(rip, vec2(x * .30, s * .42 - uT * .55)), l2 = texture2D(rip, vec2(x * .22 + .4, s * .36 - uT * .22)); float lace = mix(r.a, l2.a, .5) * 1.25;
        vec3 N = normalize(nn + vec3((r.g - .5) * .9, (r.b - .5) * .5, 0.)), V = normalize(cameraPosition - at);
        // deep at the foot, lit from behind where it is thin
        vec3 c = mix(vec3(.006, .24, .33), vec3(.02, .46, .52), smoothstep(.1, .55, up + .3 * b)); c = mix(c, vec3(.10, .90, .80), smoothstep(.38, .78, up) * (.75 + .5 * b)); c *= mix(1., .62, smoothstep(.80, .97, s) * front); c = mix(c, vec3(.50, .97, .94), .55 * smoothstep(.50, .95, st) + .30 * smoothstep(.55, 1., st2));
        float fr = .04 + .5 * pow(1. - abs(dot(N, V)), 3.); c = mix(c, vec3(.60, .86, .96), fr * .7 * (1. - front * .5)); c += vec3(1., .95, .8) * .8 * smoothstep(.93, .99, dot(N, normalize(V + vec3(.40, .75, .2)))) * smoothstep(.9, 1.1, s + .6);
        // foam at the foot, on the rim of the lip, all over the back
        float kf = max(max(1.15 * smoothstep(.34, .06, s), 1.1 * smoothstep(.90, 1.02, s) * smoothstep(1.34, 1.10, s)), max(1.05 * smoothstep(1.55, 1.85, s) * smoothstep(3., 2., s), 1.1 * smoothstep(.84, .97, end))), f = smoothstep(0., .28, lace - 1.02 + kf * 1.15); vec3 snow = mix(vec3(.46, .82, .90), vec3(.97, 1., 1.), smoothstep(.2, .75, f * .6 + lace * .5)); snow *= mix(1., .86, smoothstep(1., .9, s) * front * smoothstep(.6, .8, s)); c = mix(c, snow, f);
        // its crest is gold: jump
        float n = r.a * .5 + vn(vec2(x * 3.1, s * 5. - uT * 3.)) * .5, e = abs(s - 1.50 + .16 * (n - .5)), line = smoothstep(.27, .18, e), hot = smoothstep(.15, .03, abs(s - 1.52 + .2 * (n - .5))) * smoothstep(.35, .65, n); c = mix(c, vec3(1., .60, .05), .97 * line * gold); c = mix(c, vec3(1.25, 1.05, .55), hot * gold); c += vec3(1., .5, .08) * gold * .16 * smoothstep(.45, .9, up) * front;
        float a = smoothstep(0., .08, k) * smoothstep(1., .93, end + .10 * (1. - lace)) * smoothstep(0., .22, s - .12 * (1. - lace)) * smoothstep(3., 2.6, s); c = roadGrade(c); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n gl_FragColor *= a; if (a < .02) discard; }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 1; this.waves.push(m); }
  }
  update(v: SlideView, a: Air) {
    const u = this.u, h = v.hero, c = v.crab, air = Math.max(0, 1 - h.y * 2.2); u.hero.value.set(h.x, 0.05, air * Math.min(1, v.speed / 9 + (v.end < Infinity ? 0 : 0.15)), 0.35 + 0.65 * air); u.crab.value.set(a.crab.root.x - a.way.x(c.z), c.z, Math.max(0, 1 - c.y), Math.max(0.25, 1 - 0.4 * c.y)); u.shield.value.x = a.flash;
    const pool = v.end < Infinity; this.basin.visible = pool; this.canal.visible = v.end === Infinity || v.end - v.run > -14;
    let n = 0; for (const o of v.things) { if (o.what !== 'wave' || o.state === 'warn' || n >= WAVES) continue; const m = this.waves[n++], w = (m.material as ShaderMaterial).uniforms; m.visible = true; const come = o.state === 'come' ? Math.min(1, (o.z - (c.z + 1)) / 1.6 + 0.25) : Math.max(0, 1 - o.z / 5); w.at_.value.set(0, 0, o.z, pool ? 15 : WIDE * 2 + 0.5); w.k.value = Math.max(0, come); w.gold.value = o.state === 'come' ? 1 : 0.15; } for (; n < WAVES; n++) this.waves[n].visible = false;
  }
}
export const MIST = new Color('#a9d3ea');
