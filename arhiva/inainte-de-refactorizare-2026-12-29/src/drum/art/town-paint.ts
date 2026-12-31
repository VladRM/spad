/**
 * How the town is painted. Everything but the road uses one shader with light of its own; the light of lamps and windows comes from two strips of texture along the road:
 *   uLamps  512 points on 128 units, r / g = lamps at x < 0 / x > 0, sharp: what a wet road reflects
 *   uGlow   128 points on 128 units, r / g = light a lamp throws round itself, b / a = how far the windows of a side have woken up (0..1, over time)
 * so a thousand windows and stones cost nothing but a look into them. Kinds of surface (blender/drum_town.py): see KIND.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, DataTexture, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, RepeatWrapping, RGBAFormat, ShaderMaterial, type IUniform, type Material, type Mesh, type Object3D, type ShaderMaterialParameters } from 'three';
import { clamp01, type Model } from '../../joc/art/load.ts';

export const LONG = 128, SHARP = 512;
export type Uniforms = Record<string, IUniform>;
export const OUT = '\n#include <colorspace_fragment>\n';
export const hash = (n: number) => { const x = Math.sin(n * 91.345 + 47.853) * 47453.5453; return x - Math.floor(x); };
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;

/** Tileable: r broad, g fine, b patches. */
export function noiseTexture() {
  const N = 256, out = new Uint8Array(N * N * 4).fill(255);
  for (const [seed, w0, oct, at] of [[11, 4, 5, 0], [23, 20, 3, 1], [37, 4, 3, 2]]) {
    const r = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, amp *= 0.5) {
      const w = w0 << o, g = Float32Array.from({ length: w * w }, dice(seed + o * 17)); sum += amp;
      for (let y = 0; y < N; y++) { const fy = y / N * w, y0 = fy | 0, b = fy - y0, v = b * b * (3 - 2 * b), a0 = y0 * w, a1 = (y0 + 1) % w * w; for (let x = 0; x < N; x++) { const fx = x / N * w, x0 = fx | 0, a = fx - x0, u = a * a * (3 - 2 * a), x1 = (x0 + 1) % w; r[y * N + x] += amp * ((g[a0 + x0] * (1 - u) + g[a0 + x1] * u) * (1 - v) + (g[a1 + x0] * (1 - u) + g[a1 + x1] * u) * v); } }
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + at] = clamp01((r[i] / sum - 0.5) * 1.7 + 0.5) * 255;
  }
  const t = new DataTexture(out, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** One strip of light along the road; the code writes into `data`. */
export function strip(n: number, mips: boolean) {
  const t = new DataTexture(new Uint8Array(n * 4), n, 1, RGBAFormat); t.wrapS = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; t.generateMipmaps = mips; t.needsUpdate = true; return t;
}
export const blank = () => { const e = document.createElement('canvas'); e.width = e.height = 4; return new CanvasTexture(e); };

const KIND: Record<string, number> = { paint: 0, metal: 1, gloss: 2, glow: 3, joint: 4, wall: 5, cloth: 6, glass: 7 };
/** Everything of a node in one geometry. Windows and lamps get, instead of a colour, their place on the pane (r, g = 0..1) and their number (b). `plain`: glow keeps its colour (models of the guards' arena). */
export function melt(m: Model, name: string, plain = false) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [];
  m.part(name).traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, a = g.attributes, first = pos.length / 3, n = a.position.count;
    for (let i = 0; i < n; i++) { pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); kind.push(k); }
    if (plain || (k !== 3 && k !== 7)) return;
    // one pane = one number: its box, and from it the place of every point
    const box = new Map<number, number[]>(), num = (i: number) => Math.round(a.color.getX(i) * 32);
    for (let i = 0; i < n; i++) { const b = box.get(num(i)) ?? [9e9, -9e9, 9e9, -9e9, 9e9, -9e9]; for (let c = 0; c < 3; c++) { const q = pos[(first + i) * 3 + c]; b[c * 2] = Math.min(b[c * 2], q); b[c * 2 + 1] = Math.max(b[c * 2 + 1], q); } box.set(num(i), b); }
    for (let i = 0; i < n; i++) { const b = box.get(num(i))!, j = (first + i) * 3, c = b[1] - b[0] >= b[5] - b[4] ? 0 : 2; col[j] = (pos[j + c] - b[c * 2]) / Math.max(0.01, b[c * 2 + 1] - b[c * 2]); col[j + 1] = (pos[j + 1] - b[2]) / Math.max(0.01, b[3] - b[2]); col[j + 2] = num(i); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 1)); g.computeBoundingSphere(); return g;
}

/** Many of one model. `who`: x = its number 0..1, y = roof, z = wall, w = lamp: its light; house: 1 in the second row. */
export class Herd {
  readonly mesh: InstancedMesh; private readonly who: InstancedBufferAttribute; n = 0;
  constructor(g: BufferGeometry, m: Material, most: number) {
    const own = new BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); this.who = new InstancedBufferAttribute(new Float32Array(most * 4), 4); own.setAttribute('who', this.who);
    this.mesh = new InstancedMesh(own, m, most); this.mesh.frustumCulled = this.mesh.castShadow = this.mesh.receiveShadow = false; this.mesh.setMatrixAt(0, new Matrix4().makeScale(0, 0, 0)); this.mesh.count = 1;
  }
  begin() { this.n = 0; }
  add(m: Matrix4, x = 0, y = 0, z = 0, w = 0) { if (this.n >= this.who.count) return; this.mesh.setMatrixAt(this.n, m); this.who.setXYZW(this.n++, x, y, z, w); }
  /** `keep`: show it even when empty (once, so that nothing has to be made ready later). */
  end(keep = false) { if (keep && !this.n) this.add(NOTHING); this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = this.who.needsUpdate = true; }
}
const NOTHING = new Matrix4().makeScale(0, 0, 0);

/** Air and light, for every shader of the town. uFog: near, far. calm(): low evening mist at the far end of the street, round the point where the road vanishes: lamps, washing and windows sink into one quiet dusk there, a stage for whoever comes. v = from the eye to the place; the houses at the sides and everything near stay as they are. */
export const AIR = `
  uniform vec3 uHaze, uSun; uniform vec2 uFog; uniform float uDawn, uCalm;
  vec3 air(vec3 e) { float f = max(0., e.z); f *= f; f *= f; return uHaze * (.94 + .12 * f) + uSun * f * f * (.02 + .16 * uDawn); }
  float fog(float d) { return smoothstep(uFog.x, uFog.y, d); }
  vec3 calm(vec3 c, vec3 v) { float d = length(v), z = max(v.z, .01), a = v.x / z, h = v.y / z + .012 * sin(a * 31.) + .007 * sin(a * 67. + 2.); float k = uCalm * smoothstep(19., 33., d) * step(.01, v.z) * (1. - smoothstep(.13, .30, abs(a))) * (1. - smoothstep(.03, .17, h)); return mix(c, uHaze * mix(.50, .82, smoothstep(-.03, .12, h)), k * .94); }`;
export const LAMPS = `
  uniform sampler2D uLamps, uGlow, uNoise;
  const vec3 BLUE = vec3(.46, .90, 1.), WARM = vec3(1., .70, .46);
  vec4 glowAt(float z) { vec4 g = texture2D(uGlow, vec2(z / ${LONG}., .5)); return vec4(g.rg * 2., g.ba); }
  float h1(float n) { return fract(sin(n * 127.1 + 3.7) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }`;

export type Coat = 'house' | 'lamp' | 'ring' | 'fan' | 'gate' | 'far' | 'kerb';
/** The gate and the ring with its watchers are the goal: no mist on them. */
const CALM = '\n#if !defined(GATE) && !defined(RING) && !defined(FAN)\n gl_FragColor.rgb = calm(gl_FragColor.rgb, vW - cameraPosition);\n#endif\n';
/** The paint of everything that stands. */
export function paint(coat: Coat, u: Uniforms, more: ShaderMaterialParameters = {}) {
  return new ShaderMaterial({
    uniforms: { ...u }, vertexColors: true, defines: { [coat.toUpperCase()]: 1 }, ...more,
    vertexShader: `attribute float kind; attribute vec4 who; uniform float uT, uWind, uTorch[9]; uniform vec4 uArena; varying vec3 vC, vN, vW, vL, vF; varying float vK, vLit; varying vec4 vWho;
      void main() { mat4 m = modelMatrix; vec3 p = position;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vC = color; vK = kind; vL = position; vF = normal; vLit = 0.;
        #if defined(USE_INSTANCING)
          vWho = who;
        #else
          vWho = vec4(.37, .5, .5, 0.);
        #endif
        if (kind > 5.5 && kind < 6.5) { float a = clamp((6.4 - p.y) * .5, 0., 1.), f = uWind + m[3].z * .7; p.z += a * (.10 * sin(f - p.x * 1.6 - p.y * 2.) + .05 * sin(f * 1.7 + p.y * 4.)); }
        #ifdef LAMP
          vLit = who.w;
        #endif
        #ifdef RING
          vLit = kind > 6.5 ? uTorch[int(color.b + .5)] : 0.;
        #endif
        vN = normalize(mat3(m) * normal); vec4 w = m * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${AIR} ${LAMPS} uniform float uT, uOpen, uFlash, uShare, uWon, uFan[3], uFanLook[3]; uniform vec3 uUp, uDown, uKey, uRoof[4], uWall[4]; uniform vec4 uArena; varying vec3 vC, vN, vW, vL, vF; varying float vK, vLit; varying vec4 vWho;
      const vec3 KEY = vec3(.42, .66, -.62);
      float line(float a, float w, float px) { return 1. - smoothstep(w, w + px * 1.5 + .012, a); }
      void main() {
        vec3 v = vW - cameraPosition; float d = length(v); vec3 e = v / d, n = normalize(vN), c = vC, A = air(e); float haze = fog(d), px = d * .0011, mx = smoothstep(-1.5, 1.5, vW.x);
        vec4 g = glowAt(vW.z); float lamp = mix(g.r, g.g, mx), home = mix(g.b, g.a, mx), toRoad = vW.x < 0. ? n.x : -n.x;
        #ifdef FAR
          lamp = home = 0.;
          #ifdef USE_INSTANCING
            haze = .52 + .30 * (1. - smoothstep(-6., 3., vL.y));
          #else
            haze = .50 + .50 * (1. - smoothstep(1.5, 14., vL.y));
          #endif
        #endif
        #ifdef KERB
          if (uArena.y > .5 && abs(vW.z - uArena.x) < 6.42) discard;
          float cut = abs(fract(vW.z / 1.3) - .5) * 1.3, stone = h1(floor(vW.z / 1.3 + .5) + (vW.x > 0. ? 71. : 0.)); c = vec3(.27, .245, .32) * (.82 + .36 * stone); c *= 1. - .6 * line(.65 - cut, .03, px); n.z += (1. - smoothstep(.0, .10, .65 - cut)) * sign(fract(vW.z / 1.3) - .5) * -.7; n = normalize(n);
        #endif
        #ifdef FAN
          if (vK > 2.5 && vK < 3.5) {
            // a face of light: he watches, is afraid, is glad
            int i = int(vWho.x + .5); float mood = uFan[i], look = uFanLook[i]; vec2 q = (vC.rg - .5) * vec2(2., 1.45); float s = sign(q.x), blink = step(.97, fract(uT * .23 + vWho.x * .37)), eyes; vec2 p = vec2(abs(q.x) - .36, q.y - .12);
            float open_ = length(p * vec2(1., 1. - .8 * blink) - vec2(look * .10 * s, 0.)), glad = abs(length(p + vec2(0., .10)) - .20) + step(p.y, -.10) * .3, scared = length(p * vec2(1.05, .85));
            eyes = mood > .5 ? 1. - smoothstep(.055, .085, glad) : mood < -.5 ? (1. - smoothstep(.24, .27, scared)) * smoothstep(.09, .12, length(p - vec2(look * .08 * s, -.02))) : 1. - smoothstep(.16, .19, open_);
            float mouth = mood > .5 ? (1. - smoothstep(.17, .20, length((q - vec2(0., -.20)) * vec2(.8, 1.)))) * step(q.y, -.19) : mood < -.5 ? 1. - smoothstep(.035, .055, abs(q.y + .38 + .05 * sin(q.x * 24.))) + step(.2, abs(q.x)) * -2. : 1. - smoothstep(.03, .05, abs(q.y + .30 + .12 * q.x * q.x)) + step(.12, abs(q.x)) * -2.;
            c = mix(vec3(.012, .011, .03), vec3(.62, .95, 1.), clamp(max(eyes, mouth), 0., 1.)); gl_FragColor = vec4(mix(c, A, haze), 1.); ${CALM}${OUT} return; }
          if (vK > 1.5 && vK < 2.5) c *= vWho.y < .5 ? vec3(.80, .78, .84) : vWho.y < 1.5 ? vec3(.36, .60, .60) : vec3(.74, .48, .50);
        #endif
        #ifdef GATE
          if (vK > 2.5 && vK < 3.5) { c = mix(vec3(.10, .075, .12), vec3(1., .80, .62), .12 + .88 * uOpen); gl_FragColor = vec4(mix(c, A, haze * .8), 1.); ${CALM}${OUT} return; }
          if (vK > 1.5 && vK < 2.5) c *= vec3(.17, .055, .14); if (vK > .5 && vK < 1.5) c = mix(c, vec3(dot(c, vec3(.4, .4, .2))), .35) * vec3(.60, .52, .56);
        #endif
        if (vK > 6.5) {
          // glass of a lamp
          float lit = clamp(vLit, 0., 1.), over = max(0., vLit - 1.); vec3 cold = vec3(.050, .055, .135) + vec3(.10, .11, .24) * smoothstep(.55, 1., vC.g) * .6 + .10 * uKey * pow(1. - abs(dot(n, e)), 2.);
          c = mix(cold, mix(BLUE * .95, vec3(.90, 1., 1.), clamp(.55 + .45 * -dot(n, e) + over, 0., 1.)) * (1. + .5 * over), lit); gl_FragColor = vec4(mix(c, A, haze * mix(1., .55, lit * step(d, uFog.y * .9))), 1.); ${CALM}${OUT} return; }
        if (vK > 2.5 && vK < 3.5) {
          // a window: its own moment, its own colour; some have somebody in them
          float id = vC.b + floor(vWho.x * 997.) * 1.37, r = h1(id), late = h1(id + 5.1), t = clamp(max(home * 2. - late, (uShare - h1(id + 3.3)) * 14.), 0., 1.), b = t - 1., on = t <= 0. ? 0. : 1. + 2.4 * b * b * b + 1.4 * b * b + .55 * sin(3.14159 * t) * (1. - t);
          #if defined(FAR)
            on = .55; r = .3;
          #endif
          vec2 q = vC.rg; vec3 warm = r < .40 ? vec3(1., .80, .60) : r < .68 ? vec3(1., .64, .47) : vec3(.50, .90, 1.);
          float bar = max(line(abs(q.x - .5), .035, px * .9), line(abs(q.y - .52), .026, px * .8)); bar *= 1. - smoothstep(35., 60., d);
          vec3 off = vec3(.020, .026, .080) + (uUp * .10 + .012) * smoothstep(.2, 1., q.y) + uKey * .10 * smoothstep(.09, .0, abs(q.x + q.y * .35 - .75)); off = mix(off, vec3(.030, .024, .046), bar);
          float curtain = smoothstep(.30, .06, min(q.x, 1. - q.x) + .10 * q.y), alive = 1.; vec3 lit = warm * (.72 + .42 * exp(-3. * dot(q - vec2(.5, .42), q - vec2(.5, .42)))) * (1. - .26 * curtain * step(.35, h1(id + 9.)));
          float who = h1(id + 2.3);
          if (who > .84) alive = .86 + .14 * sin(uT * 7. + id) * sin(uT * 4.3 + id * 3.);
          #if !defined(FAR)
            if (who < .13 && d < 46. && vWho.w < .2 && vC.b > 1.5) { vec2 s = (q - vec2(.47, .0)) * vec2(1., 1.35); float w = .06 * sin(uT * 2.2 + id), a = 1.0 + .55 * sin(uT * 8. + id), hd = length(s - vec2(w * .5, .50)) - .165; vec2 sh = vec2(.17 + w * .3, .26), hand = sh + vec2(cos(a), sin(a)) * .30, ab = hand - sh, ap = s - sh; float arm = length(ap - ab * clamp(dot(ap, ab) / dot(ab, ab), 0., 1.)) - .040, body = length((s - vec2(w * .3, .06)) * vec2(1., .8)) - .23, ant = length(vec2(s.x - w * .5, max(0., abs(s.y - .69) - .05))) - .016;
              float shape = 1. - smoothstep(-.008, .014, min(min(hd, arm), min(body, ant))); lit = mix(lit, lit * vec3(.13, .10, .20), shape); }
          #endif
          lit = mix(lit, lit * vec3(.30, .22, .26), bar); c = mix(off, lit * 1.06, clamp(on * alive, 0., 1.)) + lit * max(0., on - 1.) * 1.3;
          gl_FragColor = vec4(mix(c, A, haze * mix(1., .72, clamp(on, 0., 1.) * step(haze, .995))), 1.); ${CALM}${OUT} return; }

        // ───── stone, plaster, wood, tiles
        home = max(home, .30 * uShare); float metal = step(.5, vK) * step(vK, 1.5); vec2 q = abs(vF.x) > abs(vF.z) ? vL.zy : vL.xy; vec4 t = texture2D(uNoise, q * .13 + vWho.x * 7.); float near_ = 1. - smoothstep(14., 40., d);
        #if defined(HOUSE)
          if (vK > 4.5 && vK < 5.5) {
            vec3 w = mix(uWall[0], uWall[1], smoothstep(.0, .33, vWho.z)); w = mix(w, uWall[2], smoothstep(.33, .66, vWho.z)); w = mix(w, uWall[3], smoothstep(.66, 1., vWho.z)); c *= w;
            // the plaster has come off here and there
            float bare = smoothstep(.56, .60, -.09 * step(.6, vWho.z) * step(.3, vWho.y) + t.b + .10 * t.g + .05 * (1. - q.y * .2)); vec2 b = vec2(q.x / .62, q.y / .30); b.x += .5 * mod(floor(b.y), 2.); vec2 f = abs(fract(b) - .5); float joint_ = max(line((.5 - f.x) * .62, .018, px), line((.5 - f.y) * .30, .018, px));
            vec3 brick = vec3(.30, .20, .24) * (.75 + .5 * h2(floor(b))) * dot(vC, vec3(.4)) * (1. - .45 * joint_); c = mix(c, brick, bare * near_); c *= 1. - .35 * near_ * smoothstep(.05, .0, abs(t.b + .10 * t.g + .05 * (1. - q.y * .2) - .56)); }
          else if (vK > 1.5 && vK < 2.5) {
            vec3 r = mix(uRoof[0], uRoof[1], smoothstep(.0, .33, vWho.y)); r = mix(r, uRoof[2], smoothstep(.33, .66, vWho.y)); r = mix(r, uRoof[3], smoothstep(.66, 1., vWho.y)); c *= r;
            float row = vL.y * 2.3, i = floor(row), x = q.x * 1.7 + .5 * mod(i, 2.), f = fract(row), tile = h2(vec2(floor(x), i + vWho.x * 9.)); c *= mix(1., (.80 + .42 * tile) * (.62 + .42 * smoothstep(.0, .22, f) + .10 * f) * (1. - .45 * line(.5 - abs(fract(x) - .5), .03, px)), near_ * step(n.y, .97)); }
        #endif
        c *= .84 + .32 * t.r * (.7 + .6 * t.g);
        vec3 light = mix(uDown, uUp, n.y * .5 + .5) + uKey * max(0., dot(n, KEY)) + vec3(.35, .33, .62) * uFlash * max(0., n.y * .6 + n.z * -.3 + .2);
        // lamps shine on the fronts, windows on their surroundings
        float high = vW.y - 3.3, off_ = max(0., abs(vW.x) - 4.6); float beam = exp(-high * high * .11) * exp(-off_ * .30) * (.24 + .76 * max(0., toRoad) + .26 * abs(n.z)); 
        #ifdef LAMP
          beam *= .4;
        #endif
        light += BLUE * lamp * beam * .72 + WARM * home * (.12 + .34 * max(0., toRoad)) * exp(-off_ * .2) * (1. - .5 * smoothstep(5., 10., vW.y));
        #ifdef LAMP
          { float r = distance(vL, vec3(0., 3.46, .62)); light += BLUE * vLit * .75 / (1. + r * r * 2.6); }
        #endif
        #if defined(RING) || defined(FAN)
          { vec2 in2 = normalize(vec2(0., uArena.x) - vW.xz); light += BLUE * uWon * (.22 + .62 * max(0., dot(n.xz, in2)) + .3 * max(0., n.y)) * .9 + uUp * .25; }
        #endif
        #ifdef GATE
          { float k = max(0., dot(n, vec3(0., .1, 1.))) + .55 * max(0., -sign(vW.x) * n.x) * smoothstep(9., 3.5, abs(vW.x)); light += mix(vec3(1., .66, .62), BLUE, .3) * uOpen * k * 1.0; }
        #endif
        vec3 r = reflect(e, n); float edge = 1. - max(0., -dot(n, e)); edge *= edge * edge;
        light += metal * (uUp * 1.3 * pow(max(0., r.y), 2.) + BLUE * lamp * .45 * pow(max(0., -toRoad * 0. + (vW.x < 0. ? r.x : -r.x)), 3.) + uSun * uDawn * .5 * pow(max(0., r.z), 4.)); light += (uHaze * .55 + uSun * uDawn * .45) * edge * smoothstep(-.3, .7, n.y);
        #ifdef HOUSE
          // dark fronts, lighter road: the hero and the signs stand out; light brings the colours back
          light *= mix(.68, 1., clamp(home * 1.3 + lamp * .5 + uDawn * .8 + uOpen, 0., 1.));
        #endif
        c *= light; float back = step(.5, vWho.w);
        #ifdef HOUSE
          haze = mix(haze, max(haze, .34 + .5 * haze), back); c *= mix(1., .82, back);
        #endif
        gl_FragColor = vec4(mix(c, A, haze), 1.); ${CALM}${OUT} }`,
  });
}
