/**
 * The hero of the action level: the robot knight as an athlete, seen from behind. Model: blender/act_hero.py.
 *
 * One pose is a list of numbers (KEYS). Every act writes the whole pose straight from its own clock, so a move that answers the player
 * starts on the very next picture; what is left of the previous pose fades out within 50-160 ms (`left`), so nothing ever jumps.
 * Running is a real leg cycle: the phase grows with the distance covered and a foot on the floor moves exactly as fast as the floor.
 * While nothing special happens the sword copies the player's angle in a plane parallel to the picture; `live` says how much.
 * All is computed for a right-handed hero looking along -z; for the left hand the figure is mirrored.
 * The body is ONE skinned mesh per material with rigid weights (5 draw calls), whatever the number of nodes in the model.
 */
import { AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Euler, GreaterDepth, Group, InstancedMesh, LessEqualDepth, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, OneFactor, OneMinusSrcAlphaFactor, PointLight, Quaternion, ShaderMaterial, Skeleton, SkinnedMesh, Vector3, type Material, type Object3D } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, srgb, type Model } from '../../joc/art/load.ts';
import { BLADE, COLORS } from '../../joc/view/frame.ts';
import type { ActView, HeroActRig, MakeActHero } from '../types.ts';

const RAD = Math.PI / 180, TAU = Math.PI * 2, DOWN = new Vector3(0, -1, 0), GRIP = 0.19;
const wrapDeg = (a: number) => ((a + 180) % 360 + 360) % 360 - 180, lim = (x: number, m: number) => Math.max(-m, Math.min(m, x));

// ───────────────────────── poses
/**
 * h: hips (offset, then pitch yaw roll; pitch < 0 leans towards the boss, yaw > 0 turns left). c: chest on the hips. n: head, as seen by the world.
 * r: sword hand, l: free hand, both from the foot of the chest (y 0.76), axes of the hero. d: direction of the blade. p, q: where the right, left elbow points.
 * two: the free hand holds the handle too. a, b: right, left foot (x, height, z, pitch, yaw). live: share of the player's own sword.
 * flip, spin, side: the whole figure turns about its middle (pitch, yaw, roll). up: it leaves the floor. glad: happy eyes. tall: stretch (1) or squash (-1).
 */
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'nr', 'rx', 'ry', 'rz', 'dx', 'dy', 'dz', 'px', 'py', 'pz', 'lx', 'ly', 'lz', 'qx', 'qy', 'qz', 'two',
  'ax', 'ay', 'az', 'ap', 'aw', 'bx', 'by', 'bz', 'bp', 'bw', 'live', 'flip', 'spin', 'side', 'up', 'glad', 'tall'] as const;
type Key = typeof KEYS[number];
type Pose = Float64Array;
type Change = Partial<Record<Key, number>>;
const I = Object.fromEntries(KEYS.map((k, i) => [k, i])) as Record<Key, number>, N = KEYS.length, SPIN = [I.flip, I.spin, I.side];
const def = (base: Pose | null, c: Change): Pose => { const p = base ? base.slice() : new Float64Array(N); for (const k in c) p[I[k as Key]] = c[k as Key]!; return p; };

/** Ready: left foot in front, knees bent, weight on the toes. */
const READY = def(null, {
  hy: -0.085, hp: -0.1, hw: -0.34, cp: -0.1, cw: 0.2, np: 0.08, rx: 0.4, ry: 0.4, rz: -0.44, dx: 0.6, dy: 0.8, dz: -0.15, px: 0.8, py: -0.7, pz: 0.35,
  lx: -0.4, ly: -0.02, lz: -0.27, qx: -0.8, qy: -0.6, qz: 0.4, ax: 0.27, az: 0.17, aw: -0.65, bx: -0.24, bz: -0.17, bw: 0.12, live: 1,
});
/** Dash to the right; for the left the body and the legs are mirrored, the arms have their own numbers. */
const DASH = def(READY, { hx: 0.06, hy: -0.27, hp: -0.55, hw: -1.05, cp: -0.28, cw: 0.62, np: 0.02, nr: -0.16, ax: 0.54, ay: 0.05, az: -0.1, ap: 0.25, aw: -1.35, bx: -0.52, by: 0.13, bz: 0.08, bp: -1, bw: -1.2, live: 0.3, up: 0.05, tall: -0.3 });
const DASH_PUSH = def(DASH, { hx: -0.08, hy: -0.22, hp: -0.4, ax: 0.34, ay: 0.18, bx: -0.36, by: 0.05, bp: -0.6, up: 0, tall: 0.5 });
const DASH_END = def(DASH, { hx: -0.1, hy: -0.25, hp: -0.08, hw: -0.75, hr: 0.16, cp: -0.3, cw: 0.5, nr: 0.02, ax: 0.46, ay: 0, ap: 0, az: -0.06, aw: -1.1, bx: -0.3, by: 0.02, bp: -0.2, bw: -0.7, live: 0.8, up: 0, tall: -0.4 });
const SPRING = def(READY, { hy: 0.03, hp: -0.05, hw: -0.12, cp: 0.06, cw: 0.05, np: 0.25, ax: 0.15, ay: 0.03, az: 0.1, ap: -1, aw: -0.2, bx: -0.15, by: 0.02, bz: 0.14, bp: -1.05, bw: 0.1, lx: -0.5, ly: 0.62, lz: -0.12, qx: -1, qy: -0.2, qz: 0.1, live: 0.75, tall: 1 });
const TUCK = def(SPRING, { hy: -0.06, hp: -0.4, hw: -0.25, cp: -0.18, cw: 0.15, np: -0.05, ax: 0.26, ay: 0.46, az: -0.16, ap: -0.5, aw: -0.45, bx: -0.2, by: 0.44, bz: 0.26, bp: -1.35, bw: 0.15, lx: -0.62, ly: 0.36, lz: 0.05, tall: 0 });
const REACH = def(TUCK, { hy: -0.05, hp: -0.25, ax: 0.27, ay: 0.02, az: -0.06, ap: 0.2, bx: -0.25, by: 0.05, bz: 0.08, bp: -0.35, lx: -0.6, ly: 0.2, live: 0.9, tall: 0.5 });
const DUCK = def(READY, { hx: 0.03, hy: -0.4, hz: 0.1, hp: -0.78, hw: 0.12, cp: -0.38, cw: -0.12, np: -0.18, rx: 0.52, ry: 0.06, rz: -0.12, dx: 0.93, dy: 0.24, dz: -0.05, px: 0.5, py: 0.5, pz: 0.7,
  lx: -0.36, ly: -0.27, lz: -0.3, qx: -1, qy: 0.5, qz: 0.5, ax: 0.47, az: 0.06, aw: -0.95, bx: -0.24, by: 0.12, bz: 0.16, bp: -0.6, bw: 0.45, live: 0.12 });
/** Behind the shield: braced, back leg straight. */
const BRACE = def(READY, { hy: -0.13, hz: 0.02, hp: -0.2, hw: -0.1, cp: -0.14, cw: 0.06, np: 0.05, ax: 0.27, az: 0.27, ap: -0.15, ay: 0.02, aw: -0.5, bx: -0.25, bz: -0.2, bw: 0.2 });
const LUNGE_FLY = def(READY, { hy: -0.13, hz: -0.1, hp: -0.4, cp: -0.15, np: 0.15, lx: -0.55, ly: 0.12, lz: 0.22, qx: -0.6, qy: -0.3, qz: 1, ax: 0.2, ay: 0.12, az: -0.5, ap: 0.4, aw: -0.12, bx: -0.2, by: 0.12, bz: 0.46, bp: -1.1, bw: 0.3, live: 0, up: 0.06, tall: 0.5 });
const LUNGE = def(LUNGE_FLY, { hy: -0.27, hz: -0.14, hp: -0.42, ax: 0.22, ay: 0, az: -0.5, ap: 0, bx: -0.22, by: 0.09, bz: 0.4, bp: -0.75, up: 0, tall: -0.5 });
const SPIN_IN = def(LUNGE_FLY, { hy: -0.05, hz: 0, hp: -0.12, cp: -0.05, np: 0, ax: 0.1, ay: 0.05, az: 0.06, ap: -0.7, bx: -0.12, by: 0.24, bz: 0.2, bp: -1, lx: -0.3, ly: 0.1, lz: -0.3, up: 0.1, tall: 0.6 });
const SPIN_OUT = def(LUNGE, { hy: -0.25, hz: -0.05, hp: -0.3, ax: 0.42, az: -0.16, aw: -0.55, bx: -0.4, by: 0.04, bz: 0.12, bp: -0.35, bw: 0.45, lx: -0.62, ly: 0.2, lz: 0.12 });
const LEAP = def(LUNGE_FLY, { hy: 0, hz: 0, hp: 0.12, cp: 0.22, np: 0.05, ax: 0.2, ay: 0.24, az: 0.22, ap: -1.1, bx: -0.18, by: 0.34, bz: 0.16, bp: -1.2, two: 1, up: 0.55, tall: 0.8 });
const CRASH = def(LUNGE, { hy: -0.36, hz: -0.1, hp: -0.55, cp: -0.3, ax: 0.32, az: -0.4, aw: -0.35, bx: -0.3, bz: 0.32, two: 1, tall: -1 });
const RAISE = def(READY, { hy: -0.02, hp: 0.06, hw: 0, cp: 0.14, cw: 0, np: 0.3, rx: 0.09, ry: 0.84, rz: -0.17, dx: 0.04, dy: 1, dz: 0.1, px: 1, py: -0.1, pz: 0.1, qx: -1, qy: -0.1, qz: 0.1, two: 1, ax: 0.33, az: 0.05, aw: -0.6, bx: -0.33, bz: -0.05, bw: 0.6, live: 0 });
const HEAVE = def(RAISE, { hy: 0.02, hp: 0.2, cp: 0.34, np: 0.1, ry: 0.78, rz: 0.02, dx: 0.12, dy: 0.62, dz: 0.8, ay: 0.16, az: 0.24, ap: -0.9, by: 0.22, bz: 0.2, bp: -1, up: 0.5, tall: 1 });
const SLAM = def(CRASH, { hp: -0.6, cp: -0.36, np: 0.25, rx: 0.17, ry: -0.02, rz: -0.5, dx: 0.12, dy: -0.1, dz: -1, px: 1, py: -0.2, pz: 0.3, qx: -1, qy: -0.2, qz: 0.3 });
/** Springing back out of reach after a blow. */
const HOP = def(READY, { hy: -0.1, hp: -0.38, cp: -0.12, np: 0.12, ax: 0.26, ay: 0.16, az: -0.02, ap: -0.3, bx: -0.24, by: 0.1, bz: -0.34, bp: 0.35, lx: -0.55, ly: 0.2, lz: -0.3, up: 0.14, tall: 0.3 });
const BALL = def(READY, { hy: -0.06, hp: -0.7, hw: 0, cp: -0.5, cw: 0, np: -0.9, rx: 0.5, ry: -0.05, rz: -0.25, dx: 0.8, dy: 0.5, dz: -0.3, lx: -0.3, ly: -0.12, lz: -0.42, ax: 0.18, ay: 0.38, az: -0.26, bx: -0.18, by: 0.34, bz: -0.22, live: 0, up: 0.12 });
const KNEEL = def(DUCK, { hy: -0.36, hp: -0.5, cp: -0.3, np: -0.45, dx: 0.8, dy: 0.05, dz: -0.55, ry: -0.05, live: 0 });
const SIT = def(READY, { hy: -0.42, hz: 0.12, hp: 0.12, hw: 0, cp: -0.42, cw: 0, np: -0.5, rx: 0.42, ry: -0.18, rz: -0.22, dx: 0.8, dy: -0.06, dz: -0.55, px: 0.8, py: -0.2, pz: 0.6, lx: -0.2, ly: 0.5, lz: -0.2, qx: -1, qy: 0, qz: 0.1,
  ax: 0.26, az: -0.36, ap: 0.75, aw: -0.35, bx: -0.24, bz: -0.4, bp: 0.75, bw: 0.35, live: 0 });
const CHEER = def(READY, { hy: -0.03, hp: 0.02, hw: 0, cp: 0.1, cw: 0, np: 0.18, rx: 0.5, ry: 0.72, rz: -0.1, dx: 0.35, dy: 0.95, dz: -0.05, lx: -0.5, ly: 0.62, lz: -0.1, qx: -1, qy: -0.2, qz: 0.1, ax: 0.24, az: 0, aw: -0.4, bx: -0.24, bz: 0, bw: 0.4, live: 0, glad: 1 });
const FALL = def(TUCK, { hp: -0.2, rx: 0.42, ry: 0.72, rz: -0.1, dx: 0.5, dy: 0.85, dz: 0.2, live: 0, tall: 0.8 });

/** Key frames: [time, pose, way to get there]. Ways: 'o' quick then soft, 'i' slow then quick, 's' soft both ends, 'b' goes a little too far and comes back. */
type Way = 'o' | 'i' | 's' | 'b';
type Track = [number, Pose, Way?][];
const WAY: Record<Way, (k: number) => number> = { o: (k) => 1 - (1 - k) ** 3, i: (k) => k * k, s: ease, b: (k) => 1 + 2.6 * (k - 1) ** 3 + 1.6 * (k - 1) ** 2 };
function play(track: Track, t: number, out: Pose) {
  let i = 0; while (i < track.length - 1 && t >= track[i + 1][0]) i++;
  const a = track[i], b = track[i + 1]; if (!b || t <= a[0]) { out.set(a[1]); return; }
  const k = WAY[b[2] ?? 's']((t - a[0]) / (b[0] - a[0])); for (let j = 0; j < N; j++) out[j] = a[1][j] + (b[1][j] - a[1][j]) * k;
}
/** Time in shares of the act; the cuts in seconds, because the rules let them land at a fixed moment (LAND). */
const LAND = 0.12;
/** The picture stops for a moment when a cut lands: the blade must then still be in the enemy. */
const STAY = LAND + 0.012;
const T = {
  dash: [[0, DASH_PUSH], [0.2, DASH, 'o'], [0.66, DASH], [0.86, DASH_END, 'o'], [1, READY, 's']] as Track,
  jump: [[0, SPRING], [0.12, SPRING], [0.36, TUCK, 'o'], [0.66, TUCK], [0.92, REACH, 's'], [1, REACH]] as Track,
  slash: [
    [[0, LUNGE_FLY], [0.1, LUNGE_FLY], [0.15, LUNGE, 'o'], [0.31, LUNGE], [0.42, READY, 's']],
    [[0, SPIN_IN], [0.17, SPIN_IN], [0.25, SPIN_OUT, 'o'], [0.36, SPIN_OUT], [0.46, READY, 's']],
    [[0, LEAP], [0.11, LEAP], [0.2, CRASH, 'i'], [0.42, CRASH], [0.5, READY, 's']],
  ] as Track[],
  epic: [[0, HEAVE], [0.14, HEAVE], [0.3, SLAM, 'i'], [0.72, SLAM], [1, READY, 's']] as Track,
  hurt: [[0, BALL], [0.52, BALL], [0.64, KNEEL, 'o'], [1, KNEEL]] as Track,
  intro: [[0, FALL], [0.3, FALL], [0.34, DUCK, 'o'], [0.62, DUCK], [0.8, READY, 'b'], [1, READY]] as Track,
};
/** Where the hand holds the sword when the tip points to 0, 45, .. 315 degrees (from the foot of the chest): beside or above the head, never behind it. */
const HOLD = [[0.52, 0.4], [0.47, 0.52], [0.58, 0.46], [0.64, 0.62], [0.45, 0.88], [-0.08, 0.9], [0.66, 0.62], [0.56, 0.36]];
/** Smooth closed curve through HOLD. */
function hold(deg: number, c: 0 | 1) {
  const f = ((deg % 360) + 360) % 360 / 45, i = Math.floor(f), k = f - i, a = HOLD[(i + 7) % 8][c], b = HOLD[i % 8][c], d = HOLD[(i + 1) % 8][c], e = HOLD[(i + 2) % 8][c];
  return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
}
/** Quick there, soft end: the share of a cut covered at time k between a and b. */
const between = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));

// ───────────────────────── the rig
const make: MakeActHero = async () => {
  const m = await loadModel('act/hero'), body = new Group(), root = new Group(); root.add(body);
  const { bone: n, paint } = fuse(m, body), blade = makeBlade(), sword = new Group(); body.add(sword); sword.add(n.hilt, blade.root); n.hilt.position.set(0, 0, 0);
  const cape = makeCape(), energy = makeShield(); root.add(cape.mesh, energy.mesh);
  const hipsRest = m.rest('hips'), chestRest = hipsRest.clone().add(m.rest('chest')), neck = m.rest('head'), shoulder = m.rest('arm_R').clone().sub(chestRest), hip = m.rest('thigh_R').clone().sub(hipsRest), ankle = m.rest('foot_R').y;
  const LU = m.rest('arm_R').y - m.rest('fore_R').y, LF = m.rest('fore_R').y - m.rest('hand_R').y, LT = m.rest('thigh_R').y - m.rest('shin_R').y, LS = m.rest('shin_R').y - ankle, twoBones = makeBones();

  let left = 1, now = READY.slice() as Pose; const last = READY.slice() as Pose, off = new Float64Array(N), hold2 = new Float64Array(N);          // `off` = what is left of the pose before
  let act = '', prevSince = 0, fade = 0, fadeTime = 0.1, clock = NaN, wasUp = false, simFalls = false, prevR = NaN;
  let ang = 60, seen = false, handX = 0, handY = 0, phase = 0, runW = 0, runYaw = 0, vr = 0, guard = 0, energyWas = 1, burst = 9, brokenWas = false, eyes = 1, dir = 1, grow = 0, rammed = 9, asideX = 0, asideZ = 0, prevAct = '', cut: 1 | 2 | 3 = 1, cutDeg = -135, hopW = 0;
  const land = springy(0, 260, 15), lean = springy(0, 150, 13), push = springy(0, 170, 13), nodS = springy(0, 210, 12), wear3 = { spark: false };
  const e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), q2 = new Quaternion(), hipsQ = new Quaternion(), chestQ = new Quaternion(), S = new Vector3(), G = new Vector3(), D = new Vector3(), L = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), M = new Matrix4(), chestAt = new Vector3(), world = new Vector3(), planted = new Vector3();
  const rig: HeroActRig = { root, hilt: new Vector3(), tip: new Vector3(), guard: new Vector3(), chest: new Vector3(), update, wear, hand(h) { left = h === 'left' ? -1 : 1; seen = false; } };

  const show = (o: Object3D, on: boolean) => o.scale.setScalar(on ? 1 : 0);
  function wear(ids: string[]) {
    const has = (id: string) => ids.includes(id);
    show(n.shield, has('crabShield')); show(n.horns, has('beetleHorns')); show(n.tail, has('scorpionTail')); show(n.wing_R, has('dragonWing')); show(n.wing_L, has('dragonWing')); wear3.spark = has('spark');
  }
  const turn = (x: number, y: number, z: number, out: Quaternion) => out.setFromEuler(e.set(x, y, z));

  /** The blade in a cut that travels on the screen along (ux, uy): from behind the body, forwards through the enemy, out on the other side. f in degrees, 0 = straight at him. */
  function swing(p: Pose, ux: number, uy: number, f: number, big: number) {
    const s = Math.sin(f * RAD), k = Math.cos(f * RAD); let ox = -uy, oy = ux; if (ox * 0.6 + oy * 0.8 < 0) { ox = -ox; oy = -oy; }       // the arc bulges up or to the sword side, so that it is seen beside the body
    p[I.dx] = ux * s + ox * 0.62 * k; p[I.dy] = uy * s + oy * 0.62 * k; p[I.dz] = -0.78 * k;
    const h = Math.sin(lim(f * 0.72, 90) * RAD);
    p[I.rx] = 0.14 + ux * h * 0.44 + ox * 0.14; p[I.ry] = 0.3 + uy * h * 0.42 + oy * 0.12; p[I.rz] = -0.3 - 0.3 * Math.max(0, Math.cos(f * 0.8 * RAD)) + (f < -60 ? 0.12 : 0);
    p[I.hw] += -ux * h * 0.55 * big; p[I.cw] += -ux * h * 0.6 * big; p[I.cp] += uy * h * 0.4 * big; p[I.hp] += uy * h * 0.18 * big; p[I.cr] += -ux * h * 0.14; p[I.nw] = -ux * h * 0.2;
    p[I.px] = 0.9; p[I.py] = -0.35 - uy * h * 0.5; p[I.pz] = 0.4;
  }
  /** Steps in the direction the hero really moves; w = share of the pose that runs. */
  function run(p: Pose, vx: number, vz: number, w: number, low: number, dt: number) {
    const s = Math.hypot(vx, vz), k = clamp01(s / 4.2), touch = lerp(0.2, 0.58, k), duty = lerp(0.5, 0.36, k); phase = (phase + s * duty / touch * dt) % 1;
    if (w < 0.01) return;
    let want = s > 0.15 ? Math.atan2(-vx, -vz) : 0; if (Math.cos(want) < -0.35) want -= Math.sign(want || 1) * Math.PI;                    // backwards: he keeps facing the boss
    runYaw = damp(runYaw, want, 20, dt);
    const mx = s > 0.01 ? vx / s : 0, mz = s > 0.01 ? vz / s : 0, hw = runYaw * 0.7, fw = runYaw * 0.9, set = (key: Key, x: number) => { p[I[key]] += (x - p[I[key]]) * w; };
    const air = Math.cos(2 * TAU * (phase - (duty + 0.5) / 2)), tilt = lean.x;
    set('hy', -0.13 - low + 0.05 * k * air); set('hx', mx * 0.05 * k); set('hz', mz * 0.05); set('hw', hw + 0.12 * Math.sin(TAU * phase)); set('hp', -0.1 - 0.3 * k * Math.cos(runYaw - Math.atan2(-mx, -mz)) - low); set('hr', 0);
    set('cw', -hw * 0.62 - 0.22 * k * Math.sin(TAU * phase)); set('cp', -0.1 - 0.08 * k); set('cr', 0.05 * Math.sin(TAU * phase)); set('nr', -tilt * 0.35); set('nw', runYaw * 0.18);
    const swingL = Math.sin(TAU * (phase + 0.02)); set('lx', -0.44 + mx * swingL * 0.24); set('ly', 0 + 0.1 * Math.abs(swingL)); set('lz', -0.12 + mz * swingL * 0.24 - 0.1 * swingL);
    for (let i = 0; i < 2; i++) {
      const g = (phase + i * 0.5) % 1, on = g < duty, u = on ? g / duty : (g - duty) / (1 - duty), along = touch * (on ? 0.5 - u : -0.5 + ease(u * 1.06)), kk = i ? -1 : 1, high = on ? 0 : Math.sin(Math.PI * Math.min(1, u * 1.05));
      const f = i ? 'b' : 'a', side = kk * 0.115; set(`${f}x` as Key, mx * along + Math.cos(hw) * side); set(`${f}z` as Key, mz * along - Math.sin(hw) * side + 0.02);
      set(`${f}y` as Key, Math.max(0, high) * (0.1 + 0.2 * k) + (on ? 0.05 * ease((u - 0.6) / 0.4) * k : 0.05 * k * (1 - u))); set(`${f}w` as Key, fw - kk * 0.12);
      set(`${f}p` as Key, (on ? 0.25 * (1 - u * 4) * (u < 0.25 ? 1 : 0) - 0.6 * ease((u - 0.5) / 0.5) : -0.6 - 0.6 * bump(u * 1.4) + 0.85 * ease((u - 0.35) / 0.6)) * (0.35 + 0.65 * k));
    }
  }

  function update(v: ActView, t: number, dt: number) {
    const H = v.hero, step = Number.isNaN(clock) ? 0 : Math.max(0, Math.min(0.06, v.time - clock)), since = H.since; clock = v.time;                  // the fight's own time: slow motion and hit-stop bend it
    const vx = H.v * left, rough = step > 0 && !Number.isNaN(prevR) ? lim((H.r - prevR) / step, 14) : vr; if (step > 0 || Number.isNaN(prevR)) prevR = H.r; vr = damp(vr, rough, 22, step);
    // ── the player's own sword, or an invented one
    const s = v.sword; let want: number;
    if (s && !s.trouble) {
      want = left < 0 ? 180 - s.angle : s.angle; const kx = lim((s.hilt.x * left - 0.35) * 0.42, 0.24), ky = Math.max(-0.12, Math.min(0.2, (s.hilt.y + 0.4) * 0.42));
      handX = seen ? damp(handX, kx, 40, dt) : kx; handY = seen ? damp(handY, ky, 40, dt) : ky; ang = seen ? ang + wrapDeg(want - ang) * (1 - Math.exp(-55 * dt)) : want; seen = true;
    } else { want = 58 + 5 * Math.sin(t * 1.7) + (vx > 0 ? 62 : 48) * clamp01(Math.abs(vx) / 3) * Math.sign(vx); ang += wrapDeg(want - ang) * (1 - Math.exp(-12 * dt)); handX = damp(handX, 0, 6, dt); handY = damp(handY, 0, 6, dt); }

    // ── a new act: keep what is left of the pose before and let it fade
    const name = H.act === 'slash' ? `slash${H.slash?.n ?? 1}` : H.act, fresh = name !== act || since < prevSince - 0.05; prevSince = since;
    if (fresh) {
      prevAct = act; act = name; fadeTime = FADE[H.act]; if (H.act === 'intro') simFalls = false;
      if (H.act === 'slash') cut = H.y > 0.15 ? 3 : H.slash?.n ?? 1; if (H.act === 'move') fadeTime = prevAct === 'slash3' || prevAct === 'hurt' ? 0.3 : prevAct === 'epic' ? 0.24 : fadeTime;
      if (H.act === 'dash') dir = Math.sign(vx) || Math.sign(H.lean * left) || 1;
      if (prevAct === 'jump' && H.y < 0.1) land.kick(-2.6); if (H.act === 'duck') land.kick(-1.5); if (H.act === 'hurt') push.kick(3);
    }
    const p = now; pose(v, p, vx, t, step);
    if (fresh) { for (let i = 0; i < N; i++) off[i] = last[i] - p[i]; for (const i of SPIN) off[i] = lim(((off[i] + Math.PI) % TAU + TAU) % TAU - Math.PI, prevAct ? 9 : 0); fade = prevAct ? 1 : 0; }
    if (fade > 0) { const w = fade * fade * (3 - 2 * fade); for (let i = 0; i < N; i++) p[i] += off[i] * w; fade = Math.max(0, fade - step / fadeTime); }
    last.set(p);

    // ── weight: things that swing after the move
    land.to(0, step); push.to(0, step); lean.to(H.act === 'move' ? lim(vx / 4, 1.3) : 0, step); nodS.to(-lean.x * 0.2, step);
    if (wasUp && H.y <= 0.02 && H.act !== 'jump') land.kick(-0.8); wasUp = H.y > 0.02;
    const g = (k: Key) => p[I[k]], own = lim(H.lean * left, 1), dip = Math.max(-0.16, land.x);

    // ── hips, chest, head
    const feet = H.act === 'move' || H.act === 'raise' ? 1 : 0, breath = Math.sin(t * 2.4), hop = feet * (1 - runW) * (1 - guard * 0.7) * (H.act === 'move' ? 1 : 0.3);
    const spring2 = 0.02 * Math.abs(Math.sin(t * 5.2)) * hop;                                                                             // light on his toes
    n.hips.position.copy(hipsRest).add(a.set(g('hx') + own * 0.09 * feet, g('hy') + dip + spring2, g('hz') + push.x * 0.3)); turn(g('hp') + dip * 0.7, g('hw'), g('hr') - own * 0.07 * feet - lean.x * 0.12 * (1 - runW * 0.4), hipsQ); n.hips.quaternion.copy(hipsQ);
    turn(g('cp') + dip * 0.9 + push.x * 0.3 + 0.012 * breath, g('cw'), g('cr') - own * 0.08 * feet, n.chest.quaternion); chestQ.copy(hipsQ).multiply(n.chest.quaternion);
    chestAt.copy(m.rest('chest')).applyQuaternion(hipsQ).add(n.hips.position); n.chest.position.copy(m.rest('chest'));
    turn(g('np') + nodS.x * 0.3 - dip * 0.8 + 0.02 * breath, g('nw'), g('nr') + nodS.x * 0.5 - own * 0.05, q); n.head.quaternion.copy(q2.copy(chestQ).invert().multiply(q));
    const happy = g('glad') > 0.5, shut = H.act === 'hurt' && H.k < 0.7 || H.act === 'down' || (t % 3.9 < 0.12 && H.act === 'move');
    show(n.eye_R, !happy); show(n.eye_L, !happy); show(n.glad_R, happy); show(n.glad_L, happy); eyes = damp(eyes, shut ? 0.12 : H.act === 'slash' || H.act === 'epic' || H.act === 'raise' ? 0.7 : 1, 40, dt); if (!happy) n.eye_R.scale.y = n.eye_L.scale.y = eyes;
    if (n.tail.scale.x) { n.tail.rotation.set(dip, 0.12 * Math.sin(t * 1.6) + lean.x * 0.5 - g('cw') * 0.4, 0.06 * Math.sin(t * 2.1) + lean.x * 0.2); n.tailtip.rotation.set(0, 0, 0.18 * Math.sin(t * 2.1 - 0.8) + lean.x * 0.3); }
    const flap = 0.1 * Math.sin(t * 2.6) + (H.y > 0.02 || g('up') > 0.1 ? 0.5 * Math.sin(t * 34) : 0); n.wing_R.rotation.set(0, -0.15 - flap, flap * 0.5); n.wing_L.rotation.set(0, 0.15 + flap, -flap * 0.5);

    // ── the sword: the pose, or the player's own angle in a plane parallel to the picture
    const live = clamp01(g('live')) * (1 - guard), r = ang * RAD, ux = Math.cos(r), uy = Math.sin(r);
    D.set(g('dx'), g('dy'), g('dz')).normalize(); G.set(g('rx'), g('ry'), g('rz'));
    if (live > 0.001) {
      let x = hold(ang, 0) + handX, y = hold(ang, 1) + handY; const free = ease((Math.abs(wrapDeg(ang + 113)) - 14) / 16), k = Math.max(0, Math.min(BLADE, -x * ux + (0.57 - y) * uy)), ex = x + ux * k, ey = y + uy * k - 0.57, far = Math.hypot(ex, ey) || 1e-3;
      if (far < 0.42) { x += ex / far * (0.42 - far) * free; y += ey / far * (0.42 - far) * free; }                                         // the blade stays clear of the head
      G.lerp(a.set(x, y, -0.44), live); D.lerp(a.set(ux, uy, -0.16).normalize(), live); if (D.lengthSq() < 0.01) D.copy(a); D.normalize();
    }
    G.add(chestAt); L.set(g('lx'), g('ly'), g('lz')).add(chestAt);
    if (guard > 0.001) {                                                                                                                   // forearms crossed in front of the chest, right over left; the sword is one arm of a big X
      const j = push.x * 0.5; a.set(-0.17, 0.44 + j * 0.1, -0.44 + j).add(chestAt); G.lerp(a, guard); D.lerp(a.set(-0.66, 0.74, -0.12).normalize(), guard).normalize(); L.lerp(a.set(0.19, 0.43 + j * 0.1, -0.35 + j).add(chestAt), guard);
    }
    if (live > 0.5 && H.act !== 'raise') G.y += 0.012 * breath;
    const two = clamp01(g('two')) * (1 - guard); if (two > 0) L.lerp(a.copy(G).addScaledVector(D, -0.135), two);

    const low = 0.07 - g('up') - H.y, tipY = G.y + D.y * (GRIP + blade.length); if (tipY < low && Math.abs(g('flip')) < 0.1) { D.y = Math.min(0.9, (low - G.y) / (GRIP + blade.length)); const s2 = Math.sqrt((1 - D.y * D.y) / Math.max(1e-4, D.x * D.x + D.z * D.z)); D.x *= s2; D.z *= s2; }      // the blade skims the floor, it does not sink in

    // ── arms: the shoulder gives a little when the hand is far
    S.set(shoulder.x, shoulder.y, shoulder.z).applyQuaternion(chestQ).add(chestAt); a.copy(G).sub(S); S.addScaledVector(a, Math.min(0.15, Math.max(0, a.length() - 0.5) * 0.4) / a.length());
    twoBones(S, G, LU, LF, b.set(g('px'), g('py'), g('pz')).lerp(c.set(1, -1, 0.1), guard), n.arm_R, n.fore_R); grab(n.hand_R, G, D, n.fore_R.position);
    S.set(-shoulder.x, shoulder.y, shoulder.z).applyQuaternion(chestQ).add(chestAt); a.copy(L).sub(S); S.addScaledVector(a, Math.min(0.15, Math.max(0, a.length() - 0.5) * 0.4) / Math.max(1e-3, a.length()));
    twoBones(S, L, LU, LF, b.set(g('qx'), g('qy'), g('qz')).lerp(c.set(-1, -1, 0.1), guard), n.arm_L, n.fore_L);
    n.hand_L.position.copy(L); n.hand_L.quaternion.copy(n.fore_L.quaternion); if (two > 0.01) { q.copy(n.hand_L.quaternion); grab(n.hand_L, L, D, n.fore_L.position); n.hand_L.quaternion.slerpQuaternions(q, q2.copy(n.hand_L.quaternion), two); }
    if (n.shield.scale.x) {                                                                                                                // claw shield: on the outside of the free forearm
      a.copy(n.fore_L.position).sub(L).normalize(); b.set(1, 0.1, -0.55); b.addScaledVector(a, -b.dot(a)).normalize(); c.crossVectors(b, a); n.shield.quaternion.setFromRotationMatrix(M.makeBasis(b, a, c)); n.shield.position.copy(n.fore_L.position).lerp(L, 0.5).addScaledVector(b, -0.11);
    }

    // ── legs
    for (let i = 0; i < 2; i++) {
      const k = i ? -1 : 1, foot = i ? n.foot_L : n.foot_R, o = i ? I.bx : I.ax, w = p[o + 4];
      foot.position.set(p[o], ankle + Math.max(0, p[o + 1]) + spring2 * 0.4, p[o + 2]); turn(p[o + 3], w, 0, foot.quaternion);
      a.set(k * hip.x, hip.y, hip.z).applyQuaternion(hipsQ).add(n.hips.position); twoBones(a, foot.position, LT, LS, b.set(-Math.sin(w) + k * 0.25, 0.25, -Math.cos(w)), i ? n.thigh_L : n.thigh_R, i ? n.shin_L : n.shin_R);
      q.setFromAxisAngle(c.set(0, 1, 0), w); face(i ? n.shin_L : n.shin_R, q); face(i ? n.thigh_L : n.thigh_R, q);
    }

    // ── the whole figure: place, somersault, squash
    aside(v, step); root.position.set(H.x + asideX, H.y + (H.act === 'hurt' && rammed < 1 ? 1.5 * bump(H.k / 0.58) : 0), H.z + asideZ); root.rotation.y = Math.atan2(H.x - v.boss.x, H.z - v.boss.z);
    const st = 1 + 0.07 * g('tall') + dip * 0.35, mid = 0.6; turn(g('flip'), g('spin'), g('side'), body.quaternion); a.set(0, mid, 0).applyQuaternion(body.quaternion);
    body.scale.set(left / Math.sqrt(st), st, 1 / Math.sqrt(st)); body.position.set(-a.x * left, mid - a.y + g('up'), -a.z); if (left < 0) { body.quaternion.y *= -1; body.quaternion.z *= -1; }
    sword.position.copy(G).addScaledVector(D, GRIP); a.set(0, 0.35, 1); if (Math.abs(D.z) > 0.8) a.set(0.2, 1, 0.3); c.crossVectors(D, a).normalize(); a.crossVectors(c, D); sword.quaternion.setFromRotationMatrix(M.makeBasis(c, D, a));
    const power = H.act === 'raise' ? clamp01(H.epic.raised) : H.act === 'epic' ? 1 - ease((H.k - 0.55) / 0.4) : 0; grow = damp(grow, power, power > grow ? 16 : 9, step);
    blade.update(t, step, grow, wear3.spark);
    root.updateWorldMatrix(true, true);
    rig.hilt.set(0, 0, 0).applyMatrix4(sword.matrixWorld); rig.tip.set(0, blade.length, 0).applyMatrix4(sword.matrixWorld); rig.chest.set(0, 0.18, 0).applyMatrix4(n.chest.matrixWorld);

    // ── shield, cape, light on the armour
    const sh = H.shield; if (sh.energy < energyWas - 0.03 && guard > 0.3) push.kick(2.4 + 5 * (energyWas - sh.energy)); energyWas = sh.energy; if (sh.broken && !brokenWas) { burst = 0; push.kick(4); } brokenWas = sh.broken; burst += step;
    world.set(0, 1.12 + g('hy') * 0.5, -0.78 + push.x * 0.4); energy.mesh.position.copy(world); rig.guard.copy(world).applyMatrix4(root.matrixWorld);
    energy.update(t, sh.on && !sh.broken ? sh.since : -1, guard, sh.energy, burst, step);
    cape.update(n.chest, n.hips, n.head, root, left, Math.abs(H.v), t, step);
    const zap = H.act === 'hurt' ? Math.exp(-since * 9) : 0, blink = H.safe && H.act !== 'hurt' ? 0.16 + 0.16 * Math.sin(t * 21) : 0;
    paint.emissive.copy(zap > 0.05 ? GOLD : BLUE); paint.emissiveIntensity = zap > 0.05 ? zap * 0.9 : Math.max(blink, 0.16 * grow);
  }

  /** For the rules the bodies are points; the picture keeps him out of what is solid: thrown ahead of the jaw of the charging boss, and outside around the cannon planted in the floor. */
  function aside(v: ActView, dt: number) {
    const H = v.hero, b = v.boss, k = b.attack, s = Math.sin(b.yaw), o = Math.cos(b.yaw), dx = H.x - b.x, dz = H.z - b.z; let x = 0, z = 0, rate = 14;
    if (k?.id === 'stab') planted.set(k.x, 0, k.z); rammed = k?.id === 'charge' && k.stage !== 'warn' ? 0 : rammed + dt;
    if (rammed < 0.7 && b.act !== 'stunned') {
      const W = 2.7, L = 6.1, lx = dx * o - dz * s, lz = dx * s + dz * o, a = lx / W, c = lz / L; rate = 26;
      if (lz > 0 && a * a + c * c < 1) { if (H.act === 'hurt' || Math.abs(lx) < 0.9 && H.act !== 'dash') { const f = L * Math.sqrt(1 - a * a) - lz; x = f * s; z = f * o; } else { const f = Math.sign(lx) * W * Math.sqrt(1 - c * c) - lx; x = f * o; z = -f * s; } }
    } else if (b.act === 'stuck') {
      const px = planted.x - b.x, pz = planted.z - b.z, far = Math.hypot(px, pz) || 1, ux = px / far, uz = pz / far, across = Math.abs(dx * uz - dz * ux), along = dx * ux + dz * uz;
      const f = across < 2.3 && along > 0 ? Math.cos(across / 2.3 * Math.PI / 2) ** 2 * clamp01((along - far + 1.6) / 0.8) * Math.max(0, 1.9 + far - along) : 0; x = f * ux; z = f * uz;
    }
    const out = Math.hypot(H.x + x, H.z + z), most = Math.max(12.9, Math.hypot(H.x, H.z)); if (out > most) { x = (H.x + x) * most / out - H.x; z = (H.z + z) * most / out - H.z; }
    asideX = damp(asideX, x, rate, dt); asideZ = damp(asideZ, z, rate, dt);
  }

  /** The pose of this instant, before the fading of the last one. */
  function pose(v: ActView, p: Pose, vx: number, t: number, dt: number) {
    const H = v.hero, k = clamp01(H.k), since = H.since, moving = clamp01((Math.hypot(vx, vr) - 0.12) / 0.5);
    guard = damp(guard, H.shield.on && !H.shield.broken && H.act !== 'epic' && H.act !== 'slash' ? 1 : 0, H.shield.on ? 34 : 18, dt); if (guard < 0.005) guard = 0;
    hopW = damp(hopW, H.act === 'move' ? clamp01((vr - 3.5) / 3) : 0, 24, dt);
    runW = damp(runW, H.act === 'move' ? moving * (1 - hopW) : H.act === 'duck' ? moving * 0.8 : 0, 20, dt);
    switch (H.act) {
      case 'move': case 'duck': {
        const down = H.act === 'duck'; p.set(down ? DUCK : READY);
        if (guard > 0) for (let i = 0; i < N; i++) p[i] += ((down ? DUCK : BRACE)[i] - p[i]) * guard;
        if (down) { const el = lim(wrapDeg(ang - 20), 70) * 0.006; p[I.dy] += el; p[I.ly] += guard * 0.3; p[I.hr] += 0.02 * Math.sin(t * 6); }
        if (hopW > 0.01) for (let i = 0; i < N; i++) if (i !== I.live) p[i] += (HOP[i] - p[i]) * hopW;
        run(p, vx, vr, runW, down ? 0.2 : 0, dt); break;
      }
      case 'dash': {
        play(T.dash, k, p); if (dir < 0) mirrorBody(p);
        const w = 1 - ease((k - 0.7) / 0.3), A = dir > 0 ? DASH_ARMS_R : DASH_ARMS_L; for (const [i, x] of A) p[i] += (x - p[i]) * w; break;
      }
      case 'jump': play(T.jump, k, p); if (Math.abs(vx) > 0.3) { p[I.hr] -= lim(vx / 4, 1) * 0.16; p[I.hw] -= lim(vx / 4, 1) * 0.3; } break;
      case 'slash': {
        const deg = (H.slash?.degrees ?? cutDeg) * RAD, ux = Math.cos(deg) * left, uy = Math.sin(deg), sg = ux > 0.05 ? -1 : 1, x = since; if (H.slash) cutDeg = H.slash.degrees; play(T.slash[cut - 1], x, p);
        const far = 122 - 62 * Math.max(0, -uy) ** 2; let f: number;                                                                         // wound up at once, through the enemy at LAND, a little too far, back; a cut downwards stops in front of him
        if (cut === 1) f = x < LAND ? -128 * (1 - WAY.i(between(x, 0.03, LAND))) : (far + 14) * WAY.o(between(x, STAY, 0.205)) - 14 * WAY.s(between(x, 0.2, 0.28));
        else if (cut === 2) { f = x < LAND ? -120 * (1 - WAY.i(between(x, 0.02, LAND))) : (112 + 12) * WAY.o(between(x, STAY, 0.2)) - 12 * WAY.s(between(x, 0.24, 0.3)); p[I.spin] = sg * TAU * WAY.s(between(x, STAY, 0.31)); }
        else f = x < LAND ? -156 * (1 - WAY.i(between(x, 0.045, LAND))) : (far + 10) * WAY.o(between(x, STAY, 0.205)) - 10 * WAY.s(between(x, 0.2, 0.28));
        const back = 1 - ease((x - T.slash[cut - 1][3][0]) / 0.1);
        for (const i of SWING) hold2[i] = p[i]; swing(p, ux, uy, f, cut === 2 ? 0.7 : cut === 3 ? 1.1 : 1); for (const i of SWING) p[i] = hold2[i] + (p[i] - hold2[i]) * back;
        p[I.live] = 1 - back; p[I.up] = cut === 3 ? 0.6 * Math.max(0, 1 - H.y) * Math.sin(Math.PI * between(x, -0.03, 0.2)) : p[I.up]; break;
      }
      case 'raise': {
        const w = clamp01(H.epic.raised); p.set(RAISE); const j = 0.008 + 0.012 * w; p[I.rx] += j * Math.sin(t * 47); p[I.ry] += j * Math.sin(t * 53) + 0.02 * w; p[I.dx] += Math.cos(ang * RAD) * 0.22; p[I.cp] += 0.08 * w; p[I.hy] -= 0.05 * w; p[I.tall] = 0.5 * w; break;
      }
      case 'epic': play(T.epic, k, p); p[I.up] = HEAVE[I.up] * Math.sin(Math.PI * between(k, 0, 0.3)) * (k < 0.3 ? 1 : 0); p[I.live] = ease((k - 0.8) / 0.2);
        if (k > 0.14 && k < 0.3) { const f = WAY.i(between(k, 0.14, 0.3)) * 2.25 + 0.95; p[I.dy] = Math.sin(f); p[I.dz] = Math.cos(f); p[I.ry] = 0.78 - 0.8 * between(k, 0.14, 0.3) ** 2; p[I.rz] = 0.02 - 0.55 * Math.sin(Math.PI / 2 * between(k, 0.14, 0.3)); } break;   // over the top, not through him
      case 'hurt': {
        play(T.hurt, k, p); const u = between(k, 0, 0.58); p[I.flip] = TAU * (1 - (1 - u) ** 1.5); p[I.up] = u < 1 ? 0.12 + 0.35 * Math.sin(Math.PI * u) - 0.12 * u : 0;
        const dizzy = ease((k - 0.6) / 0.1); p[I.nr] += 0.28 * dizzy * Math.sin(since * 17); p[I.nw] += 0.2 * dizzy * Math.cos(since * 17); break;
      }
      case 'down': p.set(SIT); p[I.nr] = 0.1 * Math.sin(t * 1.5); p[I.np] += 0.05 * Math.sin(t * 2); p[I.lx] += 0.035 * Math.sin(t * 9) * (Math.sin(t * 1.3) > 0 ? 1 : 0); break;
      case 'won': {                                                                                                                          // a leap with a turn towards the player, then happy hops
        p.set(CHEER); const u = clamp01(since / 0.62), hopK = since < 0.62 ? u : (since - 0.62) / 0.42 % 1, h = since < 0.62 ? 0.75 : 0.24 * Math.exp(-Math.max(0, since - 4) * 0.5) + 0.03;
        const air = Math.sin(Math.PI * hopK); p[I.up] = h * air; p[I.spin] = 3 * Math.PI * ease(u); p[I.ay] = 0.26 * air * h / 0.75; p[I.by] = 0.3 * air * (h > 0.3 ? 1 : 0.5); p[I.ap] = p[I.bp] = -0.8 * air; p[I.hy] -= 0.1 * (1 - air); p[I.tall] = 0.8 * air - 0.4;
        p[I.lx] += 0.07 * Math.sin(t * 13); p[I.ly] += 0.08 * Math.cos(t * 13); p[I.dx] += 0.25 * Math.sin(t * 7.5); p[I.nr] = 0.14 * Math.sin(t * 7.5); break;
      }
      case 'intro': {
        play(T.intro, k, p); if (H.y > 0.05) simFalls = true; if (!simFalls && k < 0.3) p[I.up] = 7.5 * (1 - (k / 0.3) ** 2); if (k < 0.3) p[I.spin] = -TAU * (1 - k / 0.3);
        const u = between(k, 0.62, 0.92); if (u > 0 && u < 1) { const f = -TAU * WAY.s(u) + 1; p[I.dx] = Math.cos(f); p[I.dy] = Math.sin(f); p[I.dz] = -0.35; p[I.rx] = 0.52; p[I.ry] = 0.3; p[I.rz] = -0.4; p[I.live] = ease((u - 0.8) / 0.2); } break;   // stands up with a flourish of the blade
      }
    }
  }
  wear([]); return rig;
};
export default make;

const BLUE = srgb('#6FE6FF'), GOLD = srgb('#FFC02C');
/** How long the pose before an act stays visible, seconds. Moves that answer the player: at most 60 ms. */
const FADE: Record<ActView['hero']['act'], number> = { intro: 0.05, move: 0.17, dash: 0.055, jump: 0.05, duck: 0.085, slash: 0.05, raise: 0.12, epic: 0.05, hurt: 0.06, down: 0.3, won: 0.15 };
const DASH_ARMS_R: [number, number][] = [[I.rx, 0.56], [I.ry, 0.26], [I.rz, -0.3], [I.dx, -0.34], [I.dy, 0.92], [I.dz, 0.05], [I.lx, -0.58], [I.ly, 0.16], [I.lz, 0.18]];
const DASH_ARMS_L: [number, number][] = [[I.rx, 0.52], [I.ry, 0.2], [I.rz, -0.2], [I.dx, 0.9], [I.dy, 0.36], [I.dz, 0.05], [I.lx, -0.5], [I.ly, 0.05], [I.lz, -0.35]];
/** What a cut decides; the rest comes from the key frames. */
const SWING = [I.dx, I.dy, I.dz, I.rx, I.ry, I.rz, I.hw, I.cw, I.cp, I.hp, I.cr, I.nw, I.px, I.py, I.pz];
function mirrorBody(p: Pose) {
  for (const i of [I.hx, I.hw, I.hr, I.cw, I.cr, I.nw, I.nr]) p[i] = -p[i];
  for (let i = 0; i < 5; i++) { const s = i === 0 || i === 4 ? -1 : 1, x = p[I.ax + i]; p[I.ax + i] = p[I.bx + i] * s; p[I.bx + i] = x * s; }
}

// ───────────────────────── bones
/** One skinned mesh per material, every vertex on one bone: few draw calls whatever the number of nodes. */
function fuse(m: Model, body: Group) {
  const bone: Record<string, Bone> = {}, bones: Bone[] = [], lots = new Map<string, { mat: Material; list: [BufferGeometry, number][]; count: number; faces: number }>();
  for (const name of m.names) { const b = new Bone(); b.name = name; b.position.copy(m.rest(name)); b.rotation.order = 'YXZ'; bone[name] = b; bones.push(b); }
  m.names.forEach((name, i) => {
    const o = m.part(name), up = o.parent; (up && up !== m.root && bone[up.name] ? bone[up.name] : body).add(bone[name]);
    for (const x of [o, ...o.children.filter((y) => y.userData.piece)]) {
      const mesh = x as Mesh; if (!mesh.isMesh) continue; const mat = mesh.material as Material, l = lots.get(mat.name) ?? { mat, list: [], count: 0, faces: 0 };
      l.list.push([mesh.geometry, i]); l.count += mesh.geometry.attributes.position.count; l.faces += mesh.geometry.index!.count; lots.set(mat.name, l);
    }
  });
  const skeleton = new Skeleton(bones, bones.map(() => new Matrix4())), one = new Matrix4(); let paint: MeshStandardMaterial | null = null;
  for (const [name, { mat, list, count, faces }] of lots) {
    const P = new Float32Array(count * 3), Q = new Float32Array(count * 3), C = new Float32Array(count * 3), J = new Uint8Array(count * 4), W = new Float32Array(count * 4), X = new Uint16Array(faces); let o = 0, f = 0;
    for (const [g, b] of list) {
      const { position: a, normal: h, color: c } = g.attributes, x = g.index!;
      for (let i = 0; i < x.count; i++) X[f++] = x.getX(i) + o;
      for (let i = 0; i < a.count; i++, o++) { P.set([a.getX(i), a.getY(i), a.getZ(i)], o * 3); Q.set([h.getX(i), h.getY(i), h.getZ(i)], o * 3); C.set([c.getX(i), c.getY(i), c.getZ(i)], o * 3); J[o * 4] = b; W[o * 4] = 1; }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(Q, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setAttribute('skinIndex', new BufferAttribute(J, 4)); g.setAttribute('skinWeight', new BufferAttribute(W, 4)); g.setIndex(new BufferAttribute(X, 1));
    const own = mat.clone(); own.onBeforeCompile = mat.onBeforeCompile; if (name === 'paint') paint = own as MeshStandardMaterial;                 // his own copy: it can light up, and it never switches between skinned and plain
    const s = new SkinnedMesh(g, own); s.name = `hero_${name}`; s.frustumCulled = false; s.castShadow = name === 'paint'; s.receiveShadow = name !== 'glow'; body.add(s); s.bind(skeleton, one);
  }
  return { bone, paint: paint! };
}
/** Places two hanging segments from `from` to `to`, the middle joint on the side of `pole`. Too far: both stretch, like a telescope. */
function makeBones() {
  const d = new Vector3(), side = new Vector3(), mid = new Vector3();
  return (from: Vector3, to: Vector3, l1: number, l2: number, pole: Vector3, upper: Object3D, lower: Object3D) => {
    d.copy(to).sub(from); const l = Math.max(1e-3, d.length()), k = Math.max(1, l / ((l1 + l2) * 0.985)), p = l1 * k, r = l2 * k; d.divideScalar(l);
    const x = (l * l + p * p - r * r) / (2 * l); side.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    mid.copy(from).addScaledVector(d, x).addScaledVector(side, Math.sqrt(Math.max(0, p * p - x * x)));
    upper.position.copy(from); upper.quaternion.setFromUnitVectors(DOWN, d.copy(mid).sub(from).normalize()); upper.scale.y = k;
    lower.position.copy(mid); lower.quaternion.setFromUnitVectors(DOWN, d.copy(to).sub(mid).normalize()); lower.scale.y = k;
  };
}
const _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _m = new Matrix4();
/** Turns a hanging segment about its own axis so that its front looks where the foot looks. */
function face(o: Object3D, foot: Quaternion) {
  _y.set(0, 1, 0).applyQuaternion(o.quaternion); _z.set(0, 0.35, 1).applyQuaternion(foot); _z.addScaledVector(_y, -_z.dot(_y)); if (_z.lengthSq() < 1e-4) return;
  _z.normalize(); _x.crossVectors(_y, _z); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
/** A fist around a handle along `d`; its back towards the elbow. */
function grab(o: Object3D, at: Vector3, d: Vector3, elbow: Vector3) {
  _z.copy(elbow).sub(at); _z.addScaledVector(d, -_z.dot(d)); if (_z.lengthSq() < 1e-5) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(d, _z); o.position.copy(at); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, d, _z));
}

// ───────────────────────── the blade
/** Along +y from the origin: a faceted core, a halo that always faces the camera, a faint one that shows through whatever covers it, sparks that gather for the epic blow. */
function makeBlade() {
  const root = new Group(), rows = [[0, 0.07], [0.08, 0.112], [BLADE - 0.27, 0.1], [BLADE, 0]], sec = [[1, 0], [0.42, 1], [-0.42, 1], [-1, 0], [-0.42, -1], [0.42, -1]];
  const pos: number[] = [], col: number[] = [], white = srgb('#FFFFFF'), side = srgb('#45DDF7'), dark = srgb('#1FB4E4');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
    const k = (j + 1) % 6, P = (r: number, c: number) => [sec[c][0] * rows[r][1], rows[r][0], sec[c][1] * 0.036 * (rows[r][1] / 0.112)], tone = j === 1 || j === 4 ? white : j < 2 || j > 4 ? side : dark;
    for (const v of [P(i, j), P(i, k), P(i + 1, k), P(i, j), P(i + 1, k), P(i + 1, j)]) { pos.push(...v); col.push(tone.r, tone.g, tone.b); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  const core = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide })); core.frustumCulled = false; root.add(core);
  const boost = { value: 1 }, time = { value: 0 }, len = { value: BLADE }, wide = { value: 1 };
  const halo = (depthFunc: typeof LessEqualDepth | typeof GreaterDepth, k: number) => new ShaderMaterial({
    transparent: true, depthWrite: false, depthFunc, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide, toneMapped: false,
    uniforms: { boost, time, len, wide, k: { value: k }, tint: { value: srgb(COLORS.light) } },
    // position.x = side, position.y = 0 or 1 = end; the strip is laid out on the screen around the two ends of the blade
    vertexShader: `varying vec2 q; varying float L; uniform float len, wide;
      void main() {
        vec4 a = modelViewMatrix * vec4(0., 0., 0., 1.), b = modelViewMatrix * vec4(0., len, 0., 1.); vec2 d = b.xy / -b.z - a.xy / -a.z; float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.);
        L = l * -.5 * (a.z + b.z); float W = .62 * wide; vec4 p = position.y > .5 ? b : a; p.xy += (d * (position.y * 2. - 1.) + vec2(-d.y, d.x) * position.x) * W; p.z += .05;
        q = vec2(position.x * W, position.y > .5 ? L + W : -W); gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec2 q; varying float L; uniform float boost, time, k, wide, len; uniform vec3 tint;
      void main() {
        float w = .1 * wide * clamp((1. - q.y / max(L, .01)) * len / .27, 0., 1.), x = max(abs(q.x) - w, 0.), y = max(max(-q.y, q.y - L), 0.), d = length(vec2(x, y)) / wide;
        float near = exp(-d * 26.), far = exp(-d * 9.), edge = smoothstep(.5, .1, d) * smoothstep(-.45, .02, q.y / wide);
        float run = .5 + .5 * sin(q.y * 7. - time * 9.), core = d > 0. ? 0. : exp(-q.x * q.x * 700. / wide);
        vec3 c = mix(tint * vec3(.45, .85, 1.), tint, near) * (near * .5 + far * .17 * (.9 + .2 * run)) * boost + core * vec3(.35, .3, .28) * boost;
        gl_FragColor = vec4(c * edge * k, near * .45 * edge * k);
        #include <colorspace_fragment>
      }`,
  });
  const quad = new BufferGeometry(); quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const front = new Mesh(quad, halo(LessEqualDepth, 1)), through = new Mesh(quad, halo(GreaterDepth, 0.4)); front.renderOrder = 5; through.renderOrder = 6; front.frustumCulled = through.frustumCulled = false; root.add(front, through);
  const light = new PointLight(COLORS.light, 1.6, 5, 1.8); light.position.set(0, BLADE * 0.42, 0.45); root.add(light);
  const COUNT = 26, sparks = new InstancedMesh(new OctahedronGeometry(0.03).scale(0.7, 1.7, 0.7), new MeshBasicMaterial({ color: srgb('#D8FCFF'), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }), COUNT), M = new Matrix4(), at = new Vector3(), one = new Quaternion(), size = new Vector3(), dice = (i: number, k: number) => Math.abs(Math.sin(i * 12.99 + k * 78.2) * 43758.5) % 1;
  sparks.frustumCulled = false; root.add(sparks);
  const out = {
    root, length: BLADE as number,
    /** grow 0..1: the epic blade. */
    update(t: number, _dt: number, grow: number, worn: boolean) {
      const beat = 1 + 0.03 * Math.sin(t * 31) * grow; out.length = BLADE * (1 + 0.62 * grow) * beat; time.value = t; len.value = out.length; wide.value = 1 + 1.15 * grow; core.scale.set(1 + 0.8 * grow, out.length / BLADE, 1 + 0.8 * grow);
      boost.value = (worn ? 1.4 : 1) + 0.7 * grow; light.intensity = (worn ? 2.4 : 1.6) + 3.4 * grow; light.position.y = out.length * 0.42;
      sparks.visible = worn || grow > 0.04; if (!sparks.visible) return; sparks.count = grow > 0.04 ? COUNT : 14;
      for (let i = 0; i < sparks.count; i++) {
        const gather = grow > 0.04 && (i >= 14 || !worn), k = (t * (gather ? 1.5 : 0.42) + (gather ? dice(i, 1) : i / 14)) % 1, a = gather ? dice(i, 2) * TAU + k * 2.5 : t * 5 + i * 2.4, r = gather ? 1.5 * (1 - k) ** 1.6 + 0.05 : 0.17 + 0.05 * Math.sin(i * 1.7 + t * 3);
        sparks.setMatrixAt(i, M.compose(at.set(Math.cos(a) * r, (gather ? dice(i, 3) * 0.9 + 0.08 : k) * out.length, Math.sin(a) * r), one, size.setScalar(gather ? 1.7 * k * Math.min(1, grow * 3) : 0.35 + 0.9 * bump(k))));
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
  return out;
}

// ───────────────────────── the energy shield
/** A bowl of six-sided facets that grows cell by cell from the crossed arms. Cracks spread from the middle as the energy falls; broken, the cells fly apart. */
function makeShield() {
  const R = 1.38, s = 0.2, pos: number[] = [], mid: number[] = [], info: number[] = []; const z = (x: number, y: number) => 0.42 * (x * x + y * y) / (R * R) - 0.14;
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 7; j++) {
    const cx = i * s * 1.5, cy = (j + (i & 1 ? 0.5 : 0)) * s * Math.sqrt(3); if (Math.hypot(cx, cy) > R - s * 0.55) continue;
    const rnd = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1, c = [cx, cy, z(cx, cy) - 0.028];
    for (let k = 0; k < 6; k++) {
      const p = (n: number) => { const x = cx + Math.cos(n * Math.PI / 3) * s * 0.97, y = cy + Math.sin(n * Math.PI / 3) * s * 0.97; return [x, y, z(x, y)]; }, tone = 0.5 + 0.5 * Math.sin(k * 1.047 + 0.6);
      for (const [v, e] of [[c, 0], [p(k), 1], [p(k + 1), 1]] as [number[], number][]) { pos.push(...v); mid.push(...c); info.push(e, rnd, tone); }
    }
  }
  const g = new BufferGeometry(); for (const [n, d] of [['position', pos], ['mid', mid], ['info', info]] as const) g.setAttribute(n, new BufferAttribute(new Float32Array(d), 3));
  const u = { time: { value: 0 }, rise: { value: 0 }, alpha: { value: 0 }, energy: { value: 1 }, burst: { value: 0 }, hit: { value: 0 } };
  const mesh = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: u,
    vertexShader: `attribute vec3 mid, info; uniform float time, rise, burst, hit; varying vec3 vI; varying vec2 vP; varying float vR, vPop;
      void main() {
        float r = length(mid.xy) / ${R.toFixed(2)}; vI = info; vP = position.xy; vR = length(position.xy) / ${R.toFixed(2)};
        float pop = clamp((rise * 1.9 - r) / .55, 0., 1.); vPop = pop; pop = 1. + 2.4 * pow(pop - 1., 3.) + 1.4 * pow(pop - 1., 2.);              // each cell jumps a little too far
        vec3 l = (position - mid) * max(pop, 0.) * (1. - burst * .75), c = mid; c.z -= hit * .1 * (1. - r) * -1.; c.xy *= mix(.55, 1., clamp(pop, 0., 1.));
        if (burst > 0.) { float a = burst * (5. + 9. * info.y), s = sin(a), k = cos(a); l.xz = mat2(k, s, -s, k) * l.xz; l.xy = mat2(k, s, -s, k) * l.xy; c += vec3(normalize(mid.xy + .01) * (1. + info.y) * 1.1, (info.y - .7) * 1.4) * burst; c.y -= burst * burst * 1.1; }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(c + l, 1.);
      }`,
    fragmentShader: `uniform float time, alpha, energy, burst, hit, rise; varying vec3 vI; varying vec2 vP; varying float vR, vPop;
      void main() {
        float line = smoothstep(.84, .94, vI.x), rim = smoothstep(.7, 1.05, vR), wave = pow(.5 + .5 * sin(vR * 9. - time * 5.), 6.), low = 1. - energy;
        float d = min(abs(vP.x - vP.y), abs(vP.x + vP.y)) * .7071, far = max(abs(vP.x), abs(vP.y)), X = (smoothstep(.05, .03, d) + .3 * exp(-d * 15.)) * smoothstep(.98, .3, far) * smoothstep(.12, .42, far);
        float a = atan(vP.y, vP.x) + .5 * sin(vR * 17. + 2.) * vR + .22 * sin(vR * 41.), web = abs(fract(a * 1.432 + .5 * sin(floor(vR * 5.) * 7.)) - .5), ring = abs(fract(vR * 5. + .3 * sin(a * 7.)) - .5);
        float crack = max(smoothstep(.05, .015, web * vR), smoothstep(.07, .02, ring) * step(.55, fract(sin(floor(a * 1.432) * 12.9 + floor(vR * 5.) * 4.1) * 43.7))) * smoothstep(low * 1.25, low * 1.25 - .25, vR) * step(.12, low);
        float dead = step(vI.y, low * 1.1 - .35) * (.5 + .5 * sin(time * 40. + vI.y * 50.));
        vec3 c = vec3(.04, .30, .55) * (.02 + .24 * vI.z * vI.z) + vec3(.2, .8, 1.) * (line * .42 + rim * .08 + wave * .035) + vec3(.4, .9, 1.) * X * .75 + vec3(.9, 1., 1.) * crack * .85;
        c *= 1. - .6 * dead; c += vec3(.5, .9, 1.) * (1. - vPop) * .6 + vec3(.5, .9, 1.) * hit * .35 * (1. - vR); c += vec3(.1, .5, .8) * step(.001, burst) * .35;
        float o = (.03 + .06 * vI.z + line * .25 + rim * .06 + X * .3 + crack * .5) * (1. - .5 * dead);
        gl_FragColor = vec4(c, o) * alpha * step(.001, vPop);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; let was = 1;
  return {
    mesh,
    update(t: number, since: number, up: number, energy: number, burst: number, dt: number) {
      const flying = burst < 0.6, on = since >= 0; u.hit.value = damp(u.hit.value + (energy < was - 0.03 ? 1 : 0), 0, 9, dt); was = energy;
      u.time.value = t; u.energy.value = energy; u.burst.value = flying ? 0.02 + 1 - (1 - burst / 0.6) ** 2 : 0; u.rise.value = flying ? 1 : on ? clamp01(since / 0.12) : 1;
      u.alpha.value = flying ? 1 - (burst / 0.6) ** 2 : on ? 1 : damp(u.alpha.value, 0, 22, dt); mesh.visible = u.alpha.value > 0.02 && (flying || on || up > 0.02); mesh.scale.setScalar(on || flying ? 1 : 0.7 + 0.3 * u.alpha.value);
    },
  };
}

// ───────────────────────── the cape
/** Cloth of ROWS x COLS points hung on the shoulders. It lives in the world, so his own movement makes it fly; a steady wind keeps it off his back. */
function makeCape() {
  const ROWS = 11, COLS = 7, COUNT = ROWS * COLS, LONG = 0.88, PULL = 90, x = new Float32Array(COUNT * 3), old = new Float32Array(COUNT * 3), links: number[] = [], rest: number[] = [];
  const flat = (i: number, j: number) => { const f = i / (ROWS - 1), c = j / (COLS - 1) * 2 - 1; return [c * (0.2 + 0.24 * f ** 0.8), -f * LONG * (1 - 0.1 * (1 - Math.abs(c)) * (f > 0.95 ? 1 : 0)), 0.03 * Math.cos(c * 1.6)]; };
  const link = (i: number, j: number, k: number, l: number) => { if (k >= ROWS || l >= COLS) return; const p = flat(i, j), q = flat(k, l); links.push((i * COLS + j) * 3, (k * COLS + l) * 3); rest.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); };
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { link(i, j, i + 1, j); if (i) link(i, j, i, j + 1); if (i % 2 === 0) link(i, j, i + 2, j); if (i) link(i, j, i, j + 2); }
  const g = new BufferGeometry(), P = new Float32Array(COUNT * 3), Q = new Float32Array(COUNT * 3), idx: number[] = [];
  for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS - 1; j++) { const a = i * COLS + j; idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
  g.setAttribute('position', new BufferAttribute(P, 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(Q, 3).setUsage(DynamicDrawUsage)); g.setIndex(idx);
  const mesh = new Mesh(g, new MeshStandardMaterial({ color: srgb(COLORS.cape).multiplyScalar(0.8), roughness: 0.75, side: DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const v = new Vector3(), was = new Vector3(), at = new Vector3(), back = new Vector3(), vel = new Vector3(), flow = new Vector3(), wide = new Vector3(), balls = [new Vector3(), new Vector3(), new Vector3()], SIZE = [0.32, 0.27, 0.3]; let ready = false;
  return {
    mesh,
    update(chest: Object3D, hips: Object3D, head: Object3D, root: Object3D, mirror: number, speed: number, t: number, dt: number) {
      const co = Math.cos(root.rotation.y), si = Math.sin(root.rotation.y);
      for (let j = 0; j < COLS; j++) {                                           // pinned under the scarf, around the back of the neck
        const c = j / (COLS - 1) * 2 - 1; v.set(c * 0.225 * mirror, 0.345 - 0.03 * Math.abs(c), 0.235 - 0.13 * c * c).applyMatrix4(chest.matrixWorld); const o = j * 3;
        if (ready && Math.abs(v.x - x[o]) + Math.abs(v.z - x[o + 2]) > 2.5) ready = false; x[o] = old[o] = v.x; x[o + 1] = old[o + 1] = v.y; x[o + 2] = old[o + 2] = v.z;
      }
      if (!ready) { for (let i = 1; i < ROWS; i++) for (let j = 0; j < COLS; j++) { const o = (i * COLS + j) * 3, f = i / ROWS; x[o] = old[o] = x[j * 3] + (-0.6 * co + 0.4 * si) * f; x[o + 1] = old[o + 1] = x[j * 3 + 1] - 0.7 * f; x[o + 2] = old[o + 2] = x[j * 3 + 2] + (0.6 * si + 0.4 * co) * f; } ready = true; }
      const px = root.position.x, py = root.position.y, pz = root.position.z, cx = (px - at.x) * 0.7, cy = (py - at.y) * 0.45, cz = (pz - at.z) * 0.7; at.copy(root.position);      // most of his way it simply travels along: flies out, but never whips around his head
      if (ready && Math.abs(cx) + Math.abs(cz) < 1.2) for (let o = COLS * 3; o < COUNT * 3; o += 3) { x[o] += cx; old[o] += cx; x[o + 1] += cy; old[o + 1] += cy; x[o + 2] += cz; old[o + 2] += cz; }
      balls[0].set(0, 0.17, 0).applyMatrix4(chest.matrixWorld); balls[1].set(0, -0.08, 0).applyMatrix4(hips.matrixWorld); balls[2].set(0, 0.2, 0).applyMatrix4(head.matrixWorld);
      back.setFromMatrixColumn(chest.matrixWorld, 2); back.y = 0; back.normalize();
      // Where the cape would like to hang: a flat sheet along the air that meets him. Pulling softly towards it keeps the cloth open, whatever he does.
      if (dt > 0) { const k = 1 - Math.exp(-14 * dt); vel.x += (lim((px - was.x) / dt, 9) - vel.x) * k; vel.y += (lim((py - was.y) / dt, 7) - vel.y) * k; vel.z += (lim((pz - was.z) / dt, 9) - vel.z) * k; } was.copy(root.position);
      const calm = 1 - 0.8 * clamp01(speed / 3); flow.set(-2.1 * co * calm - vel.x * 0.75, -2.3 - vel.y * 0.45, 2.1 * si * calm - vel.z * 0.75); const into = flow.dot(back); if (into < 0.7) flow.addScaledVector(back, 0.7 - into); else if (into > 1.8) flow.addScaledVector(back, 1.8 - into); flow.normalize(); wide.crossVectors(back, flow).normalize();
      const steps = dt > 0 ? Math.min(4, Math.ceil(dt / 0.0125)) : 0, h = steps ? dt / steps : 0, hh = h * h, keep = Math.exp(-7 * h);
      for (let s = 0; s < steps; s++) {
        const gust = 1 + 0.35 * Math.sin(t * 1.3) + 0.2 * Math.sin(t * 3.1), wx = -10.5 * gust * (1 - 0.8 * clamp01(speed / 3)), wz = 7 * gust;
        for (let i = 1; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
          const o = (i * COLS + j) * 3, f = Math.sin(t * 6.5 - i * 0.75 + j * 0.5) * 5, q = i / (ROWS - 1), c = (j / (COLS - 1) * 2 - 1) * (0.2 + 0.26 * q), m = 3 * (COLS >> 1), ax = wx * 0.3 + f * 0.5, az = wz * 0.3 + f;
          const gx = (x[m] + flow.x * LONG * q + wide.x * c - x[o]) * PULL, gy = (x[m + 1] + flow.y * LONG * q + wide.y * c - x[o + 1]) * PULL, gz = (x[m + 2] + flow.z * LONG * q + wide.z * c - x[o + 2]) * PULL;
          const nx = x[o] + (x[o] - old[o]) * keep + (ax * co + az * back.x + gx) * hh, ny = x[o + 1] + (x[o + 1] - old[o + 1]) * keep + (-3 + 2.5 * Math.sin(t * 5 - i * 0.9) + gy) * hh, nz = x[o + 2] + (x[o + 2] - old[o + 2]) * keep + (-ax * si + az * back.z + gz) * hh;
          old[o] = x[o]; old[o + 1] = x[o + 1]; old[o + 2] = x[o + 2]; x[o] = nx; x[o + 1] = ny; x[o + 2] = nz;
        }
        for (let it = 0; it < 4; it++) {
          for (let k = 0; k < rest.length; k++) {
            const a = links[k * 2], b = links[k * 2 + 1], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, e = (l - rest[k]) / l, wa = a < COLS * 3 ? 0 : b < COLS * 3 ? 1 : 0.5, wb = b < COLS * 3 ? 0 : 1 - wa;
            x[a] += dx * e * wa; x[a + 1] += dy * e * wa; x[a + 2] += dz * e * wa; x[b] -= dx * e * wb; x[b + 1] -= dy * e * wb; x[b + 2] -= dz * e * wb;
          }
        }
        for (let o = COLS * 3; o < COUNT * 3; o += 3) {
          for (let k = 0; k < 3; k++) { const c = balls[k], dx = x[o] - c.x, dy = x[o + 1] - c.y, dz = x[o + 2] - c.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz), r = SIZE[k]; if (l < r && l > 1e-4) { const e = (r - l) / l; x[o] += dx * e; x[o + 1] += dy * e; x[o + 2] += dz * e; } }
          const deep = (x[o] - balls[0].x) * back.x + (x[o + 2] - balls[0].z) * back.z; if (deep < 0.1) { x[o] += back.x * (0.1 - deep); x[o + 2] += back.z * (0.1 - deep); }      // stays behind the shoulders
          if (x[o + 1] < 0.04) x[o + 1] = 0.04;
        }
      }
      for (let o = 0; o < COUNT * 3; o += 3) { const dx = x[o] - px, dz = x[o + 2] - pz; P[o] = dx * co - dz * si; P[o + 1] = x[o + 1] - py; P[o + 2] = dx * si + dz * co; }
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
        const o = (i * COLS + j) * 3, l = j ? o - 3 : o, r = j < COLS - 1 ? o + 3 : o, u = i ? o - COLS * 3 : o, d = i < ROWS - 1 ? o + COLS * 3 : o, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2];
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; Q[o] = nx / n; Q[o + 1] = ny / n; Q[o + 2] = nz / n;
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    },
  };
}
