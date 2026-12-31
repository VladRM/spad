/**
 * The little thief with the stolen street lantern (blender/drum_hot2.py), comic star of the third stretch. thief-acts.ts says what he plays, here a director chooses it from
 * the rules (what was thrown, how long until the next one), springs follow, limbs reach, plates fly, the scarf flutters, the lantern shines.
 * Draw calls: body, plain body for the shadow, face, panes, scarf, small drawn things; about 10k triangles.
 * What he throws starts where the rules have him, far ahead over the middle: so on the empty road he comes to that place, heaves (thief-acts.ts), and his hands are on the thing when it appears; then he leaves the middle to it.
 * For the scene: with the last hit the lantern flies out of his arms, up and ahead over the street, and he tumbles over the roofs and lands on the balustrade far ahead, where he sits and waves. WHEN.burst game seconds after
 * mood 'down' its light is free: `freed` turns true, point('lantern') stays where it happened, the lantern itself flies down the street to the great gate, hangs itself over its doors and lights up; there it stays until the hero has passed below it.
 * Struck he is not at the event but CONTACT real seconds later, when the blade is there; until then he is only alarmed. Then he leaves on his own side, outward and up, in real time: also through the hit-stop.
 */
import { Euler, Group, Object3D, Quaternion, Vector3, type Bone } from 'three';
import { clamp01, damp, ease, lerp, srgb } from '../../joc/art/load.ts';
import type { MakeThief, ThiefRig } from '../look.ts';
import { ARENA, type RoadEvent, type RoadView, type Thing } from '../types.ts';
import { ACTS, KEYS, play, REST, WHEN, type Act, type Key, type Pose, type Scene } from './thief-acts.ts';
import { makeThiefBody } from './thief-body.ts';
import { FACE, makeFace, onVisor } from './thief-face.ts';
import { makeScarf } from './thief-scarf.ts';
import { Fx, INKS, makeThiefFx } from './thief-fx.ts';

export { WHEN } from './thief-acts.ts';
export interface Thief extends ThiefRig { /** the lantern is no longer his */ readonly freed: boolean; readonly act: Act | null; readonly triangles: number; /** set before update(): he plays this instead of what the rules would have him do; reset() ends it */ stunt: Stunt | null }
/** A role outside the chase (view/cameo.ts): the act, how large, and the last word on the pose. The thing alone says where he is. */
export interface Stunt { act: Act; size: number; /** the lantern, 1 = as ever */ shine: number; pose(p: Pose): void }

/** Far away he is drawn so much larger, from `NEAR` on, and a little nearer than the rules say: his face must be seen. */
const LARGE = 2, NEAR = 5, FAR = 17;
/** While something else has to be answered he leaves the road: high over its right half, inside the row of lamps (none ever passes before him), so far ahead. */
const ASIDE = { x: 2.55, up: 2.95, far: 13 } as const;
/** Spent he hangs beside the hero's head, on the side where the sword is not: so far to the left of the picture, so much higher and further than the rules say. */
const BESIDE = { x: 0.62, up: 0.95, on: 0.9 } as const;
/** From the event to the blade in him, real seconds; the same for everybody. */
const CONTACT = 0.033;
/** So long the blade bites: he flashes where it has reached him, then he flies. */
const BITE = 0.05;
/** Where a blow sends him at once, before the hero: outward, up, ahead, and how fast on from there; until `till` s, then within `over` s back to what the rules say. */
const KICK = { x: 2.35, y: 3.5, z: 5.2, on: 7, rate: 22, till: 0.5, over: 0.6 } as const;
/** The lantern over the doors of the great gate: height, so far before the hero's end of the road, size, seconds of its flight. */
const HOOK = { y: 6.5, z: 2.4, size: 3.4, flight: 1.65 } as const;
/** Over the hero's way he works at the thing: so high above it, so far behind it, sizes of him. */
const WORK = { up: 0.6, back: 0.42 } as const;
/** The top of the balustrade: place and height. */
const BENCH = { x: 4.78, y: 1.08 } as const;
/** Every strike shows in how he flies, by the hits still needed: so much nearer (while his pot is on its way / else), lower, how much he wobbles, how fast the blades turn. */
const WORN: Record<number, { pot: number; near: number; low: number; wobble: number; rate: number }> = { 3: { pot: 0, near: 0, low: 0, wobble: 0, rate: 34 }, 2: { pot: 0.8, near: 1.8, low: 0.6, wobble: 1, rate: 22 }, 1: { pot: 1.6, near: 3.4, low: 1, wobble: 0.6, rate: 10 } };
/** What he plays while the thing rolls at the hero, once for each throw. */
const JOKES: readonly Act[] = ['nyah', 'count', 'laugh', 'check'];
const UPPER = 0.27, FORE = 0.25, TOP = new Vector3(0, 0.533, -0.123), STEM = -13 * Math.PI / 180, SIDES = [1, -1] as const;
/** [how fast, how loose] each thing follows: eyes, face, head, hands, the heavy rest. */
const SPRING: Partial<Record<Key, readonly [number, number]>> = { lookX: [38, 0.85], lookY: [38, 0.85], yaw: [13, 0.62], pitch: [15, 0.55], roll: [13, 0.5], x: [11, 0.7], y: [15, 0.6], z: [12, 0.7], sq: [24, 0.36], flat: [30, 0.6], hx: [21, 0.55], hy: [20, 0.62], hr: [17, 0.5], capY: [24, 0.4], capR: [20, 0.35], capP: [20, 0.45], capT: [30, 1], ls: [20, 0.4], out: [22, 0.45], droop: [12, 0.35], joy: [70, 1], squeeze: [90, 1], star: [70, 1], spiral: [70, 1], k0: [17, 0.42], k1: [15, 0.38], apart: [15, 0.45] };
const OMEGA = KEYS.map((k) => (SPRING[k] ?? ((FACE as readonly string[]).includes(k) ? [34, 0.8] : /^[ab]\d$/.test(k) ? [32, 0.7] : /^[ab]/.test(k) ? [21, 0.55] : [17, 0.5]))[0]), ZETA = KEYS.map((k) => (SPRING[k] ?? ((FACE as readonly string[]).includes(k) ? [34, 0.8] : /^[ab]\d$/.test(k) ? [32, 0.7] : /^[ab]/.test(k) ? [21, 0.55] : [17, 0.5]))[1]);
const PLATES: Record<number, string[]> = { 2: ['nut0', 'screw0'], 1: ['vest0', 'belly', 'vest1', 'back'] }, /** so many are seen flying, the rest is simply gone */ FLY = 2, SMALL = ['nut0', 'nut1', 'screw0', 'screw1'];
/** What he can throw or tip over; the road draws it from the first moment (it leaves his hand as it appears), so nothing is drawn here. */
const THROWS: readonly string[] = ['barrel', 'cart', 'log', 'beam'];
const CAPTIVE = srgb('#A3B4FF').convertLinearToSRGB(), LIGHT = srgb('#8FF4FF').convertLinearToSRGB();
const BRIGHT = srgb('#D6F0FF').convertLinearToSRGB();
const COLD = srgb('#7CCBFF');
/** Half of what his hands hold apart. */ const GRIP = 0.36, HANDS = ['ax', 'ay', 'az', 'bx', 'by', 'bz', 'pitch', 'sq'] as const;
const TAU = Math.PI * 2, near = (a: number) => a - TAU * Math.round(a / TAU);

/** The crown of his head in the world (the cap's own matrix) and how large he is drawn: the pot sent back lands there (cast/loot.ts). */
export const CROWN = { at: new Vector3(), turn: new Quaternion(), size: 1, live: false };
const makeThief: MakeThief = async () => {
  const B = await makeThiefBody(), { bone } = B, core = B.root, root = new Group(), world = new Group(), face = makeFace(), scarf = makeScarf(), fx = makeThiefFx();
  root.name = 'thief'; root.add(core, world, scarf.mesh, fx.mesh); bone.head.add(face.mesh); root.visible = false;
  // ───────────── what is remembered
  const want: Pose = { ...REST }, now: Pose = { ...REST }, speed = Object.fromEntries(KEYS.map((k) => [k, 0])) as Pose, scene: Scene = { t: 0, hero: 0, hp: 3, kind: 'barrel', left: 1, near: false, cut: -90, alarm: 0 };
  let act: Act | null = null, n = 0, mood: Thing['mood'] | null = null, giggle = false, jeers = 0, jokes = 0, joking = false, busy_ = false, fastest = 0, id = -1, lastT = 0, size = 1, lift = 0, turn = 0, rate = 34, flash = 0, power = 1, free = 0, lit = 0, freed = false, gone = false, blink = 1, nextBlink = 1.4, dart = 0, dx = 0, dy = 0, puff = 0, swing = 0, sway = 0, fresh = true, lone = false, aside = 0, work = 0, fling = 9, evaded = false, nearT = 0, closer = 0, worn = 0, limp = 0, seen = false, dropped = 0, hidden = 1;
  let loft = 0, late = 0, room = 0, /** the lamp his light flies to */ goal = -1; let pend = 0, side = -1, fell = 0; const from = new Vector3(); let what: Thing | null = null, stunt: Stunt | null = null, clock = 0; let bench = 0, seat = 1, hx = 0; const away = new Vector3(), base = new Vector3(), last = new Vector3(), start = new Vector3(), eye = new Quaternion(), bursts = new Vector3(), wind = new Vector3();
  interface Loose { b: Bone; v: Vector3; /** the blow itself, spent at once: ahead of him, outward */ push: Vector3; w: Vector3; age: number; r: number; keep: boolean } const loose: Loose[] = [];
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
    if (stunt) { stunt = null; scene.t = clock; rate = 34; } CROWN.live = false; act = null; mood = null; id = -1; jokes = 0; giggle = joking = busy_ = freed = gone = lone = false; free = lit = flash = lift = swing = sway = dropped = aside = work = nearT = closer = worn = limp = 0; power = 1; fastest = 0; loft = late = room = 0; fling = 9; pend = fell = 0; side = -1; evaded = false; bone.wrap.scale.setScalar(1); what = null; root.visible = false; for (const l of loose) { core.add(l.b); l.b.position.set(0, 0, 0); l.b.quaternion.identity(); l.b.scale.setScalar(1); } loose.length = 0; for (const k of SMALL) bone[k].scale.setScalar(0); core.add(bone.lamp); scarf.reset(); fx.clear();
  }
  /** A piece comes off where it is and flies on by itself. */
  function shed(name: string, sx: number, up: number, vz: number, blown = false) {
    const o = bone[name]; if (o.parent !== core) return; if (SMALL.includes(name)) { o.position.set(0.1 * sx, 0.1, 0.4); o.scale.setScalar(1.5); } world.attach(o); const i = loose.length; loose.push({ b: o, push: blown ? new Vector3(side * (KICK.x + (side < 0 ? 2.3 : 1.5)) - from.x, KICK.y - 0.5 - from.y, KICK.z - from.z) : new Vector3(), v: new Vector3(/* out over the parapets: the next thieves come down the middle */ sx * (5.6 + i % 3 * 0.7), up + (i * 0.37 % 1) * 1.4, vz - 1.2 + (i * 0.61 % 1) * 2.2), w: new Vector3(7 + i % 3 * 3, 5 * sx, 9 * sx), age: 0, r: SMALL.includes(name) ? 0.05 : 0.12, keep: name === 'lamp' });
  }
  /** The blade is there. */
  function hit(v: RoadView, o: Thing) {
    const hp = o.hp ?? 3, down = o.mood === 'down'; scene.hp = hp; side = base.x > -0.3 ? 1 : -1; /* his light flies to a lamp: he leaves on the other side */ if (!down && goal >= 0 && v.lamps[goal]) side = -v.lamps[goal].side; from.set(base.x, base.y, base.z - v.hero.z); begin(down ? 'down' : hp === 2 ? 'spin' : 'tumble'); play(act!, 0, Object.assign(want, REST), scene); struck(v, o); aside = 1; if (down) { start.copy(from); seat = side; bench = settle(v); }
  }
  /** Where the blow has sent him by now. */
  const kicked = (h: RoadView['hero'], to: Vector3) => { const e = 1 - Math.exp(-KICK.rate * Math.max(0, fling - BITE)); return to.set(lerp(from.x, side * (KICK.x - (act === 'down' ? 0.6 : side < 0 ? -0.85 : 0)), e), lerp(from.y, KICK.y + (act === 'down' ? 0.65 : 0), e), h.z + lerp(from.z, KICK.z, e) + KICK.on * Math.max(0, fling - BITE)); };
  function struck(v: RoadView, o: Thing) {
    flash = 1; scene.cut = o.degrees; now.sq = 0.6; speed.sq = 0; for (const k of FACE) now[k] = want[k]; const vz = v.hero.speed * 0.75; /* with the last one nothing but the lantern leaves him */ if (scene.hp > 0) for (let k = 2; k >= scene.hp; k--) PLATES[k].forEach((p, i) => { shed(p, side * (1 + 0.12 * i), 3.6, vz * 0.6, true); if (i >= FLY) bone[p].scale.setScalar(1e-4); }); lit = 1;
    fling = 0; if (scene.hp === 1) { scarf.let_go(side * 3.6, 5.5, vz + 3); bone.wrap.scale.setScalar(1e-4); }
    // short sparks where he was hit; the stars stay round his own head (below): the next thieves come from here
    for (let i = 0; i < 8; i++) { const w = i / 8 * TAU; fx.throw(Fx.spark, at.body, Math.cos(w) * 7, Math.sin(w) * 7, vz, 0.08, 0.2, INKS.cream, { add: 1, drag: 3 }); }
  }

  /** Where he lands: well ahead, still on the balustrade, and just before a lamp post, so that none stands before him. */
  function settle(v: RoadView) { const most = v.arenas[2] - ARENA - 4, to = Math.min(v.hero.z + 25, most); let at_ = to, d = 9; for (const l of v.lamps) if (l.side === -seat && l.z - 1.3 <= most && Math.abs(l.z - 1.3 - to) < d) { d = Math.abs(l.z - 1.3 - to); at_ = l.z - 1.3; } return at_; }

  /** Something on the road waits for an answer: then he only flies along, beside the road. */
  const live = (v: RoadView) => v.things.some((x) => x.kind !== 'thief' && (x.state === 'coming' || x.state === 'near'));
  function direct(v: RoadView, o: Thing) {
    const m = o.mood ?? 'flee';
    if (m !== mood) {
      const old = mood; mood = m; if (m === 'hurt' || m === 'down') { giggle = false; pend = CONTACT; scene.alarm = 1; }
      else if (m === 'tired') { begin('tired'); dropped = nearT = 0; late = v.hero.stumble > 0 || v.hero.act === 'hurt' ? 1 : 0; } else if (old === 'tired') begin(jeers++ % 2 ? 'nyah' : 'laugh');
      if (m === 'throw') { what = null; for (const x of v.things) if (THROWS.includes(x.kind) && x.state === 'coming' && (!what || x.left > what.left)) what = x; if (what) { scene.kind = what.kind; begin('throw'); play('throw', 0, Object.assign(want, REST), scene); /* his hands are on what he throws; the trunk hangs far above him, so there he swings up to the rope */ if (scene.kind !== 'beam') for (const k of HANDS) now[k] = want[k]; } else begin('whistle'); }
    }
    if (pend > 0) return; if (act === 'tired' && o.y < 1 && n > 0.3) begin('crawl'); if (!act) begin('look'); const A = ACTS[act!], over = n >= A.len, busy = live(v), cleared = busy_ && !busy; busy_ = busy;
    if (mood !== 'flee' && mood !== 'throw') { if (over) begin('look'); return; }
    // the road has just become empty: he laughs at who stumbled, shakes his fist at who did not, and goes for the next thing
    if (!busy && mood === 'flee') { if (cleared && (giggle || evaded)) { begin(giggle ? 'laugh' : 'fist'); giggle = evaded = false; joking = true; return; } if (over || A.soft || joking && n > 0.42) { joking = false; if (act !== 'heave') begin('heave'); } return; }
    // shortly before it reaches the player no jokes: he holds on to the loot
    let next = 9; for (const x of v.things) if (x.kind !== 'thief' && (x.state === 'coming' || x.state === 'near')) next = Math.min(next, x.left);
    if (act === 'gloat') { if (next > 1.3) begin('look'); return; } if (next < 0.9 && act !== 'throw' && act !== 'whistle') { begin('gloat'); return; }
    if (act === 'heave') begin('look'); if (over) begin(act === 'throw' ? JOKES[jokes++ % JOKES.length] : 'look');
  }

  /** Does he leave the middle to what comes? To the right of the picture (the big word stands on the left), until it is answered; knocked there by the blow that costs him his lanterns. */
  const works = () => act === 'heave' || (act === 'throw' || act === 'whistle') && n < WHEN.stays;
  const clears = (v: RoadView, o: Thing) => (o.mood !== 'tired' && !works() && live(v) ? 1 : 0);
  /** Where he is in the world: the rules say it; the lamp post, the lantern that lifts him and the ground say otherwise. */
  function place(v: RoadView, o: Thing | null, g: number) {
    if (stunt && o) { base.set(o.x, o.y, o.z); size = stunt.size; return; }
    const h = v.hero, far = base.z - h.z, k = clamp01((far + closer - NEAR) / (FAR - NEAR)); size = damp(size, lerp(1.12, LARGE, k), act === 'down' ? 9 : 5, g);
    if (act === 'down') { // he stays before us, beside the hero; then in a high arc over the roofs, and down on the balustrade far ahead
      const u = clamp01((n - WHEN.flies) / (WHEN.lands - WHEN.flies)); fling += g; kicked(h, base); size = damp(size, lerp(1.12, 1.45, u), 9, g);
      if (u > 0) { const y = BENCH.y + 0.40 * size, up = 6 * 4 * u * (1 - u) * (1 - 0.35 * u); base.set(lerp(base.x, seat * BENCH.x, /* inside the row of lamps until he comes down */ u ** 4), lerp(base.y, y, u) + up, lerp(base.z, bench, ease(u))); }
      if (n > WHEN.lands && (base.z < h.z - 3 || n > WHEN.end && v.at !== 'run')) gone = true; return;
    }
    if (!o) return; const spent = act === 'tired' || act === 'crawl', behind = what && what.state === 'coming' && what.z > o.z - 1 && o.z - h.z < 14 ? 1 : 0; lift = damp(lift, spent ? 0 : 0.95 * k + 0.9 * behind + 0.25, 5, g); sway = damp(sway, spent ? 1 : 0, spent ? 7 : 10, g); fling += g;
    // tired: beside his head, the lantern in both arms before him
    const pull = Math.max(0, o.z - h.z - 12) * 0.55; hx = fresh ? h.x : damp(hx, h.x, 9, g); base.set(lerp(o.x, hx + BESIDE.x + 0.22 * o.x, sway), o.y + lift + sway * BESIDE.up, o.z - pull * (1 - work) + sway * BESIDE.on); { // never behind the player: while they are in the air or down on the ground he hangs higher and further aside; after a stumble he waits above until the wood has fallen
      const high = h.y > 0.12 || h.act === 'jump' || h.act === 'duck' || h.act === 'hurt' || h.stumble > 0; loft = damp(loft, high ? 1 : 0, high ? 16 : 3.2, g); const wait = late * (1 - ease((n - 0.35) / 0.4)); base.x += sway * 0.55 * loft; base.y += sway * (0.55 * loft + 0.5 * Math.max(0, h.y) + 1.5 * wait); base.z += sway * (1.1 * loft + 5 * wait); }
    if (act === 'crawl') base.y = Math.max(0.68 * size, base.y);
    const W = WORN[scene.hp] ?? WORN[3], ahead = o.z - h.z, off = clamp01((ahead - 7) / 6), pot = !!what?.thrown && what.state === 'coming' && what.z > base.z - 1, calm = act === 'throw' ? 0.35 : 1, t = scene.t;
    work = damp(work, works() && !spent ? 1 : 0, act === 'heave' ? 7 : 9, g); aside = damp(aside, clears(v, o), spent ? 7 : fling < 0.9 ? 5 : 6, g); worn = damp(worn, spent ? 0 : W.wobble * off * calm, 6, g); limp = damp(limp, !spent && scene.hp === 1 ? off : 0, 6, g); closer = damp(closer, off * (pot ? W.pot : Math.max(0, ahead - pull - ASIDE.far) * aside + W.near * (1 - aside * 0.55)), 4.5, g);
    // beaten thieves leave past him on his side: he makes room
    let leaves = 0; for (const x of v.things) if (x.kind === 'bug' && x.state === 'cut' && x.since < 0.6 && x.x * side > -0.4) leaves = 1; room = damp(room, leaves, leaves ? 14 : 3, g);
    const w = ease(aside), idle = 1 - work; base.x = lerp(base.x, side * (ASIDE.x - 1.5 * room), w) + 0.55 * worn * Math.sin(t * 4.7) * idle; base.y += ASIDE.up * w * clamp01((ahead - closer - 3) / 8) - W.low * off * (spent ? 0 : 1) * (1 - 0.5 * w) * idle + 0.22 * worn * Math.sin(t * 7.9) * idle - 0.5 * limp * calm * cough(t) * idle; base.z -= closer * idle;
    base.y = lerp(base.y, o.y + WORK.up * size, work); base.z += WORK.back * size * work;
    // struck: at once outward and up, the thieves who come out of his arms have the road for themselves; he stays on that side until the road is empty
    if (pend <= 0 && fling < KICK.till + KICK.over) { kicked(h, c); base.lerp(c, 1 - ease((fling - KICK.till) / KICK.over)); } else if (side > 0 && aside < 0.03) side = -1;
  }

  /** The motor misses: down with a jerk, slowly up again. */
  const cough = (t: number) => { const u = t * 0.85 % 1; return u < 0.14 ? ease(u / 0.14) : 1 - ease((u - 0.14) / 0.6); };

  function update(v: RoadView, o: Thing | null, t: number, dt: number) {
    const hangs = act === 'down' && freed && v.part === 2 && v.hero.z < v.end - HOOK.z + 1; if (act === 'down' ? n > WHEN.end && !hangs : !o) { const done = o?.id; if (root.visible || act) clear(); if (done) { id = done; lone = true; } return; } if (!o) lone = true; else if (o.mood === 'down' && lone && act !== 'down') return; else if (o.id !== id && !(lone && act === 'down' && o.mood === 'down')) restart(v, o);
    let g = t - lastT; if (g < 0 || g > 0.5) g = Math.min(dt, 0.05); g = Math.min(g, 0.1); lastT = t; const game = g; if (pend > 0 && o) { pend -= dt; if (pend <= 0.004) { pend = 0; hit(v, o); } } if (pend > 0 || fling < 0.35) g = Math.max(g, Math.min(dt, 0.05)); if (act === 'down') fell += game; fastest = Math.max(fastest, v.hero.speed); n += g; scene.t += g; const s0 = scene;
    if (o) { if (stunt) { if (act !== stunt.act) begin(stunt.act); } else if (!fresh || o.mood !== mood) direct(v, o); s0.near = o.state === 'near'; if (o.mood === 'tired') { if (o.state === 'near') dropped = Math.max(dropped, o.left, 0.1); s0.left = dropped ? o.left / dropped : 1; } s0.hero = Math.max(-1, Math.min(1, (o.x - v.hero.x) * 0.35 + 0.15)); } const playing = act!;
    place(v, o, g);
    // ───────────── the act, and the springs that follow it
    for (const k of KEYS) want[k] = REST[k]; play(playing, n, want, s0); if (pend > 0) for (const k of FACE) now[k] = want[k]; stunt?.pose(want); const w = want;
    // only when he is spent the light burns before him; fleeing, he hides it behind his back: not yet to be struck
    nearT = s0.near ? nearT + g : 0; const does = v.hero.act; s0.alarm = pend > 0 || s0.near && (does === 'slash' || does === 'raise' || (nearT > 0.16 && nearT < 0.45 || nearT > 0.62 && nearT < 1.25) || s0.left < 0.24) ? 1 : 0; const offers = playing === 'tired' || playing === 'crawl' || playing === 'down' || playing === 'spin' || playing === 'tumble' || !!stunt; const holds = playing === 'gloat'; hidden = damp(hidden, offers ? 0 : 1, offers ? 20 : 7, g); if (!offers && !holds && playing !== 'hello' && playing !== 'check' && playing !== 'count' && playing !== 'nyah') { w.lx = -0.12; w.ly = 0; w.lz = -0.56; w.lr = 0.22; w.ls = 0.95; if (playing !== 'heave' && playing !== 'throw') { w.bg = 0; w.bx = -0.74; w.by = -0.28; w.bz = 0.12; w.b0 = w.b1 = w.b2 = 0.6; } } if (scene.hp < 3 && playing !== 'down' && playing !== 'spin' && !stunt) w.capR += 0.2;
    const vx = fresh || g <= 0 ? 0 : Math.max(-6, Math.min(6, (base.x - last.x) / g)); swing = damp(swing, vx, 7, g); if (playing !== 'down') { w.roll -= swing * 0.075; w.apart += Math.abs(swing) * 0.03; w.k0 += swing * 0.02; if (!stunt) { w.yaw += 0.4 * side * aside; w.roll += 0.2 * worn * Math.sin(s0.t * 4.7 + 0.9) + limp * (0.12 + 0.22 * cough(s0.t)); } }
    if (g > 0) { nextBlink -= g; if (nextBlink < 0) { nextBlink = 1.3 + Math.random() * 2.4; blink = 0; } blink = Math.min(1, blink + g / 0.15); dart -= g; if (dart < 0) { dart = 0.35 + Math.random() * 0.9; dx = (Math.random() - 0.5) * 0.24; dy = (Math.random() - 0.5) * 0.16; } }
    w.lookX = Math.max(-1, Math.min(1, w.lookX + dx)); w.lookY = Math.max(-1, Math.min(1, w.lookY + dy)); if (w.open > 0.5) w.open *= Math.abs(blink * 2 - 1) ** 0.7;
    if (fresh) for (const k of KEYS) if (k !== 'y') now[k] = w[k]; const steps = Math.max(1, Math.ceil(g * 130)), d = g / steps, quick = playing === 'throw' ? (scene.kind === 'beam' ? 0.9 : 1.45) : playing === 'spin' || playing === 'tumble' || playing === 'down' ? 1.35 : 1;
    for (let i = 0; i < KEYS.length; i++) { const k = KEYS[i], om = OMEGA[i] * quick, z = 2 * ZETA[i] * om; let x = now[k], u = speed[k]; const to = w[k]; for (let j = 0; j < steps; j++) { u += ((to - x) * om * om - u * z) * d; x += u * d; } now[k] = x; speed[k] = u; }
    if (playing === 'spin') now.capT = w.capT; else now.capT = speed.capT = 0; if (playing === 'tumble') now.pitch = w.pitch;
    if (playing === 'down') { if (n < WHEN.lands) now.pitch = w.pitch; else { now.pitch = 0; now.yaw = lerp(now.yaw, Math.max(-1.15, Math.min(1.15, Math.atan2(base.x - v.hero.x, base.z - v.hero.z + 3))), 1 - Math.exp(-14 * g)); } } const p = now, sq = Math.max(0.35, p.sq), thin = 1 / Math.sqrt(sq); flash = Math.max(0, flash - dt / 0.13);
    // ───────────── the body in the world
    core.position.set(base.x - p.x * size, base.y + p.y * size + (sq - 1) * 0.3 * size, base.z - p.z * size); if (g === 0 && dt > 0 && flash > 0) { core.position.x += (Math.random() - 0.5) * 0.09; core.position.y += (Math.random() - 0.5) * 0.09; } core.quaternion.copy(turned(q, p.pitch, Math.PI + p.yaw, -p.roll)); core.scale.set(size * thin * (1 - p.flat), size * sq, size * thin); if (gone) core.scale.setScalar(1e-4); 
    for (const k of ['body', 'belly', 'back', 'vest0', 'vest1'] as const) if (bone[k].parent === core) bone[k].position.set(0, 0, 0);
    // head: turns on the neck, the cap sits loosely on it
    turned(qh, p.hx, p.hy, -p.hr); a.set(0, 0.46, 0).applyQuaternion(qh); const H = bone.head; H.position.set(a.x, 0.40 + p.up + a.y, a.z * 0.8); H.quaternion.copy(qh); bone.wrap.position.set(0, 0.385, 0); bone.wrap.quaternion.identity().slerp(qh, 0.35);
    turned(qc, p.capP, p.capT, -p.capR).premultiply(qh); a.set(0, p.capY, p.capZ).applyQuaternion(qh); bone.cap.position.copy(H.position).add(a); bone.cap.quaternion.copy(qc); a.copy(TOP).applyQuaternion(qc); bone.stem.position.copy(bone.cap.position).add(a); bone.stem.quaternion.copy(qc).multiply(turned(q, STEM, 0, 0)); a.set(0, 0.19, 0).applyQuaternion(bone.stem.quaternion); bone.hub.position.copy(bone.stem.position).add(a);
    rate = damp(rate, playing === 'tired' ? 6 + 9 * Math.max(0, Math.sin(s0.t * 7.3)) * Math.max(0, Math.sin(s0.t * 2.9)) : playing === 'crawl' ? 0.6 : playing === 'spin' || playing === 'tumble' ? 9 : playing === 'down' ? 2 : stunt ? 34 : scene.hp === 1 ? 10 - 5 * cough(s0.t) : WORN[scene.hp]?.rate ?? 34, 9, g); turn = (turn + rate * g) % TAU; bone.hub.quaternion.copy(bone.stem.quaternion).multiply(turned(q, 0, turn, 0));
    const blur = clamp01((rate - 13) / 6); SIDES.forEach((s, i) => { const o_ = bone[`blade${i}`]; o_.position.copy(bone.hub.position); o_.quaternion.copy(bone.hub.quaternion).multiply(turned(q, 0, s > 0 ? 0 : Math.PI, 0)).multiply(turned(ql, 0, 0, -Math.max(p.droop * (i ? 0.95 : 0.6), i * 1.25 * limp))); o_.scale.setScalar(Math.max(0.001, 1 - blur)); });
    onVisor(p.mouthX + 0.1, p.mouthY - Math.max(0, p.gape) * 0.45, 1.01, a); const tongue = bone.tongue; a.applyQuaternion(qh); tongue.position.copy(H.position).add(a); tongue.quaternion.copy(qh).multiply(turned(q, -0.42 + 0.16 * Math.sin(s0.t * 10.5), 0, 0.12 * Math.sin(s0.t * 5))); const lick = Math.max(0.001, p.out); tongue.scale.set(1.15 * Math.min(1, lick * 3), 1.15 * lick, 1.15 * Math.min(1, lick * 3)); p.gape = Math.max(0, p.gape);
    // ───────────── the lantern, while he has it
    const L = bone.lamp; if (L.parent === core && playing === 'down') { world.attach(L); L.scale.setScalar(size * 1.12); /* knocked down and out of his arms: his face is free */ L.position.x -= side * 0.34 * size; L.position.y -= 0.36 * size; for (let i = 0; i < 5; i++) fx.throw(Fx.drop, at.lantern, (i - 2) * 1.1, 2.2, v.hero.speed * 0.8, 0.09, 0.5, INKS.sweat, { fall: 8 }); }
    if (L.parent === core) { L.position.set(p.lx, p.ly, p.lz); L.quaternion.copy(turned(ql, p.lp, p.lt, -p.lr)); L.scale.set(p.ls / (thin * thin) ** 0.5, p.ls / Math.sqrt(sq), p.ls / thin); }
    // ───────────── arms and legs; the first moments his hands go with the thing
    const grip = playing === 'throw' && what && what.kind !== 'cart' && what.kind !== 'beam' ? 1 - ease((n - WHEN.away) / 0.1) : 0; if (grip > 0) core.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const s = SIDES[i], A = i ? 'b' : 'a', on = i ? p.bg : p.ag; g3.set(s * p.gx, p.gy, p.gz).multiplyScalar(p.ls); if (L.parent === core) g3.applyQuaternion(ql).add(L.position); else g3.set(s * 0.5, 0.9, 0.3);
      const to = i ? b : c; to.set(p[`${A}x`], p[`${A}y`], p[`${A}z`]).lerp(g3, clamp01(on)); const wrist = hands[i].copy(to); if (grip > 0.01 && what) { g3.set(what.x - s * GRIP * size, what.y + 0.08 * size, what.z - 0.02 * size); core.worldToLocal(g3); to.lerp(g3, grip); wrist.copy(to); } const held = clamp01(on); pole.set(s * (1 + held * 0.6), -0.55, -0.45 + held * 0.25); palm.set(-s * held, 0.2 * held, 1 - held * 0.7); a.set(s * 0.435, 0.12, 0); const shoulder = shoulders[i].copy(a); reach(bone[`upper${i}`], bone[`fore${i}`], shoulder, wrist, palm);
      const hnd = bone[`hand${i}`]; hnd.position.copy(wrist); hnd.quaternion.copy(bone[`fore${i}`].quaternion).multiply(turned(q, p[`${A}b`] - held * 0.75, s * p[`${A}t`], 0)); hnd.scale.setScalar(1.18);
      for (let k = 0; k < 3; k++) { const fi = bone[`finger${i}${k}`], curl = p[`${A}${k as 0 | 1 | 2}`]; a.set((k - 1) * 0.066 * s, -0.135, 0.006).multiplyScalar(1.18).applyQuaternion(hnd.quaternion); fi.position.copy(wrist).add(a); fi.quaternion.copy(hnd.quaternion).multiply(turned(q, -curl * 1.9, 0, (k - 1) * 0.24 * s * (1 - clamp01(curl)))); fi.scale.set(1.18, 1.18 * (1.45 - 0.45 * clamp01(curl * 2)), 1.18); }
      const th = bone[`thumb${i}`]; a.set(-0.085 * s, -0.06, 0.02).multiplyScalar(1.18).applyQuaternion(hnd.quaternion); th.position.copy(wrist).add(a); th.quaternion.copy(hnd.quaternion).multiply(turned(q, -p[`${A}3`] * 0.9, 0, -s * (1.0 - 0.8 * clamp01(p[`${A}3`])))); th.scale.setScalar(1.18);
      const kick = i ? p.k1 : p.k0, leg = bone[`leg${i}`], boot = bone[`boot${i}`]; leg.position.set(s * 0.175, -0.35, 0); leg.quaternion.copy(turned(q, -kick, 0, s * p.apart)); a.set(0, -0.19, 0).applyQuaternion(leg.quaternion); boot.position.copy(leg.position).add(a); boot.quaternion.copy(leg.quaternion).multiply(turned(q, -0.12 + kick * 0.25 - speed[i ? 'k1' : 'k0'] * 0.02, s * 0.15, 0));
    }
    core.updateMatrixWorld(true); B.look.uHot.value = 1;
    // ───────────── what flies by itself
    for (let i = 0; i < loose.length; i++) { const l = loose[i]; l.age += g; l.v.y -= 11 * g; l.b.position.addScaledVector(l.v, g); const gone_ = 1 - Math.exp(-30 * g); l.b.position.addScaledVector(l.push, gone_); l.push.multiplyScalar(1 - gone_); if (l.b.position.y < l.r) { l.b.position.y = l.r; if (l.v.y < -1) { l.v.y *= -0.4; l.v.x *= 0.7; l.v.z *= 0.55; l.w.multiplyScalar(0.6); } else { l.v.set(0, 0, 0); l.w.set(0, 0, 0); } } l.b.quaternion.premultiply(turned(q, l.w.x * g, l.w.y * g, l.w.z * g)); if (l.age > 0.7 && !l.keep) l.b.scale.multiplyScalar(Math.exp(-9 * g)); }
    // the lantern: up and ahead at once, alone over the middle of the street; free, it runs down the street and goes out over the end of it
    if (L.parent === world && playing === 'down') {
      const s = fell - WHEN.burst; L.quaternion.slerp(q.identity(), 1 - Math.exp(-5 * g)); if (!freed) { /* first just out of his reach, on the side to which he does not fly */ if (n < BITE) { L.position.z += v.hero.speed * game; } else { const grab = n < WHEN.flies; L.position.x = damp(L.position.x, grab ? start.x - side * 0.95 : 0, grab ? 13 : 4, g); L.position.y = damp(L.position.y, (grab ? 3.7 : 4.1) + 0.1 * Math.sin(n * 5), grab ? 13 : 6, g); L.position.z += v.hero.speed * game; L.position.z = damp(L.position.z, v.hero.z + (grab ? 3.8 : 8), 5, g); } away.copy(L.position); L.scale.setScalar(size * lerp(1.12, 1.8, ease(n / 0.4)) * (1 + 0.04 * Math.sin(n * 40))); }
      else { // down the street before him, low enough to stay before the houses; over the doors of the gate it hooks itself in and swings to rest
        const k = clamp01(s / HOOK.flight), e = ease(k), c_ = Math.max(0, s - HOOK.flight), rock = c_ > 0 ? 0.2 * Math.sin(c_ * 5.2) * Math.exp(-1.5 * c_) : 0; L.position.set(0, lerp(away.y, HOOK.y, e) - 0.5 * Math.sin(Math.PI * k), lerp(away.z, v.end - HOOK.z, e)); L.scale.setScalar(lerp(1.45 * 1.8, HOOK.size, e) * (1 + 0.12 * Math.sin(Math.min(1, c_ / 0.3) * Math.PI))); L.quaternion.copy(turned(q, 0, 0, rock)); L.position.x = Math.sin(rock) * 0.5 * HOOK.size;
      }
    }
    // ───────────── the light
    const call = playing === 'tired' || playing === 'crawl' ? 1 : 0; free = damp(free, playing === 'down' ? 1 : call * 0.95, call ? 18 : 7, g); lit = damp(lit, 0, 4, g); const beat = call * (0.5 + 0.5 * Math.sin(s0.t * 5.2)); const hung = fell - WHEN.burst - HOOK.flight; power = freed ? hung < 0 ? 1.6 : 1.7 + 0.8 * ease(hung / 0.12) * Math.exp(-2.2 * hung) + 0.05 * Math.sin(s0.t * 2.6) : damp(power, playing === 'down' ? 1.7 + n * 0.5 : 0.95 + call * 0.55 + 0.35 * beat + lit * (0.5 + 0.5 * Math.sin(s0.t * 60)) + 0.07 * Math.sin(s0.t * 11), 14, g); const shine = (stunt ? stunt.shine : 1) * lerp(1, 0.22, hidden), blaze = call * free * (1 - hidden);
    L.updateMatrixWorld(true); if (!freed) { at.lantern.set(0, -0.02, 0).applyMatrix4(L.matrixWorld); } const U = B.light; U.uT.value = s0.t; U.uPower.value = power * shine; U.uFree.value = playing === 'down' && !freed ? clamp01(fell / WHEN.burst) : 0; U.uShake.value = clamp01(Math.abs(swing) * 0.2 + (playing === 'spin' ? 1 : 0) + lit); U.uColor.value.copy(CAPTIVE).lerp(LIGHT, free).lerp(BRIGHT, 0.35 * blaze); U.uFull.value = playing === 'down' ? 0.75 : blaze; if (freed) U.uColor.value.copy(LIGHT).lerp(BRIGHT, 0.35); B.look.uLampC.value.copy(U.uColor.value).convertSRGBToLinear(); B.look.uLampP.value = Math.min(1.2, power * (0.85 - 0.25 * blaze)) * (1 - 0.6 * Math.min(1, lit)); /* lighter for two pictures, no fading; face and pose stay to be read */ const white = flash > 0.7 ? 0.3 : 0; B.look.uFlash.value = white; face.uniforms.uFlash.value = white; face.uniforms.uT.value = s0.t; face.show(p);
    // ───────────── small drawn things
    fx.begin(); if (seen) fx.face(eye); if (playing !== 'down') { a.copy(core.position); a.y += 0.45 * size; a.z += 0.9 * size; fx.spot(Fx.glow, a, 2.1 * size, INKS.violet, 0.3 - 0.2 * free, 1); } const hue = tint.copy(U.uColor.value).convertSRGBToLinear();
    if (seen && playing === 'down' && !freed) { const k = ease(n / 0.3); fx.spot(Fx.glow, at.lantern, size * 2.1 * k, hue, 0.6, 1); fx.spot(Fx.glow, at.lantern, size * 0.9 * k, hue, 0.8, 1); }
    if (seen) { if (freed) { at.lantern.setFromMatrixPosition(L.matrixWorld); a.copy(at.lantern); a.z += 0.9; fx.spot(Fx.glow, a, 2.6 + 1.2 * Math.max(0, power - 1.7), hue, 0.36 * power, 1); /* the light in the glass */ a.z -= 1.9; fx.spot(Fx.glow, a, 0.42 * L.scale.x, hue, 0.4, 1); } if (!freed && blaze < 0.5) { a.copy(at.lantern); a.z += 0.5 * size; fx.spot(Fx.glow, a, size * (0.95 + 0.35 * power) * shine, hue, 0.34 * Math.min(1.4, power), 1); fx.spot(Fx.glow, at.lantern, size * 0.4 * shine, hue, 0.22 * Math.min(1.3, power), 1); } }
    // spent: as bright as the lights of the others, before his belly, a halo behind him too
    if (seen && blaze > 0.05) { a.copy(at.lantern); a.z += 0.9 * size; fx.spot(Fx.glow, a, size * 1.9, COLD, 0.2 * blaze, 1); /* before the panes a breath of light, over his hands and belly */ a.copy(at.lantern); a.z -= 0.62 * size; fx.spot(Fx.glow, a, size * 0.8, COLD, 0.2 * blaze, 1); }
    at.head.setFromMatrixPosition(bone.head.matrixWorld); CROWN.at.set(0, 0.56, 0).applyMatrix4(bone.cap.matrixWorld); bone.cap.getWorldQuaternion(CROWN.turn); CROWN.size = size; CROWN.live = true; at.body.setFromMatrixPosition(core.matrixWorld);
    if (gone) CROWN.live = false; 
    if (blur > 0 && !gone) { a.setFromMatrixColumn(bone.hub.matrixWorld, 0).setLength(0.68 * size); b.setFromMatrixColumn(bone.hub.matrixWorld, 2).setLength(0.68 * size); c.setFromMatrixPosition(bone.hub.matrixWorld); fx.card(Fx.blades, c, a, b, INKS.blade, 0.8 * blur, 0, 0, s0.t * 9); }
    const dizzy = Math.max(p.star, p.spiral); if (dizzy > 0.3 && !gone) for (let i = 0; i < 3; i++) { const u = s0.t * 5.5 + i * TAU / 3; a.copy(at.head); a.x += Math.cos(u) * 0.6 * size; a.y += (0.72 + Math.sin(u * 2) * 0.05) * size; a.z += Math.sin(u) * 0.5 * size; fx.spot(Fx.star, a, 0.1 * size * dizzy, i % 2 ? INKS.orchid : INKS.cream, 1, 0, u * 0.7); }
    if (g > 0) {
      puff -= g; const vz = v.hero.speed;
      if (playing === 'tired' && puff < 0) { puff = 0.2; if (Math.sin(s0.t * 2.9) > 0.55) { a.setFromMatrixPosition(bone.hub.matrixWorld); fx.throw(Fx.puff, a, (Math.random() - 0.5) * 0.8, 1.1, vz * 0.75, 0.2 * size, 0.6, INKS.smoke, { grow: 1, turn: Math.random() * 6, drag: 1 }); } if (n > 0.6) { const s = Math.random() < 0.5 ? 1 : -1; a.copy(at.head); a.x += s * 0.55 * size; a.y += 0.3 * size; a.z -= 0.2; fx.throw(Fx.drop, a, s * (0.7 + Math.random()), 1.8, vz, 0.085 * size, 0.6, INKS.sweat, { fall: 7, turn: -s * 0.4 }); } }
      if (limp > 0.5 && puff < 0 && cough(s0.t) > 0.45) { puff = 0.1; a.setFromMatrixPosition(bone.hub.matrixWorld); fx.throw(Fx.puff, a, (Math.random() - 0.5) * 0.8, 1, vz * 0.75, 0.15 * size, 0.7, INKS.soot, { grow: 1, turn: Math.random() * 6, drag: 1 }); }
      if (playing === 'crawl' && puff < 0) { puff = 0.11; a.set(base.x + Math.sin(s0.t * 17) * 0.2, 0.1, base.z + 0.1); fx.throw(Fx.puff, a, (Math.random() - 0.5), 0.7, vz * 0.2, 0.15, 0.45, INKS.smoke, { grow: 1, turn: Math.random() * 6 }); }
      if (playing === 'fist' && puff < 0) { puff = 0.26; a.copy(at.head); a.x += 0.35 * size; a.y += 0.75 * size; fx.throw(Fx.puff, a, -0.4, 1.4, vz, 0.13 * size, 0.45, INKS.cream, { grow: 0.8, turn: Math.random() * 6 }); }
      if ((playing === 'laugh' || playing === 'nyah') && puff < 0) { puff = 0.3; a.copy(at.head); a.x -= 0.75 * size * (Math.random() < 0.5 ? 1 : -1); a.y += 0.35 * size; fx.throw(Fx.note, a, (a.x - at.head.x) * 0.8, 1.1, vz, 0.14 * size, 0.7, INKS.cream, { turn: (Math.random() - 0.5) * 0.7, spin: 0.8 }); }
      if (playing === 'down') {
        if (!freed && fell >= WHEN.burst) { freed = true; bursts.copy(at.lantern); shed('lamp', 0, 0, 0); fx.throw(Fx.glow, bursts, 0, 0, vz * 0.4, 2.6, 0.5, INKS.light, { add: 1, grow: 0.8, alpha: 0.6 }); }
      }
    }
    fx.end(g);
    // ───────────── the scarf
    if (fresh) last.copy(core.position); else scarf.carry((core.position.x - last.x) * 0.8, (core.position.y - last.y) * 0.75, core.position.z - last.z); last.copy(core.position); a.set(0.33, 0.40, -0.26).applyMatrix4(core.matrixWorld); b.set(1, 0.1, -0.5).applyQuaternion(core.quaternion).normalize(); const air = 0.55 + v.hero.speed * 0.07; wind.set(b.x * 0.9 * air - swing * 0.12, playing === 'down' ? -1.4 : 0.42 * air, -0.35 * air); scarf.update(a, b, wind, size, s0.t, g); if (gone) scarf.mesh.visible = false; fresh = false;
  }
  const hands = [new Vector3(), new Vector3()], shoulders = [new Vector3(), new Vector3()], palm = new Vector3(), tint = srgb('#fff');
  clear();
  return {
    root, update, get stunt() { return stunt; }, set stunt(s) { if (s && !stunt) clock = scene.t; stunt = s; }, get freed() { return freed; }, get act() { return act; }, get triangles() { return B.triangles + 600; },
    point(k, o) { return o.copy(freed && k === 'lantern' ? bursts : at[k]); },
    onEvent(ev: RoadEvent) { if (!act || act === 'down') return; if (ev.type === 'cut' && ev.kind === 'thief') goal = -1; else if (ev.type === 'lamp' && goal < 0) goal = ev.index; if (ev.type === 'stumble') { giggle = true; evaded = false; } else if (ev.type === 'evade') evaded = true; },
    reset: clear,
  } as Thief;
};
export default makeThief;
