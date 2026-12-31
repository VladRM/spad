/**
 * The pups beside the hero in the eclipse: the same little dragons as on the flight before (src/zbor/art/flock.ts, shapes of src/pod/art/things-kin.ts), each in its own colour. Seen from behind, as he is.
 * They hover round him in a loose formation, never before him, never on the light of his sword; a thin thread of light from each to the hilt shows that they feed the beam.
 *   come   from behind the eye's edge into its place       lost   head over heels, a puff, back out of the picture
 *   clash  they lean in and beat hard                      glad   a loop            shield, hurt   they duck close together
 *   dark   they look back at him: dim shapes, small bright eyes
 * Each is baked once into one shape (per skin) with its face; wings and eyes are apart. Draw calls: 2 bodies, 2 pairs of wings, eyes, threads.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, Vector3, type ShaderMaterial } from 'three';
// @ts-expect-error three brings the simplifier of meshoptimizer without its types
import { MeshoptSimplifier as simplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { clamp, damp, ease, HUE, lerp, light, rnd, TAU, u } from '../../comun/fx/glsl.ts';
import { Kit, type Frame } from '../../pod/art/cast/kit.ts';
import { coat } from '../../pod/art/things-coat.ts';
import { Kin, LOOKS, mood } from '../../pod/art/things-kin.ts';
import { FLOCK, type EclipseEvent, type EclipseView } from '../types.ts';
import type { Air, Part } from '../view/part.ts';
import { at, HERO_Z } from './plate.ts';
import type { Lights } from './light.ts';

const MeshoptSimplifier = simplifier as { ready: Promise<void>; simplify(index: Uint32Array, at: Float32Array, stride: number, target: number, error: number, flags: string[]): [Uint32Array, number] };
/** Size in the world: as on the flight, against the same hero. */
const SIZE = 0.6, SKINS = ['pup0', 'pup1'] as const, SPAN = 1.12, COME = 1.3, LOST = 1.3, LOOP = 1.0;
/** Places on the plate from the hero: aside, above; how far before (+) or behind (-) his plane, in the world. Low ones first, so that three are below and beside. */
const PLACES = [[-6.2, -2.5, 0.5], [6.2, -2.5, 0.5], [-9.3, 0.6, -0.3], [9.3, 0.6, -0.3], [-6.3, 3.4, -0.9], [6.3, 3.4, -0.9]] as const;
/** Turquoise, violet, azure, mint, orchid, pale blue (linear): never red, never gold. */
const HUES = [[0.015, 0.50, 0.50], [0.26, 0.07, 0.72], [0.012, 0.17, 0.85], [0.10, 0.58, 0.20], [0.60, 0.11, 0.55], [0.34, 0.55, 0.90]] as const;

type State = 'none' | 'here' | 'come' | 'lost';
interface Pup { slot: number; skin: 0 | 1; state: State; since: number; p: Vector3; v: Vector3; phase: number; seed: number; loop: number; wait: number; hop: number; glance: number; next: number; yaw: number; tilt: number; m: Matrix4 }

const V = new Vector3(), W = new Vector3(), S = new Vector3(), Q = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), M = new Matrix4(), L = new Matrix4(), MIRROR = new Matrix4().makeScale(-1, 1, 1);

/** The paint of the older road, turned to this picture: the eye looks the other way, each one has his colour, tail and feet trail, and in the dark only the eyes are left. */
function paint(dim: { value: number }) {
  const m = coat(); m.uniforms.uDim = dim;
  const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) throw new Error(`flock: the coat has changed (${a})`); return s.replace(a, b); };
  let v = m.vertexShader; v = 'attribute float aHueK, aLimb; attribute vec3 iHue; attribute vec2 iSway;\n' + v;
  v = swap(v, 'vC = k == 9 || k == 7 && aCol.r > .2 ? aCol * aTint : aCol;', 'vC = aHueK > 0. ? iHue * aHueK : aCol;');
  const from = v.indexOf('if (k == 7 || k == 8)'), to = v.indexOf('vec4 w = instanceMatrix'); if (from < 0 || to < from) throw new Error('flock: the coat has changed (tail)');
  m.vertexShader = v.slice(0, from) + 'p.x += aLimb * (iSway.x + .13 * sin(iSway.y - p.z * 4.)); p.y += aLimb * .07 * sin(iSway.y * 1.3 - p.z * 5.);\n      ' + v.slice(to);
  let f = 'uniform float uDim;\n' + m.fragmentShader;
  f = swap(f, 'KEY = vec3(.44, .72, -.54)', 'KEY = vec3(-.44, .72, .54)'); f = swap(f, 'vec3(.25, .55, -.80)', 'vec3(-.25, .55, .80)'); f = swap(f, 'far = smoothstep(9., 22., distance(cameraPosition, vP))', 'far = 0.');
  m.fragmentShader = swap(f, 'gl_FragColor = linearToOutputTexel(vec4(o, 1.)); }', `
      if (uDim > 0.) { vec3 night = vec3(.006, .005, .022) + vec3(.03, .10, .30) * pow(1. - nv, 2.5);
        if (vK == 5) { float a = acos(clamp(-normalize(vO).z, -1., 1.)); night = mix(night, vec3(.45, .95, 1.), smoothstep(.70, .55, a)); }
        o = mix(o, night, uDim); }
      gl_FragColor = linearToOutputTexel(vec4(o, 1.)); }`);
  return m;
}

/** The shapes were made for one who comes close; here six little ones are seen from afar: fewer corners, `keep` of them. */
function thin(g: BufferGeometry, keep: number) {
  const index = new Uint32Array(g.index!.array), P = g.getAttribute('position'), at_ = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) at_.set([P.getX(i), P.getY(i), P.getZ(i)], i * 3);
  const [out] = MeshoptSimplifier.simplify(index, at_, 3, Math.floor(index.length * keep / 3) * 3, 0.08, ['Permissive']), o = g.clone(); o.setIndex(new BufferAttribute(out, 1)); return o;
}

/** One shape of everything that Kin has put down: places in the space of the head, colours as they are, `aHueK` > 0 where his own colour goes, `aLimb` how much it trails. */
function bake(parts: { g: BufferGeometry; m: Matrix4; tint: readonly number[] | null; limb: number }[]) {
  const at_: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [], hue: number[] = [], limb: number[] = [], index: number[] = [], n = new Vector3(), p = new Vector3();
  for (const { g, m, tint, limb: trail } of parts) {
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('aCol'), K = g.getAttribute('aKind'), I = g.index!, base = at_.length / 3, e = m.elements, sx = e[0] ** 2 + e[1] ** 2 + e[2] ** 2, sy = e[4] ** 2 + e[5] ** 2 + e[6] ** 2, sz = e[8] ** 2 + e[9] ** 2 + e[10] ** 2;
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); const lx = p.z; p.applyMatrix4(m); at_.push(p.x, p.y, p.z);
      n.fromBufferAttribute(N, i); n.set(n.x / sx, n.y / sy, n.z / sz); const x = n.x, y = n.y, z = n.z; n.set(e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z).normalize(); nor.push(n.x, n.y, n.z);
      const k = Math.round(K.getX(i)), r = C.getX(i), gr = C.getY(i), b = C.getZ(i), white = k === 9 || k === 7 && r > 0.2, red = r > 2.2 * gr && r > 1.6 * b, violet = b > 1.6 * r && b > 2.2 * gr && b > 0.25;
      const t = white && tint ? tint : null; let h = 0; if (t) h = r * (t[0] + t[2] < 0.4 ? 0.3 : 1); else if (red || violet) h = clamp((red ? r : b) / 0.75, 0.15, 1.2);
      col.push(t ? r * t[0] : r, t ? gr * t[1] : gr, t ? b * t[2] : b); hue.push(h); kind.push(k); limb.push(trail * clamp(lx * 1.6));
    }
    for (let i = 0; i < I.count; i++) index.push(base + I.getX(i));
  }
  const g = new BufferGeometry(), f = (a: number[], k: number) => new BufferAttribute(new Float32Array(a), k); g.setAttribute('position', f(at_, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('aCol', f(col, 3)); g.setAttribute('aKind', f(kind, 1)); g.setAttribute('aHueK', f(hue, 1)); g.setAttribute('aLimb', f(limb, 1)); g.setIndex(index); return g;
}

const lane = (n: number, k: number) => new InstancedBufferAttribute(new Float32Array(n * k), k).setUsage(DynamicDrawUsage);
function many(g: BufferGeometry, m: ShaderMaterial, n: number) { const x = new InstancedMesh(g, m, n); x.instanceMatrix.setUsage(DynamicDrawUsage); x.frustumCulled = false; x.renderOrder = 2; return x; }

const THREAD_V = `
  attribute vec3 from, to; attribute float k; uniform float time; varying vec2 q; varying float a;
  void main() {
    float s = position.x; q = vec2(s, position.y); a = k;
    vec3 c = mix(from, to, .5) + vec3(0., -.55, 0.), p = mix(mix(from, c, s), mix(c, to, s), s), d = mix(c - from, to - c, s), side = normalize(cross(d, cameraPosition - p));
    p += side * position.y * (.038 + .03 * clamp(k - .3, 0., 1.));
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const THREAD_F = `
  uniform float time; varying vec2 q; varying float a;
  void main() {
    float across = 1. - q.y * q.y, ends = smoothstep(0., .08, q.x) * smoothstep(1., .9, q.x), run = pow(.5 + .5 * sin((q.x * 2.6 - time * 1.7) * TAU), 6.);
    vec4 o = vec4(0.); add(o, mix(BLUE, ICE, .55 + .45 * run), a * across * ends * (.42 + .58 * run)); gl_FragColor = o;
  }`;

export class Flock implements Part {
  readonly root = new Group();
  private readonly body: InstancedMesh[]; private readonly wing: InstancedMesh[]; private readonly eye: InstancedMesh; private readonly thread: Mesh;
  private readonly hue: InstancedBufferAttribute[]; private readonly sway: InstancedBufferAttribute[]; private readonly wingHue: InstancedBufferAttribute[]; private readonly eyeFx: InstancedBufferAttribute; private readonly from = lane(FLOCK, 3); private readonly to = lane(FLOCK, 3); private readonly lit = lane(FLOCK, 1);
  private readonly dim = u(0); private readonly time = u(0); private readonly eyes: Matrix4[][];
  private readonly pups: Pup[] = Array.from({ length: FLOCK }, (_, i) => ({ slot: i, skin: (((i + 1) >> 1) & 1) as 0 | 1, state: 'none' as State, since: 0, p: new Vector3(), v: new Vector3(), phase: 0, seed: 1.7 * i + 0.9, loop: -1, wait: 0, hop: -1, glance: -1, next: 0, yaw: 0, tilt: 0, m: new Matrix4() }));
  private fresh = true; private warming = false; private duck = 0; private fight = 0; private push = 0; private sore = 0; private joy = 0; private who = 0; private again = 0;

  constructor(model: ConstructorParameters<typeof Kin>[1]) {
    this.root.name = 'flock';
    const kit = new Kit(new Group()), kin = new Kin(kit, model), MOOD = mood(), O = new Vector3(), ID = new Quaternion(), gaze = new Vector3(0, -0.2, -20), frame = { t: 0 } as Frame, coatOf = paint(this.dim);
    // each skin once, with its face, its feet, its tail and its paws drawn up
    this.eyes = [];
    const thinned = new Map<BufferGeometry, BufferGeometry>(), few = (g: BufferGeometry, name: string) => { let o = thinned.get(g); if (!o) thinned.set(g, o = thin(g, name === 'pup0' || name === 'pup1' ? 0.6 : 0.38)); return o; };
    const shapes = SKINS.map((who) => {
      for (const x of kit.many) x.begin(); kin.begin(who, O, ID, 1, 1, 0, 1.3); kin.trunk(); kin.face(frame, MOOD, gaze); kin.legs(0, 0, 0); for (const s of [-1, 1]) kin.reach(s, 0.5, -0.66, -0.34, 0.2); for (const x of kit.many) x.end();
      const parts: Parameters<typeof bake>[0] = []; for (const [name, x] of Object.entries(kin.many)) {
        const mesh = x.mesh; if (!mesh.count || name === 'eye') continue; const t = mesh.geometry.getAttribute('aTint');
        for (let i = 0; i < mesh.count; i++) { const m = new Matrix4(); mesh.getMatrixAt(i, m); parts.push({ g: few(mesh.geometry, name), m, tint: [t.getX(i), t.getY(i), t.getZ(i)], limb: name === 'tail' ? 1 : name === 'foot' ? 0.35 : 0 }); }
      }
      this.eyes.push([0, 1].map((i) => { const m = new Matrix4(); kin.many.eye.mesh.getMatrixAt(i, m); return m; }));
      return bake(parts);
    });
    this.hue = []; this.sway = []; this.body = shapes.map((g) => { const h = lane(3, 3), s = lane(3, 2); g.setAttribute('iHue', h); g.setAttribute('iSway', s); this.hue.push(h); this.sway.push(s); return many(g, coatOf, 3); });
    this.wingHue = []; this.wing = SKINS.map((who) => { const g = bake([{ g: thin(kin.many[LOOKS[who].wing].mesh.geometry, 0.62), m: new Matrix4(), tint: null, limb: 0 }]), h = lane(6, 3);
      // the skin of the wing is amber or teal in the model: it takes his colour, the bones keep theirs
      const c = g.getAttribute('aCol'), k = g.getAttribute('aHueK'), kd = g.getAttribute('aKind'); for (let i = 0; i < c.count; i++) if (Math.round(kd.getX(i)) === 6) k.setX(i, clamp(Math.max(c.getX(i), c.getY(i), c.getZ(i)) * 1.1, 0.12, 1.3));
      g.setAttribute('iHue', h); this.wingHue.push(h); return many(g, coatOf, 6); });
    // the eye is a true ball: the same, with fewer corners
    const eg = kin.many.eye.mesh.geometry; eg.computeBoundingSphere(); const ball = new SphereGeometry(eg.boundingSphere!.radius, 12, 8); ball.setAttribute('aKind', new BufferAttribute(new Float32Array(ball.getAttribute('position').count).fill(5), 1)); this.eyeFx = lane(FLOCK * 2, 4); ball.setAttribute('aFx', this.eyeFx); this.eye = many(ball, coatOf, FLOCK * 2);
    const N = 14, g = new InstancedBufferGeometry(), at_: number[] = [], index: number[] = []; for (let i = 0; i <= N; i++) { at_.push(i / N, -1, 0, i / N, 1, 0); if (i < N) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    g.setAttribute('position', new BufferAttribute(new Float32Array(at_), 3)); g.setIndex(index); g.setAttribute('from', this.from); g.setAttribute('to', this.to); g.setAttribute('k', this.lit); g.instanceCount = FLOCK;
    this.thread = new Mesh(g, light({ time: this.time }, THREAD_V, THREAD_F)); this.thread.frustumCulled = false; this.thread.renderOrder = 8;
    this.root.add(...this.body, ...this.wing, this.eye, this.thread); this.reset();
  }

  warm(on: boolean) { this.warming = on; }
  reset() { this.fresh = true; this.duck = this.fight = this.push = this.sore = this.joy = this.again = 0; this.dim.value = 0; for (const b of this.pups) { b.state = 'none'; b.loop = b.hop = b.glance = -1; b.v.set(0, 0, 0); b.next = 4 + 1.9 * b.slot; b.phase = b.seed * 3; b.yaw = b.tilt = 0; } for (const m of [...this.body, ...this.wing, this.eye]) { m.count = 0; m.visible = false; } this.thread.visible = false; }

  private cheer() { for (const b of this.pups) if (b.loop < 0) { b.loop = 0; b.wait = 0.13 * b.slot; } }
  onEvent(e: EclipseEvent) {
    if (e.type === 'push') this.push = 1; else if (e.type === 'hurt') this.sore = 1.1; else if (e.type === 'clashWon' || e.type === 'eyes' || e.type === 'won' || e.type === 'mood' && e.mood === 'friend') { this.push = 1; this.joy = 1.5; this.cheer(); }
    else if (e.type === 'say' && e.who === 'pup') for (let i = 0; i < FLOCK; i++) { const b = this.pups[this.who = (this.who + 1) % FLOCK]; if (b.state === 'here') { b.hop = 0; break; } }
  }

  /** Where he should be now, on the plate (V.x, V.y) and in depth (V.z). */
  private place(b: Pup, v: EclipseView, t: number, wide: number) {
    const h = v.hero, side = b.slot % 2 ? 1 : -1, row = b.slot >> 1, P = PLACES[b.slot];
    let dx = Math.abs(P[0]) * (1 + 0.32 * wide), dy = P[1] * (1 + 0.12 * wide), z: number = P[2];
    dx += 0.35 * Math.sin(t * 0.7 + b.seed * 2.3); dy += 0.3 * Math.sin(t * 1.15 + b.seed) + wide * 0.7 * Math.sin(t * 2.1 + b.seed * 3);
    // ducking: close together, under the wings' edge
    const d = ease(this.duck); dx = lerp(dx, 4.2 + 1.35 * row, d); dy = lerp(dy, -2.6 + 1.45 * row, d); z = lerp(z, 0.3 - 0.5 * row, d);
    // near the edge of the picture they draw in, but never before him
    const room = 14.4 - side * h.x, far = 10.6; if (room < far) dx = 3.9 + (dx - 3.9) * clamp((room - 3.9) / (far - 3.9));
    let x = h.x + side * dx, y = clamp(h.y + dy, -6.9, 7);
    // out of the way of the light
    if (v.beam.on) { const a = v.beam.degrees * Math.PI / 180, cx = Math.cos(a), cy = Math.sin(a), ox = x - h.x, oy = y - (h.y + 0.9), along = ox * cx + oy * cy, off = oy * cx - ox * cy, gap = 3.2; if (along > 0 && Math.abs(off) < gap) { const k = (gap - Math.abs(off)) * (off < 0 ? -1 : 1) * clamp(along / 3); x -= cy * k; y += cx * k; } }
    if (y > h.y - 1 && Math.abs(x - h.x) < 3.6) x = h.x + side * 3.6;
    return V.set(x, Math.max(-7.1, y), HERO_Z + z - 0.5 * this.fight);
  }

  private puff(b: Pup, a: Air) {
    const p = b.p, c = HUE.ice; for (let i = 0; i < 6; i++) a.sparks.one(p.x, p.y, p.z, rnd(-2, 2), rnd(-1, 2), rnd(-1, 1), rnd(0.45, 0.75), HUE.white, rnd(0.3, 0.5), 0, 1, -0.5); for (let i = 0; i < 7; i++) a.sparks.one(p.x, p.y, p.z, rnd(-4, 4), rnd(0, 4), rnd(-1, 2), rnd(0.6, 1), c, rnd(0.06, 0.1), 0, 2, 5);
  }

  update(v: EclipseView, a: Air, dt: number) {
    const t = a.t, h = v.hero, sunrise = v.scene?.what === 'sunrise' || v.state === 'won' || v.dragon.mood === 'friend'; this.time.value = t % 600;
    this.sore = Math.max(0, this.sore - dt); this.push = Math.max(0, this.push - dt * 1.8); this.joy = Math.max(0, this.joy - dt);
    this.duck = damp(this.duck, h.shield || this.sore > 0 ? 1 : 0, 8, dt); this.fight = damp(this.fight, v.clash ? 1 : 0, 6, dt); this.dim.value = damp(this.dim.value, ease((v.gloom - 0.3) / 0.55), 5, dt);
    if (sunrise) { this.again -= dt; if (this.again <= 0) { this.again = 2.4; this.cheer(); } }
    const n = this.warming ? FLOCK : h.mates, wide = sunrise ? 1 : 0, dim = this.dim.value;
    let eyes = 0; const count = [0, 0];
    for (const b of this.pups) {
      const side = b.slot % 2 ? 1 : -1;
      this.place(b, v, t, wide); at(W, V.x, V.y, V.z);
      if (b.slot < n) { if (b.state === 'none' || b.state === 'lost') { if (this.fresh || this.warming) { b.state = 'here'; b.p.copy(W); } else { b.state = 'come'; b.since = 0; at(b.p, side * 19, h.y - 3, HERO_Z + 5); } b.v.set(0, 0, 0); } }
      else if (b.state === 'here' || b.state === 'come') { b.state = 'lost'; b.since = 0; b.loop = b.hop = b.glance = -1; b.v.set(side * 2.2, 2.6, 2.5); this.puff(b, a); }
      if (b.state === 'none') continue;
      b.since += dt;
      let k = 1, spin = 0, dizzy = 0;
      if (b.state === 'lost') {
        if (b.since >= LOST) { b.state = 'none'; continue; }
        b.v.y -= 7 * dt; b.p.addScaledVector(b.v, dt); spin = b.since * 9; dizzy = 1 + b.since; k = 1 - ease((b.since - LOST + 0.35) / 0.35);
      } else {
        // a spring that never swings over: he lags softly behind
        const w = b.state === 'come' ? lerp(3, 6, b.since / COME) : 6, e = Math.exp(-w * dt);
        for (const i of [0, 1, 2] as const) { const x = b.p.getComponent(i) - W.getComponent(i), y = (b.v.getComponent(i) + w * x) * dt; b.p.setComponent(i, W.getComponent(i) + (x + y) * e); b.v.setComponent(i, (b.v.getComponent(i) - w * y) * e); }
        if (b.state === 'come' && b.since >= COME) b.state = 'here';
      }
      // ── loops, hops, a look back
      let loop = 0; if (b.loop >= 0) { if (b.wait > 0) b.wait -= dt; else { b.loop += dt / LOOP; if (b.loop >= 1) b.loop = -1; else loop = ease(b.loop); } }
      let hop = 0; if (b.hop >= 0) { b.hop += dt / 0.7; if (b.hop >= 1) b.hop = -1; else hop = Math.abs(Math.sin(b.hop * TAU)) * (1 - 0.4 * b.hop); }
      b.next -= dt; if (b.next <= 0 && b.glance < 0) { b.next = 7 + 1.3 * b.slot; if (!v.clash && this.duck < 0.2 && b.state === 'here') b.glance = 0; }
      let glance = 0; if (b.glance >= 0) { b.glance += dt / 1.8; if (b.glance >= 1) b.glance = -1; else glance = ease(b.glance * 5) * ease((1 - b.glance) * 5); }
      // turned towards him: to grin, or in the dark so that their eyes are seen
      b.yaw = damp(b.yaw, side * Math.max(2.55 * glance, 2.8 * dim, b.hop >= 0 ? 1.7 : 0), 7, dt);
      b.tilt = damp(b.tilt, -0.45 - 0.4 * this.fight - 0.35 * this.duck - 0.2 * h.dive + 0.3 * Math.max(dim, glance), 8, dt);
      const beat = (b.skin ? 11 : 13) + 0.6 * b.slot; b.phase += dt * beat * (1 + 0.6 * this.fight + 0.35 * wide + (b.state === 'come' ? 0.6 : 0) + (b.loop >= 0 ? 0.5 : 0) - 0.25 * this.duck);
      const s = Math.sin(b.phase), turn = loop * TAU, R = sunrise ? 1.15 : 0.8, size = SIZE * k;
      W.copy(b.p); W.y += R * (1 - Math.cos(turn)) * 0.7 + 0.45 * hop - 0.05 * s + 0.06 * Math.sin(t * 2.3 + b.seed); W.z += R * Math.sin(turn) * 0.6;
      const roll = -0.45 * h.bank - clamp(b.v.x * 0.07, -0.45, 0.45) + 0.09 * Math.sin(t * 1.9 + b.seed * 2);
      Q.setFromEuler(E.set(b.tilt + turn + spin * 0.6, b.yaw + 0.1 * Math.sin(t * 1.3 + b.seed), roll + side * spin)); b.m.compose(W, Q, S.setScalar(size));
      // the head sits on top: the shape is put down so that its middle is at the place
      b.m.multiply(M.makeTranslation(0, 0.4, 0));
      const slot = count[b.skin]++, body = this.body[b.skin], hue = HUES[b.slot];
      body.setMatrixAt(slot, b.m); this.hue[b.skin].setXYZ(slot, hue[0], hue[1], hue[2]); this.sway[b.skin].setXY(slot, clamp(-b.v.x * 0.12, -0.5, 0.5) + 0.12 * Math.sin(t * 3 + b.seed), (b.phase * 0.55) % TAU);
      const l = LOOKS[SKINS[b.skin]], fold = 0.2 + 0.18 * Math.cos(b.phase) + 0.45 * this.duck, up = 0.3 + (0.58 - 0.3 * this.duck) * s;
      for (const q of [0, 1]) {
        L.compose(V.set(l.root[0], l.root[1], l.root[2]), Q.setFromEuler(E.set(0, -0.25 - 0.9 * fold, up)), S.setScalar(l.span * SPAN)); M.copy(b.m); if (q) M.multiply(MIRROR); M.multiply(L);
        this.wing[b.skin].setMatrixAt(slot * 2 + q, M); this.wingHue[b.skin].setXYZ(slot * 2 + q, hue[0], hue[1], hue[2]);
        M.multiplyMatrices(b.m, this.eyes[b.skin][q]); this.eye.setMatrixAt(eyes, M); this.eyeFx.setXYZW(eyes, lerp(0.44, 0.3, this.fight), dizzy, 0, q ? 1 : -1); eyes++;
      }
      // ── his thread of light
      V.set(0, -0.62, 0.1).applyMatrix4(b.m); const j = b.slot; this.from.setXYZ(j, V.x, V.y, V.z); this.to.setXYZ(j, a.hero.hilt.x, a.hero.hilt.y, a.hero.hilt.z);
      this.lit.setX(j, b.state === 'here' && v.beam.on ? (0.55 + 0.15 * Math.sin(t * 2.6 + b.seed) + 0.9 * this.push + 0.25 * this.fight) * clamp(b.since * 2) : 0);
    }
    for (const b of this.pups) if (b.state === 'none') this.lit.setX(b.slot, 0);
    for (const i of [0, 1]) { const m = this.body[i], w = this.wing[i]; m.count = count[i]; w.count = count[i] * 2; m.visible = w.visible = count[i] > 0; m.instanceMatrix.needsUpdate = w.instanceMatrix.needsUpdate = true; this.hue[i].needsUpdate = this.sway[i].needsUpdate = this.wingHue[i].needsUpdate = true; }
    this.eye.count = eyes; this.eye.visible = this.thread.visible = eyes > 0; this.eye.instanceMatrix.needsUpdate = this.eyeFx.needsUpdate = this.from.needsUpdate = this.to.needsUpdate = this.lit.needsUpdate = true;
    this.fresh = false;
  }
}
export const makeFlock = async (_l: Lights): Promise<Part> => { await MeshoptSimplifier.ready; return new Flock(await new Kit(new Group()).load('pod/cast')); };
