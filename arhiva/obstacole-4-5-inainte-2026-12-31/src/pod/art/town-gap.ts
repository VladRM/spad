/**
 * Where the bridge is broken (v.gaps; rules: docs/SALT.md): the two places over which he leaps. The floor, the balustrade and what stands beside it step aside for them (town-floor.ts, town.ts), here is what is seen in the hole.
 *   part 0   the bridge ends in the open sky and goes on from the next bank of clouds; pieces of it still hang in the air between them
 *   the last behind the third mini-arena: a sea of fire, and beyond it the wide terrace before the gate of the Dragon, on which the road ends
 * Nothing in them stands higher than the road: the landing is seen from far away.
 */
import { AdditiveBlending, BoxGeometry, DoubleSide, Euler, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Path, PlaneGeometry, Quaternion, ShaderMaterial, Shape, Vector2, Vector3, Vector4, type Material, type Object3D } from 'three';
import { hash } from '../../drum-nou/art/town-paint.ts';
import { SKY } from '../../solar/art/arena-look.ts';
import type { RoadView } from '../types.ts';
import { GLOW, ICE, type TownUniforms } from './town-look.ts';

/** Half as wide as the bridge; as the terrace before the gate; how far the terrace reaches behind the gate; how deep the fire and the clouds lie. */
const HALF = 4.3, BEHIND = 5, SEA = -9.5, BANK = -11, LONG = 16; export const COURT = 10.5;

export function makeGaps(s: TownUniforms, floor: Material) {
  const u = s.u, root = new Group(), put = <T extends Object3D>(o: T, to: Object3D, order = 0) => { o.renderOrder = order; o.frustumCulled = o.castShadow = o.receiveShadow = false; to.add(o); return o; };
  /** Hewn blocks in the air of this evening; `hot`: the fire below shines on them. */
  const stone = (hot: boolean) => new ShaderMaterial({ uniforms: { ...u }, side: DoubleSide, toneMapped: false, defines: hot ? { HOT: 1, DEEP: '8.5' } : { DEEP: '13.' },
    vertexShader: `varying vec3 vW, vN; void main() { mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 w = m * vec4(position, 1.); vW = w.xyz; vN = mat3(m) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${GLOW} uniform vec3 uFront, uSunC, uUp, uDown, uSunDir, uFrontDir, uLine; uniform float uT; varying vec3 vW, vN;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 v = vW - cameraPosition, n = normalize(vN); if (dot(n, v) > 0.) n = -n; bool top = n.y > .6; vec2 p = top ? vW.xz : vec2(abs(n.x) > .6 ? vW.z : vW.x, vW.y); vec4 t = texture2D(uGrain, p * .09), t2 = texture2D(uGrain, p * .41 + 3.1); float px = max(fwidth(p.x), fwidth(p.y));
        float row = floor(p.y / .62), wide = 1.0 + .7 * h2(vec2(row, 3.)), x = p.x / wide + h2(vec2(row, 8.)), i = floor(x); vec2 f = vec2(fract(x) * wide, p.y - row * .62), a = min(f, vec2(wide, .62) - f); float joint = (1. - smoothstep(0., .035 + px, min(a.x, a.y))) / (1. + px * 14.), tone = h2(vec2(i, row));
        vec3 c = mix(vec3(.17, .15, .22), vec3(.25, .20, .25), tone) * (.65 + .4 * t.r + .35 * t2.g); c *= 1. - .6 * joint; n = normalize(n + (vec3(t2.r, t2.g, t2.b) - .5) * .35);
        float down = clamp(-vW.y / DEEP, 0., 1.); vec3 light = mix(uDown, uUp, n.y * .5 + .5) * .85 + uFront * .5 * max(0., dot(n, uFrontDir)) + uSunC * uSunK_ * max(0., dot(n, uSunDir)) * .8; light *= 1. - .35 * down;
        // the edge of the road: a bronze band with a line of light in it, it is seen where the road goes on
        float band = top ? 0. : smoothstep(-.52, -.48, vW.y) * step(vW.y, -.10), line = top ? 0. : smoothstep(.055 + px, .02, abs(vW.y + .30)); c = mix(c, uLine * .55 * (.7 + .5 * t2.r), band * .85);
        #ifdef HOT
          float beat = .85 + .15 * sin(uT * 2.3 + vW.x * .4) * sin(uT * 3.7 + vW.z * .3); light += vec3(1., .36, .08) * beat * (2.0 * down * down + .8 * down + .25) * (.45 + .9 * max(0., -n.y) + .5 * max(0., -n.z) + .3 * abs(n.x));
        #endif
        c *= light; vec4 g = glowAt(vW.z); c += ${ICE} * line * (.45 + .5 * max(g.b, g.a)); gl_FragColor = vec4(inAir(c, vW), 1.);
        #ifdef HOT
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .33, .07) * .9, smoothstep(-3.5, -9.5, vW.y) * .9);
        #endif
        #include <colorspace_fragment>
      }`.replace('uSunK_', 'uSunK').replace('uniform float uT;', 'uniform float uT, uSunK;') });
  const M = new Matrix4(), Q = new Quaternion(), E = new Euler(), P = new Vector3(), S = new Vector3(), box = new BoxGeometry(1, 1, 1);
  type Block = { x: number; y: number; z: number; w: number; h: number; d: number; a?: number; b?: number; c?: number };
  const lay = (o: InstancedMesh, i: number, t: Block) => o.setMatrixAt(i, M.compose(P.set(t.x, t.y, t.z), Q.setFromEuler(E.set(t.a ?? 0, t.b ?? 0, t.c ?? 0)), S.set(t.w, t.h, t.d)));
  const blocks = (all: Block[], m: Material, to: Object3D) => { const o = put(new InstancedMesh(box, m, all.length), to); all.forEach((t, i) => lay(o, i, t)); return o; };
  /** What is left of the bridge at an edge: stones that stick out, less in the middle, where he stands and holds on. */
  const teeth = (z: number, dir: 1 | -1, seed: number): Block[] => { const out: Block[] = []; let x = -HALF, i = 0; while (x < HALF) { const k = hash(seed + i * 3.1 + z), w = Math.min(HALF - x + 0.05, 0.5 + 0.55 * hash(seed + i + z)), mid = Math.abs(x + w / 2), more = (0.10 + 1.1 * k * k) * (mid < 1.3 ? 0.25 : mid > 3 ? 1.5 : 0.9), h = 0.35 + 0.9 * hash(i + 4 + seed); out.push({ x: x + w / 2, y: -h / 2 - 0.02 - 0.10 * hash(i + 9 + z), z: z + dir * (more / 2 - 0.12), w: w * 0.97, h, d: more + 0.24 }); x += w; i++; } return out; };
  // a pier with an arch under every end
  const front = new Shape([[-HALF, -34], [HALF, -34], [HALF, -0.05], [-HALF, -0.05]].map(([x, y]) => new Vector2(x, y))), hole = new Path(); hole.moveTo(-2.5, -33); hole.lineTo(-2.5, -5.4); hole.absarc(0, -5.4, 2.5, Math.PI, 0, true); hole.lineTo(2.5, -33); front.holes.push(hole); const pier = new ExtrudeGeometry(front, { depth: 4.5, bevelEnabled: false });

  /** Seen through the hole and beside the bridge: a bank of clouds, or the fire. Soft at its border, so that it lies among the clouds. */
  const sheet = (fire: boolean) => new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, toneMapped: false, defines: fire ? { FIRE: 1 } : {}, vertexShader: 'varying vec3 vW; varying vec2 vQ; void main() { vQ = uv * 2. - 1.; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${SKY} uniform sampler2D uGrain; uniform vec3 uCloud, uShade; uniform float uT; varying vec3 vW; varying vec2 vQ;
      void main() { float a = 1. - smoothstep(.55, 1., length(vQ)); vec2 p = vW.xz;
        #ifdef FIRE
          vec2 q = p * .021 + vec2(uT * .006, -uT * .010); float n = texture2D(uGrain, q).r, m = texture2D(uGrain, q * 2.6 + vec2(n * .35, -uT * .021)).g, k = texture2D(uGrain, q * 6.1 + vec2(-uT * .03, n * .5 + m * .2)).b, h = n * .64 + m * .42 + k * .11 - .02; float vein = 1. - smoothstep(.0, .10, abs(h - .60));
          vec3 c = mix(vec3(.16, .018, .014), vec3(.86, .13, .02), smoothstep(.36, .60, h)); c = mix(c, vec3(1., .46, .08), smoothstep(.55, .74, h)); c = mix(c, vec3(1., .86, .42), smoothstep(.72, .90, h)); c += vec3(1., .42, .08) * vein * .30; c *= .82; float d = length(vW - cameraPosition); c = mix(c, vec3(.95, .33, .10), .45 * smoothstep(30., 120., d)); gl_FragColor = vec4(c, a);
        #else
          vec2 q = p * .0065 + vec2(uT * .002, 0.); float n = texture2D(uGrain, q).r, m = texture2D(uGrain, q * 2.3 + 1.7).g, h = smoothstep(.22, .82, n * .70 + m * .32); vec3 c = mix(uShade, uCloud, h) * (.82 + .25 * m); vec3 v = vW - cameraPosition; c = mix(c, airCol(normalize(v)), .5 * smoothstep(40., 130., length(v))); gl_FragColor = vec4(c, a * (.55 + .45 * h));
        #endif
        #include <colorspace_fragment>
      }` });
  /** Tongues of fire that leap up out of the sea; they end below the road. */
  const tongues = (n: number, to: Object3D) => { const g = new PlaneGeometry(1, 1).translate(0, 0.5, 0), how = new Float32Array(n), o = put(new InstancedMesh(g, new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending,
    vertexShader: 'attribute float how; uniform float uT; varying vec2 vQ; varying float vH, vK; void main() { vQ = uv; vH = how; float k = fract(uT * (.16 + .12 * fract(how * 7.3)) + how); vK = sin(k * 3.14159); vec4 m = viewMatrix * modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float w = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz) * (.35 + .65 * vK); m.xy += vec2(position.x * w, position.y * h); gl_Position = projectionMatrix * m; }',
    fragmentShader: `uniform sampler2D uGrain; uniform float uT; varying vec2 vQ; varying float vH, vK; void main() { float y = vQ.y, a = texture2D(uGrain, vec2(vQ.x * .22 + vH, y * .24 - uT * .22)).r, b = texture2D(uGrain, vec2(vQ.x * .5 - vH, y * .45 - uT * .41)).g; float x = abs(vQ.x - .5 + (a - .5) * .55 * y) * 2., d = x + y * .95 + (b - .5) * .8 - .55; float k = smoothstep(.45, -.15, d) * smoothstep(0., .12, y) * smoothstep(1., .8, x) * vK; vec3 c = mix(vec3(1., .20, .03), vec3(1., .72, .25), smoothstep(.1, -.4, d)); gl_FragColor = vec4(c * k * .85, 1.);\n#include <colorspace_fragment>\n}` }), n), to, 2.2);
    for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, near = i % 4 < 2, x = side * (near ? 5 + 9 * hash(i + 0.2) : 15 + 24 * hash(i + 0.5)), h = near ? 6 + 3 * hash(i + 0.7) : 8 + 5 * hash(i + 0.7); lay(o, i, { x, y: SEA + 0.3, z: -26 + 62 * hash(i + 0.9), w: h * 0.62, h, d: 1 }); how[i] = hash(i * 3.3); } g.setAttribute('how', new InstancedBufferAttribute(how, 1)); return o; };

  // ───────────── between two banks of clouds
  const cold = stone(false), hot = stone(true), sky = put(new Group(), root); {
    put(new Mesh(pier, cold), sky).position.z = -4.45; put(new Mesh(pier, cold), sky).position.z = LONG - 0.05; put(new Mesh(new PlaneGeometry(150, 190).rotateX(-Math.PI / 2), sheet(false)), sky, 2.05).position.set(0, BANK, LONG / 2);
  }
  const rest = [...teeth(0, 1, 3), ...teeth(LONG, -1, 5)], fixed = rest.length, hang: Block[] = []; // what has broken off and has not fallen
  for (const [x, y, z, w, d, a, c] of [[-2.8, -2.6, 4.2, 2.6, 2.2, 0.2, -0.16], [3.1, -3.6, 6.4, 2.4, 2.6, -0.16, 0.24], [-0.6, -5.2, 8.6, 3.0, 2.4, 0.12, 0.1], [-4.6, -4.2, 11.2, 2.2, 2.4, -0.2, -0.24], [2.4, -2.8, 12.4, 2.0, 1.8, 0.22, 0.12]]) { hang.push({ x, y, z, w, h: 0.6, d, a, c }); for (let i = 0; i < 4; i++) { const n = hash(x * 7 + i), k = 0.3 + 0.6 * hash(z + i * 3.3); hang.push({ x: x + (n - 0.5) * w * 1.6, y: y - 0.7 - 1.7 * hash(i + z), z: z + (hash(i + x) - 0.5) * d * 1.5, w: k, h: k * 0.8, d: k * 1.1, a: n * 3, b: n * 5, c: n * 2 }); } }
  const drift = blocks([...rest, ...hang], cold, sky), now: Block = { x: 0, y: 0, z: 0, w: 1, h: 1, d: 1 };

  // ───────────── the sea of fire, the terrace before the gate
  const fire = put(new Group(), root), court = put(new Group(), fire); {
    put(new Mesh(pier, hot), fire).position.z = -4.45; blocks(teeth(0, 1, 7), hot, fire); put(new Mesh(new PlaneGeometry(190, 240).rotateX(-Math.PI / 2), sheet(true)), fire, 2.15).position.set(0, SEA, LONG / 2 + 6); tongues(30, fire);
  }
  // the terrace: unit long, stretched to its place by update()
  const top = put(new Mesh(new PlaneGeometry(COURT * 2, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), floor), court); top.receiveShadow = true; const body = put(new Mesh(new BoxGeometry(COURT * 2, 34, 1).translate(0, -17.02, 0.5), hot), court);
  const kerb = blocks([{ x: 0, y: -0.75, z: -0.16, w: COURT * 2 + 0.7, h: 0.34, d: 0.5 }, ...[-1, 1].flatMap((k) => [3.4, 7.4, 10].map((x) => ({ x: k * x, y: -17.9, z: -0.35, w: 1.1, h: 34, d: 1.1 })))], hot, court);
  const at = u.uGaps.value as Vector4; let clock = 0;
  return {
    root,
    /** True when a place has changed: the balustrade has to be put anew. */
    place(gaps: RoadView['gaps']) { const a = gaps?.[0], b = gaps?.[2], x = a ? a.edge : 9e5, y = a ? a.far : 9e5, z = b ? b.edge : 9e5, w = b ? b.far : 9e5; if (at.x === x && at.y === y && at.z === z && at.w === w) return false; at.set(x, y, z, w); return true; },
    /** What stands from z - r to z + r would stand in a hole. */
    hole(z: number, r: number) { return (z + r > at.x && z - r < at.y) || (z + r > at.z && z - r < at.w); },
    /** The free edges, for the ends of the balustrade: [from, to] cut out of the road. Behind the last hole there is the terrace, with a balustrade of its own. */
    cuts(end: number): readonly (readonly [number, number])[] { return [[at.x, at.y], [at.z, end + 1.4]]; },
    /** z of the front of the terrace. */ get court() { return at.w; },
    update(z: number, end: number, dt: number, warm: boolean) {
      clock += dt; const near = (e: number, f: number, r: number) => warm || (z > e - r && z < f + 40); sky.position.z = at.x < 8e5 ? at.x : -900; fire.position.z = at.z < 8e5 ? at.z : -900; sky.visible = near(at.x, at.y, 96); fire.visible = near(at.z, at.w, 96);
      const long = Math.max(1, end - at.w + BEHIND); court.position.z = at.z < 8e5 ? at.w - at.z : LONG; top.scale.z = body.scale.z = at.w < 8e5 ? long : 1; kerb.position.z = 0;
      if (sky.visible) { for (let i = 0; i < hang.length; i++) { const t = hang[i], k = i - i % 5; Object.assign(now, t); now.y += 0.22 * Math.sin(clock * 0.55 + k); now.a = (t.a ?? 0) + 0.05 * Math.sin(clock * 0.4 + k * 2); now.c = (t.c ?? 0) + 0.05 * Math.sin(clock * 0.47 + k * 3); lay(drift, fixed + i, now); } drift.instanceMatrix.needsUpdate = true; }
    },
  };
}
