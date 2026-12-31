/**
 * He who stands on the back of the young dragon: the little robot knight of all levels (model act/hero.glb; bones, blade, shield: src/garzi/art/hero-parts.ts; the streaming cape: src/drum-nou/art/hero-cape.ts), with a motion of his own: he rides like on a board.
 *   feet stay where the dragon carries them, knees take up every beat, he leans into the curve, and the cape flies
 *   sword   always exactly the line of the light: through the shoulder of the rules (FLY.hand above his place) in the direction of `beam.degrees`, in a plane parallel to the screen; the hand slides on that line, the body follows it. Raised: both hands above the head
 * After src/zbor/art/hero.ts. Computed in a place of its own (he looks along -z of the figure, his right is right on the screen), then carried onto the back (`deck` of mount.ts).
 */
import { Euler, Group, Matrix4, Quaternion, Vector3, type BufferGeometry, type Mesh, BufferAttribute, Color, DoubleSide, type MeshStandardMaterial } from 'three';
import { clamp01, damp, ease, lerp, loadModel, material, springy, srgb } from '../../comun/load.ts';
import { makeRoadCape } from '../../drum-nou/art/hero-cape.ts';
import { face, fuse, grab, makeBlade, makeBones, makeShield } from '../../garzi/art/hero-parts.ts';
import type { EclipseEvent, EclipseView } from '../types.ts';
import { FLY } from '../tuning.ts';
import type { Air } from '../view/part.ts';
import { at, HERO_Z, NEAR } from './plate.ts';
import { sunNow } from './sky.ts';

const RAD = Math.PI / 180, GRIP = 0.19, /** the blade is short here: the light goes on from it */ SHORT = 0.62;
const REWARDS: Record<string, string[]> = { crabShield: ['shield'], beetleHorns: ['horns'], scorpionTail: ['tail', 'tailtip'], dragonWing: ['wing_L', 'wing_R'] };
const BLUE = srgb('#6FE6FF'), GOLD = srgb('#FFC02C');
/** The seam of low sun round armour and cape (as src/pod/art/hero.ts, which keeps it to itself). */
function sunlit(root: { traverse(f: (o: Mesh) => void): void }, rim: { value: Color }) {
  const done = new Map<MeshStandardMaterial, MeshStandardMaterial>(), /* the sun stands before him, away from the eye: here that is -z (in the flight +z) */ to = { value: new Vector3(0.25, 0.45, -0.86).normalize() }; root.traverse((o) => {
    const m = o.material as MeshStandardMaterial | undefined; if (!o.isMesh || !m?.isMeshStandardMaterial) return; let own = done.get(m);
    if (!own) { own = ['paint', 'joint', 'metal', 'gloss'].includes(m.name) && material(m.name as 'paint') === m ? m.clone() : m; const mine = own, before = m.onBeforeCompile, key = m.customProgramCacheKey();
      mine.onBeforeCompile = (s, r) => { before.call(mine, s, r); s.uniforms.rim = rim; s.uniforms.sunTo = to; s.vertexShader = 'attribute float hem; varying float vHem;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem;'); s.fragmentShader = 'uniform vec3 rim, sunTo; varying float vHem;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 E = normalize(vViewPosition), T = normalize((viewMatrix * vec4(sunTo, 0.)).xyz); float e = 1. - saturate(dot(normal, E)), to = dot(normal, T), k = max(.9 * smoothstep(.32, .66, e) * smoothstep(-.40, .15, to), 0.); outgoingLight = mix(outgoingLight, rim * 1.25, k) + rim * vec3(1., .62, .45) * .24 * vHem + rim * .16 * smoothstep(-.35, .5, to); }\n#include <opaque_fragment>`); };
      mine.customProgramCacheKey = () => `${key}|zbor-sunlit`; mine.needsUpdate = true; done.set(m, mine); }
    if (own.side === DoubleSide) hem(o.geometry); o.material = own;
  });
}
function hem(g: BufferGeometry) { const ix = g.index, n = g.attributes.position.count; if (!ix) return; const cols = ix.getX(1) - ix.getX(0), sheet = n / 2, on = new Float32Array(n); for (let i = 0; i < n; i++) { const c = (i % sheet) % cols / (cols - 1), w = clamp01((c - 0.35) / 0.65); on[i] = w * w * (i < sheet ? 0.3 : 1); } g.setAttribute('hem', new BufferAttribute(on, 1)); }

/** Numbers of a pose: hips (offset, pitch < 0 forward, yaw > 0 to the left, roll), chest on them, head as the world sees it, right hand and left hand from the foot of the chest, direction of the blade. */
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'nr', 'rx', 'ry', 'rz', 'dx', 'dy', 'dz', 'lx', 'ly', 'lz', 'two', 'live', 'px', 'py', 'pz'] as const; type Key = typeof KEYS[number]; type Pose = Record<Key, number>;
const def = (b: Pose | null, c: Partial<Pose>): Pose => ({ ...(b ?? Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose), ...c });
const RIDE = def(null, { hy: -0.13, hp: -0.12, hw: -0.42, cp: -0.06, cw: 0.26, np: 0.05, rx: 0.5, ry: 0.42, rz: -0.2, dx: 0.6, dy: 0.8, dz: -0.2, lx: -0.55, ly: 0.12, lz: -0.05, live: 1, px: 0.9, py: -0.5, pz: 0.35 });
const SHIELD = def(RIDE, { hy: -0.2, hp: -0.02, hw: -0.1, cw: 0.05, rx: 0.42, ry: 0.4, rz: 0.1, dx: 0.7, dy: 0.62, dz: 0.3, lx: -0.12, ly: 0.36, lz: -0.52, live: 0 });
const RAISE = def(RIDE, { hy: -0.02, hp: 0.06, hw: -0.05, cp: 0.12, cw: 0, np: 0.3, rx: 0.12, ry: 1.0, rz: -0.12, dx: 0.02, dy: 1, dz: -0.04, two: 1, live: 0 });
const HURT = def(RIDE, { hy: -0.22, hx: 0.05, hp: 0.32, hr: 0.2, cp: 0.25, cr: 0.25, np: 0.3, nr: 0.3, rx: 0.62, ry: 0.65, rz: 0.1, dx: 0.7, dy: 0.7, dz: 0.4, lx: -0.62, ly: 0.75, lz: -0.05, live: 0 });
const JOY = def(RIDE, { hy: 0, hp: 0.04, cp: 0.1, np: 0.2, lx: -0.45, ly: 0.98, lz: -0.08, live: 0.8 });

/** The light round his edges: cool under the black sun, warm by day. */
const NIGHT = srgb('#7C78DC'), EVENING = srgb('#FFB878');
export class Rider {
  readonly root = new Group(); readonly feet = new Vector3(); readonly chest = new Vector3(); readonly hilt = new Vector3(); readonly tip = new Vector3(); /** heat of the blade, for the light on everything near it */ blaze = 0;
  private readonly rim = { value: new Color('#FFB878') }; private readonly now: Pose = { ...RIDE }; private bank = 0; private climb = 0; private hot = 0; private grow = 0; private joy = 0; private free = 0; private shieldAge = -1; private hitK = 0; private left = 1; private fresh = true; private readonly dip = springy(0, 140, 9); private readonly sway = springy(0, 90, 8); private readonly back = new Matrix4(); private worn = false;
  private readonly body = new Group(); private readonly figure = new Group(); private readonly parts;
  constructor(m: Awaited<ReturnType<typeof loadModel>>) {
    this.root.name = 'hero'; this.root.matrixAutoUpdate = false; this.figure.rotation.y = Math.PI; this.root.add(this.figure); this.figure.add(this.body);
    const f = fuse(m, this.body), blade = makeBlade(), sword = new Group(), cape = makeRoadCape(), shield = makeShield(), pivot = new Group(); this.body.add(sword); sword.add(f.bone.hilt, blade.root); f.bone.hilt.position.set(0, 0, 0); this.figure.add(pivot, shield.mesh); pivot.add(cape.mesh);
    const hips = m.rest('hips'), chest = m.rest('chest'), top = hips.clone().add(chest), ankle = m.rest('foot_R').y;
    this.parts = { ...f, n: f.bone, blade, sword, cape, shield, pivot, rest: { hips, chest, shoulder: m.rest('arm_R').clone().sub(top), hip: m.rest('thigh_R').clone().sub(hips), ankle }, LU: m.rest('arm_R').y - m.rest('fore_R').y, LF: m.rest('fore_R').y - m.rest('hand_R').y, LT: m.rest('thigh_R').y - m.rest('shin_R').y, LS: m.rest('shin_R').y - ankle, bones: makeBones() };
    sunlit(this.root as never, this.rim); this.wear([]);
  }
  wear(ids: string[]) { const hidden = new Set<string>(); for (const [k, list] of Object.entries(REWARDS)) if (!ids.includes(k)) for (const n of list) hidden.add(n); for (const n of ['glad_R', 'glad_L', 'eye_R', 'eye_L']) hidden.delete(n); hidden.add('glad_R'); hidden.add('glad_L'); this.parts.only(hidden); this.worn = ids.includes('spark'); }
  hand(h: 'left' | 'right') { this.left = h === 'left' ? -1 : 1; this.parts.cape.reset(); }
  reset() { this.fresh = true; this.hot = this.grow = this.joy = this.hitK = 0; this.shieldAge = -1; this.parts.cape.reset(); }
  /** The angle of the light on the plate: that of the rules, and where they bend it a little (into a dish, into the dark fire) the line that really goes there, so that blade and light are always one line. */
  private bend = 0; private line(v: EclipseView, dt: number) {
    const b = v.beam, p = b.path[1]; let to = 0; if (b.on && p && (b.hits === 'breath' || b.path.length > 2 || b.hits === 'mirror')) { const dx = p.x - v.hero.x, dy = p.y - v.hero.y - FLY.hand; if (Math.hypot(dx, dy) > 1.5) { const d = Math.atan2(dy, dx) / RAD - b.degrees; to = d - 360 * Math.round(d / 360); if (Math.abs(to) > 40) to = 0; } }
    this.bend = damp(this.bend, to, 45, dt); if (Math.abs(this.bend) < 0.01) this.bend = 0; return b.degrees + this.bend;
  }
  onEvent(e: EclipseEvent) { if (e.type === 'flap') this.dip.kick(-2.6); else if (e.type === 'hurt') { this.dip.kick(-3); this.sway.kick(4); } else if (e.type === 'push' || e.type === 'turn') { this.hot = 1; this.sway.kick(2.4); } else if (e.type === 'blocked') this.hitK = 1; else if (e.type === 'clashWon' || e.type === 'eyes' || e.type === 'lit') { this.hot = Math.max(this.hot, 0.6); if (e.type !== 'lit') this.joy = 1; } }
  /** deck: the back he stands on, in the picture. */
  update(v: EclipseView, a: Air, dt: number, deck: Matrix4) {
    const f = v.hero, { n, blade, sword, cape, shield, pivot, rest, LU, LF, LT, LS, bones } = this.parts, t = a.t, quick = this.fresh, D = (x: number, to: number, r: number) => quick ? to : damp(x, to, r, dt), left = this.left, p = this.now;
    this.bank = D(this.bank, f.bank, 8); this.climb = D(this.climb, Math.max(-1, Math.min(1, f.vy / 8)), 8); this.hot = Math.max(0, this.hot - dt * 5); this.hitK = Math.max(0, this.hitK - dt * 4); this.joy = Math.max(0, this.joy - dt * 1.1); const dip = this.dip.to(-0.05 * this.climb, Math.max(dt, 1e-4)), sway = this.sway.to(0, Math.max(dt, 1e-4));
    // ── which pose; what was before runs out softly
    { const l = a.lights.u; this.rim.value.copy(NIGHT).lerp(EVENING, l.uDay.value).multiplyScalar(1 - 0.75 * l.uGloom.value); }
    const raise = f.raise || v.scene?.what === 'sunrise' || v.state === 'won', sunward = Math.atan2(sunNow.y - f.y - FLY.hand, sunNow.x - f.x), to = raise ? RAISE : f.shield ? SHIELD : f.hurt > 0.8 ? HURT : null, rate = raise ? 13 : f.shield ? 26 : 12, dive = f.dive * 0.4; for (const k of KEYS) p[k] = D(p[k], to ? to[k] : lerp(RIDE[k], JOY[k], ease(this.joy) * 0.8), rate);
    // ── the line of the light, carried into his own place: he stands upright, but leans with the back that carries him
    const W0 = this.root.matrix; W0.copy(deck); W0.decompose(_c, _q, _s); E.setFromQuaternion(_q, 'YXZ'); _q.setFromEuler(E.set(E.x * 0.25, E.y, E.z * 0.7, 'YXZ')); W0.compose(_c, _q, ONE); _c0.copy(_c); _q0.copy(_q); this.back.copy(W0).multiply(M.makeRotationY(Math.PI)); if (left < 0) this.back.multiply(M.makeScale(-1, 1, 1)); this.back.invert();
    const A1 = _a, G = _g, L = _l, B = _d, deg = this.line(v, dt) * RAD, ux = Math.cos(deg), uy = Math.sin(deg), over = Math.max(0, uy); if (raise) B.set(Math.cos(sunward), Math.sin(sunward), 0).transformDirection(this.back); else B.set(p.dx, p.dy, p.dz).normalize(); G.set(p.rx, p.ry, p.rz); L.set(p.lx, p.ly, p.lz); this.free = D(this.free, raise || f.shield ? 1 : 0, raise ? 13 : 24); if (this.free < 0.001) this.free = 0;
    const reach = (0.5 + 0.2 * over ** 2 + 0.08 * Math.max(0, -uy)) * NEAR; at(_p, f.x + ux * reach, f.y + FLY.hand + uy * reach, HERO_Z - 0.34 + 0.1 * Math.abs(ux)); _p.applyMatrix4(this.back); _t.set(ux, uy, 0).transformDirection(this.back);
    // the body turns after the light and makes room for the blade
    const go = (1 - this.free) * (1 - (to === HURT ? 0.5 : 0)), bx = ux * left; p.hw += (-0.42 * (0.3 + 0.7 * Math.max(0, bx)) + 0.25 * Math.max(0, -bx) - p.hw) * go * 0.5; const twist = -0.35 * bx * go, lean = 0, aside = -0.16 * over ** 3 * go, tip = -0.12 * bx * go;
    // ── hips, chest, head
    const b = this.bank * left, turn = (x: number, y: number, z: number, o: Quaternion) => o.setFromEuler(E.set(x, y, z, 'YXZ')); n.hips.position.copy(rest.hips).add(A1.set(p.hx + b * 0.1 + aside, p.hy + dip * 0.9 + 0.012 * Math.sin(t * 2.4), p.hz)); turn(p.hp - lean, p.hw + twist * 0.5, p.hr - b * 0.2 + sway * 0.14, _hq); n.hips.quaternion.copy(_hq);
    turn(p.cp + dip * 0.6 - 0.14 * over * go, p.cw + twist, p.cr + tip * 0.6 - b * 0.22 + sway * 0.12, n.chest.quaternion); _cq.copy(_hq).multiply(n.chest.quaternion); const chestAt = _c.copy(rest.chest).applyQuaternion(_hq).add(n.hips.position); n.chest.position.copy(rest.chest); turn(p.np - 0.03 + 0.16 * uy * go, p.nw - b * 0.3 + twist * 0.3, p.nr - b * 0.12 + 0.22 * over ** 3 * go, _q); n.head.quaternion.copy(_q.premultiply(_q2.copy(_cq).invert()));
    G.add(chestAt); L.add(chestAt); G.lerp(_p, 1 - this.free); B.lerp(_t, 1 - this.free).normalize(); if (this.free === 0) { G.copy(_p); B.copy(_t); } this.grow = D(this.grow, raise ? 1 : 0, 10); if (p.two > 0) L.lerp(A1.copy(G).addScaledVector(B, -0.135), p.two);
    // ── arms
    const arm = (k: 1 | -1, hand: Vector3, pole: Vector3, up: typeof n.hips, low: typeof n.hips) => { const S = _s.set(k * rest.shoulder.x, rest.shoulder.y, rest.shoulder.z).applyQuaternion(_cq).add(chestAt), d = _t.copy(hand).sub(S), l = d.length(), most = (LU + LF) * 1.12; if (l > most) { if (k < 0) hand.copy(S).addScaledVector(d, most / l); else S.copy(hand).addScaledVector(d, -most / l); } S.addScaledVector(d, Math.min(0.15, Math.max(0, l - 0.5) * 0.4) / Math.max(1e-3, l)); bones(S, hand, LU, LF, pole, up, low); };
    arm(1, G, _p.set(p.px, p.py, p.pz), n.arm_R, n.fore_R); grab(n.hand_R, G, B, n.fore_R.position); arm(-1, L, _p.set(-0.9, -0.5, 0.35), n.arm_L, n.fore_L); n.hand_L.position.copy(L); n.hand_L.quaternion.copy(n.fore_L.quaternion); if (p.two > 0.01) { _q.copy(n.hand_L.quaternion); grab(n.hand_L, L, B, n.fore_L.position); n.hand_L.quaternion.slerpQuaternions(_q, _q2.copy(n.hand_L.quaternion), p.two); }
    if (n.shield.scale.x) { A1.copy(n.fore_L.position).sub(L).normalize(); _p.set(1, 0.1, -0.55); _p.addScaledVector(A1, -_p.dot(A1)).normalize(); _s.crossVectors(_p, A1); n.shield.quaternion.setFromRotationMatrix(M.makeBasis(_p, A1, _s)); n.shield.position.copy(n.fore_L.position).lerp(L, 0.5).addScaledVector(_p, -0.11); }
    // ── legs: broad, across the back, the left one in front
    for (let i = 0; i < 2; i++) { const k = i ? -1 : 1, foot = i ? n.foot_L : n.foot_R, w = i ? 0.2 : -0.75, up = f.hurt > 0.6 && i ? 0.18 * Math.sin((1 - f.hurt) * 8) : 0; foot.position.set(k * 0.25, rest.ankle + Math.max(0, up), i ? -0.24 : 0.2); turn(0, w, 0, foot.quaternion); A1.set(k * rest.hip.x, rest.hip.y, rest.hip.z).applyQuaternion(_hq).add(n.hips.position); bones(A1, foot.position, LT, LS, _p.set(-Math.sin(w) + k * 0.35, 0.25, -Math.cos(w)), i ? n.thigh_L : n.thigh_R, i ? n.shin_L : n.shin_R); _q.setFromAxisAngle(_p.set(0, 1, 0), w); face(i ? n.shin_L : n.shin_R, _q); face(i ? n.thigh_L : n.thigh_R, _q); }
    sword.position.copy(G).addScaledVector(B, GRIP); A1.set(0, 0.35, 1); if (Math.abs(B.z) > 0.8) A1.set(0.2, 1, 0.3); _p.crossVectors(B, A1).normalize(); A1.crossVectors(_p, B); sword.quaternion.setFromRotationMatrix(M.makeBasis(_p, B, A1)); this.body.scale.x = left;
    sword.scale.set(1, SHORT, 1); blade.update(t, this.grow, this.worn, this.hot, 0, false); this.blaze = v.beam.on || raise ? 0.7 + 0.5 * this.grow + 0.5 * this.hot : 0.3;
    this.shieldAge = f.shield ? this.shieldAge < 0 ? 0 : this.shieldAge + dt : -1; shield.mesh.position.set(0, 1.02, -0.86 + 0.25 * this.hitK); shield.update(t, this.shieldAge, this.hitK, 0, dt, false);
    // ── the cape is woven in his own place, then laid into the wind: up from the shoulders, more the faster he is
    this.root.matrix.identity(); this.root.matrixWorldNeedsUpdate = true; pivot.rotation.set(0, 0, 0); pivot.position.set(0, 0, 0); this.root.updateMatrixWorld(true); cape.update(n.chest, n.hips, n.head, n.fore_L, n.hand_L, n.shin_L, n.foot_L, this.figure, left, 1, t, dt);
    { const wind = (0.34 + 0.35 * dive) + 0.05 * Math.sin(t * 5.3), y = chestAt.y + 0.28, z = chestAt.z + 0.2; Q3.setFromEuler(E.set(-wind, 0.25 * left * (1 - dive), -0.12 * b)); pivot.quaternion.copy(Q3); pivot.position.set(0, y, z).sub(A1.set(0, y, z).applyQuaternion(Q3)); }
    W0.compose(_c0, _q0, ONE); this.root.matrixWorldNeedsUpdate = true; this.root.updateMatrixWorld(true);
    const W = this.root.matrixWorld; this.feet.setFromMatrixPosition(W); this.chest.set(0, 0.18, 0).applyMatrix4(n.chest.matrixWorld); this.hilt.setFromMatrixPosition(sword.matrixWorld); this.tip.set(0, blade.length, 0).applyMatrix4(sword.matrixWorld); a.hero.feet.copy(this.feet); a.hero.chest.copy(this.chest); a.hero.hilt.copy(this.hilt); a.hero.tip.copy(this.tip);
    const paint = this.parts.paint, zap = f.hurt > 0.7 ? (f.hurt - 0.7) / 0.3 : 0, blink = f.hurt > 0 && f.hurt < 0.8 ? 0.14 + 0.14 * Math.sin(t * 26) : 0; paint.emissive.copy(zap > 0.05 ? GOLD : BLUE); paint.emissiveIntensity = zap > 0.05 ? zap * 0.8 : Math.max(blink, 0.14 * this.grow); this.fresh = false;
  }
}
const _a = new Vector3(), _g = new Vector3(), _l = new Vector3(), _d = new Vector3(), _c = new Vector3(), _p = new Vector3(), _s = new Vector3(), _t = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), Q3 = new Quaternion(), _hq = new Quaternion(), _cq = new Quaternion(), E = new Euler(), M = new Matrix4(), _c0 = new Vector3(), _q0 = new Quaternion(), ONE = new Vector3(1, 1, 1);
export const makeRider = async () => new Rider(await loadModel('act/hero'));
