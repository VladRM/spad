/**
 * The water: the canal, the basin and the waves the crab throws. Painted by metres of canal, so it rushes past; it knows the banks (foam), the hero (a wake that opens behind him), the crab (it boils round his legs), the steps (it falls white) and the shadows of both.
 */
import { CanvasTexture, Color, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector3, Vector4, type Texture } from 'three';
import { random } from '../../comun/util.ts';
import { GRADE } from '../../drum-nou/view/grade.ts';
import { WIDE, type SlideView } from '../types.ts';
import type { Air } from '../view/part.ts';
import { GLSL } from '../view/way.ts';

/** Tileable: r = thin strands, g = broad sheets, b = torn foam (after src/cascada/art/water.ts). */
export function streaks(): Texture {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, img = g.createImageData(W, H), rnd = random(9), ch = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)];
  const add = (a: Float32Array, n: number, l0: number, l1: number, w0: number, w1: number, k0: number, k1: number, wave: number) => { for (let s = 0; s < n; s++) { const x = rnd() * W, y = rnd() * H, l = l0 + rnd() * (l1 - l0), w = w0 + rnd() * (w1 - w0), k = k0 + rnd() * (k1 - k0), ph = rnd() * 6.28, m = Math.ceil(w * 2.4); for (let j = -l | 0; j < l; j++) { const cx = x + wave * Math.sin(j * 0.035 + ph), e = (1 - (j / l) ** 2) ** 2 * k, row = ((y + j + H * 4 | 0) % H) * W; for (let i = -m; i <= m; i++) a[row + ((cx + i + W * 4 | 0) % W)] += e * Math.exp(-i * i / (w * w)); } } };
  add(ch[0], 330, 30, 190, 0.8, 2.4, 0.25, 0.8, 1.5); add(ch[1], 90, 90, 250, 6, 17, 0.2, 0.55, 5); add(ch[2], 700, 5, 26, 2, 7, 0.15, 0.55, 3);
  for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) img.data[i * 4 + k] = 255 * Math.min(1, ch[k][i] * [0.8, 0.62, 0.5][k]); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}
export const NOISE = 'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }';
const LONG = 150, BACK = 9, WAVES = 2;
/** A wave: height, how far it leans over towards the hero. */
export const WAVE = { high: 1.16 };

export class Water {
  readonly tex = streaks(); readonly canal: Mesh; readonly basin: Mesh; readonly waves: Mesh[] = []; private readonly u;
  constructor(way: Air['way']) {
    const u = this.u = { ...way.u, tex: { value: this.tex }, hero: { value: new Vector4() }, crab: { value: new Vector4() }, power: { value: 1 }, glint: { value: 0 }, shield: { value: new Vector3() } }, plane = new PlaneGeometry(WIDE * 2 + 0.7, LONG, 10, 300); plane.rotateX(-Math.PI / 2); plane.translate(0, 0, BACK - LONG / 2);
    const swell = 'float swell(vec2 p) { return .055 * sin(p.y * .9 + p.x * .7) + .04 * sin(p.y * 1.7 - p.x * 1.3 + 2.) + .03 * sin(p.y * 3.1 + p.x * 2.1); }';
    const paint = `
      vec3 water(vec2 p, vec2 q, float speed, float bank, float steepK, float away) {
        // p = where it is in the world, q = where on the running water. Long strokes along the current, darker troughs, white crests
        vec2 w = q; w.x += .22 * sin(q.y * .21) + .1 * sin(q.y * .53 + q.x);
        float broad = texture2D(tex, vec2(w.x * .06, w.y * .010)).g, broad2 = texture2D(tex, vec2(w.x * .12 + .3, w.y * .021 + uT * .05)).g, side = texture2D(tex, vec2(w.x * .06 + .012, w.y * .010)).g, thin = texture2D(tex, vec2(w.x * .085, w.y * .013 - uT * .06), .8).r, f = texture2D(tex, vec2(w.x * .11, w.y * .05)).b, f2 = texture2D(tex, vec2(w.x * .23 + .5, w.y * .09 + uT * .2)).b;
        float body = broad * .6 + broad2 * .55, relief = clamp((side - broad) * 6., -1., 1.), white = .62 * smoothstep(.70, 1.25, thin * .8 + body * .45) + .3 * smoothstep(.62, .95, f * .8 + broad2 * .4);
        white += bank * (.25 + 1.0 * f2 + .5 * f); white += steepK * (.45 + 1.1 * thin + .5 * f);
        // the hero's wake: two white arms that open behind him, and foam between them; none while he is in the air
        vec2 h = p - hero.xy; float on = hero.z, arm = abs(abs(h.x) - (.28 + .34 * max(0., h.y + .35))), behind = smoothstep(-.55, .1, h.y); white += on * behind * (1.5 * smoothstep(.34, .03, arm) * (.4 + f2 * 1.2) + .55 * smoothstep(.3 + .34 * h.y, 0., abs(h.x)) * (.2 + f)) * smoothstep(9., .5, h.y);
        // round the crab it boils
        vec2 c = p - crab.xy; float r = length(c * vec2(.62, 1.)), boil = crab.z * smoothstep(3.6, 1.6, r + .5 * vn(q * 1.7 + uT)) * (.35 + 1.1 * f2); white += boil; white += crab.z * smoothstep(.55, .0, abs(abs(c.x) - 2.2 - .28 * max(0., c.y))) * smoothstep(0., 1., c.y) * smoothstep(9., 1., c.y) * (.2 + f);
        white = clamp(white, 0., 1.3);
        vec3 deep = vec3(.010, .135, .200), mid = vec3(.035, .330, .430), pale = vec3(.26, .68, .80), col = mix(deep, mid, smoothstep(.2, 1., body + relief * .25)); col = mix(col, pale, smoothstep(.1, .75, white) * .8 + .12 * smoothstep(.3, .9, relief)); col = mix(col, vec3(.86, .97, 1.), smoothstep(.55, 1.2, white));
        // sky on the far water; golden pieces of the low sun on both sides
        float gl = pow(clamp(thin * .75 + broad2 * .55, 0., 1.), 5.) * smoothstep(1.2, 2.6, abs(p.x)); col += vec3(1., .72, .34) * gl * .75 * (1. - .7 * steepK); col = mix(col, vec3(.40, .70, .86), .42 * smoothstep(8., 70., away));
        col += vec3(.10, .75, .95) * shield.x * exp(-dot(h, h) * .22) * (.35 + .8 * white + .5 * broad2);
        float sh = max(hero.w * smoothstep(.75, .15, length(h * vec2(1., .8))), .75 * crab.w * smoothstep(3.3, 1.2, length(c * vec2(.75, 1.4)))); col *= 1. - .55 * sh; return col;
      }`;
    const head = `${GRADE}\n${GLSL}\nuniform sampler2D tex; uniform vec4 hero, crab; uniform vec3 shield; varying vec3 at; varying vec3 w0; ${NOISE}\n${paint}`, tail = 'col = roadGrade(col); gl_FragColor = vec4(col, 1.);\n#include <colorspace_fragment>\n';
    this.canal = new Mesh(plane, new ShaderMaterial({ uniforms: u, vertexShader: `${GLSL} varying vec3 at, w0; ${swell} void main() { vec3 p = (modelMatrix * vec4(position, 1.)).xyz; w0 = p; float edge = smoothstep(${(WIDE + 0.35).toFixed(2)}, 3.4, abs(p.x)); p.y += swell(vec2(p.x, p.z - uRun)) * (.35 + .65 * edge) + .16 * (1. - edge); p.x *= 1. - .0 * edge; p = bent(p); at = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `${head} void main() { if (w0.z < uEnd - 1.1 && gone(gl_FragCoord.xy)) discard; float away = -w0.z, bank = smoothstep(3.55, 4.75, abs(w0.x) + .25 * vn(vec2(w0.z - uRun, uT * 2.))); vec3 col = water(w0.xz, vec2(w0.x, w0.z - uRun), 1., bank, steep(w0.z), away); col = mix(col, mist.rgb, smoothstep(45., 135., away) * .92); ${tail} }` })); this.canal.frustumCulled = false; this.canal.renderOrder = -4;
    // the basin: calm rings, always in front of where the canal ends
    const round = new PlaneGeometry(150, 110, 60, 60); round.rotateX(-Math.PI / 2); round.translate(0, 0, -55);
    this.basin = new Mesh(round, new ShaderMaterial({ uniforms: u, vertexShader: `${GLSL} varying vec3 at, w0; ${swell} void main() { vec3 p = position; p.z += uEnd; w0 = p; p.y += level(p.z) - .16 + swell(vec2(p.x + uT * .4, p.z + uT * .8)) * .8; at = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `${head} void main() { if (!gone(gl_FragCoord.xy)) discard; vec2 q = vec2(w0.z * .35 + uT * .35, w0.x * 1.1 + uT * .5); float fall = smoothstep(5., 0., -(w0.z - uEnd)) * smoothstep(7., 4., abs(w0.x)); vec3 col = water(w0.xz, q, .1, fall, 0., -w0.z); col = mix(col, mist.rgb, smoothstep(30., 95., length(w0.xz)) * .95); ${tail} }` })); this.basin.frustumCulled = false; this.basin.renderOrder = -4;
    // waves: a ribbon across the canal whose crest leans over
    // u: 0 .. .14 a skirt of foam on the water, .. .6 the hollow face, .. .74 the lip that curls over towards him, then the back
    const wave = new PlaneGeometry(1, 1, 110, 34), vs = `${GLSL} uniform vec4 at_; uniform float k; varying vec2 q; varying float hi, bulge; ${NOISE} void main() { q = uv; float u = uv.y, x = position.x * at_.w, lump = vn(vec2(x * .8 + 3., uT * 1.3)) - .5, teeth = vn(vec2(x * 4.5, uT * 7.)) - .5; bulge = lump; float hh = ${WAVE.high.toFixed(2)} * (1. + .34 * lump + .28 * smoothstep(.62, 1., abs(position.x) * 2.)) * k;
      float skirt = smoothstep(.14, 0., u), face = clamp((u - .14) / .46, 0., 1.), lip = clamp((u - .6) / .14, 0., 1.), back = clamp((u - .74) / .26, 0., 1.); vec2 c = vec2(.62 + .75 * skirt - .72 * sin(face * 1.9) + .30 * face * face, hh * (pow(face, 1.35) * .93)); c += vec2(.42 * lip * (1. + .5 * lump), hh * (.12 * sin(lip * 2.6) - .10 * lip * lip) + .10 * teeth * lip); c = mix(c, vec2(-1.75, 0.), back * back * (3. - 2. * back)); c.y += hh * .30 * sin(back * 3.1416); c.x += .25 * lump * face;
      hi = c.y / max(.01, hh); vec3 p = vec3(at_.x + x, at_.y + c.y + .06 + .10 * skirt, at_.z + c.x); p = bent(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
    for (let i = 0; i < WAVES; i++) { const m = new Mesh(wave, new ShaderMaterial({ uniforms: { ...u, at_: { value: new Vector4() }, k: { value: 0 }, gold: { value: 1 } }, side: DoubleSide, transparent: true, depthWrite: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: vs,
      fragmentShader: `${GRADE}\n${GLSL}\nuniform sampler2D tex; uniform vec4 at_; uniform float k, gold; varying vec2 q; varying float hi, bulge; ${NOISE}
      void main() { float x = (q.x - .5) * at_.w, u = q.y, up = clamp((u - .14) / .46, 0., 1.), bow = x + .35 * up * up * sin(x * .8); // strands are drawn up the hollow face
        float s = texture2D(tex, vec2(bow * .11, up * .16 - uT * .42)).r, s2 = texture2D(tex, vec2(bow * .23 + .4, up * .22 - uT * .6)).r, b = texture2D(tex, vec2(x * .06, u * .2 - uT * .25)).g, f = texture2D(tex, vec2(x * .22, u * .8 - uT * .8)).b, n = vn(vec2(x * 3.1, u * 14. - uT * 6.)) * .6 + vn(vec2(x * 8., u * 26. - uT * 11.)) * .4;
        vec3 c = mix(vec3(.004, .095, .130), vec3(.012, .30, .33), smoothstep(0., .55, up + .3 * b)); c = mix(c, vec3(.06, .66, .60), smoothstep(.45, 1., up) * (.75 + .5 * bulge)); // light shines through where it is thin
        c = mix(c, vec3(.36, .88, .84), .60 * smoothstep(.50, .95, s + .12 * up) + .35 * smoothstep(.6, 1., s2)); float torn = f * .6 + n * .5;
        float crest = smoothstep(.55, .66, u + .16 * (torn - .5)) , foot = smoothstep(.27, .10, u - .16 * (torn - .4)); vec3 foam = mix(vec3(.50, .83, .90), vec3(.97, 1., 1.), smoothstep(.25, .7, torn + .15)); c = mix(c, foam, clamp(crest + foot + smoothstep(.86, .97, abs(q.x - .5) * 2. + .22 * (torn - .5)), 0., 1.));
        float line = smoothstep(.15, .06, abs(u - .60 + .12 * (torn - .5))), hot = smoothstep(.07, .0, abs(u - .60 + .10 * (torn - .5))) * smoothstep(.35, .65, n); c = mix(c, vec3(1., .62, .07), .96 * line * gold); c = mix(c, vec3(1.25, 1.05, .55), hot * gold); c += vec3(1., .5, .08) * gold * .20 * smoothstep(.55, 1., up) * (1. - crest);
        float a = smoothstep(0., .08, k) * smoothstep(1., .955, abs(q.x - .5) * 2. + .07 * (torn - .5)) * smoothstep(.0, .10, u + .10 * (torn - .55)); c = roadGrade(c); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n gl_FragColor *= a; if (a < .02) discard; }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 1; this.waves.push(m); }
  }
  update(v: SlideView, a: Air) {
    const u = this.u, h = v.hero, c = v.crab, air = Math.max(0, 1 - h.y * 2.2); u.hero.value.set(h.x, 0.05, air * Math.min(1, v.speed / 9 + (v.end < Infinity ? 0 : 0.15)), 0.35 + 0.65 * air); u.crab.value.set(a.crab.root.x - a.way.x(c.z), c.z, Math.max(0, 1 - c.y), Math.max(0.25, 1 - 0.4 * c.y)); u.shield.value.x = a.flash;
    const pool = v.end < Infinity; this.basin.visible = pool; this.canal.visible = v.end === Infinity || v.end - v.run > -14;
    let n = 0; for (const o of v.things) { if (o.what !== 'wave' || o.state === 'warn' || n >= WAVES) continue; const m = this.waves[n++], w = (m.material as ShaderMaterial).uniforms; m.visible = true; const come = o.state === 'come' ? Math.min(1, (o.z - (c.z + 1)) / 1.6 + 0.25) : Math.max(0, 1 - o.z / 5); w.at_.value.set(0, 0, o.z, pool ? 15 : WIDE * 2 + 0.5); w.k.value = Math.max(0, come); w.gold.value = o.state === 'come' ? 1 : 0.15; } for (; n < WAVES; n++) this.waves[n].visible = false;
  }
}
export const MIST = new Color('#a9d3ea');
