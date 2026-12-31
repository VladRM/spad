/**
 * Carabusul, the Beetle with the hammer (blender/garzi_hammer.py): act and blow -> pose (hammer-pose.ts) -> springs -> bones of one skinned mesh (hammer-skin.ts).
 *   weight   the pose itself is quick and clear; the mass comes from springs on top: shell, belly, head and loose plates arrive late and ring on.
 *   blows    a function of the seconds left until the touch, so the hammer is where it hurts exactly at 0, whatever length the warning has.
 *   changes  every new act starts from the pose that was last on the screen.
 *   plates   belly armour, belt, helmet: they fly off in the world, bounce, and shrink away; cream belly, spotted shorts and a bald head stay behind.
 * Costs: one draw call, one more for the shadow, one for the glow around the hammer while it is golden.
 */
import { AdditiveBlending, CanvasTexture, Matrix4, Object3D, Quaternion, Sprite, SpriteMaterial, Vector3 } from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, srgb } from '../../joc/art/load.ts';
import type { GuardRig, MakeGuard } from '../look.ts';
import { BLOW } from '../tuning.ts';
import type { GuardsView, GuardView } from '../types.ts';
import { AT, BACK, BUMP, CHEER, DAZE, FLAT, HUFF, IDLE, mixInto, PAT, POP, PROUD, QUAKE, REAR, REEL, SIT, SIZE, SLAM, SORRY, SPIN, TRIP, TUG, TUG2, WHIRL, type Blow3, type Both, type Pose } from './hammer-pose.ts';
import { makeSkin, type Piece } from './hammer-skin.ts';

const TAU = Math.PI * 2, HIP = new Vector3(0, 0.74, 0), MIDDLE = new Vector3(0, 1.15, 0), UP = new Vector3(0, 1, 0), SHOULDER = [0.64, 1.25, 0.54] as const, HIPS = [0.42, 0.68, 0.04] as const;
const ARM = [0.66, 0.62] as const, LEG = [0.3, 0.28] as const, HEAD_Y = 1.4, FACE_Z = 0.82;
const FAR: Record<string, number> = { plate1: 12, plate2: 18, plate3: 24 };
const CALM = srgb('#6E6470'), GOLD = srgb('#FFC02C'), HOT = srgb('#FFF6D8'), EYE = srgb('#FFE6BE'), LAMP = srgb('#8A5A3C'), RIM = srgb('#FF9C5A');
const SETS: Partial<Record<string, Blow3>> = { slam: SLAM, quake: QUAKE, spin: SPIN };
const out3 = (x: number) => 1 - (1 - clamp01(x)) ** 3, hash = (n: number) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };

const makeHammer: MakeGuard = async () => {
  const m = await loadModel('garzi/hammer'), root = new Object3D(), fig = new Object3D(), body = new Object3D(); root.name = 'guard-hammer'; fig.name = 'fig'; root.add(fig); fig.add(body); body.rotation.order = 'YXZ';
  // ── bones: the piece of the model, what it hangs on, where
  const pieces: Piece[] = [], bone: Record<string, Object3D> = { body }, rest: Record<string, Vector3> = { body: HIP.clone() };
  const hang = (name: string, piece: string, on: Object3D, at: Vector3, shadow: Piece['shadow'] = false, light = 0) => { const o = new Object3D(); o.name = name; o.position.copy(at); on.add(o); bone[name] = o; rest[name] = at.clone(); pieces.push({ from: m.part(piece), bone: o, light, shadow }); return o; };
  pieces.push({ from: m.part('body'), bone: body, light: 3, shadow: 'ball' });
  /** In the model rest() is relative to the parent; pieces that fly stand FAR aside. */
  const own = (n: string) => m.rest(n).clone().setX(m.rest(n).x - (FAR[n] ?? 0));
  const head = hang('head', 'head', body, own('head'), 'ball'), eye = hang('eye', 'eye', head, own('eye'), false, 1); head.rotation.order = 'YXZ'; eye.scale.x = 1.62;
  const pupil = hang('pupil', 'pupil', eye, own('pupil')), swirl = hang('swirl', 'swirl', eye, own('swirl')), lid = hang('lid', 'lid', head, own('lid')), low = hang('low', 'low', head, own('low')), jaw = hang('jaw', 'jaw', head, own('jaw')), tuft = hang('tuft', 'tuft', head, own('tuft'));
  const under = (n: string) => own(n).sub(HIP), helmet = hang('plate3', 'plate3', head, under('plate3').sub(own('head')), 'ball'), belly = hang('plate1', 'plate1', body, under('plate1')), belt = hang('plate2', 'plate2', body, under('plate2')), brow = hang('brow', 'brow', helmet, m.rest('brow').clone());
  const both = (n: string, on: Object3D, shadow: Piece['shadow'] = false) => (['R', 'L'] as const).map((s) => hang(`${n}_${s}`, `${n}_${s}`, on, own(`${n}_${s}`), shadow));      // [0] at +x
  const shells = both('shell', body, 'ball'), wings = both('wing', body), minis = both('mini', body);
  const limb = (n: string, shadow: Piece['shadow'] = 'ball') => [0, 1].map((i) => hang(`${n}${i}`, n, fig, new Vector3(), shadow));
  const upper = limb('upper'), fore = limb('fore'), fist = limb('fist'), palm = limb('palm', false), thigh = limb('thigh', false), shin = limb('shin', false), foot = limb('foot');
  const hammer = hang('hammer', 'hammer', fig, new Vector3(), 'box', 2), tears = [0, 1, 2, 3].map((i) => hang(`tear${i}`, 'tear', head, new Vector3()));
  const skin = makeSkin(pieces, 3); root.add(skin.mesh, skin.shade);
  const halo = new Sprite(new SpriteMaterial({ map: softDot(), color: GOLD, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); halo.position.set(0, HEAD_Y, 0); halo.scale.setScalar(3); hammer.add(halo);

  // ── state
  const now: Pose = new Float64Array(SIZE), from: Pose = new Float64Array(SIZE), want: Pose = new Float64Array(SIZE), tmp: Pose = new Float64Array(SIZE), first: Pose = new Float64Array(SIZE); now.set(IDLE.p);
  const fresh = () => ({ squash: springy(0, 260, 9), pitch: springy(0, 130, 7), roll: springy(0, 110, 6), nod: springy(0, 120, 6), cock: springy(0, 120, 6), belly: springy(0, 300, 7), shake: springy(0, 900, 7), shell: [springy(0, 150, 6), springy(0, 130, 6)] });
  let spring = fresh();
  let key = '', id = -1, plates = -1, struck = 1e9, touched = -9, landed = false, side: 1 | -1 = 1, gold = 0, blink = 2, lookX = 0, lookY = 0, shellWas = 0, hopped = -1, dizzy = 0, sorry = false, soften = 0, facing = NaN, far = 3.3, flashed = 9;
  interface Loose { o: Object3D; on: Object3D; at: Vector3; age: number; v: Vector3; w: Vector3; low: number }
  const loose: Loose[] = [belly, belt, helmet].map((o) => ({ o, on: o.parent!, at: o.position.clone(), age: -1, v: new Vector3(), w: new Vector3(), low: 0.3 })), order = loose;           // plates 3 -> 2 loses [0], 2 -> 1 [1], 1 -> 0 [2]
  const A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), J = new Vector3(), X = new Vector3(), Yv = new Vector3(), Z = new Vector3(), M = new Matrix4(), Q = new Quaternion(), pole = new Vector3();

  const wear = (n: number) => { loose.forEach((l, i) => { if (l.age >= 0 || !l.o.parent) { l.age = -1; l.on.add(l.o); } l.o.position.copy(l.at); l.o.quaternion.identity(); l.o.scale.setScalar(2 - i < n ? 1 : 0); }); plates = n; };
  /** Off it goes, where it was on the screen, up and away to the side of the blow. */
  const shed = (i: number, g: GuardView) => {
    const l = order[i]; if (l.age >= 0 || !l.o.parent) return; l.o.updateWorldMatrix(true, false); l.o.matrixWorld.decompose(A, Q, B); l.on.remove(l.o); l.o.position.copy(A); l.o.quaternion.copy(Q); l.o.scale.setScalar(1); l.age = 0;
    const s = i === 1 ? -side : side, sn = Math.sin(g.yaw), c = Math.cos(g.yaw), out = i === 2 ? 1.0 : 2.7, ahead = i === 2 ? -0.6 : 1.1;
    l.v.set(c * s * out + sn * ahead, i === 2 ? 8.2 : 6.2, -sn * s * out + c * ahead); l.w.set(4 + i, s * 5, -s * (i === 2 ? 5 : 8)); l.low = i === 2 ? 0.55 : 0.3; spring.squash.kick(3); spring.belly.kick(4);
  };
  const fly = (dt: number) => {
    for (const l of loose) if (l.age >= 0) {
      l.age += dt; l.v.y -= 19 * dt; l.o.position.addScaledVector(l.v, dt); A.copy(l.w); const w = A.length(); if (w > 0.01) l.o.quaternion.premultiply(Q.setFromAxisAngle(A.divideScalar(w), w * dt));
      if (l.o.position.y < l.low && l.v.y < 0) { l.o.position.y = l.low; l.v.y *= l.v.y < -1.5 ? -0.42 : 0; l.v.x *= 0.6; l.v.z *= 0.6; l.w.multiplyScalar(l.v.y > 0 ? 0.55 : 0.8); }
      l.o.scale.setScalar(Math.max(0.0001, 1 - ease((l.age - 1.7) / 0.35))); l.o.updateMatrixWorld(true);
    }
  };

  // ───────────────────────── what he does
  const S = (b: Both) => (side > 0 ? b.p : b.m);
  const add = (f: keyof typeof AT, v: number, i = 0) => { want[AT[f] + i] += v; };
  /** Winding up: out of whatever he was doing, through `pre`, into the held silhouette; there he pulls a little farther and trembles, more and more. */
  function wind(g: GuardView, W: Blow3, t: number) {
    const left = until(g); if (left < W.quick) { drop(W, left); return; }
    const total = g.since + left - W.quick, go = Math.min(0.46, total * 0.5), s = g.since, cut = go * (g.blow === 'quake' ? 0.42 : 0.36), rush = total < 0.55;
    if (s < go) { if (rush) mixInto(want, from, S(W.wind), ease(s / go)); else if (s < cut) mixInto(want, from, S(W.pre), ease(s / cut)); else mixInto(want, S(W.pre), S(W.wind), g.blow === 'quake' ? ease((s - cut) / (go - cut)) : out3((s - cut) / (go - cut))); }
    else want.set(S(W.wind));
    const pull = ease((s - go * 0.8) / Math.max(0.2, total - go * 0.8)), shake = Math.sin(t * 61) * 0.016 * pull, last = ease(1 - (left - W.quick) / 0.12) * (total > 0.5 ? 1 : 0);
    if (g.blow === 'slam') { add('grip', shake * 1.3); add('grip', 0.06 * pull + 0.08 * last, 1); add('grip', -0.1 * pull - 0.12 * last, 2); add('dir', -0.16 * pull - 0.2 * last, 2); add('bend', -0.09 * pull - 0.06 * last); add('hip', 0.05 * last, 1); add('tilt', Math.sin(t * 5) * 0.05 * (1 - pull)); add('shell', 0.25 * pull); }
    else if (g.blow === 'spin') { add('grip', 0.1 * pull * side + shake); add('grip', shake, 1); add('dir', -0.22 * pull - 0.2 * last, 2); add('twist', (0.22 * pull + 0.16 * last) * side); add('hip', -0.08 * pull, 1); add('tilt', -0.05 * pull * side); add('shell', 0.3 * pull); }
    else { // hanging in the air is hard work
      const up = ease((s - cut) / Math.max(0.1, go - cut)), w = Math.sin(t * 9.5) * up; add('lift', w * 0.05 + 0.1 * pull + 0.1 * last); add('tilt', Math.sin(t * 6.3) * 0.07 * up); add('hip', Math.sin(t * 6.3 + 0.6) * 0.05 * up); add('foot0', Math.sin(t * 19) * 0.1 * up, 2); add('foot1', -Math.sin(t * 19) * 0.1 * up, 2); add('foot0', Math.cos(t * 19) * 0.07 * up, 1); add('foot1', -Math.cos(t * 19) * 0.07 * up, 1); add('grip', shake); want[AT.mini] = 0.6 * up;
    }
    want[AT.eyeX] += (1 - pull) * 0.25 * side * (g.blow === 'quake' ? 0 : 1); want[AT.lid] = lerp(want[AT.lid], 0.4, last);
  }
  /** Down it comes; 0 seconds left = there. */
  function drop(W: Blow3, left: number) { const k = clamp01(1 - left / W.quick); mixInto(want, S(W.wind), S(W.hit), k * (0.45 + 0.55 * k)); if (W === SLAM) { add('grip', 0.35 * bump(k), 1); add('grip', 0.25 * bump(k), 2); } }
  const SENT = (g: GuardView) => (g.blow === 'quake' ? BLOW.quake.fly : 0);
  const until = (g: GuardView) => (g.act === 'warn' ? g.left - SENT(g) : g.act === 'strike' && g.blow !== 'quake' ? g.left : 0);

  function after(g: GuardView, W: Blow3, s: number, t: number, v: GuardsView) {
    const len = g.act === 'after' ? (g.k > 0.001 ? g.since / g.k : 9) : 9, rest = g.act === 'after' ? len - g.since : 9;
    for (const o of v.guards) if (o.id !== g.id && o.act === 'stunned' && o.hurt.by === 'friend' && o.hurt.since < 300) sorry = true;
    if (sorry && s > 0.32) { mixInto(want, S(W.end), SORRY.p, ease((s - 0.32) / 0.22)); add('tilt', Math.sin(t * 7) * 0.05); add('eyeX', Math.sin(t * 4) * 0.8); return; }
    if (W === SLAM) {
      mixInto(want, S(W.hit), S(W.end), out3(s / 0.1)); const pop = Math.min(0.28, len * 0.45);
      if (rest < pop && g.act === 'after') { const k = 1 - rest / pop; mixInto(want, SLAM.end.p, POP.p, ease(k / 0.8)); if (hopped !== 1) { hopped = 1; spring.squash.kick(5); spring.pitch.kick(-3); } return; }
      if (s < 0.3) return;
      // stuck: one long pull, a slip, a look at the thing, one more with a foot on it
      const c = (s - 0.3) / 0.62, n = Math.floor(c), u = c - n, pose = n % 2 ? TUG2.p : TUG.p, strain = ease(u / 0.24) * (1 - ease((u - 0.74) / 0.12)), y0 = want[AT.lunge];
      mixInto(want, SLAM.end.p, pose, strain); want[AT.lunge] = y0; const j = strain * Math.sin(t * 47); add('hip', j * 0.02); add('hip', -0.1 * strain * ease((u - 0.3) / 0.4), 2); add('bend', -0.12 * strain * ease((u - 0.3) / 0.4)); add('nod', j * 0.05); add('dir', 0.035 * j); add('dir', 0.05 * strain, 1); add('tilt', Math.sin(s * 11) * 0.05 * strain);
      if (u > 0.76) { add('hip', -0.12 * bump((u - 0.76) / 0.24), 1); want[AT.lid] = 0.05; want[AT.jaw] = 0.8; want[AT.brow] = 0.7; }
      if (n !== hopped && u > 0.76 && n >= 0) { hopped = n; spring.squash.kick(-3.2); spring.nod.kick(3); spring.shake.kick(2); }
      return;
    }
    if (W === QUAKE) {
      mixInto(want, S(W.hit), S(W.end), out3(s / 0.16)); const buzz = Math.exp(-Math.max(0, s - 0.05) * 2.2) * Math.sin(t * 74); add('hip', buzz * 0.05); add('cock', buzz * 0.1); add('grip', buzz * 0.03); want[AT.dizzy] = s > 0.25 && s < 1.3 ? 1 : 0; want[AT.lid] = s < 0.12 ? 0.9 : 0.1; want[AT.low] = 0; want[AT.jaw] = 0.7;
      if (rest < 0.3) { tmp.set(want); mixInto(want, tmp, IDLE.p, ease(1 - rest / 0.3)); }
      return;
    }
    // the hammer has its own ideas: round once more, then he reels
    const r = clamp01(s / 0.5); mixInto(want, S(W.hit), S(W.end), 1 - (1 - r) ** 2); if (s > 0.36) { const u = ease((s - 0.36) / 0.24), turn = want[AT.turn], a = Math.sin((s - 0.36) * 7.5) * u; tmp.set(want); mixInto(want, tmp, S(REEL), u); want[AT.turn] = turn + Math.sin((s - 0.36) * 5) * 0.16; add('tilt', a * 0.24); add('hip', a * 0.12); add('foot0', 0.18 * Math.max(0, a), 1); add('foot1', 0.18 * Math.max(0, -a), 1); }
    if (rest < 0.26 && g.act === 'after') { tmp.set(want); mixInto(want, tmp, IDLE.p, ease(1 - rest / 0.26)); want[AT.turn] = tmp[AT.turn]; }
  }

  function struckBy(g: GuardView, t: number) {
    const s = g.since, by = g.hurt.by, len = g.k > 0.001 ? s / g.k : 1, back = ease((g.k - 0.62) / 0.38) * (len > 0.5 ? 1 : 0.35);
    if (by === 'smash') { want.set(FLAT.p); const u = ease((s - 0.2) / 0.1); if (u > 0) { mixInto(want, FLAT.p, IDLE.p, u * 0.75); want[AT.squash] = 0.55 + 0.6 * u - 0.15 * ease((s - 0.32) / 0.14); want[AT.lid] = 0.1; want[AT.brow] = 0.8; want[AT.jaw] = 0.9; } }
    else if (by === 'legs') { const u = ease((s - 0.17) / 0.12); mixInto(want, S(TRIP), S(BUMP), u); add('foot0', Math.sin(t * 30) * 0.12 * (1 - u), 1); add('foot1', Math.cos(t * 30) * 0.12 * (1 - u), 1); if (u > 0.6 && !landed) { landed = true; spring.squash.kick(-6); spring.belly.kick(6); } }
    else if (by === 'flank') { want.set(S(WHIRL)); const u = clamp01(s / 0.62); want[AT.turn] = side * TAU * (1 - (1 - u) ** 2); add('lift', 0.16 * bump(s / 0.3)); add('foot1', Math.sin(t * 26) * 0.1, 1); }
    else { want.set(by === 'burst' ? S(REAR) : REAR.p); add('grip', Math.sin(t * 60) * 0.03 * Math.exp(-s * 6)); add('foot0', 0.3 * Math.abs(Math.sin(s * 14)), 1); add('foot1', 0.3 * Math.abs(Math.cos(s * 14)), 1); if (by === 'burst') { add('bend', 0.2); add('lift', 0.35 * bump(s / 0.32)); } }
    if (back > 0) { tmp.set(want); mixInto(want, tmp, IDLE.p, back); want[AT.turn] = tmp[AT.turn]; if (by === 'smash') want[AT.squash] = tmp[AT.squash]; }
  }

  function act(g: GuardView, v: GuardsView, t: number) {
    const s = g.since, breath = Math.sin(t * 2.6), W = g.blow ? SETS[g.blow] : undefined; let soft = 0.16;
    switch (g.act) {
      case 'warn': if (W) { wind(g, W, t); soft = 0; break; } want.set(IDLE.p); break;
      case 'strike': if (W) { if (until(g) > 0) drop(W, until(g)); else after(g, W, t - touched, t, v); soft = 0; break; } want.set(IDLE.p); break;
      case 'after': if (W) { after(g, W, t - touched, t, v); soft = soften; break; } want.set(IDLE.p); break;
      case 'enter': {
        const f = clamp01(s / 0.42), z = s - 0.42; soft = 0;
        if (f < 1) { want.set(QUAKE.wind.p); want[AT.lift] = 5.5 * (1 - f * f); want[AT.wing] = 1; want[AT.lid] = 0; want[AT.jaw] = 1; want[AT.brow] = 1; add('foot0', Math.sin(t * 34) * 0.16, 2); add('foot1', -Math.sin(t * 34) * 0.16, 2); }
        else { mixInto(want, QUAKE.hit.p, PROUD.p, ease((z - 0.16) / 0.26)); if (g.k > 0.85) { tmp.set(want); mixInto(want, tmp, IDLE.p, ease((g.k - 0.85) / 0.15)); } if (!landed) { landed = true; spring.squash.kick(-5); spring.pitch.kick(2.5); spring.belly.kick(9); for (const q of spring.shell) q.kick(9); } }
        break;
      }
      case 'open': {
        want.set(SIT.p); soft = 0.3; const pant = Math.sin(t * 11), fan = Math.sin(t * 15); add('squash', pant * 0.03); add('bend', pant * 0.05); want[AT.jaw] = 0.75 + 0.25 * pant; add('hand0', fan * 0.2); add('hand0', fan * 0.1, 1); add('tilt', Math.sin(t * 2.3) * 0.07); add('cock', Math.sin(t * 2.3) * 0.1); add('toe', Math.sin(t * 4) * 0.12); add('toe', Math.sin(t * 4 + 1.4) * 0.12, 1); want[AT.shell] += 0.18 * pant;
        if (s > 0.2 && !landed) { landed = true; spring.squash.kick(-6); spring.belly.kick(7); }
        break;
      }
      case 'stunned': {
        const friend = g.hurt.by === 'friend', big = friend ? REAR : BUMP;
        if (friend) want.set(S(REAR)); else mixInto(want, S(TRIP), S(big), ease((s - 0.14) / 0.12)); soft = 0.08; if (s < 0.3) break; first.set(want);
        const w = Math.sin(t * 4.6), daze = (k: number) => { add('tilt', w * 0.24 * k); add('hip', w * 0.14 * k); add('cock', -w * 0.25 * k); add('twist', Math.sin(t * 2.3) * 0.3 * k); add('hand0', Math.cos(t * 4.6) * 0.3 * k, 1); add('foot0', 0.16 * Math.max(0, w) * k, 1); add('foot1', 0.16 * Math.max(0, -w) * k, 1); };
        if (friend) { // counts the stars for a moment, then he is offended
          const u = ease((s - 0.75) / 0.25); mixInto(want, DAZE.p, HUFF.p, u); want[AT.dizzy] = u > 0.5 ? 0 : 1; daze(1 - u); let mate = 0; for (const o of v.guards) if (o.id !== g.id) mate = angle(Math.atan2(o.x - g.x, o.z - g.z) - g.yaw); const to = Math.max(-1.2, Math.min(1.2, mate));
          want[AT.look] = to * 0.75 * u; want[AT.twist] += to * 0.3 * u; want[AT.eyeX] = to * 0.1 * u; const talk = Math.max(0, Math.sin(t * 13)) * (Math.sin(t * 2.1) > -0.3 ? 1 : 0); want[AT.jaw] = lerp(want[AT.jaw], 0.15 + 0.7 * talk, u); add('nod', 0.12 * talk * u); add('toe', 0.35 * Math.max(0, Math.sin(t * 12)) * u);
        } else { want.set(DAZE.p); daze(1); }
        tmp.set(want); mixInto(want, first, tmp, ease((s - 0.3) / 0.26)); soft = 0; break;
      }
      case 'hurt': struckBy(g, t); soft = 0.075; break;
      case 'beaten': {
        // over backwards, a while on the shell, then he rolls home
        if (s < 0.12) want.set(REAR.p); else { mixInto(want, REAR.p, BACK.p, ease((s - 0.12) / 0.36)); add('lift', 0.9 * bump((s - 0.08) / 0.42)); }
        if (s > 0.5 && !landed) { landed = true; spring.squash.kick(-7); spring.belly.kick(8); for (const q of spring.shell) q.kick(8); }
        const on = ease((s - 0.4) / 0.15), tired = 1 - 0.45 * ease((s - 1.3) / 0.6), roll = ease((s - 2.05) / 0.35), f = t * 17; if (on > 0) { for (const i of [0, 1] as const) { const a = f + i * Math.PI, k = on * tired * (1 - roll); add(i ? 'foot1' : 'foot0', Math.cos(a) * 0.24 * k, 1); add(i ? 'foot1' : 'foot0', Math.sin(a) * 0.2 * k, 2); add(i ? 'hand1' : 'hand0', Math.cos(a + 1) * 0.34 * k, 1); add(i ? 'hand1' : 'hand0', Math.sin(a + 1) * 0.24 * k, 2); } add('tilt', Math.sin(t * 5.2) * 0.2 * on * (1 - roll)); add('turn', Math.sin(t * 2.6) * 0.18 * on * (1 - roll)); }
        if (roll > 0) { const u = Math.max(0, s - 2.2); want[AT.squash] = 1 - 0.1 * roll; want[AT.pitch] = BACK.p[AT.pitch] - 1.1 * u * u * 3 - 2 * u; want[AT.ahead] = -(1.15 * 1.1 * u * u * 3 + 1.15 * 2 * u); for (const f of ['foot0', 'foot1'] as const) { add(f, 0.2 * roll, 1); add(f, -0.25 * roll, 2); } }
        soft = 0.05; break;
      }
      default: {
        if (v.state === 'lost') { want.set(CHEER.p); const h = Math.abs(Math.sin(t * 5.2)); add('lift', 0.22 * h); add('grip', 0.14 * h, 1); add('hand0', 0.14 * h, 1); add('squash', 0.05 * h); soft = 0.35; break; }
        want.set(IDLE.p); soft = 0.22; const c = (s + 1.6) % 4.2, u = ease((c - 2.0) / 0.3) * (1 - ease((c - 3.5) / 0.35)); // pats the hammer three times
        if (u > 0) { mixInto(want, IDLE.p, PAT.p, u); const p = Math.abs(Math.sin((c - 2.2) * 7.5)); add('hand0', 0.22 * p * u); add('hand0', 0.12 * p * u, 1); add('grip', -0.05 * u * (1 - p) ** 3); add('dir', -0.05 * u * (1 - p) ** 3); }
        add('squash', breath * 0.012); add('bend', breath * 0.02); add('shell', 0.05 + 0.05 * breath); add('hip', Math.sin(t * 1.3) * 0.03); add('toe', c < 1.6 ? 0.45 * Math.max(0, Math.sin(t * 13)) * ease(c * 3) : 0);
      }
    }
    if (soft > 0) mixIn(s, soft);
  }
  function mixIn(s: number, soft: number) { if (s < soft) { tmp.set(want); mixInto(want, from, tmp, ease(s / soft)); } }

  // ───────────────────────── pose -> bones
  /** A limb piece hangs along -y: from a to b, its own z turned to `front`. */
  function lay(o: Object3D, a: Vector3, b: Vector3, len: number, front: Vector3) { Yv.subVectors(a, b); const l = Yv.length() || 1e-4; Yv.divideScalar(l); X.crossVectors(Yv, front); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Yv); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Yv, Z)); o.position.copy(a); o.scale.set(1, l / len, 1); }
  /** Two bones from A to B, joint towards `pole` -> J; too far = both grow a little. */
  function bend(a: Vector3, b: Vector3, l0: number, l1: number) {
    D.subVectors(b, a); const d = Math.max(0.05, D.length()); D.divideScalar(d); const x = d >= l0 + l1 ? d * l0 / (l0 + l1) : (d * d + l0 * l0 - l1 * l1) / (2 * d), h = Math.sqrt(Math.max(0, l0 * l0 - x * x)) * (d >= l0 + l1 ? 0 : 1);
    pole.addScaledVector(D, -pole.dot(D)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); pole.normalize(); J.copy(a).addScaledVector(D, x).addScaledVector(pole, h);
  }
  const vec = (o: Vector3, f: 'hip' | 'grip' | 'dir' | 'face' | 'hand0' | 'hand1' | 'foot0' | 'foot1') => o.set(now[AT[f]], now[AT[f] + 1], now[AT[f] + 2]);
  function place(t: number) {
    const n = (f: keyof typeof AT, i = 0) => now[AT[f] + i], q = Math.max(0.4, n('squash') + spring.squash.x * 0.5);
    // the whole figure turns about its middle
    fig.quaternion.setFromAxisAngle(UP, n('turn')); if (n('pitch')) fig.quaternion.multiply(Q.setFromAxisAngle(X.set(1, 0, 0), n('pitch'))); fig.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    A.copy(MIDDLE).multiply(fig.scale).applyQuaternion(fig.quaternion); const lie = clamp01(-n('pitch') / 1.2); fig.position.set(lerp(0, -A.x, lie), n('lift') + lerp(0, MIDDLE.y * lerp(1, 0.92, lie) - A.y, lie), n('ahead') + n('lunge') * Math.max(-0.6, Math.min(3, far - 3.0)) + lerp(0, -A.z, lie));
    const lag = spring.pitch.x, sway = spring.roll.x, jit = spring.shake.x * 0.04;
    vec(body.position, 'hip'); body.position.x += jit; body.rotation.set(n('bend') + lag * 0.35, n('twist'), -n('tilt') - sway * 0.35); body.updateMatrix();
    head.rotation.set(Math.max(-0.75, Math.min(0.5, -n('bend') * 0.75)) - n('nod') * 0.5 + spring.nod.x * 0.4, Math.max(-1, Math.min(1, -n('twist') * 0.8 + n('look'))), n('tilt') * 0.55 - n('cock') + spring.cock.x * 0.4);
    jaw.rotation.x = 0.5 * Math.max(0, n('jaw')) + 0.03 * Math.sin(t * 2.6); jaw.position.copy(rest.jaw).y -= 0.05 * Math.max(0, n('jaw')); brow.position.copy(rest.brow).y += 0.1 * n('brow') - 0.035 * clamp01(n('lid')) + 0.02 * spring.nod.x; brow.rotation.z = 0.12 * n('cock');
    // shell and wings: late, and they ring
    for (const i of [0, 1] as const) {
      const k = i ? -1 : 1, o = Math.max(-0.12, n('shell') + spring.shell[i].x * 0.5); shells[i].rotation.set(-0.2 * o, 0.36 * o * k, (0.3 * o + 0.05 * spring.belly.x) * k);
      const w = clamp01(n('wing')) , beat = Math.sin(t * 95 + i) * 0.5 * w; wings[i].visible = true; wings[i].scale.setScalar(0.001 + w * (1.4 + 0.1 * beat)); wings[i].rotation.set(0.3 * beat, -0.2 * k - beat * 0.5 * k, (0.5 + 0.4 * beat) * k);
      const p = Math.min(1, n('mini')); minis[i].rotation.set(Math.sin(t * 24 + i * 2.2) * 0.8 * p - 0.1 * lag, Math.cos(t * 24 + i * 2.2) * 0.5 * p, 0.06 * Math.sin(t * 2.6 + i));
    }
    // loose plates rattle, each to its own beat
    const r = spring.belly.x; for (let i = 0; i < 2; i++) { const l = loose[i]; if (l.age < 0 && l.o.scale.x > 0.5) { l.o.position.copy(l.at); l.o.position.y += (i ? -0.035 : 0.035) * r; l.o.position.z += 0.03 * Math.abs(r); l.o.rotation.set(0, 0, 0.09 * r * (i ? -1 : 1)); } }
    if (loose[2].age < 0 && helmet.scale.x > 0.5) { helmet.position.copy(loose[2].at); helmet.position.y += 0.05 * Math.abs(r) - 0.14 * clamp01((0.8 - q) * 4); helmet.rotation.set(0.05 * r + 0.2 * clamp01((0.8 - q) * 4), 0, -0.05 * r); }
    tuft.scale.setScalar(helmet.parent === head && helmet.scale.x > 0.5 ? 0.001 : 1); tuft.rotation.set(-lag * 0.8, 0, sway * 0.9 + 0.12 * Math.sin(t * 9)); head.updateMatrix();
    // hammer: handle along +y, striking face along +z
    vec(hammer.position, 'grip'); vec(Yv, 'dir'); if (Yv.lengthSq() < 0.02) Yv.set(0.3, 0.2, 1); Yv.normalize(); vec(Z, 'face'); Z.addScaledVector(Yv, -Z.dot(Yv)); if (Z.lengthSq() < 1e-3) Z.set(0, 0, 1).addScaledVector(Yv, -Yv.z); Z.normalize(); X.crossVectors(Yv, Z); hammer.quaternion.setFromRotationMatrix(M.makeBasis(X, Yv, Z)); C.copy(Yv);
    for (const i of [0, 1] as const) {
      const k = i ? -1 : 1, let_ = clamp01(n('free', i)); A.set(SHOULDER[0] * k, SHOULDER[1], SHOULDER[2]).applyMatrix4(body.matrix); vec(Yv, 'dir').normalize(); B.copy(hammer.position).addScaledVector(Yv, n('u', i)); vec(Z, i ? 'hand1' : 'hand0'); B.lerp(Z, let_);
      const most = (ARM[0] + ARM[1]) * 1.3, d = B.distanceTo(A); if (d > most) B.sub(A).multiplyScalar(most / d).add(A);
      pole.set(0.75 * k, -0.6, 0.35).applyQuaternion(body.quaternion); bend(A, B, ARM[0], ARM[1]); Z.set(0, 0, 1).applyQuaternion(body.quaternion); lay(upper[i], A, J, ARM[0], Z); lay(fore[i], J, B, ARM[1], Z);
      // hand: fist round the handle, or open; its z goes on from the forearm
      const grips = let_ < 0.5, hand = grips ? fist[i] : palm[i]; fist[i].scale.setScalar(grips ? 1 : 0.0001); palm[i].scale.setScalar(grips ? 0.0001 : 1.08); D.subVectors(B, J).normalize(); if (grips) { Yv.copy(C); Z.copy(D).addScaledVector(Yv, -D.dot(Yv)); if (Z.lengthSq() < 0.01) Z.set(0, 0, 1).addScaledVector(Yv, -Yv.z); Z.normalize(); } else { Z.copy(D); Yv.set(-k * 0.35, 0.4, 1).addScaledVector(Z, -(-k * 0.35 * Z.x + 0.4 * Z.y + Z.z)).normalize(); }
      X.crossVectors(Yv, Z); hand.quaternion.setFromRotationMatrix(M.makeBasis(X, Yv, Z)); hand.position.copy(B); if (!grips) hand.position.addScaledVector(D, 0.06);
      // leg
      A.set(HIPS[0] * k, HIPS[1] - HIP.y, HIPS[2]).applyQuaternion(Q.identity().slerp(body.quaternion, 0.45)).add(body.position); vec(B, i ? 'foot1' : 'foot0'); B.y += 0.14; const long = (LEG[0] + LEG[1]) * 1.35, e = B.distanceTo(A); if (e > long) B.sub(A).multiplyScalar(long / e).add(A);
      pole.set(0.8 * k, 0.2, 0.7); bend(A, B, LEG[0], LEG[1]); Z.set(0.25 * k, 0, 1); lay(thigh[i], A, J, LEG[0], Z); lay(shin[i], J, B, LEG[1], Z); foot[i].position.copy(B); foot[i].rotation.set(-n('toe', i), 0.3 * k, 0, 'YXZ');
    }
  }

  function face(g: GuardView, v: GuardsView, t: number, dt: number) {
    const h = v.hero, rel = angle(Math.atan2(h.x - g.x, h.z - g.z) - facing - now[AT.turn]), free = g.act === 'idle' || g.act === 'warn' || g.act === 'enter' || g.act === 'after' || g.act === 'strike' ? 1 : 0;
    lookX = damp(lookX, now[AT.eyeX] + free * Math.max(-1, Math.min(1, rel - head.rotation.y * 0.6)), 14, dt); lookY = damp(lookY, now[AT.eyeY] + free * (h.y * 0.5 - (h.act === 'duck' ? 0.45 : 0.12)), 14, dt); pupil.rotation.set(-lookY * 0.42, Math.max(-1, Math.min(1, lookX)) * 0.42, 0);
    dizzy = damp(dizzy, now[AT.dizzy] > 0.5 ? 1 : 0, 18, dt); pupil.scale.setScalar(dizzy < 0.5 ? 1 + 0.25 * clamp01(-now[AT.lid] * 5 + 0.6) : 0.0001); swirl.scale.setScalar(dizzy < 0.5 ? 0.0001 : 1); swirl.rotation.set(Math.sin(t * 6) * 0.12, Math.cos(t * 6) * 0.2, -t * 9);
    blink -= dt; if (blink < -0.14) blink = 2 + hash(t) * 2.4; const shut = g.act === 'idle' && blink < 0 ? bump(-blink / 0.14) : 0, squint = Math.max(shut, clamp01(1 - g.hurt.since / 110) * (g.act === 'beaten' ? 0 : 0.9)); lid.rotation.x = lerp(now[AT.lid], 1.2, squint); low.rotation.x = -lerp(now[AT.low], 0.5, squint); lid.rotation.z = -now[AT.cock] * 0.1;
    // tears of a big baby
    const cry = (g.act === 'hurt' || (g.act === 'stunned' && g.since < 0.9) || (g.act === 'beaten' && g.since < 2)) && g.hurt.by !== 'burst' || (g.act === 'hurt' && g.hurt.power > 0.8);
    tears.forEach((o, i) => { const u = cry ? ((g.since * 1.9 + i * 0.27) % 1) : 1, k = i % 2 ? -1 : 1; o.scale.setScalar(cry && u < 0.96 && g.since > i * 0.05 ? 1.5 * Math.min(1, u * 9) * (1 - u * 0.5) : 0.0001); o.position.set(k * (0.40 + u * (0.7 + 0.2 * i)), 0.34 + u * 1.6 - u * u * (2.9 - 0.2 * i), 0.62 + 0.12 * u); o.rotation.z = -k * (1.3 - u * 1.6); });
  }

  /** Gold only while something comes; white in the last moment. */
  function light(g: GuardView, t: number, dt: number) {
    const coming = g.act === 'warn' || (g.act === 'strike' && (g.left > 0 || t - touched < 0.05)); gold = coming ? Math.min(1, gold + dt / 0.12) : Math.max(0, gold - dt / 0.14); const left = until(g), hot = g.act === 'warn' && left < 0.14 ? 1 : 0, beat = g.act === 'warn' ? 0.92 + 0.08 * Math.sin(t * 24) : 1;
    skin.glow[2].copy(CALM).lerp(GOLD, gold).lerp(HOT, hot * 0.75).multiplyScalar(lerp(1, beat * 1.05, gold)); skin.glow[3].copy(LAMP).lerp(GOLD, gold); skin.glow[1].copy(EYE).lerp(GOLD, gold * 0.75);
    (halo.material as SpriteMaterial).opacity = gold * (0.42 + 0.3 * hot) * beat; halo.visible = gold > 0.01; skin.rim.value.copy(RIM).multiplyScalar(0.3);
  }

  const rig: GuardRig & { triangles: number; bones: typeof bone } = {
    root, triangles: skin.triangles, bones: bone,
    reset() { key = ''; id = -1; plates = -1; struck = 1e9; touched = -9; gold = 0; dizzy = 0; facing = NaN; flashed = 9; now.set(IDLE.p); spring = fresh(); wear(3); fig.visible = skin.mesh.visible = skin.shade.visible = true; },
    point(what, out) {
      if (what === 'head') return head.localToWorld(out.set(0, 0.9, 0.1)); if (what === 'chest') return body.localToWorld(out.set(0, 0.7, 0.55)); if (what === 'grip') return hammer.getWorldPosition(out);
      return hammer.localToWorld(out.set(0, HEAD_Y + (key.includes('quake') ? 0.44 : 0), key.includes('quake') ? 0 : FACE_Z));
    },
    update(v, g, t, dt) {
      if (g.id !== id) { if (id !== -1) rig.reset(); id = g.id; struck = g.hurt.since; }
      if (plates < 0 || g.plates > plates) wear(g.plates); dt = Math.min(dt, 0.1);
      // ── what is new
      const k = `${g.act}${g.blow ?? ''}${g.nth}`; const sinceHit = g.hurt.since;
      if (sinceHit < struck && sinceHit < 250) { flashed = 0;
        side = g.hurt.by === 'flank' ? (v.hero.dir > 0 ? 1 : -1) : side; const p = 0.4 + 0.6 * g.hurt.power, z = hash(t) > 0.5 ? 1 : -1;
        spring.squash.kick((g.hurt.by === 'smash' ? -2 : -5.5) * p); spring.belly.kick(z * 16 * p); spring.nod.kick(-5 * p); spring.cock.kick(z * 6 * p); spring.roll.kick(z * 5 * p); spring.pitch.kick(-4.5 * p); spring.shake.kick(22 * p); spring.shell[0].kick(9 * p); spring.shell[1].kick(7 * p);
      }
      struck = sinceHit;
      if (k !== key) {
        from.set(now); from[AT.turn] = angle(from[AT.turn]); if (g.act !== 'beaten') from[AT.pitch] = angle(from[AT.pitch]); landed = sorry = false; hopped = -1; soften = g.act === 'after' && key.startsWith('strike') ? 0 : 0.1; if ((g.act === 'warn' || g.act === 'strike') && g.blow) side = g.from < 0 ? -1 : 1;
        if (g.act === 'after' && !key.startsWith('strike') && !key.startsWith('after')) touched = t - g.since - 0.08; if (g.act === 'warn') touched = 1e9; key = k;
      }
      if ((g.act === 'strike' || g.act === 'after') && touched > t && until(g) <= 0) { // it lands now
        touched = t; if (g.blow === 'slam') { spring.pitch.kick(3.5); spring.squash.kick(-5); spring.belly.kick(10); spring.shell[0].kick(7); spring.shell[1].kick(7); } else if (g.blow === 'quake') { spring.squash.kick(-8); spring.belly.kick(14); spring.shell[0].kick(9); spring.shell[1].kick(9); spring.nod.kick(5); } else if (g.blow === 'spin') { spring.roll.kick(5 * side); }
      }
      while (plates > g.plates) shed(3 - plates--, g);
      root.position.set(g.x, 0, g.z); // the rules may turn him in no time (towards the friend he hits): he needs a moment, and a hammer in the floor does not slide after the hero
      if (Number.isNaN(facing)) facing = g.yaw; const off = angle(g.yaw - facing), most = 10 * dt; facing = Math.abs(off) < 0.12 && g.act !== 'after' ? g.yaw : facing + Math.max(-most, Math.min(most, off)); root.rotation.y = facing;
      if (g.act === 'warn' || g.act === 'idle' || g.act === 'enter') far = damp(far, Math.hypot(v.hero.x - g.x, v.hero.z - g.z), 10, dt); act(g, v, t); now.set(want);
      // ── follow-through: what hangs on him arrives late
      const open = now[AT.shell]; for (const q of spring.shell) q.kick((open - shellWas) * -6); shellWas = open;
      spring.squash.to(0, dt); spring.pitch.to(0, dt); spring.roll.to(0, dt); spring.nod.to(0, dt); spring.cock.to(0, dt); spring.belly.to(0, dt); spring.shake.to(0, dt); for (const q of spring.shell) q.to(0, dt);
      place(t); face(g, v, t, dt); light(g, t, dt); fly(dt);
      flashed += dt; const f = clamp01(1 - flashed / 0.12); skin.white.value = (g.hurt.by === 'burst' ? 0.2 + 0.2 * g.hurt.power : 0.45) * (f > 0.6 ? 1 : f * f * 2.8); // on the real clock: the held picture of a hit must not stay white
      // rolled away: gone
      const gone = g.act === 'beaten' ? ease((g.since - 3.0) / 0.5) : 0; if (gone > 0) fig.scale.multiplyScalar(Math.max(0.0001, 1 - gone)); const here = gone < 1 || loose.some((l) => l.age >= 0 && l.age < 2.1); fig.visible = skin.mesh.visible = skin.shade.visible = here;
      root.updateMatrixWorld(true);
    },
  };
  rig.reset(); return rig;
};
const angle = (a: number) => a - TAU * Math.round(a / TAU);
function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.45)'); r.addColorStop(0.65, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new CanvasTexture(c);
}
export default makeHammer;
