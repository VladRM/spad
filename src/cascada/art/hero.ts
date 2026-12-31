/**
 * He who draws his way up the waterfall: the little robot knight of all levels (model act/hero.glb; bones, blade, shield: src/garzi/art/hero-parts.ts; cape: src/drum-nou/art/hero-cape.ts), with a motion of his own.
 *   run    along the ramp, seen from behind and a little from the side: feet on the true slope, the sword held out along the line he has just drawn
 *   air    a leap with a high knee, then he floats with open arms and the cape over him; slip: he skids down with the water, rowing with his arms
 *   hang   by the free hand from the roof of ice; jet: straight up behind his sword; tossed: head over heels; hit; perch: on the terrace, the sword his own
 * Poses are written as he looks (to -z), the direction of the blade as the SCREEN shows it: whichever way he is turned, the sword points along the player's line.
 */
import { BufferAttribute, Color, DoubleSide, Euler, Group, Matrix4, Quaternion, Vector3, type BufferGeometry, type Mesh, type MeshStandardMaterial } from 'three';
import { clamp01, damp, ease, lerp, loadModel, material, springy, srgb } from '../../comun/load.ts';
import { makeRoadCape } from '../../drum-nou/art/hero-cape.ts';
import { face, fuse, grab, makeBlade, makeBones, makeShield } from '../../garzi/art/hero-parts.ts';
import type { CascadeEvent, CascadeView } from '../types.ts';
import type { Air } from '../view/part.ts';

const RAD = Math.PI / 180, GRIP = 0.19, wrapDeg = (a: number) => ((a + 180) % 360 + 360) % 360 - 180;
/** Where the hand holds the sword when its tip points to 0, 45, .. 315 degrees (from the foot of the chest; as on the road of level 4). */
const HOLD = [[0.52, 0.4], [0.47, 0.52], [0.58, 0.46], [0.64, 0.62], [0.45, 0.88], [-0.08, 0.9], [0.66, 0.62], [0.56, 0.36]];
function hold(deg: number, c: 0 | 1) { const f = ((deg % 360) + 360) % 360 / 45, i = Math.floor(f), k = f - i, a = HOLD[(i + 7) % 8][c], b = HOLD[i % 8][c], d = HOLD[(i + 1) % 8][c], e = HOLD[(i + 2) % 8][c]; return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); }
const REWARDS: Record<string, string[]> = { crabShield: ['shield'], beetleHorns: ['horns'], scorpionTail: ['tail', 'tailtip'], dragonWing: ['wing_L', 'wing_R'] };
const BLUE = srgb('#6FE6FF'), GOLD = srgb('#FFC02C');
/** The seam of low sun round armour and cape (as src/pod/art/hero.ts, which keeps it to itself). */
function sunlit(root: { traverse(f: (o: Mesh) => void): void }, rim: { value: Color }) {
  const done = new Map<MeshStandardMaterial, MeshStandardMaterial>(), to = { value: new Vector3(-0.25, 0.45, 0.86).normalize() }; root.traverse((o) => {
    const m = o.material as MeshStandardMaterial | undefined; if (!o.isMesh || !m?.isMeshStandardMaterial) return; let own = done.get(m);
    if (!own) { own = ['paint', 'joint', 'metal', 'gloss'].includes(m.name) && material(m.name as 'paint') === m ? m.clone() : m; const mine = own, before = m.onBeforeCompile, key = m.customProgramCacheKey();
      mine.onBeforeCompile = (s, r) => { before.call(mine, s, r); s.uniforms.rim = rim; s.uniforms.sunTo = to; s.vertexShader = 'attribute float hem; varying float vHem;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem;'); s.fragmentShader = 'uniform vec3 rim, sunTo; varying float vHem;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 E = normalize(vViewPosition), T = normalize((viewMatrix * vec4(sunTo, 0.)).xyz); float e = 1. - saturate(dot(normal, E)), to = dot(normal, T), k = max(.9 * smoothstep(.32, .66, e) * smoothstep(-.40, .15, to), 0.); outgoingLight = mix(outgoingLight, rim * 1.25, k) + rim * vec3(1., .62, .45) * .5 * vHem + rim * .16 * smoothstep(-.35, .5, to); }\n#include <opaque_fragment>`); };
      mine.customProgramCacheKey = () => `${key}|cascada-sunlit`; mine.needsUpdate = true; done.set(m, mine); }
    if (own.side === DoubleSide) hem(o.geometry); o.material = own;
  });
}
function hem(g: BufferGeometry) { const ix = g.index, n = g.attributes.position.count; if (!ix) return; const cols = ix.getX(1) - ix.getX(0), sheet = n / 2, on = new Float32Array(n); for (let i = 0; i < n; i++) { const c = (i % sheet) % cols / (cols - 1), w = clamp01((c - 0.35) / 0.65); on[i] = w * w * (i < sheet ? 0.3 : 1); } g.setAttribute('hem', new BufferAttribute(on, 1)); }

/** Numbers of a pose: hips (offset, pitch < 0 forward, yaw, roll), chest on them, head as the world sees it, right and left hand from the foot of the chest, blade on the screen; live = how much the player's own sword leads. */
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'nr', 'rx', 'ry', 'rz', 'dx', 'dy', 'dz', 'lx', 'ly', 'lz', 'live', 'turn'] as const; type Key = typeof KEYS[number]; type Pose = Record<Key, number>;
const def = (b: Pose | null, c: Partial<Pose>): Pose => ({ ...(b ?? Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose), ...c });
const PERCH = def(null, { hy: -0.1, hp: -0.08, hw: -0.3, cp: -0.05, cw: 0.2, np: 0.32, rx: 0.5, ry: 0.42, rz: -0.25, dx: 0.6, dy: 0.8, dz: -0.2, lx: -0.55, ly: 0.05, lz: 0.05, live: 1 });
const RUN = def(null, { hy: -0.1, hp: -0.34, cp: -0.12, cw: -0.12, np: 0.42, rx: 0.36, ry: 0.42, rz: -0.52, dx: 1, dy: 0.5, dz: -0.25, lx: -0.5, ly: 0.12, lz: 0.3, turn: 1 });
const LEAP = def(null, { hy: 0.02, hp: -0.16, cp: -0.02, np: 0.4, rx: 0.5, ry: 0.72, rz: -0.36, dx: 0.7, dy: 0.7, dz: -0.2, lx: -0.62, ly: 0.52, lz: -0.05, live: 0.4, turn: 0.75 });
const FLOAT = def(null, { hy: 0, hp: 0.02, cp: 0.06, np: 0.42, rx: 0.66, ry: 0.55, rz: -0.12, dx: 0.7, dy: 0.7, dz: -0.15, lx: -0.7, ly: 0.56, lz: -0.05, live: 0.85, turn: 0.28 });
const SLIP = def(null, { hy: -0.16, hp: 0.24, cp: 0.12, np: 0.3, rx: 0.62, ry: 0.8, rz: -0.02, dx: 0.6, dy: 0.8, dz: 0.1, lx: -0.68, ly: 0.8, lz: 0, live: 0.3, turn: 0.15 });
const HANG = def(null, { hy: 0.1, hp: 0.05, cp: 0.05, cr: -0.12, np: 0.5, rx: 0.56, ry: 0.25, rz: -0.2, dx: 0.8, dy: 0.4, dz: -0.2, lx: -0.16, ly: 1.08, lz: -0.12, live: 1 });
const JET = def(null, { hy: 0.08, hp: -0.04, cp: 0.1, np: 0.55, rx: 0.2, ry: 1.02, rz: -0.16, dx: 0.05, dy: 1, dz: -0.05, lx: -0.5, ly: -0.1, lz: 0.1 });
const TOSSED = def(null, { hy: -0.05, hp: 0.3, cp: 0.3, np: 0.3, rx: 0.75, ry: 0.6, rz: 0, dx: 0.8, dy: 0.5, dz: 0.2, lx: -0.75, ly: 0.7, lz: 0 });
const HIT = def(TOSSED, { hy: -0.15, hp: -0.4, cp: -0.35, np: -0.2, ry: 0.35, ly: 0.35, turn: -0.3 });
const JOY = def(PERCH, { hy: 0, hp: 0.04, cp: 0.1, np: 0.4, rx: 0.62, ry: 0.1, rz: -0.12, dx: 0.8, dy: -0.42, dz: -0.2, lx: -0.5, ly: 1.05, lz: -0.08, live: 0 }); // the sword low at his side: nothing before the crab
const POSE = { stand: PERCH, run: RUN, link: LEAP, air: FLOAT, slip: SLIP, hang: HANG, jet: JET, tossed: TOSSED, hit: HIT, over: LEAP, perch: PERCH } as const;
/** He is turned so far towards where he runs. */
const YAW = 58 * RAD;

export class Climber {
  readonly root = new Group(); readonly feet = new Vector3(); readonly chest = new Vector3(); readonly hilt = new Vector3(); readonly tip = new Vector3(); blaze = 0; /** somewhere else than the rules say (the terrace) */ place: Vector3 | null = null;
  private readonly rim = { value: new Color('#4d7480') }; private readonly now: Pose = { ...PERCH }; private ang = 55; private yaw = 0; private tilt = 0; private hot = 0; private joy = 0; private left = 1; private fresh = true; private readonly dip = springy(0, 150, 10); private swing = 9; private degrees = 0; private worn = false; private stride = 0; private y = 0; private x = 0; private shieldAge = -1; private wind = 0;
  private readonly body = new Group(); private readonly parts;
  constructor(m: Awaited<ReturnType<typeof loadModel>>) {
    this.root.name = 'hero'; this.root.add(this.body); const f = fuse(m, this.body), blade = makeBlade(), sword = new Group(), cape = makeRoadCape(), shield = makeShield(), pivot = new Group(); this.body.add(sword); sword.add(f.bone.hilt, blade.root); f.bone.hilt.position.set(0, 0, 0); this.root.add(pivot, shield.mesh); pivot.add(cape.mesh);
    const hips = m.rest('hips'), chest = m.rest('chest'), top = hips.clone().add(chest), ankle = m.rest('foot_R').y;
    this.parts = { ...f, n: f.bone, blade, sword, cape, shield, pivot, rest: { hips, chest, shoulder: m.rest('arm_R').clone().sub(top), hip: m.rest('thigh_R').clone().sub(hips), ankle }, LU: m.rest('arm_R').y - m.rest('fore_R').y, LF: m.rest('fore_R').y - m.rest('hand_R').y, LT: m.rest('thigh_R').y - m.rest('shin_R').y, LS: m.rest('shin_R').y - ankle, bones: makeBones() };
    sunlit(this.root as never, this.rim); this.wear([]);
  }
  wear(ids: string[]) { const hidden = new Set<string>(); for (const [k, list] of Object.entries(REWARDS)) if (!ids.includes(k)) for (const n of list) hidden.add(n); for (const n of ['glad_R', 'glad_L', 'eye_R', 'eye_L']) hidden.delete(n); hidden.add('glad_R'); hidden.add('glad_L'); this.parts.only(hidden); this.worn = ids.includes('spark'); }
  hand(h: 'left' | 'right') { this.left = h === 'left' ? -1 : 1; this.parts.cape.reset(); }
  reset() { this.fresh = true; this.swing = 9; this.hot = this.joy = 0; this.parts.cape.reset(); }
  onEvent(e: CascadeEvent) {
    if (e.type === 'line') { this.swing = 0; this.degrees = e.degrees; this.hot = 1; } else if (e.type === 'thud') this.dip.kick(-3); else if (e.type === 'bump' || e.type === 'hurt') { this.dip.kick(-4); } else if (e.type === 'step') this.dip.kick(-1.4); else if (e.type === 'wheel' || (e.type === 'clang' && e.plate)) this.joy = 1;
  }
  update(v: CascadeView, a: Air, dt: number) {
    const h = v.hero, { n, blade, sword, cape, shield, pivot, rest, LU, LF, LT, LS, bones } = this.parts, t = a.t, quick = this.fresh, D = (x: number, to: number, r: number) => quick ? to : damp(x, to, r, dt), left = this.left, p = this.now, run = h.act === 'run' || h.act === 'link', end = v.what === 'end' || v.state === 'won';
    this.swing += dt; this.hot = Math.max(0, this.hot - dt * 4); this.joy = Math.max(0, this.joy - dt * 1.1); const dip = this.dip.to(0, Math.max(dt, 1e-4));
    // a leap runs out into floating
    const pose = end ? JOY : POSE[h.act], leap = h.act === 'air' ? 1 - ease(h.since / 0.38) : 0, rate = h.act === 'run' || h.act === 'jet' ? 20 : 12; for (const k of KEYS) p[k] = D(p[k], h.act === 'air' ? lerp(FLOAT[k], LEAP[k], leap) : h.act === 'perch' && !end ? lerp(PERCH[k], JOY[k], ease(this.joy)) : pose[k], rate);
    if (h.act === 'slip') { p.lx += 0.1 * Math.sin(t * 17); p.ly += 0.14 * Math.cos(t * 17); p.ry += 0.06 * Math.sin(t * 15); }
    // where he stands and how he is turned; the feet of the rules are the feet of the picture
    this.yaw = D(this.yaw, -h.dir * YAW * p.turn, 13); const slope = run ? h.slope * RAD : 0; this.tilt = D(this.tilt, run ? h.dir * Math.max(0, slope - 0.7) * 0.5 : h.act === 'hit' ? -h.dir * 0.5 : -h.vx * 0.03, 10);
    const R = this.root; let y = h.y; if (h.act === 'hang') y += 0.22; if (this.place) R.position.copy(this.place); else R.position.set(h.x, y, 0); const spin = h.act === 'tossed' ? ease(h.k) * Math.PI * 2 * -h.dir : 0; R.rotation.set(0, 0, 0); this.body.rotation.set(0, this.yaw, 0, 'ZYX'); if (spin || Math.abs(this.tilt) > 1e-3) { this.body.rotation.z = this.tilt + spin; this.body.position.set(0.85 * Math.sin(this.tilt + spin), 0.85 * (1 - Math.cos(this.tilt + spin)), 0); } else this.body.position.set(0, 0, 0);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), local = (o: Vector3) => { const { x, z } = o; o.x = (x * cy - z * sy) * left; o.z = x * sy + z * cy; return o; }; // screen -> body
    // ── the sword: along the line he draws; else the player's own
    const s = v.sword; if (s && !s.trouble) this.ang += wrapDeg(s.angle - this.ang) * (1 - Math.exp(-dt * 26)); else this.ang += wrapDeg((left > 0 ? 58 : 122) + 7 * Math.sin(t * 1.3) - this.ang) * (1 - Math.exp(-dt * 7));
    const B = _d.set(p.dx * (run || h.act === 'air' ? h.dir : left), p.dy, p.dz), G = _g.set(p.rx, p.ry, p.rz), L = _l.set(p.lx, p.ly, p.lz); if (run) B.set(Math.cos(slope) * h.dir, Math.sin(slope) + 0.12, -0.3); { const q = this.ang * RAD, k = p.live * (s ? 1 : 0.6); _a.set(Math.cos(q), Math.sin(q), -0.28).normalize(); B.normalize().lerp(_a, k); const own = left > 0 ? this.ang : 180 - this.ang; G.lerp(_a.set(hold(own, 0), hold(own, 1), -0.3), k * 0.8); }
    const x = this.swing / 0.26; if (x < 1) { // one long stroke across the picture, in front of him, along the line
      const d = this.degrees * RAD, side = h.dir * Math.sign(Math.cos(d) || 1), go = 1 - (1 - Math.min(1, x / 0.6)) ** 3, w = 1 - ease((x - 0.55) / 0.45), e = lerp(-1, 1, go) * (Math.abs(Math.cos(d)) < 0.3 ? 1 : side); const ux = Math.cos(d) * e, uy = Math.sin(d) * (Math.abs(Math.cos(d)) < 0.3 ? lerp(-1, 1, go) : e); _a.set(ux, uy + 0.1, -0.75 + 0.5 * Math.abs(e)).normalize(); B.lerp(_a, w); G.lerp(_a.set(0.12 + 0.42 * ux * left, 0.45 + 0.42 * uy, -0.55 + 0.2 * Math.abs(e)), w); }
    local(B.normalize());
    // ── feet: the cycle of a run on the true slope, or hanging in the air
    const speed = run ? Math.hypot(h.vx, h.vy) : 0; this.stride += dt * (run ? Math.max(7, speed * 2.3) : 0); const along = _w.set(h.dir * Math.cos(slope), Math.sin(slope), 0); local(along);
    const bob = run ? 0.05 * Math.abs(Math.sin(this.stride)) : 0.012 * Math.sin(t * 2.4), turn = (x: number, y: number, z: number, o: Quaternion) => o.setFromEuler(E.set(x, y, z, 'YXZ'));
    n.hips.position.copy(rest.hips).add(_a.set(p.hx, p.hy + dip * 0.05 + bob, p.hz)); turn(p.hp, p.hw + (run ? 0.18 * Math.sin(this.stride) : 0), p.hr, _hq); n.hips.quaternion.copy(_hq); turn(p.cp + dip * 0.03, p.cw - (run ? 0.3 * Math.sin(this.stride) : 0), p.cr, n.chest.quaternion); _cq.copy(_hq).multiply(n.chest.quaternion); const chestAt = _c.copy(rest.chest).applyQuaternion(_hq).add(n.hips.position); n.chest.position.copy(rest.chest); turn(p.np, p.nw - this.yaw * 0.35 * left, p.nr, _q); n.head.quaternion.copy(_q.premultiply(_q2.copy(_cq).invert()));
    if (run) { L.z += 0.3 * Math.sin(this.stride); L.y += 0.1 * Math.cos(this.stride); } G.add(chestAt); L.add(chestAt);
    const arm = (k: 1 | -1, hand: Vector3, pole: Vector3, up: typeof n.hips, low: typeof n.hips) => { const S = _s.set(k * rest.shoulder.x, rest.shoulder.y, rest.shoulder.z).applyQuaternion(_cq).add(chestAt), d = _t.copy(hand).sub(S), l = d.length(), most = (LU + LF) * 1.12; if (l > most) hand.copy(S).addScaledVector(d, most / l); S.addScaledVector(d, Math.min(0.15, Math.max(0, l - 0.5) * 0.4) / Math.max(1e-3, l)); bones(S, hand, LU, LF, pole, up, low); };
    arm(1, G, _p.set(0.9, -0.5, 0.35), n.arm_R, n.fore_R); grab(n.hand_R, G, B, n.fore_R.position); arm(-1, L, _p.set(-0.9, -0.5, 0.35), n.arm_L, n.fore_L); n.hand_L.position.copy(L); n.hand_L.quaternion.copy(n.fore_L.quaternion);
    if (n.shield.scale.x) { _a.copy(n.fore_L.position).sub(L).normalize(); _p.set(1, 0.1, -0.55); _p.addScaledVector(_a, -_p.dot(_a)).normalize(); _s.crossVectors(_p, _a); n.shield.quaternion.setFromRotationMatrix(M.makeBasis(_p, _a, _s)); n.shield.position.copy(n.fore_L.position).lerp(L, 0.5).addScaledVector(_p, -0.11); }
    const ground = h.act === 'stand' || h.act === 'perch' || end, air = !run && !ground;
    for (let i = 0; i < 2; i++) {
      const k = i ? -1 : 1, foot = i ? n.foot_L : n.foot_R, ph = this.stride + (i ? Math.PI : 0); let w = i ? 0.18 : -0.6, toe = 0;
      if (run) { const c = Math.cos(ph), u = Math.max(0, -Math.sin(ph)); foot.position.set(k * 0.13, rest.ankle + 0.3 * u, 0).addScaledVector(along, 0.46 * c); w = 0; toe = slope * 0.8 - u * 0.9; }
      else if (air) { const front = i ? 1 : 0, q = h.act === 'jet' ? 0 : h.act === 'hang' ? 0.22 * Math.sin(t * 3.2 + i) : h.act === 'slip' ? 0.25 : 0.28 * leap + 0.06 * Math.sin(t * 5 + i * 2); foot.position.set(k * (h.act === 'slip' ? 0.28 : 0.17), rest.ankle + (front ? 0.12 + 0.42 * leap : 0.02) + (h.act === 'hang' || h.act === 'jet' ? -0.12 : 0) + dip * 0.02, front ? -0.16 - q : 0.14 + q); w = k * -0.15; toe = -0.55; }
      else foot.position.set(k * 0.26, rest.ankle, i ? -0.18 : 0.18);
      _q3.setFromEuler(E.set(toe, w, 0, 'YXZ')); foot.quaternion.copy(_q3); _a.set(k * rest.hip.x, rest.hip.y, rest.hip.z).applyQuaternion(_hq).add(n.hips.position); const most = (LT + LS) * 1.02; _t.copy(foot.position).sub(_a); if (_t.length() > most) foot.position.copy(_a).addScaledVector(_t.normalize(), most);
      bones(_a, foot.position, LT, LS, _p.set(-Math.sin(w) + k * 0.2, 0.25, -Math.cos(w)), i ? n.thigh_L : n.thigh_R, i ? n.shin_L : n.shin_R); _q.setFromAxisAngle(_p.set(0, 1, 0), w); face(i ? n.shin_L : n.shin_R, _q); face(i ? n.thigh_L : n.thigh_R, _q);
    }
    sword.position.copy(G).addScaledVector(B, GRIP); _a.set(0, 0.35, 1); if (Math.abs(B.z) > 0.8) _a.set(0.2, 1, 0.3); _p.crossVectors(B, _a).normalize(); _a.crossVectors(_p, B); sword.quaternion.setFromRotationMatrix(M.makeBasis(_p, B, _a)); this.body.scale.x = left;
    const cut = x < 1 ? Math.sin(Math.PI * Math.min(1, x / 0.8)) : 0; blade.update(t, 0.35 + 0.65 * h.flow, this.worn || h.flow > 0.95, Math.max(this.hot * 0.7, cut * 0.6), cut * 0.1, false); this.blaze = 0.7 + 0.4 * h.flow + 0.8 * cut + 0.5 * this.hot;
    this.shieldAge = end && this.worn ? 0 : -1; shield.update(t, this.shieldAge, 0, 0, dt, false);
    // ── the cape is woven as if he stood upright, then the wind of his way lifts it: it hangs when he rises, flies over him when he sinks, trails when he runs
    this.root.updateMatrixWorld(true); if (Math.hypot(R.position.x - this.x, R.position.y - this.y) > 3) cape.reset(); this.x = R.position.x; this.y = R.position.y; _f.position.copy(R.position); _f.rotation.set(0, this.yaw, 0); pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.updateMatrixWorld(true); cape.update(n.chest, n.hips, n.head, n.fore_L, n.hand_L, n.shin_L, n.foot_L, _f, left, run ? 1 : 0.5, t, dt);
    this.wind = D(this.wind, run ? 0.42 + 0.25 * h.flow : h.act === 'slip' || h.act === 'hit' ? 1.5 : h.act === 'tossed' ? 0.1 : h.act === 'jet' ? -0.12 : h.act === 'air' ? lerp(0.75, 0.25, leap) : 0.12, 7); { const w = this.wind + 0.06 * Math.sin(t * 5.3) + 0.05 * Math.sin(t * 8.1); _c.set(0, 0.28, 0.12).applyMatrix4(n.chest.matrixWorld).sub(R.position); _q2.setFromAxisAngle(_p.set(cy, 0, -sy), -w); pivot.quaternion.copy(_q2); pivot.position.copy(_c).sub(_a.copy(_c).applyQuaternion(_q2)); }
    this.root.updateMatrixWorld(true); this.feet.copy(R.position); this.chest.set(0, 0.18, 0).applyMatrix4(n.chest.matrixWorld); this.hilt.setFromMatrixPosition(sword.matrixWorld); this.tip.set(0, blade.length, 0).applyMatrix4(sword.matrixWorld); a.hero.feet.copy(this.feet); a.hero.chest.copy(this.chest); a.hero.hilt.copy(this.hilt); a.hero.tip.copy(this.tip);
    const paint = this.parts.paint, zap = h.hurt > 0.7 ? (h.hurt - 0.7) / 0.3 : 0, blink = h.safe > 0 && h.act !== 'tossed' ? 0.14 + 0.14 * Math.sin(t * 26) : 0; paint.emissive.copy(zap > 0.05 ? GOLD : BLUE); paint.emissiveIntensity = zap > 0.05 ? zap * 0.8 : blink; this.fresh = false;
  }
}
const _f = new Group(), _w = new Vector3(), _a = new Vector3(), _g = new Vector3(), _l = new Vector3(), _d = new Vector3(), _c = new Vector3(), _p = new Vector3(), _s = new Vector3(), _t = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), _hq = new Quaternion(), _cq = new Quaternion(), E = new Euler(), M = new Matrix4();
export const makeClimber = async () => new Climber(await loadModel('act/hero'));
