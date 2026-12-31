/**
 * The hero on the road to the guards: the one of the duels (src/garzi/art/hero.ts: same model, materials, blade, shield, rewards), and he runs. Seen from behind for two minutes, so the run is the show.
 *
 * Two of him: in a mini-arena the hero of the guards itself does the acting, out of sight (`twin`); its joints are taken over here, by `arena` 0..1, so a duel looks as it does with the guards. On the road everything is made here.
 * Upper body: a list of numbers (KEYS) written anew by every act from its own clock; what is left of the pose before fades out (`off`), so any order of moves blends and all stands still in a hit-stop.
 * Legs: the beat of the steps is that of the song (FEET, v.time), the length of a step follows the speed. On the ground a foot keeps its place in the WORLD (it cannot slide), in the air it swings to the next place, for everything else it follows the pose.
 * The epic leap (v.leap, docs/SALT.md) takes the whole of him from the crouch to the landing: `soar` below. Without v.leap nothing here is different.
 * All is computed for a right-handed hero looking along -z; for the left hand the figure is mirrored.
 */
import { AdditiveBlending, Euler, GreaterDepth, Group, type InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type MeshBasicMaterial, type Object3D } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, srgb } from '../../comun/load.ts';
import { BLADE } from '../../comun/frame.ts';
import makeTwin from '../../garzi/art/hero.ts';
import { face, fuse, grab, lim, makeBlade, makeBones, makeDust, makeShield } from '../../garzi/art/hero-parts.ts';
import { BURST, RIPOSTES } from '../../garzi/tuning.ts';
import { RIPOSTE, type GuardsView, type Riposte } from '../../garzi/types.ts';
import type { MakeRoadHero, RoadHeroRig } from '../look.ts';
import { CHEER, HERO, SPECIAL, SWING } from '../tuning.ts';
import type { RoadView } from '../types.ts';
import type { LeapShow } from '../../salt/leap.ts';
import { FEET } from '../view/audio-song.ts';
import { makeRoadCape } from './hero-cape.ts';
import { add, ARMS, BONK, BRACE, CHARGE, COIL, CROSS, DANGLE, def, DIVE, FLY, GUARD, HAUL, I, JOY, KNEEL, KNEES, LANDING, LEAP, LEAP_ARMS, MIRROR, N, OVER, PROUD, PUSH, RAISE, REACH, READY, ROCKET, SET, SNAG, SOAR, STRETCH_OUT, toward, VAULT, type Key, type Pose } from './hero-pose.ts';
import { makeSwings } from './hero-swings.ts';

/** The poor leap: rowing in the air. */
const FLYING = def(ROCKET, { hp: -0.5, cp: -0.1, np: 0.3, rx: 0.4, ry: 0.86, rz: -0.36, dx: 0.4, dy: 0.7, dz: -0.6, lx: -0.4, ly: 0.8, lz: -0.4, ax: 0.18, ay: 0.4, az: -0.3, ap: 0.2, bx: -0.16, by: 0.2, bz: 0.4, bp: -1.3, tall: 0.5 });
const RAD = Math.PI / 180, TAU = Math.PI * 2, GRIP = 0.19, /** ankle to ball of the foot, to heel */ BALL = 0.12, HEEL = 0.07, LOW = 0.07;
/** Seconds in which each phase of the epic leap takes over from what was before. */
const LEAP_IN: Record<string, number> = { gather: 0.13, air: 0.03, hang: 0.08, climb: 0.1, down: 0.05 };
const wrapDeg = (a: number) => ((a + 180) % 360 + 360) % 360 - 180;

/** Where the hand holds the sword when the tip points to 0, 45, .. 315 degrees (from the foot of the chest): beside or above the head, never behind it. As with the guards. */
const HOLD = [[0.52, 0.4], [0.47, 0.52], [0.58, 0.46], [0.64, 0.62], [0.45, 0.88], [-0.08, 0.9], [0.66, 0.62], [0.56, 0.36]];
function hold(deg: number, c: 0 | 1) {
  const f = ((deg % 360) + 360) % 360 / 45, i = Math.floor(f), k = f - i, a = HOLD[(i + 7) % 8][c], b = HOLD[i % 8][c], d = HOLD[(i + 1) % 8][c], e = HOLD[(i + 2) % 8][c];
  return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
}
const between = (k: number, a: number, b: number) => clamp01((k - a) / (b - a)), quick = (k: number) => 1 - (1 - clamp01(k)) ** 3, over = (k: number) => 1 + 2.6 * (clamp01(k) - 1) ** 3 + 1.6 * (clamp01(k) - 1) ** 2;
const BLUE = srgb('#6FE6FF'), GOLD = srgb('#FFC02C'), WHITE = srgb('#FFFFFF');
const REWARDS: Record<string, string[]> = { crabShield: ['shield'], beetleHorns: ['horns'], scorpionTail: ['tail', 'tailtip'], dragonWing: ['wing_L', 'wing_R'] };

/** A soft light on his chest: grows with what he has gathered. */
function makeGlow() {
  const u = { power: { value: 0 }, tint: { value: BLUE } }, mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, uniforms: u,
    vertexShader: 'varying vec2 q; uniform float power; void main() { q = position.xy; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy * (.4 + .22 * power); p.z += .1; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 q; uniform float power; uniform vec3 tint;
      void main() { float r = length(q); if (r > 1.) discard; gl_FragColor = vec4(tint * (exp(-r * r * 5.) * .75 + exp(-r * r * 34.) * .7) * smoothstep(1., .5, r) * power, 1.);
        #include <colorspace_fragment>
      }`,
  })); mesh.frustumCulled = false; mesh.renderOrder = 3; return { mesh, set(power: number) { u.power.value = power; mesh.visible = power > 0.02; } };
}

/** What the joints need: made by the road, or read from the twin; the two are mixed. */
const VS = ['hips', 'armR', 'armL', 'grip', 'free', 'blade', 'elbowR', 'elbowL', 'footR', 'footL', 'kneeR', 'kneeL', 'at', 'size', 'shield'] as const, QS = ['hipsQ', 'chestQ', 'headQ', 'handQ', 'footRQ', 'footLQ', 'turn'] as const;
type Joints = Record<typeof VS[number], Vector3> & Record<typeof QS[number], Quaternion>;
const joints = () => Object.fromEntries([...VS.map((k) => [k, new Vector3()]), ...QS.map((k) => [k, new Quaternion()])]) as unknown as Joints;
/** `legs`: the feet have their own share. */
function mixJoints(a: Joints, b: Joints, k: number, legs: number) {
  for (let i = 0; i < VS.length; i++) a[VS[i]].lerp(b[VS[i]], i > 7 && i < 12 ? legs : k); for (let i = 0; i < QS.length; i++) a[QS[i]].slerp(b[QS[i]], i === 4 || i === 5 ? legs : k); a.blade.normalize();
}
/** 'pose': follows the pose. 'stand': keeps its place in the world. 'swing': on its way to the next one. 'settle': the last step before he stands. */
interface Foot {
  how: 'pose' | 'stand' | 'swing' | 'settle'; age: number; /** ankle, on the figure */ at: Vector3; pitch: number; yaw: number; from: Vector3; fromPitch: number; fromYaw: number;
  /** Place of the ball in the world while it stands; height it still has to come down. */ x: number; z: number; drop: number;
  /** Its clock 0..1, down at 0; when this stand or swing began and when it ends. */ g: number; g0: number; g1: number;
}
const foot = (): Foot => ({ how: 'pose', age: 9, at: new Vector3(), pitch: 0, yaw: 0, from: new Vector3(), fromPitch: 0, fromYaw: 0, x: 0, z: 0, drop: 0, g: 0, g0: 0, g1: 1 });

// ───────────────────────── the rig
const make: MakeRoadHero = async () => {
  const [m, twin] = await Promise.all([loadModel('act/hero'), makeTwin()]), body = new Group(), root = new Group(), bowl = new Group(); root.add(body);
  const { bone: n, paint, only } = fuse(m, body), blade = makeBlade(), sword = new Group(); body.add(sword); sword.add(n.hilt, blade.root); n.hilt.position.set(0, 0, 0);
  const cape = makeRoadCape(), energy = makeShield(), dust = makeDust(), swings = makeSwings(), glow = makeGlow(), lamps = (body.getObjectByName('hero_glow') as Mesh | undefined)?.material as MeshBasicMaterial | undefined; bowl.add(energy.mesh); root.add(cape.mesh, bowl, dust.mesh, glow.mesh);
  const hipsRest = m.rest('hips'), chestRest = hipsRest.clone().add(m.rest('chest')), chestOn = m.rest('chest'), shoulder = m.rest('arm_R').clone().sub(chestRest), hip = m.rest('thigh_R').clone().sub(hipsRest), ankle = m.rest('foot_R').y;
  const LU = m.rest('arm_R').y - m.rest('fore_R').y, LF = m.rest('fore_R').y - m.rest('hand_R').y, LT = m.rest('thigh_R').y - m.rest('shin_R').y, LS = m.rest('shin_R').y - ankle, twoBones = makeBones();
  // spray from wet stone: small, soft, no lighter than the street; and what is seen of the blade through him is only a hint, or the cape glows pink
  { const d = dust.mesh.material as ShaderMaterial; d.fragmentShader = d.fragmentShader.replace('vec3(.30, .27, .42), vec3(.86, .80, .78)', 'vec3(.20, .20, .34), vec3(.50, .52, .68)').replace('smoothstep(1., .72, r)', 'smoothstep(1., .15, r)').replace('* .72)', '* .5)'); }
  let ghost: { value: number } | null = null; blade.root.traverse((o) => { const x = (o as Mesh).material as ShaderMaterial | undefined; if (x?.isShaderMaterial && x.depthFunc === GreaterDepth) ghost = x.uniforms.k as { value: number }; }); const seenThrough = ghost as { value: number } | null;
  // struck from so near, a spider's body would swallow the blade: towards its tip it is then drawn as if it were nearer to the eye
  const nearer = { value: 0 }; blade.root.traverse((o) => {
    const x = (o as Mesh).material as ShaderMaterial | MeshBasicMaterial | undefined, pull = (y: string, at: string) => `vec4 nearP = projectionMatrix * (${at} + vec4(0., 0., nearer * ${y}, 0.)); gl_Position.z = nearP.z / nearP.w * gl_Position.w;`; if (!x) return;
    if ((x as ShaderMaterial).isShaderMaterial) { const h = x as ShaderMaterial; if (h.depthFunc !== GreaterDepth) { h.uniforms.nearer = nearer; h.vertexShader = 'uniform float nearer;\n' + h.vertexShader.replace('gl_Position = projectionMatrix * p;', `gl_Position = projectionMatrix * p; ${pull('position.y', 'p')}`); } }
    else if (!(o as InstancedMesh).isInstancedMesh) { x.onBeforeCompile = (s) => { s.uniforms.nearer = nearer; s.vertexShader = 'uniform float nearer;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n${pull(`(position.y / ${BLADE.toFixed(3)})`, 'mvPosition')}`); }; x.customProgramCacheKey = () => 'road-blade'; }
  });
  // the twin's joints, by name
  const tb = (name: string) => { const o = twin.root.getObjectByName(name); if (!o) throw new Error(`hero of the guards has no "${name}"`); return o; }, tw = Object.fromEntries(m.names.map((x) => [x, tb(x)])) as Record<string, Object3D>, twinSword = tw.hilt.parent!, twinBody = twinSword.parent!;

  let leap: LeapShow | null = null, left = 1; const now = READY.slice() as Pose, last = READY.slice() as Pose, off = new Float64Array(N), J = joints(), K = joints(), feet = [foot(), foot()];
  /** touch: ground covered while a foot stands; cycle: by two steps; duty: share of the time a foot stands. */
  const stride = { touch: 0.3, cycle: 1, duty: 0.6 };
  let act = '', prevSince = 0, fade = 0, fadeTime = 0.1, clock = NaN, warm = 3, wasX = 0, wasZ = 0, vx = 0, pace = 0, runW = 0, phase = 0, arena = 0, inArena = false, aside = 0, asideTo = 1, wasFree = '', wasUp = false, drive = 0;
  let lastAct = '', swingAt = 0, stepped = 9, air = 0, low = 0, ducked = 99, carry = 0, touched = 9, missed = 9, missSide = 1, foe = 0, lives = -1, ready = 0, aims = false, billow = 0, brace = 0, braced = 0, shift = 0, outer = 0, gives = false, give = 0, /** he is still in the picture for so long */ leaving = 0, block = false, dodge = 0, web = false; const cuts = new Int32Array(8).fill(-1), flying = new Int32Array(8).fill(-1); let cutAt = 0, flyAt = 0;
  let ang = 50, seen = false, handX = 0, handY = 0, guard = 0, shieldAge = -1, grow = 0, long = 0, hot = 0, struck = true, power = 0, eyes = 1, trail = 0, tripKind = '', trip = 0, trip0 = false;
  const sway = springy(0, 230, 14), land = springy(0, 260, 15), bank = springy(0, 170, 13), push = springy(0, 170, 13), hitS = springy(0, 60, 14), nod = springy(0, 210, 11), plumeX = springy(0, 170, 7), plumeZ = springy(0, 170, 7), worn = { spark: false };
  const e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), hipsQ = new Quaternion(), chestQ = new Quaternion(), a = new Vector3(), b = new Vector3(), c = new Vector3(), M = new Matrix4(), inv = new Matrix4(), chestAt = new Vector3(), headWas = new Vector3();
  const G = new Vector3(), D = new Vector3(), L = new Vector3(), edge = new Vector3(0, 1, 0), offD = new Quaternion(), NONE = new Quaternion(), handR = new Vector3(), handL = new Vector3(), offR = new Vector3(), offL = new Vector3();
  const rig: RoadHeroRig = { root, hilt: new Vector3(), tip: new Vector3(), guard: new Vector3(), chest: new Vector3(), update, wear, hand(h) { left = h === 'left' ? -1 : 1; seen = false; twin.hand(h); cape.reset(); } };

  const show = (o: Object3D, on: boolean) => o.scale.setScalar(on ? 1 : 0);
  function wear(ids: string[]) {
    const hidden = new Set<string>(); for (const id in REWARDS) for (const part of REWARDS[id]) { const on = ids.includes(id); show(n[part], on); if (!on) hidden.add(part); }
    only(hidden); worn.spark = ids.includes('spark'); twin.wear(ids);
  }
  const turn = (x: number, y: number, z: number, out: Quaternion) => out.setFromEuler(e.set(x, y, z));
  /** Dust at a place beside him (his own axes), flying off in the direction (dx, dz); `ring`: all around. */
  function puffs(x: number, z: number, dx: number, dz: number, count: number, big: number, ring = false) {
    const y = root.rotation.y, o = Math.cos(y), s = Math.sin(y); x *= left; dx *= left;
    for (let i = 0; i < count; i++) {
      const w = (i + 0.5) / count, r = Math.abs(Math.sin(i * 91.7 + clock * 57)), g = ring ? w * TAU + r : 0, fx = ring ? Math.cos(g) * dx : dx * (0.45 + 0.75 * w) + (r - 0.5) * 0.8, fz = ring ? Math.sin(g) * dx : dz * (0.45 + 0.75 * w);
      const px = x + (ring ? Math.cos(g) * 0.25 : (r - 0.5) * 0.12), pz = z + (ring ? Math.sin(g) * 0.25 : (r - 0.5) * 0.1); dust.puff(root.position.x + px * o + pz * s, 0.08, root.position.z - px * s + pz * o, fx * o + fz * s, 0.4 + 0.8 * r, -fx * s + fz * o, big * 0.62 * (0.7 + 0.6 * r), 0.26 + 0.2 * r);
    }
  }

  // ───────────── the duel: what the hero of the guards has to know, and what he does
  const chance: { what: Riposte | 'burst'; left: number; k: number } = { what: 'burst', left: 0, k: 0 }, twinHero = {} as GuardsView['hero'], duel = { round: 0, shots: [], chain: 0, charge: 0, hint: null } as unknown as GuardsView; let answer: Riposte = 'flank';
  function fight(v: RoadView, t: number, dt: number) {
    const H = v.hero; for (const g of v.recruits) if (g.id === v.focus && g.blow) answer = RIPOSTE[g.blow === 'low' || g.blow === 'quake' ? 'jump' : g.blow === 'high' || g.blow === 'spin' ? 'duck' : g.blow === 'arrow' ? 'shield' : 'side'];
    Object.assign(twinHero, H); if (H.act === 'slash') { const R = H.riposte ? RIPOSTES[H.riposte] : BURST; twinHero.since = H.since < SWING.land ? H.since / SWING.land * R.land : R.land + (H.since - SWING.land) / (SWING.len - SWING.land) * (R.len - R.land); }      // here every blow lands at the same time, there each has its own
    duel.now = v.now; duel.time = v.time; duel.pace = v.pace; duel.state = v.state; duel.why = v.why; duel.guards = v.recruits; duel.focus = v.focus; duel.hero = twinHero; duel.sword = v.sword; duel.charge = v.light >= 0.995 ? 3 : 0;
    if (v.chance) { chance.what = v.chance.needs > 1 ? answer : 'burst'; chance.left = v.chance.left; chance.k = v.chance.k; } duel.chance = v.chance ? chance : null; twin.update(duel, t, dt);
    const k = K, w = tw; k.hips.copy(w.hips.position); k.hipsQ.copy(w.hips.quaternion); k.chestQ.copy(w.chest.quaternion); k.headQ.copy(w.head.quaternion); k.armR.copy(w.arm_R.position); k.armL.copy(w.arm_L.position); k.grip.copy(w.hand_R.position); k.free.copy(w.hand_L.position); k.handQ.copy(w.hand_L.quaternion);
    k.elbowR.copy(w.fore_R.position).sub(w.arm_R.position); k.elbowL.copy(w.fore_L.position).sub(w.arm_L.position); k.footR.copy(w.foot_R.position); k.footL.copy(w.foot_L.position); k.footRQ.copy(w.foot_R.quaternion); k.footLQ.copy(w.foot_L.quaternion); k.kneeR.copy(w.shin_R.position).sub(w.thigh_R.position); k.kneeL.copy(w.shin_L.position).sub(w.thigh_L.position);
    k.blade.set(0, 1, 0).applyQuaternion(twinSword.quaternion); k.at.copy(twinBody.position); k.size.copy(twinBody.scale); k.turn.copy(twinBody.quaternion); k.shield.copy(twin.guard).sub(root.position).applyQuaternion(q.copy(root.quaternion).invert());
  }

  // ───────────── feet
  /** How far the ankle is behind the ball, and how high, for a foot that stands on its ball (toes down) or heel (toes up). */
  const behind = (p: number) => ankle * Math.sin(p) + (p < 0 ? BALL * Math.cos(p) : HEEL + BALL - HEEL * Math.cos(p)), above = (p: number) => ankle * Math.cos(p) - (p < 0 ? BALL : -HEEL) * Math.sin(p);
  function enter(f: Foot, how: Foot['how']) { f.how = how; f.age = 0; f.from.copy(f.at); f.fromPitch = f.pitch; f.fromYaw = f.yaw; f.g0 = f.g; f.g1 = f.g > 0.82 ? 1.1 : 1; }
  function stand(f: Foot) {
    enter(f, 'stand'); f.g1 = Math.max(stride.duty, f.g + 0.09); f.drop = Math.max(0, f.at.y - above(f.pitch)); const d = behind(f.pitch); a.set(f.at.x - d * Math.sin(f.yaw), 0, f.at.z - d * Math.cos(f.yaw)).applyMatrix4(body.matrix).applyMatrix4(root.matrix); f.x = a.x; f.z = a.z;
  }
  function legs(p: Pose, free: boolean, moving: boolean, speed: number, step: number) {
    inv.multiplyMatrices(root.matrix, body.matrix).invert(); const { touch, duty } = stride, k = clamp01(speed / 7);
    for (let i = 0; i < 2; i++) {
      const f = feet[i], other = feet[1 - i], s = i ? -1 : 1, o = i ? I.bx : I.ax, side = s * lerp(0.2, 0.1, k); f.g = (phase + i * 0.5) % 1; f.age += step;
      let since = f.g - f.g0; if (since < -1e-6) since++;                                                                                    // of the cycle, since this stand or swing began
      if (free) { if (f.how !== 'pose') enter(f, 'pose'); }
      else if (!moving) { if (f.how === 'swing' || f.how === 'stand' && other.how !== 'settle' && other.how !== 'swing' && (other.how === 'pose' || Math.abs(f.at.z - p[o + 2]) >= Math.abs(other.at.z - p[(i ? I.ax : I.bx) + 2]))) enter(f, 'settle'); }
      else if (f.how === 'pose' || f.how === 'settle') { if (f.g < Math.max(duty, 0.3) && f.at.y - above(f.pitch) < 0.09 && f.at.z + (Math.max(duty, f.g + 0.09) - f.g) * stride.cycle < 0.62) stand(f); else { enter(f, 'swing'); if (f.at.y - above(f.pitch) < 0.05) f.from.y += 0.06; if (f.g < duty * 0.7) f.g1 = f.g + 0.09; } since = 0; }      // high up in the middle of its step: a quick one, down where it should be by then
      else if (f.how === 'stand') { if (f.g0 + since >= f.g1) { enter(f, 'swing'); since = 0; if (speed > 3) puffs(f.at.x, f.at.z + 0.12, 0, -1 - 0.1 * speed, 2, 0.09 + 0.075 * k); } }
      else if (f.g0 + since >= f.g1) { stand(f); since = 0; }

      if (f.how === 'stand') {
        const u = clamp01(since / Math.max(0.02, f.g1 - f.g0)); f.pitch = lerp(f.fromPitch, 0, ease(u / 0.25)) - (0.55 + 0.5 * k) * ease((u - 0.42) / 0.58); f.yaw = damp(f.yaw, -s * 0.06, 20, step); f.drop *= Math.exp(-60 * step);
        a.set(f.x, 0, f.z).applyMatrix4(inv); const d = behind(f.pitch); f.at.set(a.x + d * Math.sin(f.yaw), a.y + above(f.pitch) + f.drop, a.z + d * Math.cos(f.yaw)); if (Math.abs(f.at.x - side) > 0.34 || f.at.z > 0.66) enter(f, 'swing');      // stretched too far: he lets go
      } else if (f.how === 'swing') {
        const w = clamp01(since / Math.max(1e-3, f.g1 - f.g0)), w2 = w * w, w3 = w2 * w, span = Math.min(1, (f.g1 - f.g0) * 2.2), z1 = -touch * 0.32 + stride.cycle * (f.g1 >= 1 ? f.g1 - 1 : f.g1);      // leaves backwards with the ground, comes down meeting it
        f.at.z = (2 * w3 - 3 * w2 + 1) * f.from.z + (w3 - 2 * w2 + w) * (0.15 + 1.35 * k) * span + (3 * w2 - 2 * w3) * z1 + (w3 - w2) * 1.8 * k * span; f.at.x = lerp(f.from.x, side, ease(w * 1.2)) + s * 0.03 * bump(w);
        f.at.y = lerp(f.from.y, ankle + 0.03 * k, ease(w * 1.05)) + Math.sin(Math.PI * w ** 0.85) * ((0.07 + 0.27 * k + 0.1 * trip) * (1 - 0.25 * w)) * span + 0.05 * k * bump(w) * span;
        f.pitch = lerp(lerp(f.fromPitch, (-0.7 - 0.95 * k) * span, ease(w / 0.3)), 0.16 * k, ease((w - 0.28) / 0.62)); f.yaw = lerp(f.fromYaw, -s * 0.06, ease(w));
      } else {
        const w = ease(f.age / (f.how === 'settle' ? 0.17 : 0.075)); f.at.set(p[o], ankle + (leap ? p[o + 1] : Math.max(-root.position.y, p[o + 1])), p[o + 2]); f.pitch = p[o + 3]; f.yaw = p[o + 4];
        if (w < 1) { f.at.lerpVectors(f.from, f.at, w); if (f.how === 'settle') f.at.y += 0.09 * bump(w); f.pitch = lerp(f.fromPitch, f.pitch, w); f.yaw = lerp(f.fromYaw, f.yaw, w); } else if (f.how === 'settle') { f.how = 'pose'; f.age = 9; }
      }
      (i ? J.footL : J.footR).copy(f.at); turn(f.pitch, f.yaw, 0, i ? J.footLQ : J.footRQ); (i ? J.kneeL : J.kneeR).set(-Math.sin(f.yaw) + s * 0.2, 0.3, -Math.cos(f.yaw));
    }
  }

  // ───────────── upper body
  /** Running at `speed`; without the legs. Lowest over the standing foot, highest between two steps; hips and shoulders turn against each other. */
  function run(p: Pose, speed: number) {
    const k = clamp01(speed / 5.8), w = runW, f = TAU * phase, mid = f - TAU * stride.duty / 2, sw = Math.cos(f), air = 1 - (0.55 * (0.5 + 0.5 * Math.cos(2 * mid)) + 0.45 * Math.abs(Math.cos(mid))), set = (key: Key, x: number) => { p[I[key]] += (x - p[I[key]]) * w; };
    const j = 0.35 + 0.65 * k; set('hy', -0.15 - 0.03 * k + 0.18 * j * air); set('hx', 0.036 * Math.cos(mid)); set('hz', 0.05 * k); set('hp', -0.12 - 0.44 * k - 0.1 * Math.max(0, speed / 7 - 1) - drive); set('hw', 0.44 * j * sw); set('hr', 0.16 * j * Math.cos(mid));
    set('cp', -0.07 - 0.17 * k - 0.07 * (1 - air) * k); set('cw', -0.88 * j * sw); set('cr', -0.21 * j * Math.cos(mid)); set('np', 0.03 - 0.07 * k * Math.cos(2 * mid - 0.9)); set('nw', -0.05 * sw); set('nr', 0.1 * j * Math.cos(mid - 0.6));
    // the free arm: elbow bent, fist up to the chin and far back past the hip
    const s = Math.cos(f - 0.12), fore = Math.max(0, s), rear = Math.max(0, -s); set('lx', -0.4 + 0.2 * fore - 0.05 * rear); set('ly', 0.04 + 0.26 * fore + 0.1 * rear); set('lz', -0.06 - 0.34 * j * s + 0.04 * rear); set('qx', -0.75); set('qy', -0.35); set('qz', 0.9);
    set('tall', 0.75 * k * (air * 2 - 1)); set('live', 1); set('glad', 0); set('two', 0);
  }
  function pose(v: RoadView, p: Pose, t: number, speed: number) {
    const H = v.hero, k = clamp01(H.k), since = H.since; if (leap) { soar(p, leap, t); return; } p.set(READY); p[I.hy] += 0.008 * Math.sin(t * 2.4);
    if (v.at === 'cheer' && H.act === 'won') { flourish(p, since); return; } if (H.act === 'won') { finish(p, since, t); return; }
    run(p, speed);
    if (guard > 0.001) { add(p, GUARD, guard); p[I.dy] += (-0.42 - p[I.dy]) * guard * give; p[I.dz] += (0.3 - p[I.dz]) * guard * give; p[I.ly] += push.x * 0.1; p[I.lz] += push.x * 0.5; }
    if (aside > 0.01) { const d = asideTo, over = ease((stepped - 0.09) / 0.09), arms = aside * (1 - guard); if (d < 0) mirror(p); add(p, LEAP, aside); add(p, CROSS, aside * over); if (d < 0) mirror(p); add(p, LEAP_ARMS[d > 0 ? 0 : 1], arms * (1 - 0.6 * over)); p[I.up] = 0.12 * aside * bump(stepped / 0.2); p[I.nr] += d * 0.12 * aside; }
    p[I.tilt] = sway.x;
    if (air > 0) {                                                                                                                           // the crouch does not make him late: he is already rising, only his feet still hold the ground
      const y = H.y, j = clamp01(air / HERO.airtime), out = ease((air - 0.045) / 0.06), w = quick(air / 0.045); add(p, PUSH, w * (1 - ease((air - 0.045) / 0.08))); add(p, STRETCH_OUT, out); add(p, FLY, ease((j - 0.16) / 0.24)); add(p, REACH, ease((j - 0.5) / 0.32));
      if (air < 0.13) { const hold_ = 1 - ease((air - 0.04) / 0.09); p[I.ay] += (Math.max(-0.1, -y) - p[I.ay]) * w * hold_; p[I.by] += (Math.max(-0.1, -y) - p[I.by]) * w * hold_; }
      p[I.tilt] += 0.09 * Math.sin(TAU * between(j, 0.12, 0.92)); p[I.ly] += 0.05 * Math.sin(t * 15) * bump(j);
    }
    if (low > 0) { const w = ease(low), j = Math.sin(t * 43) * 0.006 + Math.sin(t * 27) * 0.006; add(p, KNEES, w); p[I.hy] += j * w; p[I.hr] += 0.03 * Math.sin(t * 8.5) * w; p[I.cr] += 0.05 * Math.sin(t * 8.5 + 0.7) * w; p[I.ly] -= j * 2 * w; p[I.dy] += 0.03 * Math.sin(t * 11) * w; }
    if (touched < 0.3 && !swings.on) add(p, LANDING, runW * ease(touched / 0.05) * (1 - ease((touched - 0.07) / 0.2)));
    if (missed < 0.62 && !swings.on) {                                                                                                         // one got away: a look after him, a shaken fist
      const w = ease(missed / 0.1) * (1 - ease((missed - 0.4) / 0.22)) * (1 - guard), shake = Math.sin(missed * 34); p[I.nw] += (-missSide * 0.75 - p[I.nw]) * w; p[I.nr] += missSide * 0.14 * w; p[I.np] += 0.16 * w;
      const put = (key: Key, y: number) => { p[I[key]] += (y - p[I[key]]) * w; }; put('lx', -0.44); put('ly', 0.72 + 0.08 * shake); put('lz', -0.2 - 0.06 * shake); put('qx', -1); put('qy', -0.7); put('qz', 0.1);
    }
    if (swings.on) swings.pose(p, air <= 0 && low < 0.1);
    switch (H.act) {
      case 'raise': add(p, RAISE, quick(since / 0.12)); p[I.rx] += 0.014 * Math.sin(t * 47); p[I.ry] += 0.014 * Math.sin(t * 53); break;
    }
    if (trip > 0.001) stumble(p, trip, 1 - H.stumble);
    if (brace > 0.001) { const j = Math.sin(braced * 38) * Math.exp(-braced * 7), w = brace; add(p, tripKind === 'log' ? SNAG : tripKind === 'beam' ? BONK : BRACE, w); p[I.hz] += (0.1 * bump(braced / 0.16) + 0.02 * j) * w * (tripKind === 'log' ? -1 : 1); p[I.np] += 0.16 * j * w; p[I.ly] += 0.05 * j * w; p[I.ry] += 0.05 * j * w;
      // he cannot hold it for long: the arms begin to row, the feet give way in small steps
      const late = ease((braced - 0.12) / 0.14) * w, g = braced * 24, s = Math.sin(g), o = Math.cos(g); p[I.hz] += (tripKind === 'log' ? -0.08 : 0.1) * late; p[I.hr] += 0.12 * s * late; p[I.nr] -= 0.14 * s * late; p[I.ay] += 0.12 * Math.max(0, s) * late; p[I.by] += 0.12 * Math.max(0, -s) * late;
      if (tripKind === 'log' || tripKind === 'beam') { p[I.ly] += 0.2 * s * late; p[I.lz] -= 0.2 * o * late; p[I.ry] -= 0.16 * s * late; p[I.rz] += 0.14 * o * late; } }
  }
  /** The epic leap, by the clock of the flight (u) and the seconds of each phase. All poses whole, so that nothing of the run is left in them. */
  function soar(p: Pose, l: LeapShow, t: number) {
    p.set(CHARGE); const u = l.u, wind = Math.sin(t * 23), k = l.since;
    if (l.phase === 'gather') { const w = l.light; p[I.hy] -= 0.05 * w; p[I.hx] = 0.008 * w * Math.sin(t * 260); p[I.tall] -= 0.9 * w; p[I.dy] += 0.05 * wind * w; return; }
    if (l.phase === 'air') {
      const epic = l.kind === 'epic', kick = ease(u / 0.045); toward(p, ROCKET, kick); p[I.tall] += 2 * bump(u / 0.16); toward(p, epic ? SOAR : FLYING, ease((u - 0.13) / (epic ? 0.24 : 0.3)));
      if (epic) { const swim = bump((u - 0.2) / 0.55); p[I.ay] += 0.05 * Math.sin(t * 9) * swim; p[I.by] -= 0.05 * Math.sin(t * 9) * swim; p[I.hr] = 0.12 * Math.sin((u - 0.3) * 7) * swim; p[I.ly] += 0.04 * wind * swim; toward(p, DIVE, ease((u - 0.58) / 0.2)); }
      else toward(p, DANGLE, ease((u - 0.6) / 0.4)); return;
    }
    if (l.phase === 'hang') { p.set(DANGLE); const j = Math.exp(-k * 3), s = Math.sin(k * 13); p[I.az] += 0.2 * s * j; p[I.bz] += 0.26 * Math.sin(k * 13 - 0.5) * j; p[I.hz] += 0.07 * s * j; p[I.ay] += 0.12 * Math.max(0, s) * (1 - j); return; }
    if (l.phase === 'climb') { const c = clamp01(l.k); p.set(DANGLE); toward(p, HAUL, ease(c / 0.35)); toward(p, OVER, ease((c - 0.35) / 0.3)); toward(p, SET, ease((c - 0.74) / 0.26)); return; }
    if (l.kind !== 'epic') { p.set(SET); return; }
    p.set(KNEEL); p[I.np] += 0.55 * ease((k - 0.28) / 0.22); p[I.tall] -= 1.6 * bump(k / 0.14); toward(p, SET, ease((k - 0.42) / 0.2));
  }
  /** Three ways to be caught out; never a fall: arms like windmills, big eyes, a few wild steps, and he has himself again. `x` 0..1 through it. */
  function stumble(p: Pose, w: number, x: number) {
    const s = x * 0.6, f = s * 17, turnR = f, turnL = f + 2.2, bonk = tripKind === 'beam' ? 1 - ease(x / 0.45) : 0, put = (key: Key, y: number, k = w) => { p[I[key]] += (y - p[I[key]]) * k; };
    put('live', 0); put('two', 0); put('hy', -0.17 + 0.05 * Math.sin(f)); put('hp', -0.62 + 0.75 * x + 0.8 * bonk); put('cp', -0.42 + 0.8 * x + 0.35 * bonk); put('cr', 0.34 * Math.sin(f * 0.62)); put('hr', -0.2 * Math.sin(f * 0.62)); put('cw', 0.35 * Math.sin(f * 0.62 + 1)); put('np', -0.12 + 0.55 * bonk + 0.25 * Math.sin(f)); put('nr', 0.34 * Math.sin(f * 0.8)); put('nw', 0.25 * Math.sin(f * 0.62 + 2));
    put('rx', 0.52 + 0.08 * Math.sin(turnR)); put('ry', 0.42 + 0.38 * Math.sin(turnR)); put('rz', -0.05 - 0.4 * Math.cos(turnR)); put('dx', 0.62); put('dy', 0.35 + 0.75 * Math.sin(turnR)); put('dz', -0.75 * Math.cos(turnR)); put('px', 1); put('py', -0.2); put('pz', 0.3);
    if (tripKind === 'spider') { put('rx', 0.6); put('ry', 0.2 + 0.1 * Math.sin(turnR)); put('rz', -0.05 - 0.1 * Math.cos(turnR)); put('dx', 0.8); put('dy', -0.45 + 0.14 * Math.sin(turnR)); put('dz', 0.3 - 0.15 * Math.cos(turnR)); }      // the web is on him, its owner still in front of him: the sword stays out of that face
    put('lx', -0.56 - 0.08 * Math.sin(turnL)); put('ly', 0.42 + 0.4 * Math.sin(turnL)); put('lz', -0.05 - 0.42 * Math.cos(turnL)); put('qx', -1); put('qy', -0.2); put('qz', 0.3); p[I.tilt] += 0.16 * w * Math.sin(f * 0.62);
    if (tripKind === 'log') { const over_ = bump((x - 0.03) / 0.76) * w; p[I.up] += 0.46 * over_; add(p, VAULT, ease(over_ * 1.8)); }                                                            // his shins are caught, the rest of him goes on, over it
  }
  /** The recruit is over the wall: down, up with a turn of the wrist that draws two circles of light, and into the blocks. */
  function flourish(p: Pose, x: number) {
    const a0 = 0.16, a1 = 0.78, air = Math.sin(Math.PI * between(x, a0, a0 + 0.42)); p.set(READY); toward(p, COIL, ease(x / a0)); if (x > a0) toward(p, JOY, over((x - a0) / 0.2)); p[I.up] = 0.34 * air; p[I.ay] += 0.2 * air; p[I.by] += 0.26 * air; p[I.ap] -= 0.8 * air; p[I.bp] -= 0.9 * air; p[I.tall] += 0.7 * air - 0.6 * bump(between(x, a0 + 0.38, a0 + 0.56));
    if (x > a0 * 0.6 && x < a1 + 0.12) { const g = (70 + 720 * ease(between(x, a0 * 0.6, a1))) * RAD, w = ease(between(x, a0 * 0.6, a0 + 0.06)) * (1 - ease(between(x, a1, a1 + 0.12))), s = Math.sin(g), o = Math.cos(g), put = (key: Key, y: number) => { p[I[key]] += (y - p[I[key]]) * w; }; put('dx', o); put('dy', s); put('dz', -0.22); put('rx', 0.6 + 0.07 * o); put('ry', 0.5 + 0.08 * s); p[I.cw] -= 0.12 * o * w; }
    toward(p, SET, ease(between(x, 0.98, CHEER - 0.12))); p[I.glad] = x < CHEER * 0.75 ? 1 : 0;
  }
  /** The gate: he stands, breathes in, and up goes the sword. */
  function finish(p: Pose, x: number, t: number) {
    if (x < 0.5) toward(p, COIL, ease(between(x, 0.3, 0.5))); else { p.set(COIL); toward(p, PROUD, over(between(x, 0.5, 0.86))); const h = bump(between(x, 0.5, 0.92)); p[I.up] = 0.2 * h; p[I.ay] += 0.12 * h; p[I.by] += 0.16 * h; p[I.tall] = 0.8 * h * h - 0.5 * bump(between(x, 0.9, 1.08)); }
    if (x > 0.9) { const s = ease((x - 0.9) / 0.5); p[I.hr] += 0.04 * Math.sin(t * 2.6) * s; p[I.nr] += 0.09 * Math.sin(t * 2.6) * s; p[I.hy] += 0.012 * Math.sin(t * 5.2) * s; p[I.dx] += 0.09 * Math.sin(t * 2.6 + 0.5) * s; }
  }
  function mirror(p: Pose) { for (const i of MIRROR) p[i] = -p[i]; for (let i = 0; i < 5; i++) { const s = i === 0 || i === 4 ? -1 : 1, x = p[I.ax + i]; p[I.ax + i] = p[I.bx + i] * s; p[I.bx + i] = x * s; } }

  function update(v: RoadView, _t: number, dt: number) {
    const H = v.hero, l = v.leap; leap = l && (l.phase === 'gather' || l.phase === 'air' || l.phase === 'hang' || l.phase === 'climb' || l.phase === 'down') ? l : null;
    const t = v.time, begun = !Number.isNaN(clock) && t >= clock, step = begun ? Math.min(0.06, t - clock) : 0, since = H.since, yaw = H.yaw + Math.PI, co = Math.cos(yaw), si = Math.sin(yaw); clock = t;      // the game's own time: slow motion and hit-stop bend it
    // a cart or a rock that he got away from is still beside him when the rules let him go back: he is seen outside until it has gone past the eye
    { let want = 0; for (const o of v.things) { if (o.kind !== 'cart' && o.kind !== 'barrel' || o.state === 'hit' || v.at !== 'run') continue; const d = o.z - H.z, two = o.places.length > 1, half = o.kind === 'cart' ? two ? 1.62 : 0.8 : two ? 1.55 : 0.98; if (d > 1.7 || d < -4.3) continue;
        const s = H.x > o.x ? 1 : -1; if (o.state !== 'passed') { if (Math.abs(H.x - o.x) > half * 0.8) outer = s; else outer = 0; } else if (!outer && Math.abs(H.x - o.x) > 0.15) outer = s; if (!outer) continue; const x = lim(o.x + outer * (half + 0.72 + 0.6 * ease((-d - 0.6) / 1.4) * (Math.abs(H.x) < 1.6 ? 1 : 0)), 2.4);      // further out when the eye already goes back to the middle
        if ((x - H.x) * outer > 0 && Math.abs(x - H.x) > Math.abs(want)) want = x - H.x; }
      let to = 0; if (begun && want) { const s = Math.sign(want), seen_ = (wasX - H.x) * s; to = s * Math.min(want * s, Math.max(0, seen_, damp(Math.max(0, seen_), want * s, 9, step))); } else if (begun) { const next_ = damp(shift, 0, 7, step); to = shift + lim(next_ - shift, 7 * step); }
      shift = Math.abs(to) < 0.002 ? 0 : to; }
    const X = H.x + shift; let mx = X - wasX, mz = H.z - wasZ; const jumped = !begun || Math.hypot(mx, mz) > (leap ? 4 : 1.6); wasX = X; wasZ = H.z; if (jumped) { mx = mz = 0; vx = 0; pace = H.speed; runW = H.speed > 0.4 ? 1 : 0; act = ''; swings.reset(); air = low = leaving = 0; touched = missed = 9; foe = 0; stepped = 9; for (const f of feet) { f.how = 'pose'; f.age = 9; } }
    if (step > 1e-5) { const k = 1 - Math.exp(-40 * step); vx += ((mx * co - mz * si) * left / step - vx) * k; drive = damp(drive, lim((H.speed - pace) / step * 0.004, 0.22), 9, step); pace = damp(pace, H.speed, 22, step); }
    root.position.set(X, H.y, H.z); root.rotation.y = yaw; root.updateMatrix();
    const inFight = v.at === 'fight', settled = H.speed < 1.3 || (H.act !== 'move' && H.act !== 'dash' && H.speed < 3); if (!inFight) inArena = false; else if (settled || jumped) inArena = true;
    arena = jumped ? (inArena ? 1 : 0) : clamp01(arena + (inArena ? step / (H.act === 'move' ? 0.3 : 0.09) : -step / (v.at === 'cheer' ? 0.14 : 0.2))); if (inFight) fight(v, _t, dt);

    // ── the player's own sword, or one carried up and to the side
    const s = v.sword; let live = 0;
    if (s && !s.trouble) {
      const want = left < 0 ? 180 - s.angle : s.angle, kx = lim((s.hilt.x * left - 0.35) * 0.42, 0.24), ky = Math.max(-0.12, Math.min(0.2, (s.hilt.y + 0.4) * 0.42)); live = 1;
      handX = seen ? damp(handX, kx, 40, dt) : kx; handY = seen ? damp(handY, ky, 40, dt) : ky; ang = seen ? ang + wrapDeg(want - ang) * (1 - Math.exp(-55 * dt)) : want; seen = true;
    } else { carry = Math.max(0, carry - step); ready = damp(ready, aims ? 1 : 0, 6, step); give = damp(give, gives ? 1 : 0, gives ? 13 : 6, step); dodge = damp(dodge, block && !gives && aside > 0 && asideTo < 0 ? 1 : 0, 26, step); const fall = air > 0 ? clamp01(air / HERO.airtime) : 0; const soon = carry > 0 ? ease(1 - carry / 0.42) : 1, want = 46 - 24 * ready + 9 * runW * Math.sin(TAU * phase * 2 - 0.8) + 8 * runW * Math.cos(TAU * phase) - 30 * aside * Math.max(0, asideTo) - 14 * bump(fall / 0.6) + 20 * bump((fall - 0.5) / 0.6) + (-35 - (46 - 24 * ready)) * give * (1 - dodge) + 52 * dodge; ang += wrapDeg(want - ang) * (1 - Math.exp(-(1.5 + 13 * soon + 14 * dodge + 14 * give) * step)); handX = damp(handX, 0, 6, dt); handY = damp(handY, 0, 6, dt); }

    // ── caught out: by what?
    // the rules wait a moment for a late jump before they call it a stumble; what is seen begins at the touch, and is called off if he does jump
    let bump_ = ''; if (H.stumble <= 0 && !inFight && !H.safe && H.y < 0.12 && H.act !== 'jump' && H.act !== 'hurt') for (const o of v.things) {
      if (o.state !== 'coming') continue; const two = o.places.length > 1, reach = o.kind === 'log' ? 0.7 : o.kind === 'beam' ? 0.75 : o.kind === 'cart' ? 1.2 : o.kind === 'barrel' ? two ? 1.8 : 1.5 : 0, near = o.z - H.z; if (!reach || near > reach || near < -2) continue;      // the same places where the things come to a stop against him (cast/heavy.ts, press)
      if (o.kind === 'log' || (o.kind === 'beam' ? low < 0.2 && H.act !== 'duck' : H.act !== 'dash' && Math.abs(o.x - H.x) < (o.kind === 'cart' ? two ? 1.62 : 0.8 : two ? 1.55 : 0.98) * 0.8)) bump_ = o.kind;
    }
    trip0 = bump_ !== ''; if (trip0) { if (!tripKind) { tripKind = bump_; nod.kick(bump_ === 'log' ? -6 : 9); land.kick(-1.8); braced = 0; } } else if (H.stumble <= 0) { if (trip < 0.02 && brace < 0.02) tripKind = ''; }
    braced += dt; brace = damp(brace, trip0 ? 1 : 0, trip0 ? 48 : 13, dt); if (brace < 0.004) brace = 0;
    trip = damp(trip, H.stumble > 0 ? ease(H.stumble * 2.6) : 0, 40, step); if (trip < 0.004) trip = 0;
    if (H.stumble > 0) { if (!tripKind) { tripKind = 'spider'; let age = 9; for (const o of v.things) if (o.state === 'hit' && o.since < age) { age = o.since; tripKind = o.kind; } nod.kick(tripKind === 'beam' ? 9 : -6); land.kick(-1.8); } }
    // ── the clock of the legs: the left foot is down at 0, the right one at 0.5, whatever the speed; the step is as long as it has to be
    phase = (t * FEET / 2 + (left > 0 ? 0.5 : 0)) % 1; const pace_ = Math.max(0.3, pace); stride.cycle = pace_ * 2 / FEET; stride.touch = Math.min(stride.cycle * 0.62, lerp(0.26, 0.74, clamp01(pace_ / 6.4) ** 0.6) * (1 - 0.25 * trip)); stride.duty = stride.touch / stride.cycle;
    const moving = !leap && H.speed > 0.25 && (!inArena || H.act === 'move'); runW = damp(runW, moving ? 1 : 0, 14, step);
    // in the air; down low: as long as he is told to, and as long as the timber is above him, also when the player stands up early
    if (leap) air = 0; else if (H.y > 0.001 && !inFight) air = H.act === 'jump' ? since : air + step; else air = H.act === 'jump' && since < 0.1 ? Math.max(since, 1e-4) : 0;
    ducked = H.act === 'duck' ? 0 : ducked + step; let under = H.act === 'duck'; for (const o of v.things) if (o.kind === 'beam' && o.state !== 'hit' && ducked < 2.2 && o.z - H.z < 1.7 && o.z - H.z > -0.95) under = true; if (H.stumble > 0 || air > 0 || leap) under = false;
    low = clamp01(low + (under ? step / 0.1 : -step / (air > 0 ? 0.08 : 0.24)));
    const lateral = Math.abs(vx) > 2.4 && moving && air <= 0 && low <= 0; if (lateral) { if (aside <= 0 || asideTo !== Math.sign(vx)) stepped = 0; asideTo = Math.sign(vx); } stepped += step; aside = clamp01(aside + (lateral ? step / 0.045 : -step / 0.1));
    sway.to(moving || air > 0 ? -lim(vx / 8.5, 1.1) * 0.27 : 0, step);
    // ── a new swing: whom does it strike, and where does the eye see him?
    let count = 0, heavy = 0, next = false; aims = gives = block = false; b.set(0, 0, 0); missed += step; touched += step;
    for (const o of v.things) {
      if (o.kind === 'thief') { const hp = o.hp ?? 0; if (foe === o.id && hp < lives) { heavy = 3 - hp; count = 1; b.set(0.54, o.y + 0.95, o.z + 0.95); /* where his rig (thief.ts) really is: he keeps to the left of the road, further off */ } foe = o.id; lives = hp; }
      else if (o.state === 'cut' && o.since < 0.06 && !cuts.includes(o.id)) { cuts[cutAt = (cutAt + 1) % 8] = o.id; if (!heavy) { count++; b.x += o.x; b.y += o.y + 0.12; b.z += o.z; } }
      else if ((o.state === 'coming' || o.state === 'near') && o.left < 1.4 /* the sword reaches about half a second ahead */ && o.left > -0.1) next = true;
      else if (o.state === 'passed' && (o.kind === 'bug' || o.kind === 'spider') && o.since < 0.1 && !flying.includes(o.id)) { flying[flyAt = (flyAt + 1) % 8] = o.id; if (!H.safe) { missed = 0; missSide = ((o.x - H.x) * co >= 0 ? 1 : -1) * left; } }
    }
    for (const o of v.things) if ((o.kind === 'bug' || o.kind === 'spider' || o.kind === 'thief') && (o.state === 'near' || o.state === 'coming' && o.kind !== 'thief' && o.left < 1.1 && o.left > 0)) aims = true;      // someone comes into reach: the sword goes out to the side, ready, and not in front of him
    // whoever passes on the side of the sword and is not struck must not touch it: it is lowered and drawn back until he is gone. And when he jumps to the left of a rock or a cart, it leans away from it
    for (const o of v.things) { const dz = o.z - H.z, side = ((o.x - X) * co - dz * si) * left; if ((o.kind === 'bug' || o.kind === 'spider') && side > -0.9 && ((o.state === 'near' || o.state === 'coming') && o.left < 1.15 && o.left > -0.2 || (o.state === 'passed' || o.state === 'hit') && o.since < 0.1)) { gives = true; if (o.state === 'passed' || o.state === 'hit') leaving = o.kind === 'spider' ? 0.7 : 0.55; } if ((o.kind === 'barrel' || o.kind === 'cart') && o.state !== 'hit' && dz < 11 && dz > -2) block = true; }
    leaving = Math.max(0, leaving - step); if (leaving > 0) gives = true;
    if (H.act !== 'move' || low > 0 || H.stumble > 0 || trip0 || aside > 0.3 || H.shield) missed = 9;
    if (leap) swings.stop(); const starts = !leap && H.act === 'slash' && (lastAct !== 'slash' || since < prevSince - 0.012 || count > 0);
    if (starts) {
      if (count > 1) b.divideScalar(count); web = false; for (const o of v.things) if (o.kind === 'spider' && o.state === 'cut' && o.since < 0.06) web = true;
      const local = (x: number, y: number, z: number, out: Vector3) => { x -= X; z -= H.z; return out.set((x * co - z * si) * left, y - H.y, x * si + z * co); };
      swings.begin(H.degrees, local(0.7 * H.x + 0.75, 2.72 + 0.4 * H.y, H.z - 3.8, a), count ? local(b.x, b.y, b.z, b) : null, chestAt, !v.sword || !!v.sword.trouble, left, next, heavy, count > 1, edge);
    } else if (H.act === 'jump' && lastAct !== 'jump' || H.shield || H.act === 'raise' || H.act === 'special' || H.act === 'hurt' || H.act === 'won' || H.act === 'duck' && since < 0.05) swings.stop();
    swings.lower = give;
    lastAct = H.act; const wasOn = swings.on; if (!starts) swings.run(step, dt); if (wasOn && !swings.on) { carry = 0.42; if (!live) ang = lerp(swings.after, -35, give); }
    const why = leap ? 'leap' : H.act === 'jump' || H.y > 0.02 ? 'jump' : low > 0.45 || under ? 'duck' : swings.twirl ? 'twirl' : lateral && aside > 0.3 ? 'dash' : trip0 ? 'brace' : H.stumble > 0.2 && tripKind === 'log' ? 'trip' : '', free = why !== '' || (!moving && (inArena && arena > 0.5 && H.act !== 'move' || v.at === 'cheer' && since < 1 || H.act === 'won' && since > 0.45));
    if (!why && wasFree && moving) { if (wasFree === 'jump') { touched = 0; land.kick(-2.4); puffs(0.1, -0.1, 1.6, 0, 7, 0.18, true); } else if (wasFree === 'twirl') { land.kick(-2.6); puffs(0, -0.1, 1.2, 0, 5, 0.14, true); } else if (wasFree === 'dash') { land.kick(-2.4); puffs(asideTo * 0.16, 0, asideTo * 1.4, -1, 4, 0.16); } else land.kick(1.6); }
    if (why && why !== wasFree) { if (why === 'jump') puffs(0, 0.1, 0.6, -2, 5, 0.17); else if (why === 'twirl') puffs(0, 0.1, 0.5, -1.4, 3, 0.14); else if (why === 'dash') puffs(-asideTo * 0.2, 0.15, -asideTo * 2, -1.2, 4, 0.17); else { land.kick(-1.5); puffs(0, -0.1, 0.4, -2, 4, 0.18); } } wasFree = why;
    if (low > 0.6 && H.speed > 1 && (trail -= step) < 0) { trail = 0.028; const d = Math.sin(t * 300) > 0 ? 1 : -1; puffs(d * 0.22, -0.02, d * 0.7, -2.4, 1, 0.16); }

    // ── a new act: keep what is left of the pose before and let it fade
    const slashing = swings.on, name = leap ? `leap-${leap.phase}` : v.at === 'cheer' ? 'cheer' : slashing ? 'slash' : H.act === 'dash' || H.act === 'duck' || H.act === 'slash' ? 'move' : H.act, first = act === '', fresh = name !== act || starts, before = act; prevSince = since; swingAt = slashing ? swings.at : 0;
    if (fresh) { act = name; fadeTime = leap ? LEAP_IN[leap.phase] ?? 0.1 : slashing ? 0.032 : name === 'jump' ? 0.045 : name === 'won' ? 0.16 : before === 'slash' ? 0.2 : before === 'jump' ? 0.16 : 0.13; if (slashing) struck = false; }
    guard = damp(guard, H.shield && !slashing && H.act !== 'special' ? 1 : 0, H.shield && !slashing ? 32 : slashing ? 60 : 16, step); if (guard < 0.004) guard = 0;
    const p = now; pose(v, p, t, pace); if (inArena) for (let i = 0; i < 2; i++) { const f = i ? K.footL : K.footR, o = i ? I.bx : I.ax; p[o] = f.x; p[o + 1] = f.y - ankle; p[o + 2] = f.z; e.setFromQuaternion(i ? K.footLQ : K.footRQ, 'YXZ'); p[o + 3] = e.x; p[o + 4] = e.y; }
    if (fresh) { for (let i = 0; i < N; i++) off[i] = first ? 0 : last[i] - p[i]; for (const i of ARMS) off[i] = 0; off[I.spin] -= TAU * Math.round(off[I.spin] / TAU); fade = first ? 0 : 1; }
    fade = Math.max(0, fade - (slashing && swings.at < 0.06 ? Math.max(step, dt) * (starts ? 1.3 : 1) : leap ? dt : step) / fadeTime); const rest = fade * fade * (3 - 2 * fade); if (rest > 0) for (let i = 0; i < N; i++) p[i] += off[i] * rest; last.set(p);
    if (!struck && slashing && swings.hot > 0) { struck = true; hot = 0.8; } if (H.act === 'special' && since >= SPECIAL.land && since < SPECIAL.land + 0.1) hot = 1; hot *= Math.exp(-9 * step);

    // ── weight: things that swing after the move
    land.to(0, step); push.to(0, step); hitS.to(0, step); bank.to(moving ? lim(vx / 8.5, 1.1) : 0, step); nod.to(0, step); if (!wasUp && H.y > 0.02) land.kick(0.8); wasUp = H.y > 0.02;
    const g = (k: Key) => p[I[k]], own = lim(H.lean * left, 1) * (1 - 0.5 * runW), dip = Math.max(-0.17, Math.min(0.12, land.x));
    // ── the whole figure; before the feet, because they have to find the ground from it
    const st = 1 + 0.07 * g('tall') + dip * 0.35, middle = 0.5; turn(0, g('spin'), 0, J.turn); q.setFromAxisAngle(c.set(0, 0, 1), g('tilt') - bank.x * 0.1); J.turn.premultiply(q); a.set(0, middle, 0).applyQuaternion(J.turn);
    J.size.set(left / Math.sqrt(st), st, 1 / Math.sqrt(st)); J.at.set(-a.x * left, middle - a.y + g('up'), -a.z); if (left < 0) { J.turn.y *= -1; J.turn.z *= -1; }
    const share = ease(arena); body.position.copy(J.at).lerp(K.at, share); body.quaternion.copy(J.turn).slerp(K.turn, share); body.scale.copy(J.size).lerp(K.size, share); body.updateMatrix();
    legs(p, free, moving, pace, leap ? dt : step);
    // ── hips, chest, head
    J.hips.copy(hipsRest).add(a.set(g('hx') + own * 0.07, g('hy') + dip, g('hz') + push.x * 0.2)); turn(g('hp') + dip * 0.7, g('hw'), g('hr') - own * 0.06 - bank.x * 0.16, hipsQ); J.hipsQ.copy(hipsQ);
    turn(g('cp') + dip * 0.9 + push.x * 0.2 + 0.02 * Math.sin(t * 2.4) * (1 - runW), g('cw'), g('cr') - own * 0.07 - bank.x * 0.12, J.chestQ); chestQ.copy(hipsQ).multiply(J.chestQ); chestAt.copy(chestOn).applyQuaternion(hipsQ).add(J.hips);
    turn(g('np') + nod.x * 0.05 - dip * 1.1, g('nw') - bank.x * 0.12, g('nr') + bank.x * 0.06 - own * 0.04, q); J.headQ.copy(chestQ).invert().multiply(q);
    // ── the sword: the pose, or the player's own angle in a plane parallel to the picture; it goes up and down with the steps
    const low_ = leap && leap.phase !== 'gather' && leap.phase !== 'down', flat = clamp01(g('live')), r = ang * RAD - give * (1 - live) * Math.min(0.55, 1.8 * Math.max(0, g('tilt') - bank.x * 0.1)) /* leaning to the left must not lift it again */, ux = Math.cos(r), uy = Math.sin(r), beat = runW * (1 - 0.45 * live); D.set(g('dx'), g('dy'), g('dz')).normalize(); G.set(g('rx'), g('ry'), g('rz'));
    if (flat > 0.001) {
      const lay = 0.26 * Math.max(0, uy); let x = hold(ang, 0) + handX, y = hold(ang, 1) + handY - 0.13 * runW * Math.max(0, ux) - 0.16 * give * (1 - live); const fr = ease((Math.abs(wrapDeg(ang + 113)) - 14) / 16), k = Math.max(0, Math.min(BLADE, -x * ux + (0.57 - y) * uy)), ex = x + ux * k, ey = y + uy * k - 0.57, far = Math.hypot(ex, ey) || 1e-3;
      if (far < 0.42) { x += ex / far * (0.42 - far) * fr; y += ey / far * (0.42 - far) * fr; }                                              // the blade stays clear of the head
      const pump = Math.cos(TAU * phase + 0.35); G.lerp(a.set(x + 0.03 * beat * pump, y + 0.035 * beat * Math.cos(2 * TAU * phase - 1.2), -0.4 + 0.13 * beat * pump), flat); D.lerp(a.set(ux + (left > 0 ? 0.45 : -0.25) * lay * (1 - runW), uy, -0.16 - lay - 0.16 * runW * (1 - live) + 0.1 * beat * pump + 0.62 * give * (1 - dodge) * (1 - live)).normalize(), flat); if (D.lengthSq() < 0.01) D.copy(a); D.normalize();
    }
    L.set(g('lx'), g('ly'), g('lz')); if (fresh) { offR.copy(handR).sub(G); offL.copy(handL).sub(L); offD.setFromUnitVectors(D, edge); if (first) { offR.set(0, 0, 0); offL.set(0, 0, 0); offD.identity(); } }
    if (rest > 0) { G.addScaledVector(offR, rest); L.addScaledVector(offL, rest); D.applyQuaternion(q.slerpQuaternions(NONE, offD, rest)); } handR.copy(G); handL.copy(L); edge.copy(D); G.add(chestAt); L.add(chestAt);
    // hanging and climbing: both hands stay on the edge itself, wherever the body is
    if (leap && (leap.phase === 'hang' || leap.phase === 'climb')) { const w = leap.phase === 'hang' ? ease(leap.since / 0.05) : 1 - ease((leap.k - 0.66) / 0.14); for (const [hand, side] of [[G, 1], [L, -1]] as const) { a.set(side * 0.27 * left + H.x, 0.05, leap.at.far + 0.07).applyMatrix4(M.multiplyMatrices(root.matrix, body.matrix).invert()); hand.lerp(a, w); } handR.copy(G).sub(chestAt); handL.copy(L).sub(chestAt); }
    if (arena < 1 && !low_) {                                                                                                                          // the tip stays above the ground
      const tall = body.scale.y, y = G.y * tall + body.position.y + H.y, least = (LOW - y) / ((GRIP + blade.length) * tall); if (D.y < least) { const f = Math.hypot(D.x, D.z), w = Math.sqrt(Math.max(0, 1 - least * least)); if (f > 0.05) D.set(D.x / f * w, least, D.z / f * w); else D.set(w * 0.8, least, -w * 0.6); D.normalize(); }
    }
    const two = clamp01(g('two')); if (two > 0) L.lerp(a.copy(G).addScaledVector(D, -0.135), two); J.grip.copy(G); J.free.copy(L); J.blade.copy(D);
    for (let i = 0; i < 2; i++) { const S = i ? J.armL : J.armR; S.set(i ? -shoulder.x : shoulder.x, shoulder.y, shoulder.z).applyQuaternion(chestQ).add(chestAt); a.copy(i ? L : G).sub(S); S.addScaledVector(a, Math.min(0.15, Math.max(0, a.length() - 0.5) * 0.4) / Math.max(1e-3, a.length())); }      // shoulders give a little when the hand is far
    J.elbowR.set(g('px'), g('py'), g('pz')); J.elbowL.set(g('qx'), g('qy'), g('qz')); J.shield.set(-0.06 * left, 1.02 + g('hy') * 0.5, -0.72 + push.x * 0.35);
    // the free hand as the road wants it: along the forearm, or around the handle
    twoBones(J.armL, J.free, LU, LF, J.elbowL, n.arm_L, n.fore_L); J.handQ.copy(n.fore_L.quaternion); if (two > 0.01) { grab(n.hand_L, J.free, J.blade, n.fore_L.position); J.handQ.slerp(n.hand_L.quaternion, two); }
    if (share > 0) { J.elbowR.normalize().multiplyScalar(0.3); J.elbowL.normalize().multiplyScalar(0.3); mixJoints(J, K, share, feet[0].how === 'pose' && feet[1].how === 'pose' ? share : 0); }
    if (!low_) for (let i = 0; i < 3; i++) {                                                                                                              // and whoever moves it, the tip stays above the ground
      const far = GRIP + Math.max(blade.length, BLADE), y = a.copy(J.grip).addScaledVector(J.blade, far).applyMatrix4(body.matrix).y + H.y; if (y > LOW * 0.5) break; J.blade.y += (LOW - y) / far; J.blade.normalize();
    }

    // ── bones
    n.hips.position.copy(J.hips); n.hips.quaternion.copy(J.hipsQ); n.chest.position.copy(chestOn); n.chest.quaternion.copy(J.chestQ); n.head.quaternion.copy(J.headQ);
    twoBones(J.armR, J.grip, LU, LF, J.elbowR, n.arm_R, n.fore_R); grab(n.hand_R, J.grip, J.blade, n.fore_R.position); twoBones(J.armL, J.free, LU, LF, J.elbowL, n.arm_L, n.fore_L); n.hand_L.position.copy(J.free); n.hand_L.quaternion.copy(J.handQ);
    for (let i = 0; i < 2; i++) {
      const at = i ? J.footL : J.footR, fq = i ? J.footLQ : J.footRQ, f = i ? n.foot_L : n.foot_R; f.position.copy(at); f.quaternion.copy(fq); a.set(i ? -hip.x : hip.x, hip.y, hip.z).applyQuaternion(J.hipsQ).add(J.hips);
      twoBones(a, at, LT, LS, i ? J.kneeL : J.kneeR, i ? n.thigh_L : n.thigh_R, i ? n.shin_L : n.shin_R); e.setFromQuaternion(fq, 'YXZ'); q.setFromAxisAngle(c.set(0, 1, 0), e.y); face(i ? n.shin_L : n.shin_R, q); face(i ? n.thigh_L : n.thigh_R, q);
    }
    if (n.shield.scale.x) {                                                                                                                    // claw shield: on the outside of the free forearm
      a.copy(n.fore_L.position).sub(J.free).normalize(); b.set(1, 0.1, -0.55); b.addScaledVector(a, -b.dot(a)).normalize(); c.crossVectors(b, a); n.shield.quaternion.setFromRotationMatrix(M.makeBasis(b, a, c)); n.shield.position.copy(n.fore_L.position).lerp(J.free, 0.5).addScaledVector(b, -0.11);
    }
    if (n.tail.scale.x) { n.tail.rotation.set(dip + 0.12 * runW * Math.sin(TAU * phase * 2), 0.12 * Math.sin(t * 1.6) + bank.x * 0.5 - g('cw') * 0.4, 0.06 * Math.sin(t * 2.1) + bank.x * 0.2); n.tailtip.rotation.set(0, 0, 0.18 * Math.sin(t * 2.1 - 0.8) + bank.x * 0.3); }
    if (n.wing_R.scale.x) { const flap = 0.1 * Math.sin(t * 2.6) + (H.y > 0.02 || g('up') > 0.1 ? 0.5 * Math.sin(t * 34) : 0.1 * runW * Math.sin(TAU * phase * 2)); n.wing_R.rotation.set(0, -0.15 - flap, flap * 0.5); n.wing_L.rotation.set(0, 0.15 + flap, -flap * 0.5); }

    // ── eyes
    const happy = share > 0.5 ? tw.glad_R.scale.x > 0.5 : g('glad') > 0.5; show(n.eye_R, !happy); show(n.eye_L, !happy); show(n.glad_R, happy); show(n.glad_L, happy);
    eyes = damp(eyes, trip > 0.3 ? 1.25 : t % 3.9 < 0.12 ? 0.12 : slashing || H.act === 'raise' ? 0.7 : 1, 40, dt); if (!happy) n.eye_R.scale.y = n.eye_L.scale.y = share > 0.5 ? tw.eye_R.scale.y : eyes;

    // ── the light he has gathered: in the blade, in his lamps, on his chest
    power = damp(power, v.light, 5, dt); const full = v.light >= 0.995, hum = full ? 0.5 + 0.5 * Math.sin(t * 7) : 0, want = H.act === 'raise' ? 0.25 + 0.4 * clamp01(H.k) : H.act === 'special' ? 0.7 - 0.7 * ease((since - SPECIAL.len * 0.62) / (SPECIAL.len * 0.36)) : full ? 0.2 + 0.08 * hum : Math.min(0.03, 0.45 * power - 0.4); grow = damp(grow, want, want > grow ? 18 : 8, step);
    long = damp(long, swings.reach, 40, Math.max(step, slashing ? dt : 0)); const pulse = 1 + 0.03 * Math.sin(t * 31) * grow, reach = lerp(BLADE * (0.86 + 0.62 * Math.max(0, grow) + long + 0.16 * power) * pulse, twin.hilt.distanceTo(twin.tip) || BLADE, share);
    blade.update(t, grow, worn.spark, Math.max(hot, 0.12 * power + 0.14 * hum), reach / BLADE / pulse - 1 - 0.62 * grow, warm > 0);
    nearer.value = web && swings.on ? 3 * ease(swings.at / 0.03) * (1 - ease((swings.at - 0.08) / 0.05)) : 0;
    if (seenThrough) seenThrough.value = 0.4 * share;
    sword.position.copy(J.grip).addScaledVector(J.blade, GRIP); a.set(0, 0.35, 1); if (Math.abs(J.blade.z) > 0.8) a.set(0.2, 1, 0.3); c.crossVectors(J.blade, a).normalize(); a.crossVectors(c, J.blade); sword.quaternion.setFromRotationMatrix(M.makeBasis(c, J.blade, a));

    // ── shield: smaller on the run, on the free arm
    shieldAge = H.shield ? shieldAge < 0 ? 0 : shieldAge + step : -1; bowl.position.copy(J.shield); bowl.scale.setScalar(lerp(0.66, 1, share));
    energy.update(t, slashing || H.act === 'special' ? -1 : shieldAge, clamp01(hitS.x), 0, step, warm > 0);
    root.updateWorldMatrix(true, true);
    rig.guard.setFromMatrixPosition(bowl.matrixWorld); rig.hilt.set(0, 0, 0).applyMatrix4(sword.matrixWorld); rig.tip.set(0, blade.length, 0).applyMatrix4(sword.matrixWorld); rig.chest.set(0, 0.18, 0).applyMatrix4(n.chest.matrixWorld);

    // ── cape, crest, dust, light on the armour
    { const want = leap ? (leap.phase === 'air' && leap.kind === 'epic' ? ease((leap.u - 0.1) / 0.15) * (1 - ease((leap.u - 0.62) / 0.16)) : 0) : runW * clamp01(pace / 5); billow = jumped ? want : damp(billow, want, want > billow ? 8 : 3.2, step); } cape.update(n.chest, n.hips, n.head, n.fore_L, n.hand_L, n.shin_L, n.foot_L, root, left, billow, t, step); dust.update(step, warm > 0); if (warm > 0) warm--;
    a.setFromMatrixPosition(n.head.matrixWorld); if (step > 0) { b.copy(headWas).applyMatrix4(M.copy(n.head.matrixWorld).invert()); if (b.lengthSq() > 4) b.set(0, 0, 0); plumeX.to(lim(b.z / step * 0.03 + b.y / step * 0.13, 0.6), step); plumeZ.to(lim(-b.x / step * 0.085, 0.6), step); } headWas.copy(a); n.plume.rotation.set(plumeX.x, 0, plumeZ.x);      // where the head was, as the head sees it now
    const zapped = H.act === 'hurt' && !tripKind ? Math.exp(-since * 9): 0, blink = H.safe && H.act !== 'hurt' && H.act !== 'raise' && H.act !== 'special' ? 0.16 + 0.16 * Math.sin(t * 21) : 0;
    paint.emissive.copy(zapped > 0.05 ? GOLD : BLUE); paint.emissiveIntensity = zapped > 0.05 ? zapped * 0.8 : Math.max(blink, 0.16 * grow, 0.1 * hot, 0.05 * hum); lamps?.color.copy(WHITE).multiplyScalar(0.4 + 1.1 * power + 0.5 * hum);
    glow.mesh.position.set(0, 0.16, 0).applyMatrix4(n.chest.matrixWorld).applyMatrix4(M.copy(root.matrixWorld).invert()); glow.set(0.9 * power + 0.45 * hum);
  }
  wear([]); return rig;
};
export default make;
