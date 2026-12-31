/**
 * He who stands on the back of the young dragon: the little robot knight of all levels (model act/hero.glb; bones, blade, shield: src/garzi/art/hero-parts.ts; the streaming cape: src/drum-nou/art/hero-cape.ts), with a motion of his own: he rides like on a board.
 *   feet stay where the dragon carries them, knees take up every beat, he leans into the curve, crouches in a dive with one hand on the scales, and the cape flies
 *   sword   by itself the player's own angle; a slash is one round swing in the plane of the cut, through the front; raised: both hands above the head; the ray: held out before him
 * Computed in a place of its own (he looks along -z of the figure, his right is right on the screen), then carried onto the back (`deck` of mount.ts).
 */
import { Euler, Group, Matrix4, Quaternion, Vector3, type BufferGeometry, type Mesh, BufferAttribute, Color, DoubleSide, type MeshStandardMaterial } from 'three';
import { clamp01, damp, ease, lerp, loadModel, material, springy, srgb } from '../../comun/load.ts';
import { makeRoadCape } from '../../drum-nou/art/hero-cape.ts';
import { face, fuse, grab, makeBlade, makeBones, makeShield } from '../../garzi/art/hero-parts.ts';
import type { FlightEvent, FlightView } from '../types.ts';
import type { Air, Part } from '../view/part.ts';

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
      mine.customProgramCacheKey = () => `${key}|zbor-sunlit`; mine.needsUpdate = true; done.set(m, mine); }
    if (own.side === DoubleSide) hem(o.geometry); o.material = own;
  });
}
function hem(g: BufferGeometry) { const ix = g.index, n = g.attributes.position.count; if (!ix) return; const cols = ix.getX(1) - ix.getX(0), sheet = n / 2, on = new Float32Array(n); for (let i = 0; i < n; i++) { const c = (i % sheet) % cols / (cols - 1), w = clamp01((c - 0.35) / 0.65); on[i] = w * w * (i < sheet ? 0.3 : 1); } g.setAttribute('hem', new BufferAttribute(on, 1)); }

/** Numbers of a pose: hips (offset, pitch < 0 forward, yaw > 0 to the left, roll), chest on them, head as the world sees it, right hand and left hand from the foot of the chest, direction of the blade. */
const KEYS = ['hx', 'hy', 'hz', 'hp', 'hw', 'hr', 'cp', 'cw', 'cr', 'np', 'nw', 'nr', 'rx', 'ry', 'rz', 'dx', 'dy', 'dz', 'lx', 'ly', 'lz', 'two', 'live', 'px', 'py', 'pz'] as const; type Key = typeof KEYS[number]; type Pose = Record<Key, number>;
const def = (b: Pose | null, c: Partial<Pose>): Pose => ({ ...(b ?? Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose), ...c });
const RIDE = def(null, { hy: -0.13, hp: -0.12, hw: -0.42, cp: -0.06, cw: 0.26, np: 0.05, rx: 0.5, ry: 0.42, rz: -0.2, dx: 0.6, dy: 0.8, dz: -0.2, lx: -0.55, ly: 0.12, lz: -0.05, live: 1, px: 0.9, py: -0.5, pz: 0.35 });
const DIVE = def(RIDE, { hy: -0.33, hz: 0.08, hp: -0.62, cp: -0.28, cw: 0.3, np: 0.62, rx: 0.56, ry: 0.3, rz: 0.12, dx: 0.62, dy: 0.5, dz: 0.45, lx: -0.2, ly: -0.42, lz: -0.42, live: 0.25 });
const SHIELD = def(RIDE, { hy: -0.2, hp: -0.02, hw: -0.1, cw: 0.05, rx: 0.42, ry: 0.4, rz: 0.1, dx: 0.7, dy: 0.62, dz: 0.3, lx: -0.12, ly: 0.36, lz: -0.52, live: 0 });
const RAISE = def(RIDE, { hy: -0.02, hp: 0.06, hw: -0.05, cp: 0.12, cw: 0, np: 0.3, rx: 0.12, ry: 1.0, rz: -0.12, dx: 0.02, dy: 1, dz: -0.04, two: 1, live: 0 });
const RAY = def(RIDE, { hy: -0.2, hz: 0.1, hp: -0.1, hw: -0.1, cp: -0.05, cw: 0, np: 0.05, rx: 0.1, ry: 0.4, rz: -0.5, dx: 0.02, dy: 0.1, dz: -1, two: 1, live: 0 });
const HURT = def(RIDE, { hy: -0.22, hx: 0.05, hp: 0.32, hr: 0.2, cp: 0.25, cr: 0.25, np: 0.3, nr: 0.3, rx: 0.62, ry: 0.65, rz: 0.1, dx: 0.7, dy: 0.7, dz: 0.4, lx: -0.62, ly: 0.75, lz: -0.05, live: 0 });
const JOY = def(RIDE, { hy: 0, hp: 0.04, cp: 0.1, np: 0.2, lx: -0.45, ly: 0.98, lz: -0.08, live: 0.8 });

export class Rider implements Part {
  readonly root = new Group(); readonly feet = new Vector3(); readonly chest = new Vector3(); readonly hilt = new Vector3(); readonly tip = new Vector3(); /** heat of the blade, for the light on everything near it */ blaze = 0;
  private readonly rim = { value: new Color('#FFB878') }; private readonly now: Pose = { ...RIDE }; private ang = 55; private bank = 0; private climb = 0; private hot = 0; private grow = 0; private joy = 0; private shieldAge = -1; private hitK = 0; private left = 1; private fresh = true; private far = 0; private readonly dip = springy(0, 140, 9); private readonly sway = springy(0, 90, 8); private swing = 9; private degrees = 0; private worn = false;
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
  reset() { this.fresh = true; this.swing = 9; this.hot = this.grow = this.joy = this.hitK = 0; this.shieldAge = -1; this.parts.cape.reset(); }
  onEvent(e: FlightEvent) {
    if (e.type === 'flap') this.dip.kick(-2.6); else if (e.type === 'slash') { this.swing = 0; this.degrees = e.degrees; } else if (e.type === 'hurt' || e.type === 'bump') { this.dip.kick(-3); this.sway.kick(4); } else if (e.type === 'cage' || e.type === 'return' || e.type === 'chain' || e.type === 'struck') this.hot = 1;
    else if (e.type === 'join' || e.type === 'pass') this.joy = 1; if (e.type === 'return') this.hitK = 1;
  }
  /** deck: the back he stands on, in the picture. */
  update(v: FlightView, a: Air, dt: number, deck?: Matrix4) {
    const f = v.flyer, { n, blade, sword, cape, shield, pivot, rest, LU, LF, LT, LS, bones } = this.parts, t = a.t, quick = this.fresh, D = (x: number, to: number, r: number) => quick ? to : damp(x, to, r, dt), left = this.left, p = this.now;
    this.bank = D(this.bank, f.bank, 8); this.climb = D(this.climb, Math.max(-1, Math.min(1, f.vy / 8)), 8); this.hot = Math.max(0, this.hot - dt * 5); this.hitK = Math.max(0, this.hitK - dt * 4); this.joy = Math.max(0, this.joy - dt * 1.1); this.swing += dt; const dip = this.dip.to(-0.05 * this.climb, Math.max(dt, 1e-4)), sway = this.sway.to(0, Math.max(dt, 1e-4));
    // ── which pose; what was before runs out softly
    const caught = v.sun.state === 'caught' && v.scene > 0, raise = f.raise || caught, ray = f.ray > 0 && !caught, x = this.swing / 0.3, slashing = x < 1, dive = v.chapter === 2 ? Math.max(0.35, f.dive, f.rush ?? 0) : f.dive;
    const to = ray ? RAY : raise ? RAISE : f.shield ? SHIELD : f.hurt > 0.55 ? HURT : null, rate = ray || raise ? 13 : f.shield ? 26 : 12; for (const k of KEYS) { const at = to ? to[k] : lerp(lerp(RIDE[k], JOY[k], ease(this.joy) * 0.8), DIVE[k], ease(dive)); p[k] = D(p[k], at, rate); }
    // ── the player's own sword
    const s = v.sword; if (s && !s.trouble) { const b = left > 0 ? s.angle : 180 - s.angle; this.ang += wrapDeg(b - this.ang) * (1 - Math.exp(-dt * 26)); this.far = D(this.far, 1, 8); } else { this.ang += wrapDeg(58 + 8 * Math.sin(t * 1.3) - this.ang) * (1 - Math.exp(-dt * 7)); }
    const A1 = _a, G = _g, L = _l, B = _d; B.set(p.dx, p.dy, p.dz); G.set(p.rx, p.ry, p.rz); L.set(p.lx, p.ly, p.lz); { const q = this.ang * RAD, k = p.live; A1.set(Math.cos(q), Math.sin(q), -0.28).normalize(); B.lerp(A1, k); G.lerp(A1.set(hold(this.ang, 0), hold(this.ang, 1), -0.3), k); }
    let twist = 0, lean = 0; if (slashing) { // one round swing: back over the shoulder, through the front, out on the other side
      const deg = (left > 0 ? this.degrees : 180 - this.degrees) * RAD, ux = Math.cos(deg), uy = Math.sin(deg), go = x < 0.62 ? 1 - (1 - x / 0.62) ** 2.6 : 1, ang = lerp(-118, 112, go) * RAD, co = Math.cos(ang), si = Math.sin(ang), w = 1 - ease((x - 0.66) / 0.34); A1.set(si * ux, si * uy + 0.06, -co).normalize(); B.lerp(A1, w); G.lerp(A1.set(0.12 + 0.44 * si * ux, 0.42 + 0.34 * si * uy, -0.24 - 0.34 * Math.max(-0.4, co)), w); twist = -ux * si * 0.55 * w; lean = 0.14 * w * co; L.lerp(A1.set(-0.42 - 0.2 * ux * si, 0.3 - 0.3 * uy * si, 0.08), w); }
    B.normalize(); this.grow = D(this.grow, raise || ray ? 1 : 0, 10);
    // ── hips, chest, head
    const b = this.bank * left, turn = (x: number, y: number, z: number, o: Quaternion) => o.setFromEuler(E.set(x, y, z, 'YXZ')); n.hips.position.copy(rest.hips).add(A1.set(p.hx + b * 0.1, p.hy + dip * 0.9 + 0.012 * Math.sin(t * 2.4), p.hz)); turn(p.hp - lean, p.hw + twist * 0.5, p.hr - b * 0.2 + sway * 0.14, _hq); n.hips.quaternion.copy(_hq);
    turn(p.cp + dip * 0.6, p.cw + twist, p.cr - b * 0.22 + sway * 0.12, n.chest.quaternion); _cq.copy(_hq).multiply(n.chest.quaternion); const chestAt = _c.copy(rest.chest).applyQuaternion(_hq).add(n.hips.position); n.chest.position.copy(rest.chest); turn(p.np - 0.03, p.nw - b * 0.3 + twist * 0.3, p.nr - b * 0.12, _q); n.head.quaternion.copy(_q.premultiply(_q2.copy(_cq).invert()));
    G.add(chestAt); L.add(chestAt); if (p.two > 0) L.lerp(A1.copy(G).addScaledVector(B, -0.135), p.two); if (dive > 0.4 && !to) L.lerp(A1.set(-0.18, 0.12, -0.5), ease((dive - 0.4) / 0.4));
    // ── arms
    const arm = (k: 1 | -1, hand: Vector3, pole: Vector3, up: typeof n.hips, low: typeof n.hips) => { const S = _s.set(k * rest.shoulder.x, rest.shoulder.y, rest.shoulder.z).applyQuaternion(_cq).add(chestAt), d = _t.copy(hand).sub(S), l = d.length(), most = (LU + LF) * 1.12; if (l > most) hand.copy(S).addScaledVector(d, most / l); S.addScaledVector(d, Math.min(0.15, Math.max(0, l - 0.5) * 0.4) / Math.max(1e-3, l)); bones(S, hand, LU, LF, pole, up, low); };
    arm(1, G, _p.set(p.px, p.py, p.pz), n.arm_R, n.fore_R); grab(n.hand_R, G, B, n.fore_R.position); arm(-1, L, _p.set(-0.9, -0.5, 0.35), n.arm_L, n.fore_L); n.hand_L.position.copy(L); n.hand_L.quaternion.copy(n.fore_L.quaternion); if (p.two > 0.01) { _q.copy(n.hand_L.quaternion); grab(n.hand_L, L, B, n.fore_L.position); n.hand_L.quaternion.slerpQuaternions(_q, _q2.copy(n.hand_L.quaternion), p.two); }
    if (n.shield.scale.x) { A1.copy(n.fore_L.position).sub(L).normalize(); _p.set(1, 0.1, -0.55); _p.addScaledVector(A1, -_p.dot(A1)).normalize(); _s.crossVectors(_p, A1); n.shield.quaternion.setFromRotationMatrix(M.makeBasis(_p, A1, _s)); n.shield.position.copy(n.fore_L.position).lerp(L, 0.5).addScaledVector(_p, -0.11); }
    // ── legs: broad, across the back, the left one in front
    for (let i = 0; i < 2; i++) { const k = i ? -1 : 1, foot = i ? n.foot_L : n.foot_R, w = i ? 0.2 : -0.75, up = f.hurt > 0.6 && i ? 0.18 * Math.sin((1 - f.hurt) * 8) : 0; foot.position.set(k * 0.25, rest.ankle + Math.max(0, up), i ? -0.24 : 0.2); turn(0, w, 0, foot.quaternion); A1.set(k * rest.hip.x, rest.hip.y, rest.hip.z).applyQuaternion(_hq).add(n.hips.position); bones(A1, foot.position, LT, LS, _p.set(-Math.sin(w) + k * 0.35, 0.25, -Math.cos(w)), i ? n.thigh_L : n.thigh_R, i ? n.shin_L : n.shin_R); _q.setFromAxisAngle(_p.set(0, 1, 0), w); face(i ? n.shin_L : n.shin_R, _q); face(i ? n.thigh_L : n.thigh_R, _q); }
    sword.position.copy(G).addScaledVector(B, GRIP); A1.set(0, 0.35, 1); if (Math.abs(B.z) > 0.8) A1.set(0.2, 1, 0.3); _p.crossVectors(B, A1).normalize(); A1.crossVectors(_p, B); sword.quaternion.setFromRotationMatrix(M.makeBasis(_p, B, A1)); this.body.scale.x = left;
    const cut = slashing ? Math.sin(Math.PI * Math.min(1, x / 0.7)) : 0; blade.update(t, this.grow * (0.6 + 0.4 * v.light), this.worn || v.light > 0.98, Math.max(this.hot, cut * 0.5), cut * 0.12, false); this.blaze = 0.6 + 0.5 * this.grow + 0.6 * cut + 0.5 * this.hot;
    this.shieldAge = f.shield ? this.shieldAge < 0 ? 0 : this.shieldAge + dt : -1; shield.mesh.position.set(0, 1.02, -0.86 + 0.25 * this.hitK); shield.update(t, this.shieldAge, this.hitK, 0, dt, false);
    // ── the cape is woven in his own place, then laid into the wind: up from the shoulders, more the faster he is
    this.root.matrix.identity(); this.root.matrixWorldNeedsUpdate = true; pivot.rotation.set(0, 0, 0); pivot.position.set(0, 0, 0); this.root.updateMatrixWorld(true); cape.update(n.chest, n.hips, n.head, n.fore_L, n.hand_L, n.shin_L, n.foot_L, this.figure, left, 1, t, dt);
    { const wind = (v.chapter === 2 ? 0.95 : 0.42 + 0.35 * dive) + 0.05 * Math.sin(t * 5.3), y = chestAt.y + 0.28, z = chestAt.z + 0.2; Q3.setFromEuler(E.set(-wind, 0.25 * left * (1 - dive), -0.12 * b)); pivot.quaternion.copy(Q3); pivot.position.set(0, y, z).sub(A1.set(0, y, z).applyQuaternion(Q3)); }
    if (deck) { this.root.matrix.copy(deck); this.root.matrixWorldNeedsUpdate = true; } this.root.updateMatrixWorld(true);
    const W = this.root.matrixWorld; this.feet.setFromMatrixPosition(W); this.chest.set(0, 0.18, 0).applyMatrix4(n.chest.matrixWorld); this.hilt.setFromMatrixPosition(sword.matrixWorld); this.tip.set(0, blade.length, 0).applyMatrix4(sword.matrixWorld); a.hero.feet.copy(this.feet); a.hero.chest.copy(this.chest); a.hero.hilt.copy(this.hilt); a.hero.tip.copy(this.tip);
    const paint = this.parts.paint, zap = f.hurt > 0.7 ? (f.hurt - 0.7) / 0.3 : 0, blink = f.hurt > 0 && f.hurt < 0.8 ? 0.14 + 0.14 * Math.sin(t * 26) : 0; paint.emissive.copy(zap > 0.05 ? GOLD : BLUE); paint.emissiveIntensity = zap > 0.05 ? zap * 0.8 : Math.max(blink, 0.14 * this.grow); this.fresh = false;
  }
}
const _a = new Vector3(), _g = new Vector3(), _l = new Vector3(), _d = new Vector3(), _c = new Vector3(), _p = new Vector3(), _s = new Vector3(), _t = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), Q3 = new Quaternion(), _hq = new Quaternion(), _cq = new Quaternion(), E = new Euler(), M = new Matrix4();
export const makeRider = async () => new Rider(await loadModel('act/hero'));
