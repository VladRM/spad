/**
 * Where the road is broken (v.gaps; rules: docs/SALT.md): the two places over which he leaps. The ground, the kerbs and the houses step aside for them (town-road.ts, town-coat.ts, town.ts), here is what is seen in the hole.
 *   part 0   the street has fallen in: only as wide as the street, the cellars of the houses are its walls; pieces of paving lie deep down with a lamp that still glows
 *   part 1   a chasm through the whole quarter, open on both sides; the storm lives in it: lightning at the sides, never on the way
 * Nothing in them stands higher than the road: the landing is seen from far away.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4, AdditiveBlending, Color, type Object3D } from 'three';
import { damp } from '../../comun/load.ts';
import type { RoadView } from '../types.ts';
import { AIR, hash, LAMPS, OUT, type Uniforms } from './town-paint.ts';

/** Half as wide as the hole in the street; how deep it is, and the chasm; half as wide as the chasm. */
export const PIT = 5.1; const DEEP = 8.5, ABYSS = 27, WIDE = 44;
/** x, y = edge and far side of the hole in the street, z, w = of the chasm. For the ground and the kerbs. */
/** Beside the road the edge of the chasm is torn: so far back. The same line in the paint and in the rock. */
const torn = (x: number) => { const a = Math.min(1, Math.max(0, (Math.abs(x) - 3.7) / 1.6)); return a * a * (3 - 2 * a) * (0.65 + 0.35 * Math.sin(x * 1.3) + 0.25 * Math.sin(x * 2.9 + 1)); };
export const RIFT = `uniform vec4 uGaps; float torn(float x) { return smoothstep(3.7, 5.3, abs(x)) * (.65 + .35 * sin(x * 1.3) + .25 * sin(x * 2.9 + 1.)); }
  bool rift(vec2 p) { return (p.y > uGaps.x && p.y < uGaps.y && abs(p.x) < ${PIT.toFixed(2)}) || (p.y > uGaps.z - torn(p.x) && p.y < uGaps.w + torn(p.x)); }`;
export const noGaps = () => ({ value: new Vector4(9e5, 9e5, 9e5, 9e5) });

export function makeGaps(u: Uniforms) {
  const root = new Group(), bolt = { value: 0 }, put = <T extends Object3D>(o: T, to: Object3D, order = 0) => { o.renderOrder = order; o.frustumCulled = o.castShadow = o.receiveShadow = false; to.add(o); return o; };
  /** Stone: hewn blocks on top, rock below, in the end only the mist it stands in. `glow`: colour of the depth. */
  const stone = (deep: number, glow: Color, chasm: boolean) => new ShaderMaterial({
    uniforms: { ...u, uBolt: bolt, uDeep: { value: deep }, uGlowC: { value: glow } }, side: DoubleSide, defines: chasm ? { CHASM: 1, EDGE: '19.' } : { EDGE: '12.' },
    vertexShader: `varying vec3 vW, vN, vP; void main() { mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 w = m * vec4(position, 1.); vW = w.xyz; vN = mat3(m) * normal; vP = position; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${AIR} ${LAMPS} uniform vec3 uUp, uDown, uKey, uGlowC; uniform float uBolt, uDeep, uT; varying vec3 vW, vN, vP;
      void main() {
        vec3 v = vW - cameraPosition; float d = length(v); vec3 e = v / d, n = normalize(vN); if (dot(n, e) > 0.) n = -n; bool top = n.y > .6; vec2 p = top ? vW.xz : vec2(abs(n.x) > .6 ? vW.z : vW.x, vW.y); vec4 t = texture2D(uNoise, p * .11), t2 = texture2D(uNoise, p * .47 + 3.1);
        float row = floor(p.y / .46), x = p.x / (.82 + .5 * h1(row)) + h1(row * 1.7), i = floor(x), px = max(fwidth(p.x), fwidth(p.y)); vec2 f = vec2(fract(x) * (.82 + .5 * h1(row)), p.y - row * .46), a = min(f, vec2(.82 + .5 * h1(row), .46) - f);
        #ifdef CHASM
          float raw = smoothstep(-1.0, -1.9, vW.y + 1.6 * (t.r - .5));
        #else
          float raw = smoothstep(-5.2, -6.6, vW.y + 2. * (t.r - .5));
        #endif
        float joint = (1. - smoothstep(.0, .035 + px, min(a.x, a.y))) / (1. + px * 14.) * (1. - raw), tone = h2(vec2(i, row)); vec3 c = mix(vec3(.205, .165, .215), vec3(.165, .150, .225), tone) * (.70 + .5 * tone); vec3 rock = mix(vec3(.135, .105, .165), vec3(.215, .165, .215), t.r * .7 + t2.g * .4) * (.55 + .8 * t2.r); c = mix(c, rock, raw) * (.80 + .4 * t.g); c *= 1. - .62 * joint;
        n = normalize(n + vec3(t2.r - .5, (t2.g - .5) * 1.2, t2.b - .5) * mix(.35, .55, raw));
        float down = clamp(-vW.y / uDeep, 0., 1.); vec4 g = glowAt(vW.z); vec3 light = mix(uDown, uUp, n.y * .5 + .5) * (1.15 - .75 * down) + uKey * max(0., dot(n, vec3(.42, .66, -.62))) * .9 * (1. - down) + BLUE * (g.r + g.g) * .10 * (1. - down);
        #ifdef CHASM
          light = light * .42 + uKey * pow(max(0., dot(n, normalize(vec3(.75, .5, -.35)))), 1.5) * 2.1 * (1. - .75 * down);
        #endif
        light += uGlowC * (.35 + max(0., -n.y) + .5 * max(0., -n.z)) * down * down * 5.; light += vec3(.62, .52, 1.) * uBolt * (.55 + .9 * abs(n.x) + .5 * max(0., -n.z)) * 1.6;
        c *= light;
        #ifndef CHASM
          // the cellars: arches in the walls under the houses, somebody has left a light on
          if (abs(vW.x) > ${(PIT - 0.05).toFixed(2)} && abs(n.x) > .3) { float k = floor(vW.z / 4.2), id = h1(k + step(0., vW.x) * 7.); vec2 q = vec2(vW.z - (k + .5) * 4.2, vW.y + 3.5); float o = q.y > 0. ? length(q) : abs(q.x); o = max(o, -q.y - 1.6); float in_ = 1. - smoothstep(1.02, 1.05 + px, o); c *= 1. + .5 * smoothstep(1.32, 1.28, o) * (1. - in_); vec3 lit = vec3(.95, .47, .17) * (.10 + .55 * smoothstep(1.2, -1.2, q.y)) * step(.45, id); c = mix(c, vec3(.018, .014, .030) + lit * .7, in_); }
        #endif
        // the broken rim catches the light: it is seen where the road goes on
        float rim = smoothstep(-.16, -.02, vW.y); c += (uKey * .16 + BLUE * .05) * rim * (1. - .6 * float(top));
        vec3 mist = uGlowC * (.75 + .5 * t.r) + vec3(.40, .34, .75) * uBolt * .5; c = mix(c, mist, smoothstep(.30, .97, down + .16 * (t.r - .5)) * .94);
        float far_ = max(fog(d), smoothstep(EDGE, EDGE + 13., abs(vW.x))); gl_FragColor = vec4(mix(c, air(e) * (1. - .25 * down), far_ * (1. - .35 * down)), 1.); ${OUT} }`,
  });
  /** The mist at the bottom, with the light in it. */
  const bottom = (glow: Color, chasm: boolean) => new ShaderMaterial({ uniforms: { ...u, uBolt: bolt, uGlowC: { value: glow } }, defines: chasm ? { CHASM: 1 } : {}, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${AIR} uniform sampler2D uNoise; uniform vec3 uGlowC; uniform float uBolt, uT; varying vec3 vW; void main() { vec3 v = vW - cameraPosition; float d = length(v); vec2 p = vW.xz * .035; float a = texture2D(uNoise, p + vec2(uT * .010, -uT * .006)).r, b = texture2D(uNoise, p * 2.3 - vec2(uT * .017, 0.)).r, k = smoothstep(.25, .8, a * .65 + b * .4); vec3 c = uGlowC * (.45 + 1.1 * k);
      #ifdef CHASM
        float cell = texture2D(uNoise, vW.xz * .012 + 9.).r, w = sin(uT * 2.1 + cell * 40.) * sin(uT * 3.3 + cell * 71.); c += vec3(.50, .36, 1.) * smoothstep(.72, 1., w) * k * .8;
      #endif
      c += vec3(.62, .52, 1.) * uBolt * (.4 + k); gl_FragColor = vec4(mix(c, air(v / d), smoothstep(13., 34., abs(vW.x))), 1.); ${OUT} }` });
  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), box = new BoxGeometry(1, 1, 1);
  type Block = { x: number; y: number; z: number; w: number; h: number; d: number; a?: number; b?: number; c?: number };
  const blocks = (all: Block[], m: ShaderMaterial, to: Object3D) => { const o = put(new InstancedMesh(box, m, all.length), to); all.forEach((t, i) => o.setMatrixAt(i, M.compose(P.set(t.x, t.y, t.z), Q.setFromEuler(E.set(t.a ?? 0, t.b ?? 0, t.c ?? 0)), S.set(t.w, t.h, t.d)))); return o; };
  /** What is left of the road at both edges: stones that stick out, less in the middle, where he stands and holds on. */
  const teeth = (long: number, half: number, seed: number): Block[] => { const out: Block[] = []; for (const [z, dir] of [[0, 1], [long, -1]]) { let x = -half, i = 0; while (x < half) { const k = hash(seed + i * 3.1 + z), w = Math.min(half - x + 0.05, 0.5 + 0.55 * hash(seed + i + z)), mid = Math.abs(x + w / 2), more = (0.10 + 1.0 * k * k) * (mid < 1.3 ? 0.25 : mid > 3 ? 1.5 : 0.9), h = 0.3 + 0.75 * hash(i + 4 + seed); out.push({ x: x + w / 2, y: -h / 2 - 0.015 - 0.10 * hash(i + 9 + z), z: z + dir * (more / 2 - 0.12), w: w * 0.97, h, d: more + 0.24 }); x += w; i++; } } return out; };

  // ───────────── the street that has fallen in
  const LONG = 16, pit = put(new Group(), root), blue = new Color(0.035, 0.17, 0.26), masonry = stone(DEEP, blue, false); {
    for (const s of [-1, 1]) { const w = put(new Mesh(new PlaneGeometry(LONG, DEEP + 1).rotateY(-s * Math.PI / 2), masonry), pit); w.position.set(s * PIT, -(DEEP + 1) / 2, LONG / 2); }
    const far = put(new Mesh(new PlaneGeometry(PIT * 2, DEEP + 1).rotateY(Math.PI), masonry), pit); far.position.set(0, -(DEEP + 1) / 2, LONG); put(new Mesh(new PlaneGeometry(PIT * 2, LONG).rotateX(-Math.PI / 2), bottom(blue, false)), pit).position.set(0, -DEEP, LONG / 2);
    // pieces of the street, as they came down: the paving still on them
    const down: Block[] = teeth(LONG, PIT, 3); for (const [x, y, z, w, d, a, c] of [[-2.7, -3.6, 3.1, 3.4, 2.8, 0.34, -0.16], [2.9, -4.7, 4.6, 3.0, 3.2, 0.2, 0.3], [-0.4, -6.0, 7.4, 3.8, 3.0, -0.14, 0.12], [3.2, -3.9, 9.3, 2.8, 2.6, -0.24, 0.22], [-3.1, -5.0, 10.6, 3.1, 3.3, -0.3, -0.2], [0.7, -4.6, 12.9, 3.3, 2.7, -0.4, 0.08], [-3.4, -2.6, 14.2, 2.4, 2.4, -0.46, -0.1]]) { down.push({ x, y, z, w, h: 0.5, d, a, c }); for (let i = 0; i < 5; i++) { const n = hash(x * 7 + i), s = 0.4 + 0.8 * hash(z + i * 3.3); down.push({ x: x + (n - 0.5) * w * 1.3, y: y - 0.5 - 1.6 * hash(i + z), z: z + (hash(i + x) - 0.5) * d * 1.3, w: s, h: s * 0.8, d: s * 1.1, a: n * 3, b: n * 5, c: n * 2 }); } }
    blocks(down, masonry, pit);
  }
  // ───────────── the chasm
  const chasm = put(new Group(), root), violet = new Color(0.10, 0.035, 0.21), rock = stone(ABYSS, violet, true); {
    const face = (dir: 1 | -1) => { // a wall of the mountain, in facets
      const nx = 64, ny = 18, at = (i: number, j: number): [number, number, number] => { const x = (i / nx - 0.5) * WIDE * 2, k = j / ny, y = -(ABYSS + 2) * k ** 1.5, r = hash(i * 7.7 + j * 31.3 + dir), rib = Math.sin(x * 0.55 + dir) * 2.1 + Math.sin(x * 1.33 + 2) * 1.1, o = j < 1 ? -torn(x) : -torn(x) * (1 - k) + (rib * Math.min(1, k * 2.4) + (r - 0.5) * 2.3 * Math.min(1, k * 3) - 1.6 * k * k); return [x + (j > 1 ? (r - 0.5) * 0.7 : 0), y, -dir * Math.max(-2.5, o) * (Math.abs(x) < 5 ? 0.7 : 1)]; };
      const pos: number[] = [], nor: number[] = [], A = new Vector3(), B = new Vector3(); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (const t of [[at(i, j), at(i, j + 1), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i + 1, j)]]) { A.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); B.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); A.cross(B).normalize(); for (const p of t) { pos.push(...p); nor.push(A.x, A.y, A.z); } }
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); return g; };
    put(new Mesh(face(1), rock), chasm).position.z = LONG; put(new Mesh(face(-1), rock), chasm); put(new Mesh(new PlaneGeometry(WIDE * 2 + 60, LONG + 6).rotateX(-Math.PI / 2), bottom(violet, true)), chasm).position.set(0, -ABYSS, LONG / 2);
    const all: Block[] = [...teeth(LONG, 4.1, 11)]; for (const [x, y, z, w] of [[-7.4, -3.2, 7.2, 2.0], [8.2, -2.4, 10.4, 2.3], [-12, -3.4, 11.5, 2.8], [3.6, -7, 7.4, 1.6], [-3.4, -8, 11.2, 1.8], [14, -4.5, 6.6, 2.8]]) for (let i = 0; i < 6; i++) { const s = w * (1 + i * 0.22), h = 4.2; all.push({ x: x + (hash(x + i) - 0.5) * 0.5, y: y - h / 2 - i * (h - 0.5), z: z + (hash(z + i) - 0.5) * 0.5, w: s, h, d: s * 0.9, b: hash(x * 3 + i) * 3, a: (hash(i + z * 2) - 0.5) * 0.12 }); }
    blocks(all, rock, chasm);
  }
  // lightning: one stroke at a time, out of the clouds into the depth, left or right of the way
  const how = { seed: { value: 1 }, k: { value: 0 } }, flash = put(new Mesh(new PlaneGeometry(13, 44), new ShaderMaterial({ uniforms: { ...u, ...how }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; uniform float seed, k; float h(float n) { return fract(sin(n * 127.1 + seed * 3.7) * 43758.5453); } float way(float y, float s) { float a = 0., w = 2.1, f = .16; for (int i = 0; i < 4; i++) { float t = y * f + s, j = floor(t); a += (mix(h(j + s), h(j + 1. + s), fract(t)) - .5) * w; w *= .46; f *= 2.4; } return a; }
      void main() { float x = q.x - way(q.y, 1.), l = abs(x), c = exp(-l * 26.) * 1.4 + exp(-l * 3.4) * .30, from = 9. * h(4.) - 2., b = q.x - way(from, 1.) - (way(q.y, 5.) - way(from, 5.)) - (from - q.y) * (h(7.) > .5 ? .34 : -.34); if (q.y < from) c += (exp(-abs(b) * 34.) * .8 + exp(-abs(b) * 5.) * .14) * smoothstep(from - 15., from, q.y); c *= smoothstep(22., 14., q.y) * smoothstep(-22., -15., q.y) * smoothstep(6.4, 4., abs(q.x)); gl_FragColor = vec4(mix(vec3(.50, .34, 1.), vec3(.95, .92, 1.), clamp(c, 0., 1.)) * c * k, 1.); ${OUT} }` })), chasm, 3);
  flash.position.set(12, 2, LONG * 0.6); let wait = 1.2, age = 9, n = 0;
  const at = u.uGaps.value as Vector4;
  return {
    root,
    /** One of the holes is near: 1 at the ring, so that the mist at the end of the street lifts (town.ts). */ clear: 0,
    /** True when a place has changed: the houses have to be put anew. */
    place(gaps: RoadView['gaps']) { const a = gaps?.[0], b = gaps?.[1], x = a ? a.edge : 9e5, y = a ? a.far : 9e5, z = b ? b.edge : 9e5, w = b ? b.far : 9e5; if (at.x === x && at.y === y && at.z === z && at.w === w) return false; at.set(x, y, z, w); return true; },
    /** What stands from z - r to z + r falls into a hole: 0 no, 1 of the street only, 2 with everything beside it. */
    hole(z: number, r: number): 0 | 1 | 2 { return z + r > at.z && z - r < at.w ? 2 : z + r > at.x && z - r < at.y ? 1 : 0; },
    update(z: number, dt: number, warm: boolean) {
      pit.position.z = at.x < 8e5 ? at.x : -500; chasm.position.z = at.z < 8e5 ? at.z : -500; const near = (e: number, f: number) => z > e - 95 && z < f + 9; pit.visible = warm || near(at.x, at.y); chasm.visible = warm || near(at.z, at.w); pit.scale.z = at.x < 8e5 ? (at.y - at.x) / LONG : 1; chasm.scale.z = at.z < 8e5 ? (at.w - at.z) / LONG : 1;
      this.clear = 0; for (const [e, f] of [[at.x, at.y], [at.z, at.w]]) if (z < f + 2) this.clear = Math.max(this.clear, Math.min(1, Math.max(0, (z - e + 52) / 16)));
      age += dt; if (chasm.visible && !warm && (wait -= dt) < 0) { n++; wait = 1.5 + 1.9 * hash(n * 1.3); age = 0; how.seed.value = 1 + n % 23; const s = n % 2 ? 1 : -1; flash.position.set(s * (9.5 + 9 * hash(n + 0.4)), 2 + 3 * hash(n + 0.8), LONG * (0.45 + 0.8 * hash(n + 0.6))); }
      // it stands for a moment, flickers once and is gone
      const k = age < 0.07 ? 1 : age < 0.12 ? 0.35 : age < 0.2 ? 0.85 : Math.exp(-(age - 0.2) * 9) * 0.8; how.k.value = age < 1 ? k * 1.5 : 0; flash.visible = warm || age < 1; bolt.value = chasm.visible ? damp(bolt.value, age < 1 ? k * 0.8 : 0, 40, Math.max(dt, 1e-4)) : 0;
    },
    /** A stroke in the chasm just now, 0..1. */ get light() { return bolt.value; },
  };
}
