/**
 * The little thief with the stolen street lantern (blender/drum_thief.py), comic star of the third stretch. thief-acts.ts says what he plays, here a director chooses it from
 * the rules (what was thrown, how long until the next one), springs follow, limbs reach, plates fly, the scarf flutters, the lantern shines.
 * Draw calls: body, plain body for the shadow, face, panes, scarf, small drawn things; about 10k triangles.
 * For the scene: with the last hit the lantern flies out of his arms, up and ahead over the street, and he tumbles away over the wall, empty-handed, for good (WHEN.gone). WHEN.burst game seconds after
 * mood 'down' its light is free: `freed` turns true, point('lantern') stays where it happened, the lantern itself runs down the street to the arena and goes out there. The rules may have dropped him by then.
 */
import { Euler, Group, Object3D, Quaternion, Vector3, type Bone } from 'three';
import { clamp01, damp, ease, lerp, srgb } from '../../joc/art/load.ts';
import type { MakeThief, ThiefRig } from '../look.ts';
import { ARENA, BOUNCE, ROAD, type RoadEvent, type RoadView, type Thing } from '../types.ts';
import { ACTS, KEYS, play, POT, REST, WHEN, type Act, type Key, type Pose, type Scene } from './thief-acts.ts';
import { makeScarf, makeThiefBody } from './thief-body.ts';
import { FACE, makeFace, onVisor } from './thief-face.ts';
import { Fx, INKS, makeThiefFx } from './thief-fx.ts';

export { WHEN } from './thief-acts.ts';
export interface Thief extends ThiefRig { /** the lantern is no longer his */ readonly freed: boolean; readonly act: Act | null; readonly triangles: number; /** set before update(): he plays this instead of what the rules would have him do; reset() ends it */ stunt: Stunt | null }
/** A role outside the chase (view/cameo.ts): the act, how large, and the last word on the pose. The thing alone says where he is. */
export interface Stunt { act: Act; size: number; /** the lantern, 1 = as ever */ shine: number; pose(p: Pose): void }

/** Far away he is drawn so much larger, from `NEAR` on, and a little nearer than the rules say: his face must be seen. */
const LARGE = 2, NEAR = 5, FAR = 17;
/** While something else has to be answered he leaves the middle: over the pavement, so high, so far ahead. */
const ASIDE = { x: 5.2, up: 2, far: 13 } as const;
/** For a joke on the empty road he darts forward, beyond the parapet: lower and further out, so that the burning lanterns do not rise before his face. */
const JEST = { x: 5.7, up: -1.2, far: 5.5 } as const;
/** Every strike shows in how he flies, by the hits still needed: so much nearer (while his pot is on its way / else), lower, how much he wobbles, how fast the blades turn. */
const WORN: Record<number, { pot: number; near: number; low: number; wobble: number; rate: number }> = { 3: { pot: 0, near: 0, low: 0, wobble: 0, rate: 34 }, 2: { pot: 0.8, near: 1.8, low: 0.6, wobble: 1, rate: 22 }, 1: { pot: 1.6, near: 3.4, low: 1, wobble: 0.6, rate: 10 } };
/** After the lanterns he has lost / after the next ones / after the pot, which may just come back on his head. */
const JOKES: readonly Act[] = ['check', 'count', 'nyah'];
const UPPER = 0.27, FORE = 0.25, TOP = new Vector3(0, 0.507, -0.117), STEM = -13 * Math.PI / 180, SIDES = [1, -1] as const;
/** [how fast, how loose] each thing follows: eyes, face, head, hands, the heavy rest. */
const SPRING: Partial<Record<Key, readonly [number, number]>> = { lookX: [38, 0.85], lookY: [38, 0.85], yaw: [13, 0.62], pitch: [15, 0.55], roll: [13, 0.5], x: [11, 0.7], y: [15, 0.6], z: [12, 0.7], sq: [24, 0.36], flat: [30, 0.6], hx: [21, 0.55], hy: [20, 0.62], hr: [17, 0.5], capY: [24, 0.4], capR: [20, 0.35], capP: [20, 0.45], ls: [20, 0.4], prop: [26, 0.45], out: [22, 0.45], droop: [12, 0.35], joy: [70, 1], squeeze: [90, 1], star: [70, 1], spiral: [70, 1], k0: [17, 0.42], k1: [15, 0.38], apart: [15, 0.45] };
const OMEGA = KEYS.map((k) => (SPRING[k] ?? ((FACE as readonly string[]).includes(k) ? [34, 0.8] : /^[ab]\d$/.test(k) ? [32, 0.7] : /^[ab]/.test(k) ? [21, 0.55] : [17, 0.5]))[0]), ZETA = KEYS.map((k) => (SPRING[k] ?? ((FACE as readonly string[]).includes(k) ? [34, 0.8] : /^[ab]\d$/.test(k) ? [32, 0.7] : /^[ab]/.test(k) ? [21, 0.55] : [17, 0.5]))[1]);
const PLATES: Record<number, string[]> = { 2: ['vest0', 'nut0', 'screw0'], 1: ['belly', 'vest1', 'nut1', 'screw1'] }, SMALL = ['nut0', 'nut1', 'screw0', 'screw1'];
/** What leaves his hand, by the thing the rules send: the stolen pot itself, else a small stolen lamp tossed as bait to what comes. */
const PROP: Record<string, string> = { loot: 'ppot', ball: 'pbait', cart: 'pbait', centipede: 'pbait', moth: 'pbait', ladder: 'pbait' }, THROWN = ['ppot', 'pbait'];
const CAPTIVE = srgb('#A3B4FF').convertLinearToSRGB(), LIGHT = srgb('#8FF4FF').convertLinearToSRGB();
const TAU = Math.PI * 2, near = (a: number) => a - TAU * Math.round(a / TAU);

/** The crown of his head in the world (the cap's own matrix) and how large he is drawn: the pot sent back lands there (cast/loot.ts). */
export const CROWN = { at: new Vector3(), turn: new Quaternion(), size: 1, live: false };
const makeThief: MakeThief = async () => {
  const B = await makeThiefBody(), { bone } = B, core = B.root, root = new Group(), world = new Group(), face = makeFace(), scarf = makeScarf(), fx = makeThiefFx();
  root.name = 'thief'; root.add(core, world, scarf.mesh, fx.mesh); bone.head.add(face.mesh); root.visible = false;
  // ───────────── what is remembered
  const want: Pose = { ...REST }, now: Pose = { ...REST }, speed = Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose, scene: Scene = { t: 0, hero: 0, hp: 3, kind: 'loot', left: 1, near: false, cut: -90, post: 1, keys: true };
  let act: Act | null = null, n = 0, mood: Thing['mood'] | null = null, giggle = false, jeers = 0, jokes = 0, joking = false, busy_ = false, fastest = 0, id = -1, lastT = 0, size = 1, lift = 0, turn = 0, rate = 34, flash = 0, power = 1, free = 0, lit = 0, freed = false, gone = false, blink = 1, nextBlink = 1.4, dart = 0, dx = 0, dy = 0, puff = 0, swing = 0, sway = 0, fresh = true, lone = false, aside = 0, jest = 0, closer = 0, worn = 0, limp = 0, seen = false, propOn = false, dropped = 0, held = 1, bend = 1;
  let what: Thing | null = null, stunt: Stunt | null = null, clock = 0; const post = new Vector3(), hung = new Vector3(), away = new Vector3(), base = new Vector3(), last = new Vector3(), start = new Vector3(), eye = new Quaternion(), bursts = new Vector3(), wind = new Vector3();
  interface Loose { b: Bone; v: Vector3; w: Vector3; age: number; r: number; keep: boolean } const loose: Loose[] = [];
  // ───────────── scratch
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), e = new Vector3(), f = new Vector3(), g3 = new Vector3(), pole = new Vector3(), q = new Quaternion(), qh = new Quaternion(), qc = new Quaternion(), ql = new Quaternion(), E = new Euler(0, 0, 0, 'YXZ'), M = new Object3D().matrix, at = { lantern: new Vector3(), head: new Vector3(), body: new Vector3() };
  const turned = (to: Quaternion, x: number, y: number, z: number) => to.setFromEuler(E.set(x, y, z, 'YXZ'));
  B.body.onBeforeRender = (_r, _s, camera) => { camera.getWorldQuaternion(eye); seen = true; B.look.uLamp.value.copy(at.lantern).applyMatrix4(camera.matrixWorldInverse); };
  /** Along -y from p to `to`. */
  const lay = (o: Object3D, p: Vector3, to: Vector3, front: Vector3, length: number) => { b.subVectors(p, to); const l = b.length() || 1e-5; b.divideScalar(l); c.copy(front).addScaledVector(b, -front.dot(b)); if (c.lengthSq() < 1e-6) c.set(b.y, -b.x, 0.01); c.normalize(); a.crossVectors(b, c); o.quaternion.setFromRotationMatrix(M.makeBasis(a, b, c)); o.position.copy(p); const k = l / length, thin = k > 1 ? 1 / Math.sqrt(k) : 1; o.scale.set(thin, k, thin); };
  /** Two bones from p to q; too far = they stretch like rubber. */
  const reach = (up: Object3D, low: Object3D, p: Vector3, to: Vector3, palm: Vector3) => {
    f.subVectors(to, p); const d = f.length() || 1e-5; f.divideScalar(d); const full = d >= UPPER + FORE, along = full ? d * UPPER / (UPPER + FORE) : (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), h = Math.max(0.09, full ? 0 : Math.sqrt(Math.max(0, UPPER * UPPER - along * along)));
    e.copy(pole).addScaledVector(f, -pole.dot(f)); if (e.lengthSq() < 1e-6) e.set(0, -1, 0); e.normalize().multiplyScalar(h).addScaledVector(f, along).add(p); lay(up, p, e, palm, UPPER); lay(low, e, to, palm, FORE);
  };

  function begin(what_: Act) { act = what_; n = 0; now.yaw = near(now.yaw); now.pitch = near(now.pitch); }
  function restart(v: RoadView, o: Thing) {
    const s = stunt; clear(); stunt = s; id = o.id; root.visible = true; fresh = true; base.set(o.x, o.y, o.z); mood = o.mood ?? 'flee'; scene.hp = o.hp ?? 3; lastT = v.time; Object.assign(now, REST); now.y = 3.2; for (const k of KEYS) speed[k] = 0; size = 1; turn = 0; begin('hello');
  }
  function clear() {
    if (stunt) { stunt = null; scene.t = clock; rate = 34; } CROWN.live = false; act = null; mood = null; id = -1; jokes = 0; giggle = joking = busy_ = freed = gone = lone = propOn = false; free = lit = flash = lift = swing = sway = dropped = aside = jest = closer = worn = limp = 0; power = 1; fastest = 0; what = null; root.visible = false; for (const l of loose) { core.add(l.b); l.b.position.set(0, 0, 0); l.b.quaternion.identity(); l.b.scale.setScalar(1); } loose.length = 0; for (const k of SMALL) bone[k].scale.setScalar(0); for (const k of [bone.lamp, ...THROWN.map((x) => bone[x])]) core.add(k); scarf.reset(); fx.clear();
  }
  /** A piece comes off where it is and flies on by itself. */
  function shed(name: string, sx: number, up: number, vz: number) {
    const o = bone[name]; if (o.parent !== core) return; if (SMALL.includes(name)) { o.position.set(0.1 * sx, 0.1, 0.4); o.scale.setScalar(1.5); } world.attach(o); const i = loose.length; loose.push({ b: o, v: new Vector3(sx * (2.4 + i % 3 * 0.5), up + (i * 0.37 % 1) * 1.4, vz - 1.2 + (i * 0.61 % 1) * 2.2), w: new Vector3(7 + i % 3 * 3, 5 * sx, 9 * sx), age: 0, r: SMALL.includes(name) ? 0.05 : 0.12, keep: name === 'lamp' });
  }
  function struck(v: RoadView, o: Thing) {
    flash = 1; scene.cut = o.degrees; now.sq = 0.6; speed.sq = 0; for (const k of FACE) now[k] = want[k]; const vz = v.hero.speed * 0.75; /* with the last one nothing but the lantern leaves him */ if (scene.hp > 0) for (let k = 2; k >= scene.hp; k--) PLATES[k].forEach((p, i) => shed(p, p.endsWith('1') ? 1 : p.endsWith('0') ? -1 : i % 2 ? 0.5 : -0.5, 4.4, vz)); lit = 1;
    for (let i = 0; i < 6; i++) { const w = i / 6 * TAU + 0.4; fx.throw(Fx.star, at.body, Math.cos(w) * 3.4, Math.sin(w) * 2.4 + 2.2, vz, 0.15 + 0.05 * (i % 2), 0.75, i % 2 ? INKS.cream : INKS.orchid, { fall: 7, spin: 7 * (i % 2 ? 1 : -1), turn: i }); } for (let i = 0; i < 8; i++) { const w = i / 8 * TAU; fx.throw(Fx.spark, at.body, Math.cos(w) * 7, Math.sin(w) * 7, vz, 0.09, 0.28, INKS.cream, { add: 1, drag: 3 }); }
  }

  /** Something on the road waits for an answer: then he only flies along, beside the road. */
  const live = (v: RoadView) => v.things.some((x) => x.kind !== 'thief' && (x.state === 'coming' || x.state === 'near'));
  function direct(v: RoadView, o: Thing) {
    const m = o.mood ?? 'flee', hp = o.hp ?? 3;
    if (m !== mood) {
      const old = mood; mood = m; if (m === 'hurt' || m === 'down') { scene.hp = hp; giggle = false; begin(m === 'down' ? 'down' : hp === 2 ? 'spin' : 'tumble'); play(act!, 0, Object.assign(want, REST), scene); struck(v, o); if (m === 'down') { start.copy(base); start.z -= v.hero.z; } }
      else if (m === 'tired') { begin('tired'); dropped = 0; } else if (old === 'tired') begin(jeers++ % 2 ? 'nyah' : 'laugh');
      if (m === 'throw') { what = null; for (const x of v.things) if (PROP[x.kind] && x.state === 'coming' && (!what || x.left > what.left)) what = x; if (what) { scene.kind = what.kind; propOn = false; begin('throw'); } }
    }
    // the road has just become empty and he has not yet thrown again (THIEF.pause): time for one small joke, at his place beside the road
    const free_ = busy_ && !live(v); busy_ = live(v); if (free_ && mood === 'flee' && scene.hp < 3) { joking = true; begin(giggle ? 'laugh' : JOKES[jokes++ % JOKES.length]); giggle = false; return; } if (busy_ || mood !== 'flee') joking = false;
    if (act === 'tired' && o.y < 1 && n > 0.3) begin('crawl'); if (!act) begin('look'); const A = ACTS[act!], over = n >= A.len;
    if ((mood !== 'flee' && mood !== 'throw') || (!over && !A.soft)) return; const busy = live(v);
    if (giggle && !busy && act !== 'laugh') { giggle = false; begin('laugh'); return; }
    // the road is empty: what will he throw next?
    if (!busy && act === 'look' && n > 0.1) { begin('rummage'); return; } if (over) begin('look');
  }

  /** Does he leave the middle to what comes? To the right of the picture (the big word stands on the left), until it is answered; knocked there by the blow that costs him his lanterns. */
  const clears = (v: RoadView, o: Thing) => (o.mood !== 'tired' && (joking || live(v)) ? 1 : 0);
  /** Where he is in the world: the rules say it; the lamp post, the lantern that lifts him and the ground say otherwise. */
  function place(v: RoadView, o: Thing | null, g: number) {
    if (stunt && o) { base.set(o.x, o.y, o.z); size = stunt.size; return; }
    const h = v.hero, far = base.z - h.z, k = clamp01((far + closer - NEAR) / (FAR - NEAR)); size = damp(size, lerp(1.12, LARGE, k), act === 'down' ? 9 : 5, g);
    if (act === 'down') { // he stays before us, in the middle; then in an arc over the parapet, to the side where the hero is not
      const side = h.x > 0.6 ? -1 : 1, u = clamp01((n - WHEN.flies) / (WHEN.gone - WHEN.flies)), w = ease(n / 0.3), x = lerp(start.x, side * 0.5, w), y = lerp(start.y, 1.7, w);
      base.set(lerp(x, side * 6, u), y + 4 * 1.9 * u * (1 - u) - 1.7 * u * u, h.z + lerp(lerp(start.z, 3.6, w), 11, u)); size = lerp(size, 0.95, u * u * 0.3); if (n >= WHEN.gone) gone = true;
      return;
    }
    if (!o) return; const spent = act === 'tired' || act === 'crawl', behind = what && what.state === 'coming' && what.z > o.z - 1 && o.z - h.z < 14 ? 1 : 0; lift = damp(lift, spent ? 0 : 0.95 * k + 0.9 * behind + 0.25, 5, g); sway = damp(sway, spent ? 1 : 0, 7, g);
    // tired: the lantern in his outstretched arms hangs just where the rules put the thing to strike
    const pull = Math.max(0, o.z - h.z - 12) * 0.55; base.set(o.x, o.y + lift + sway * 0.34 * size, o.z - pull + sway * 0.72 * size); if (act === 'crawl') base.y = Math.max(0.68 * size, base.y - 0);
    const W = WORN[scene.hp] ?? WORN[3], ahead = o.z - h.z, off = clamp01((ahead - 7) / 6), pot = what?.kind === 'loot' && what.state === 'coming' && what.z > base.z - 1, calm = act === 'throw' ? 0.35 : 1, t = scene.t;
    aside = damp(aside, clears(v, o), spent ? 5 : 6.5, g); jest = damp(jest, joking ? 1 : 0, joking ? 15 : 9, g); worn = damp(worn, spent ? 0 : W.wobble * off * calm, 6, g); limp = damp(limp, !spent && scene.hp === 1 ? off : 0, 6, g); closer = damp(closer, off * (pot ? W.pot : Math.max(0, ahead - pull - lerp(ASIDE.far, JEST.far, jest)) * aside + W.near * (1 - aside * 0.55) * (1 - jest)), 4.5 + 9 * jest, g);
    const w = ease(aside); base.x = lerp(base.x, -lerp(ASIDE.x, JEST.x, jest), w) + 0.55 * worn * Math.sin(t * 4.7); base.y += lerp(ASIDE.up, JEST.up, jest) * w - W.low * off * (spent ? 0 : 1) * (1 - 0.5 * w) + 0.22 * worn * Math.sin(t * 7.9) - 0.5 * limp * calm * cough(t); base.z -= closer;
    if (act === 'post') { const s = Math.sign(post.x); a.set(post.x - s * 0.5 * size, 3.35 - 0.87 * size, post.z - 0.12 * size); const u = n < WHEN.bonk ? (n / WHEN.bonk) ** 2 : n < WHEN.off ? 1 : 1 - ease((n - WHEN.off) / 0.6); base.lerp(a, u); }
  }

  /** The motor misses: down with a jerk, slowly up again. */
  const cough = (t: number) => { const u = t * 0.85 % 1; return u < 0.14 ? ease(u / 0.14) : 1 - ease((u - 0.14) / 0.6); };

  function update(v: RoadView, o: Thing | null, t: number, dt: number) {
    if (act === 'down' ? n > WHEN.end : !o) { const done = o?.id; if (root.visible || act) clear(); if (done) { id = done; lone = true; } return; } if (!o) lone = true; else if (o.mood === 'down' && lone && act !== 'down') return; else if (o.id !== id && !(lone && act === 'down' && o.mood === 'down')) restart(v, o);
    let g = t - lastT; if (g < 0 || g > 0.5) g = Math.min(dt, 0.05); g = Math.min(g, 0.1); lastT = t; fastest = Math.max(fastest, v.hero.speed); n += g; scene.t += g; const s0 = scene;
    if (o) { if (stunt) { if (act !== stunt.act) begin(stunt.act); } else if (!fresh || o.mood !== mood) direct(v, o); s0.near = o.state === 'near'; if (o.mood === 'tired') { if (o.state === 'near') dropped = Math.max(dropped, o.left, 0.1); s0.left = dropped ? o.left / dropped : 1; } s0.hero = Math.max(-1, Math.min(1, (o.x - v.hero.x) * 0.35 + 0.15)); } const playing = act!;
    place(v, o, g);
    // ───────────── the act, and the springs that follow it
    for (const k of KEYS) want[k] = REST[k]; play(playing, n, want, s0); stunt?.pose(want); const w = want;
    const vx = fresh || g <= 0 ? 0 : Math.max(-6, Math.min(6, (base.x - last.x) / g)); swing = damp(swing, vx, 7, g); if (playing !== 'down' && playing !== 'post') { w.roll -= swing * 0.075; w.apart += Math.abs(swing) * 0.03; w.k0 += swing * 0.02; if (!stunt) { w.yaw += -0.4 * aside; w.roll += 0.2 * worn * Math.sin(s0.t * 4.7 + 0.9) + limp * (0.12 + 0.22 * cough(s0.t)); } }
    if (g > 0) { nextBlink -= g; if (nextBlink < 0) { nextBlink = 1.3 + Math.random() * 2.4; blink = 0; } blink = Math.min(1, blink + g / 0.15); dart -= g; if (dart < 0) { dart = 0.35 + Math.random() * 0.9; dx = (Math.random() - 0.5) * 0.24; dy = (Math.random() - 0.5) * 0.16; } }
    w.lookX = Math.max(-1, Math.min(1, w.lookX + dx)); w.lookY = Math.max(-1, Math.min(1, w.lookY + dy)); if (w.open > 0.5) w.open *= Math.abs(blink * 2 - 1) ** 0.7;
    if (fresh) for (const k of KEYS) if (k !== 'y') now[k] = w[k]; const steps = Math.max(1, Math.ceil(g * 130)), d = g / steps, quick = playing === 'throw' ? 1.45 : playing === 'spin' || playing === 'tumble' || playing === 'post' || playing === 'down' ? 1.35 : 1;
    for (let i = 0; i < KEYS.length; i++) { const k = KEYS[i], om = OMEGA[i] * quick, z = 2 * ZETA[i] * om; let x = now[k], u = speed[k]; const to = w[k]; for (let j = 0; j < steps; j++) { u += ((to - x) * om * om - u * z) * d; x += u * d; } now[k] = x; speed[k] = u; }
    if (playing === 'spin') now.yaw = w.yaw; if (playing === 'tumble') now.pitch = w.pitch;
    if (playing === 'down') { now.pitch = w.pitch; now.roll = w.roll; } const p = now, sq = Math.max(0.35, p.sq), thin = 1 / Math.sqrt(sq); flash = Math.max(0, flash - dt / 0.13);
    // ───────────── the body in the world
    core.position.set(base.x - p.x * size, base.y + p.y * size + (sq - 1) * 0.3 * size, base.z - p.z * size); if (g === 0 && dt > 0 && flash > 0) { core.position.x += (Math.random() - 0.5) * 0.09; core.position.y += (Math.random() - 0.5) * 0.09; } core.quaternion.copy(turned(q, p.pitch, Math.PI + p.yaw, -p.roll)); core.scale.set(size * thin * (1 - p.flat), size * sq, size * thin); if (gone) core.scale.setScalar(1e-4); scarf.mesh.visible = !gone;
    for (const k of ['body', 'belly', 'back', 'vest0', 'vest1'] as const) if (bone[k].parent === core) bone[k].position.set(0, 0, 0);
    // head: turns on the neck, the cap sits loosely on it
    turned(qh, p.hx, p.hy, -p.hr); a.set(0, 0.46, 0).applyQuaternion(qh); const H = bone.head; H.position.set(a.x, 0.40 + p.up + a.y, a.z * 0.8); H.quaternion.copy(qh); bone.wrap.position.set(0, 0.385, 0); bone.wrap.quaternion.identity().slerp(qh, 0.35);
    turned(qc, p.capP, 0, -p.capR).premultiply(qh); a.set(0, p.capY, p.capZ).applyQuaternion(qh); bone.cap.position.copy(H.position).add(a); bone.cap.quaternion.copy(qc); a.copy(TOP).applyQuaternion(qc); bone.stem.position.copy(bone.cap.position).add(a); bone.stem.quaternion.copy(qc).multiply(turned(q, STEM, 0, 0)); a.set(0, 0.19, 0).applyQuaternion(bone.stem.quaternion); bone.hub.position.copy(bone.stem.position).add(a);
    rate = damp(rate, playing === 'tired' ? 6 + 9 * Math.max(0, Math.sin(s0.t * 7.3)) * Math.max(0, Math.sin(s0.t * 2.9)) : playing === 'crawl' ? 0.6 : playing === 'spin' || playing === 'tumble' ? 9 : playing === 'post' && n > WHEN.bonk ? 5 : playing === 'down' ? 2 : stunt ? 34 : scene.hp === 1 ? 10 - 5 * cough(s0.t) : WORN[scene.hp]?.rate ?? 34, 9, g); turn = (turn + rate * g) % TAU; bone.hub.quaternion.copy(bone.stem.quaternion).multiply(turned(q, 0, turn, 0));
    const blur = clamp01((rate - 13) / 6); SIDES.forEach((s, i) => { const o_ = bone[`blade${i}`]; o_.position.copy(bone.hub.position); o_.quaternion.copy(bone.hub.quaternion).multiply(turned(q, 0, s > 0 ? 0 : Math.PI, 0)).multiply(turned(ql, 0, 0, -Math.max(p.droop * (i ? 0.95 : 0.6), i * 1.25 * limp))); o_.scale.setScalar(Math.max(0.001, 1 - blur)); });
    onVisor(p.mouthX + 0.1, p.mouthY - Math.max(0, p.gape) * 0.45, 1.01, a); const tongue = bone.tongue; a.applyQuaternion(qh); tongue.position.copy(H.position).add(a); tongue.quaternion.copy(qh).multiply(turned(q, -0.42 + 0.16 * Math.sin(s0.t * 10.5), 0, 0.12 * Math.sin(s0.t * 5))); const lick = Math.max(0.001, p.out); tongue.scale.set(1.15 * Math.min(1, lick * 3), 1.15 * lick, 1.15 * Math.min(1, lick * 3)); p.gape = Math.max(0, p.gape);
    // ───────────── the lantern, while he has it
    const L = bone.lamp; if (L.parent === core && playing === 'down') { world.attach(L); L.scale.setScalar(size * 1.35); for (let i = 0; i < 5; i++) fx.throw(Fx.drop, at.lantern, (i - 2) * 1.1, 2.2, v.hero.speed * 0.8, 0.09, 0.5, INKS.sweat, { fall: 8 }); }
    if (L.parent === core) { L.position.set(p.lx, p.ly, p.lz); L.quaternion.copy(turned(ql, p.lp, p.lt, -p.lr)); L.scale.set(p.ls / (thin * thin) ** 0.5, p.ls / Math.sqrt(sq), p.ls / thin); }
    // ───────────── arms and legs
    for (let i = 0; i < 2; i++) {
      const s = SIDES[i], A = i ? 'b' : 'a', on = i ? p.bg : p.ag; g3.set(s * p.gx, p.gy, p.gz).multiplyScalar(p.ls); if (L.parent === core) g3.applyQuaternion(ql).add(L.position); else g3.set(s * 0.5, 0.9, 0.3);
      const to = i ? b : c; to.set(p[`${A}x`], p[`${A}y`], p[`${A}z`]).lerp(g3, clamp01(on)); const wrist = hands[i].copy(to); const held = clamp01(on); pole.set(s * (1 + held * 0.6), -0.55, -0.45 + held * 0.25); palm.set(-s * held, 0.2 * held, 1 - held * 0.7); a.set(s * 0.435, 0.12, 0); const shoulder = shoulders[i].copy(a); reach(bone[`upper${i}`], bone[`fore${i}`], shoulder, wrist, palm);
      const hnd = bone[`hand${i}`]; hnd.position.copy(wrist); hnd.quaternion.copy(bone[`fore${i}`].quaternion).multiply(turned(q, p[`${A}b`] - held * 0.75, s * p[`${A}t`], 0)); hnd.scale.setScalar(1.18);
      for (let k = 0; k < 3; k++) { const fi = bone[`finger${i}${k}`], curl = p[`${A}${k as 0 | 1 | 2}`]; a.set((k - 1) * 0.066 * s, -0.135, 0.006).multiplyScalar(1.18).applyQuaternion(hnd.quaternion); fi.position.copy(wrist).add(a); fi.quaternion.copy(hnd.quaternion).multiply(turned(q, -curl * 1.9, 0, (k - 1) * 0.24 * s * (1 - clamp01(curl)))); fi.scale.set(1.18, 1.18 * (1.45 - 0.45 * clamp01(curl * 2)), 1.18); }
      const th = bone[`thumb${i}`]; a.set(-0.085 * s, -0.06, 0.02).multiplyScalar(1.18).applyQuaternion(hnd.quaternion); th.position.copy(wrist).add(a); th.quaternion.copy(hnd.quaternion).multiply(turned(q, -p[`${A}3`] * 0.9, 0, -s * (1.0 - 0.8 * clamp01(p[`${A}3`])))); th.scale.setScalar(1.18);
      const kick = i ? p.k1 : p.k0, leg = bone[`leg${i}`], boot = bone[`boot${i}`]; leg.position.set(s * 0.175, -0.35, 0); leg.quaternion.copy(turned(q, -kick, 0, s * p.apart)); a.set(0, -0.19, 0).applyQuaternion(leg.quaternion); boot.position.copy(leg.position).add(a); boot.quaternion.copy(leg.quaternion).multiply(turned(q, -0.12 + kick * 0.25 - speed[i ? 'k1' : 'k0'] * 0.02, s * 0.15, 0));
    }
    // ───────────── what he throws
    const thing = playing === 'throw' && what ? PROP[s0.kind] : '', pot = thing === 'ppot'; let live = what; if (thing) for (const x of v.things) if (x.id === what!.id) live = x;
    // the pot goes by the thing's own age: the road draws it from WHEN.there on, so there is neither a gap nor two of them
    const age = pot ? live!.since : n, drawn = !!thing && (pot ? age < WHEN.there : n < WHEN.there);
    if (g > 0 || fresh) for (const k of THROWN) { const o_ = bone[k]; if (k !== thing || !drawn) { if (o_.parent !== core) core.add(o_); o_.scale.setScalar(0.0001); o_.position.set(0, 0, 0); } }
    core.updateMatrixWorld(true); B.body.geometry.setDrawRange(0, drawn ? Infinity : B.bare); B.look.uHot.value = 1;
    if (drawn) {
      const P = bone[thing];
      if (age < WHEN.away) { if (P.parent !== core) core.add(P); propOn = false; a.set(0, pot ? -0.1 - 0.24 / size : -0.2, 0.05).multiplyScalar(1.18).applyQuaternion(bone.hand0.quaternion).add(bone.hand0.position); P.position.copy(a); P.quaternion.copy(turned(q, 0, 0, Math.sin(n * 20) * (pot ? 0.14 : 0.25))); held = Math.min(pot ? 1.8 : 1.15, Math.max(0.001, p.prop)); P.scale.setScalar(pot ? held / size : Math.max(0.001, p.prop)); P.updateMatrixWorld(true); hung.setFromMatrixPosition(P.matrixWorld); }
      else {
        if (!propOn) { propOn = true; bend = live!.x > core.position.x ? 1 : -1; world.attach(P); for (let i = 0; i < 7; i++) { const u = i / 7 * TAU; fx.throw(Fx.spark, hung, Math.cos(u) * 4, Math.sin(u) * 4, v.hero.speed - 4, 0.07 * size, 0.25, INKS.gold, { add: 1, drag: 2 }); } }
        const k = clamp01((age - WHEN.away) / (WHEN.there - WHEN.away)), o2 = live!;
        // the pot ends upright at its true size just where the rules have it; the bait drops low beside the creature (the long ones: at a kerb) and dwindles there
        if (pot) { a.set(o2.x, o2.y + POT.lift(o2.k, BOUNCE[0], BOUNCE[1]), o2.z); P.scale.setScalar(lerp(held, POT.size(o2.z - v.hero.z), k)); P.quaternion.copy(turned(q, (k - 1) * TAU, 0, (1 - k) * Math.sin(k * Math.PI) * 1.6)); }
        else { a.set(o2.kind === 'ball' || o2.kind === 'cart' ? o2.x : o2.id % 2 ? 3.2 : -3.2, 0.3, o2.z); P.scale.setScalar(size * 1.25 * (1 + 0.5 * k) * (k > 0.86 ? Math.max(0.01, (1 - k) / 0.14) : 1)); P.quaternion.copy(turned(q, n * 9, n * 5, n * 16)); }
        /* he hangs right in front of where the pot goes: its arc swings out past him, to be seen */ const up = Math.sin(k * Math.PI); P.position.lerpVectors(hung, a, k); P.position.y += up * (pot ? 0.5 : 0.8); if (pot) P.position.x += up * 1.1 * bend; P.updateMatrixWorld(true);
      }
    }
    // ───────────── what flies by itself
    for (let i = 0; i < loose.length; i++) { const l = loose[i]; l.age += g; l.v.y -= 11 * g; l.b.position.addScaledVector(l.v, g); if (l.b.position.y < l.r) { l.b.position.y = l.r; if (l.v.y < -1) { l.v.y *= -0.4; l.v.x *= 0.7; l.v.z *= 0.55; l.w.multiplyScalar(0.6); } else { l.v.set(0, 0, 0); l.w.set(0, 0, 0); } } l.b.quaternion.premultiply(turned(q, l.w.x * g, l.w.y * g, l.w.z * g)); if (l.age > 1.5 && !l.keep) l.b.scale.multiplyScalar(Math.exp(-9 * g)); }
    // the lantern: up and ahead at once, alone over the middle of the street; free, it runs down the street and goes out over the end of it
    if (L.parent === world && playing === 'down') {
      const s = n - WHEN.burst; L.quaternion.slerp(q.identity(), 1 - Math.exp(-5 * g)); if (!freed) { /* first just out of his reach, on the side to which he does not fly */ const grab = n < WHEN.flies, side = base.x < 0 ? 1 : -1; L.position.x = damp(L.position.x, grab ? side * 1.35 : 0, grab ? 13 : 4, g); L.position.y = damp(L.position.y, (grab ? 3.7 : 4.1) + 0.1 * Math.sin(n * 5), grab ? 13 : 6, g); L.position.z += v.hero.speed * g; L.position.z = damp(L.position.z, v.hero.z + (grab ? 3.8 : 8), 5, g); away.copy(L.position); L.scale.setScalar(size * lerp(1.35, 1.8, ease(n / 0.4)) * (1 + 0.04 * Math.sin(n * 40))); }
      else { const k = clamp01(s / 1.05), end = v.arenas[2] - ARENA; L.position.set(0, lerp(away.y, 4.6, k), lerp(away.z, Math.max(end, away.z), k * k * (3 - 2 * k))); L.scale.setScalar(Math.max(1e-4, size * lerp(1.8, 2.6, k) * (1 - ease((s - 1.1) / 0.35)))); }
    }
    // ───────────── the light
    const call = playing === 'tired' || playing === 'crawl' ? 1 : 0; free = damp(free, playing === 'down' ? 1 : call * 0.85, 7, g); lit = damp(lit, 0, 4, g); const beat = call * (0.5 + 0.5 * Math.sin(s0.t * 5.2)); power = freed ? 1.25 * (1 - ease((n - WHEN.burst - 1.1) / 0.35)) : damp(power, playing === 'down' ? 1.7 + n * 0.5 : 0.95 + 0.4 * beat + lit * (0.5 + 0.5 * Math.sin(s0.t * 60)) + 0.07 * Math.sin(s0.t * 11), 14, g); const shine = stunt ? stunt.shine : 1;
    L.updateMatrixWorld(true); if (!freed) { at.lantern.set(0, -0.02, 0).applyMatrix4(L.matrixWorld); } const U = B.light; U.uT.value = s0.t; U.uPower.value = power * shine; U.uFree.value = playing === 'down' && !freed ? clamp01(n / WHEN.burst) : 0; U.uShake.value = clamp01(Math.abs(swing) * 0.2 + (playing === 'spin' ? 1 : 0) + lit); U.uColor.value.copy(CAPTIVE).lerp(LIGHT, free); if (freed) U.uColor.value.setRGB(1, 0.94, 0.82); B.look.uLampC.value.copy(U.uColor.value).convertSRGBToLinear(); B.look.uLampP.value = power * 0.85; B.look.uFlash.value = flash * 0.72; face.uniforms.uFlash.value = flash * 0.7; face.uniforms.uT.value = s0.t; face.show(p);
    // ───────────── small drawn things
    fx.begin(); if (seen) fx.face(eye); if (playing !== 'down') { a.copy(core.position); a.y += 0.45 * size; a.z += 0.9 * size; fx.spot(Fx.glow, a, 2.1 * size, INKS.violet, 0.3, 1); } const hue = tint.copy(U.uColor.value).convertSRGBToLinear();
    if (seen && playing === 'down' && !freed) { const k = ease(n / 0.3); fx.spot(Fx.glow, at.lantern, size * 2.1 * k, hue, 0.6, 1); fx.spot(Fx.glow, at.lantern, size * 0.9 * k, hue, 0.8, 1); }
    if (seen) { if (freed) { at.lantern.setFromMatrixPosition(L.matrixWorld); if (n < WHEN.burst + 1.3) fx.spot(Fx.glow, at.lantern, size * 1.7, hue, 0.6, 1); fx.spot(Fx.glow, at.lantern, size * 0.7, hue, 0.8, 1); } fx.spot(Fx.glow, at.lantern, size * (0.95 + 0.35 * power) * shine, hue, 0.34 * Math.min(1.4, power), 1); fx.spot(Fx.glow, at.lantern, size * 0.46 * shine, hue, 0.45 * Math.min(1.3, power), 1); }
    at.head.setFromMatrixPosition(bone.head.matrixWorld); CROWN.at.set(0, 0.56, 0).applyMatrix4(bone.cap.matrixWorld); bone.cap.getWorldQuaternion(CROWN.turn); CROWN.size = size; CROWN.live = true; at.body.setFromMatrixPosition(core.matrixWorld);
    if (gone) CROWN.live = false; if (playing === 'down') { at.head.copy(at.lantern); at.body.copy(at.lantern); }
    if (blur > 0 && !gone) { a.setFromMatrixColumn(bone.hub.matrixWorld, 0).setLength(0.68 * size); b.setFromMatrixColumn(bone.hub.matrixWorld, 2).setLength(0.68 * size); c.setFromMatrixPosition(bone.hub.matrixWorld); fx.card(Fx.blades, c, a, b, INKS.blade, 0.8 * blur, 0, 0, s0.t * 9); }
    const dizzy = Math.max(p.star, p.spiral); if (dizzy > 0.3 && playing !== 'down') for (let i = 0; i < 4; i++) { const u = s0.t * 5.5 + i * TAU / 4; a.copy(at.head); a.x += Math.cos(u) * 0.78 * size; a.y += (0.62 + Math.sin(u * 2) * 0.05) * size; a.z += Math.sin(u) * 0.62 * size; fx.spot(Fx.star, a, 0.155 * size * dizzy, i % 2 ? INKS.orchid : INKS.cream, 1, 0, u * 0.7); }
    if (g > 0) {
      puff -= g; const vz = v.hero.speed;
      if (playing === 'tired' && puff < 0) { puff = n < 0.55 ? 0.09 : 0.2; if (n < 0.55 || Math.sin(s0.t * 2.9) > 0.55) { a.setFromMatrixPosition(bone.hub.matrixWorld); fx.throw(Fx.puff, a, (Math.random() - 0.5) * 0.8, 1.1, vz * 0.75, 0.17 * size, 0.6, n < 0.55 ? INKS.soot : INKS.smoke, { grow: 1, turn: Math.random() * 6, drag: 1 }); } if (n > 0.6) { const s = Math.random() < 0.5 ? 1 : -1; a.copy(at.head); a.x += s * 0.55 * size; a.y += 0.3 * size; a.z -= 0.2; fx.throw(Fx.drop, a, s * (0.7 + Math.random()), 1.8, vz, 0.085 * size, 0.6, INKS.sweat, { fall: 7, turn: -s * 0.4 }); } }
      if (limp > 0.5 && playing !== 'post' && puff < 0 && cough(s0.t) > 0.45) { puff = 0.1; a.setFromMatrixPosition(bone.hub.matrixWorld); fx.throw(Fx.puff, a, (Math.random() - 0.5) * 0.8, 1, vz * 0.75, 0.15 * size, 0.7, INKS.soot, { grow: 1, turn: Math.random() * 6, drag: 1 }); }
      if (playing === 'crawl' && puff < 0) { puff = 0.11; a.set(base.x + Math.sin(s0.t * 17) * 0.2, 0.1, base.z + 0.1); fx.throw(Fx.puff, a, (Math.random() - 0.5), 0.7, vz * 0.2, 0.15, 0.45, INKS.smoke, { grow: 1, turn: Math.random() * 6 }); }
      if (playing === 'fist' && puff < 0) { puff = 0.26; a.copy(at.head); a.x += 0.35 * size; a.y += 0.75 * size; fx.throw(Fx.puff, a, -0.4, 1.4, vz, 0.13 * size, 0.45, INKS.cream, { grow: 0.8, turn: Math.random() * 6 }); }
      if ((playing === 'laugh' || playing === 'nyah') && puff < 0) { puff = 0.3; a.copy(at.head); a.x -= 0.75 * size * (Math.random() < 0.5 ? 1 : -1); a.y += 0.35 * size; fx.throw(Fx.note, a, (a.x - at.head.x) * 0.8, 1.1, vz, 0.14 * size, 0.7, INKS.cream, { turn: (Math.random() - 0.5) * 0.7, spin: 0.8 }); }
      if (playing === 'post' && n >= WHEN.bonk && !bonked) { bonked = true; now.flat = 0.62; now.sq = 1.3; fx.throw(Fx.burst, post_(a), 0, 0, 0, 0.8 * size, 0.2, INKS.cream, { grow: 0.6, alpha: 0.9 }); for (let i = 0; i < 6; i++) { const u = i / 6 * TAU; fx.throw(Fx.star, a, Math.cos(u) * 3.6, Math.sin(u) * 3 + 1.5, -0.6, 0.17 * size, 0.7, i % 2 ? INKS.cream : INKS.orchid, { fall: 7, spin: 6, turn: i }); } } else if (playing !== 'post') bonked = false;
      if (playing === 'down') {
        if (!freed && n >= WHEN.burst) { freed = true; bursts.copy(at.lantern); shed('lamp', 0, 0, 0); fx.throw(Fx.glow, bursts, 0, 0, vz * 0.4, 2.6, 0.5, INKS.light, { add: 1, grow: 0.8, alpha: 0.6 }); }
      }
    }
    fx.end(g);
    // ───────────── the scarf
    if (fresh) last.copy(core.position); else scarf.carry((core.position.x - last.x) * 0.8, (core.position.y - last.y) * 0.75, core.position.z - last.z); last.copy(core.position); a.set(0.33, 0.40, -0.26).applyMatrix4(core.matrixWorld); b.set(1, 0.1, -0.5).applyQuaternion(core.quaternion).normalize(); const air = 0.55 + v.hero.speed * 0.07; wind.set(b.x * 0.9 * air - swing * 0.12, playing === 'down' ? -1.4 : 0.42 * air, -0.35 * air); scarf.update(a, b, wind, size, s0.t, g); fresh = false;
  }
  let bonked = false; const hands = [new Vector3(), new Vector3()], shoulders = [new Vector3(), new Vector3()], palm = new Vector3(), tint = srgb('#fff'), post_ = (o: Vector3) => o.set(post.x - Math.sign(post.x) * 0.15, at.head.y, post.z - 0.5 * size);
  clear();
  return {
    root, update, get stunt() { return stunt; }, set stunt(s) { if (s && !stunt) clock = scene.t; stunt = s; }, get freed() { return freed; }, get act() { return act; }, get triangles() { return B.triangles + 600; },
    point(k, o) { return o.copy(freed && k === 'lantern' ? bursts : at[k]); },
    onEvent(ev: RoadEvent) { if (ev.type === 'stumble' && act && act !== 'down') giggle = true; },
    reset: clear,
  } as Thief;
};
export default makeThief;
