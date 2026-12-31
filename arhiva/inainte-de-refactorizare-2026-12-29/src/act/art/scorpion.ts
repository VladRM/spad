/**
 * The scorpion of the action level (blender/act_scorpion.py), a function of ActView: act and attack -> target numbers -> springs -> nodes.
 *   feet   stay planted in the WORLD and step in two groups of three when the body has moved or turned away from them;
 *   tail   eight copies of one segment and the cannon on a cubic curve; its ends hang on springs whose stiffness follows the attack;
 *   spin   a turn of the picture only (sweep, break): boss.yaw stays what the rules say;
 *   hits   recoil away from the struck side, a flash; batteries lose their cells one by one, burst, and leave a dark socket.
 * An attack lands when its stage becomes 'hit': the last FALL seconds of 'warn' are already the way down.
 */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, Quaternion, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector2, Vector3,
} from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, pose, springy, srgb } from '../../joc/art/load.ts';
import { BOSS, SWEEP_Y } from '../frame.ts';
import type { ActView, BossAct, BossRig, MakeBoss, Part } from '../types.ts';

const REST = {
  back: 0, twist: 0, tiltHead: 0, nod: 0, turn: 0,     // body forward (+) or back; body turned over the legs; head
  angry: 1, browUp: 0,                                 // brows: 1 = the wedge of the model, 0 = level, -1 = worried
  lid: 0.3, cheek: 0, lookX: 0.12, lookY: 0, wide: 0,  // lids 0 open .. 1.2 shut, cheek 1 = smiling eyes, wide = bigger
  jaw: 0, smile: 0,
  armR: 0, armL: 0, fwdR: 0, fwdL: 0,                  // whole arm: up, and forward (+) or out to the back (-)
  clawR: 0, clawL: 0, nodR: 0, nodL: 0, openR: 0.15, openL: 0.15,   // wrist up, wrist bent forward and down; thumb
  aimX: 0, aimY: 1.4, aimZ: 7, bend: 2.4, knot: 0,     // the cannon looks at this point (own axes)
  spread: 0, paw: 0, kneel: 0, sit: 0,                 // feet outwards; front feet leave the floor with the body; folded; stretched out
  glow: 0.12, spark: 0, drill: 0, door: 0, lamps: 0.45, rings: 0,
};
/** The face of the moment in which the blade of light arrives. */
const SHOCK = { lid: 0, wide: 1.8, browUp: 0.3, angry: -1.2, jaw: 1, cheek: 0, nod: -0.3 };
const SEG = 8, LONG = 1.0, FALL = 0.16, TAU = Math.PI * 2, CELLS = 5, /** as sweepArc in sim/tuning.ts: the tail runs from +ARC to -ARC while it is dangerous */ ARC = 1.9, SIDES = ['R', 'L'] as const;
const GOLD = srgb('#FFC02C'), HOT = srgb('#FFF3C4'), DIM = srgb('#C9760E'), COOL = srgb('#2FB9F2'), DEAD = srgb('#2C1B0C'), WHITE = srgb('#FFFFFF'), EMBER = srgb('#7A3B08'), LAMPS = srgb('#FFDF8A');
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

const makeBoss: MakeBoss = async () => {
  const m = await loadModel('act/scorpion'), props = await loadModel('act/props').catch(() => null), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])), root = new Object3D(), inner = m.root;
  root.name = 'scorpion'; root.add(inner);
  const meshOf = (o: Object3D) => { let r: Mesh | null = null; o.traverse((c) => { if ((c as Mesh).isMesh) r ??= c as Mesh; }); return r as unknown as Mesh; };

  // ── materials of its own: paint that can flash, glass, lamps that change colour
  const shared = meshOf(n.crown).material as MeshStandardMaterial, paint = shared.clone(); paint.onBeforeCompile = shared.onBeforeCompile; paint.emissive.set('#FFE9C0'); paint.emissiveIntensity = 0;
  // A blow lights up the place it lands on, and from there a ring of light runs through the armour: it tells where, without washing out the whole figure.
  const blow = { uHitAt: { value: new Vector3(0, -99, 0) }, uHit: { value: new Vector2() }, uHitTint: { value: new Color() } }, ICE = srgb('#8FF4FF'), CREAM = srgb('#FFE9B8');
  paint.onBeforeCompile = (s, gl) => {
    shared.onBeforeCompile.call(paint, s, gl); Object.assign(s.uniforms, blow);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHitP;').replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vHitP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
      #else
        vHitP = (modelMatrix * vec4(transformed, 1.)).xyz;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHitP; uniform vec3 uHitAt, uHitTint; uniform vec2 uHit;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uHit.y > .004) { float hd = distance(vHitP, uHitAt), hw = hd - uHit.x; totalEmissiveRadiance += uHitTint * uHit.y * (1.4 * exp(-hd * hd * 1.6) + .9 * exp(-hw * hw * 7.) * smoothstep(6., 1.5, hd)); }`);
  };
  paint.customProgramCacheKey = () => 'scorpion-paint-hit';
  const glass = new MeshStandardMaterial({ color: '#FFE3B0', transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0, envMapIntensity: 2.5, emissive: '#FFC860', emissiveIntensity: 0.12, depthWrite: false });
  inner.traverse((o) => { const k = o as Mesh; if (!k.isMesh) return; const name = (k.material as MeshStandardMaterial).name; if (name === 'paint') k.material = paint; else if (name === 'glass') { k.material = glass; k.castShadow = k.receiveShadow = false; k.renderOrder = 2; } });
  for (const k of ['lid_R', 'lid_L', 'cheek_R', 'cheek_L', 'brow_R', 'brow_L', 'crown', 'jaw_R', 'jaw_L', 'fan', 'coil_R', 'coil_L', 'arm_R', 'arm_L', 'wreck_R', 'wreck_L', 'door_R', 'door_L', 'drill', 'cap_R', 'cap_L', 'fender_R', 'fender_L', 'shoulder_R', 'shoulder_L', 'thumb_R', 'thumb_L']) meshOf(n[k]).castShadow = false;
  const tint = (o: Object3D) => { const k = meshOf(o), c = (k.material as MeshBasicMaterial).clone(); k.material = c; return c.color; };
  const lampColor = tint(n.lamp), sparkColor = tint(n.spark), ringColor = tint(n.ring), coreColor = tint(n.core), lightColor = tint(n.lights);
  const soft = glowMap(), halo = (color: Color, at: Object3D, x = 0, y = 0, z = 0) => {
    const h = new Sprite(new SpriteMaterial({ map: soft, color, blending: AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false, opacity: 0 })); h.position.set(x, y, z); at.add(h); return h;
  };

  // ── springs
  const p = pose(REST), want = { ...REST };
  const y = springy(0, 130, 9), pitch = springy(0, 90, 7), roll = springy(0, 80, 7), x = springy(0, 70, 9), push = springy(0, 90, 10), jolt = springy(0, 160, 9);
  const tip = { at: new Vector3(-0.8, 5.2, 0.6), v: new Vector3(), goal: new Vector3(-0.8, 5.2, 0.6) }, swing = { at: new Vector3(0, 6.4, -5), v: new Vector3(), goal: new Vector3(0, 6.4, -5) };
  const T = new Vector3(), C = new Vector3(), spot = new Vector3(0, 0, 6), local = new Vector3();
  const hang = (s: typeof tip, to: Vector3, follow: number, stiff: number, loose: number, dt: number) => {
    s.goal.lerp(to, 1 - Math.exp(-follow * dt));
    for (let i = Math.ceil(dt / 0.008), h = dt / i; i-- > 0;) { s.v.addScaledVector(s.goal, stiff * h).addScaledVector(s.at, -stiff * h).multiplyScalar(Math.exp(-loose * h)); s.at.addScaledVector(s.v, h); }
  };

  // ── legs
  const bodyRest = m.rest('body'), base = m.rest('ring').clone().add(new Vector3(0, 0.3, -0.35));       // the ring hangs on the body: its rest is already an offset
  const legs = [0, 1, 2].flatMap((i) => SIDES.map((s, j) => {
    const hip = m.rest(`thigh${i}_${s}`).clone(), knee = m.rest(`shin${i}_${s}`).clone(), foot = m.rest(`foot${i}_${s}`).clone();
    return {
      thigh: n[`thigh${i}_${s}`], shin: n[`shin${i}_${s}`], hip, foot, a: knee.distanceTo(hip), b: foot.distanceTo(knee), up: knee.clone().sub(hip).normalize(), down: foot.clone().sub(knee).normalize(), side: j ? -1 : 1, group: (i + j) % 2, i,
      /** where it stands in the world, and the step it is making: from -> to, u 0..1 (1 = planted) */
      at: new Vector3(NaN, 0, 0), from: new Vector3(), to: new Vector3(), u: 1, dur: 0.2, high: 0.3, goal: new Vector3(), last: new Vector3(), v: new Vector3(),
    };
  }));

  // ── pieces that fly off with a battery
  const loose = SIDES.flatMap((s, j) => (['shoulder', 'fender', 'cap'] as const).map((k, i) => ({ o: n[`${k}_${s}`], rest: m.rest(`${k}_${s}`), s, side: j ? -1 : 1, i })));
  const gone: Record<'R' | 'L', number> = { R: -1, L: -1 };                                             // seconds since it burst; -1 = whole

  // ── made in code: battery cells, tail segments with their lamps, rings of the charging cannon, halos, sparks
  const cellGeo = new LatheGeometry([[0, -0.12], [0.36, -0.12], [0.44, -0.07], [0.47, 0], [0.44, 0.07], [0.36, 0.12], [0, 0.12]].map((q) => new Vector2(q[0], q[1])), 16).rotateX(Math.PI / 2);
  { const at = cellGeo.attributes.position, c = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { const k = Math.abs(at.getZ(i)) < 0.04 ? 1 : 0.55; c[i * 3] = Math.min(1, k * 1.15); c[i * 3 + 1] = k; c[i * 3 + 2] = k * k; } cellGeo.setAttribute('color', new BufferAttribute(c, 3)); }
  const cells = new InstancedMesh(cellGeo, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), CELLS * 2), M = new Matrix4(), tone = new Color();
  for (let i = 0; i < CELLS * 2; i++) { const s = i < CELLS ? 'battery_R' : 'battery_L'; cells.setMatrixAt(i, M.makeTranslation(v3(m.rest(s)).add(new Vector3(0, 0, ((i % CELLS) - (CELLS - 1) / 2) * 0.35)))); cells.setColorAt(i, GOLD); }
  n.body.add(cells); cells.frustumCulled = false;
  const segs = new InstancedMesh(meshOf(n.seg).geometry, paint, SEG); segs.instanceMatrix.setUsage(DynamicDrawUsage); segs.castShadow = false; segs.receiveShadow = true; segs.frustumCulled = false; n.seg.visible = false; inner.add(segs);
  // Their shadow comes from plain balls: 4000 triangles less, and nobody can tell.
  segs.geometry.computeBoundingBox(); const half0 = segs.geometry.boundingBox!.getSize(new Vector3()).multiplyScalar(0.5), mid0 = segs.geometry.boundingBox!.getCenter(new Vector3());
  const round = new InstancedMesh(new SphereGeometry(1, 9, 6).scale(half0.x, half0.y, half0.z).translate(mid0.x, mid0.y, mid0.z), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), SEG); round.instanceMatrix = segs.instanceMatrix; round.castShadow = true; round.frustumCulled = false; round.name = 'tail_shadow'; inner.add(round);
  const lampGeo = new BoxGeometry(0.2, 0.4, 0.05), bars = new InstancedMesh(lampGeo, new MeshBasicMaterial({ toneMapped: false }), SEG * 4); bars.instanceMatrix.setUsage(DynamicDrawUsage); bars.frustumCulled = false; for (let i = 0; i < SEG * 4; i++) bars.setColorAt(i, GOLD); inner.add(bars);
  const BAR = [0, 1, 2, 3].map((i) => new Matrix4().makeRotationY(i * Math.PI / 2).multiply(new Matrix4().makeTranslation(0, -0.03, 0.735)));
  const rings = new InstancedMesh(new TorusGeometry(1, 0.045, 6, 28).rotateX(Math.PI / 2), new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }), 3); rings.frustumCulled = false; for (let i = 0; i < 3; i++) rings.setColorAt(i, GOLD); n.muzzle.add(rings);
  const mouth = halo(GOLD, n.muzzle, 0, 0.1, 0), glowR = halo(GOLD, n.body, ...m.rest('battery_R').toArray()), glowL = halo(GOLD, n.body, ...m.rest('battery_L').toArray()), glowCore = halo(GOLD, n.core, 0, 0, 0.25), glowTail = halo(GOLD, n.ring);
  glowR.position.x += 0.45; glowL.position.x -= 0.45;
  const lampAt = new Vector3(1.472, 2.916, 2.05).sub(new Vector3(0, 2.64, 1.24)), beamR = halo(LAMPS, n.lights, lampAt.x, lampAt.y, lampAt.z + 0.3), beamL = halo(LAMPS, n.lights, -lampAt.x, lampAt.y, lampAt.z + 0.3);
  const sparks = makeSparks(6), arcs = { R: makeSparks(3), L: makeSparks(3) }; n.muzzle.add(sparks.mesh);
  for (const s of SIDES) { const a = arcs[s].mesh; a.position.copy(m.rest('battery_' + s)); a.position.x += s === 'R' ? 0.15 : -0.15; a.rotation.z = s === 'R' ? -Math.PI / 2 : Math.PI / 2; a.scale.setScalar(0.75); n.body.add(a); }
  const hose = makeHose(33); inner.add(hose.mesh);
  const barrel = props?.has('barrel') ? props.part('barrel').clone(true) : null; if (barrel) { barrel.visible = false; inner.add(barrel); }

  // ── the curve of the tail
  const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), aim = new Vector3(0, -0.4, 1), pts = Array.from({ length: 33 }, () => new Vector3()), P = [0, 1, 2, 3].map(() => new Vector3());
  const side = new Vector3(), up = new Vector3(), fwd = new Vector3(), pos = new Vector3(), quat = new Quaternion(), size = new Vector3(), len = new Float64Array(33), fanAxis = new Vector3(0, -0.12, -1).normalize();
  // tail of a scorpion that has given up: a loose knot over its back, in the axes of the body
  const knot = new CatmullRomCurve3([[0, 3.0, -3.0], [-0.2, 4.0, -4.1], [1.2, 4.7, -4.2], [2.4, 5.5, -3.2], [1.5, 6.4, -2.5], [0.4, 5.6, -2.0], [1.4, 4.7, -1.5], [2.6, 5.0, -0.8], [3.2, 4.9, 0.0]].map((a) => new Vector3(...a).sub(bodyRest))).getPoints(32);
  const along = (s: number, q: Vector3, dir: Vector3) => {
    let i = 1; while (i < 32 && len[i] < s) i++;
    q.lerpVectors(pts[i - 1], pts[i], (s - len[i - 1]) / (len[i] - len[i - 1] || 1));
    dir.subVectors(pts[Math.min(32, i + 1)], pts[Math.max(0, i - 2)]).normalize();
  };

  // the two halves, looked up once
  const half = SIDES.map((s, i) => { const o = (k: string) => n[`${k}_${s}`]; return { s, k: i ? -1 : 1, name: `battery${s}` as Part, eye: o('eye'), lid: o('lid'), cheek: o('cheek'), brow: o('brow'), browRest: m.rest(`brow_${s}`), jaw: o('jaw'), arm: o('arm'), claw: o('claw'), thumb: o('thumb'), door: o('door'), grip: o('grip'), battery: o('battery'), coil: o('coil'), wreck: o('wreck'), at: m.rest(`battery_${s}`), arcs: arcs[s], glow: i ? glowL : glowR }; });
  let act: BossAct | null = null, what = '', dropped = '', spin = 0, struck = 1e9, wasX = NaN, wasZ = 0, slipX = 0, slipZ = 0, group = 0, clock = 0, turned = 0, blink = 0, tuckR = 0, tuckL = 0, broken: 'R' | 'L' = 'R', /** claw that throws the barrel */ bowl = 1, /** side on which the tired tail lies: away from the hero */ lay = 1;
  const fall = (left: number) => { const k = clamp01(1 - left / FALL); return k * k; };

  function update(v: ActView, t: number, dt: number) {
    const b = v.boss, a = b.attack, s = b.since, heat = v.phase / 2;
    Object.assign(want, REST);
    let rate = 9, Y = 0, PX = 0, RZ = 0, X = 0, follow = 5, stiff = 75, slack = 8, lock = 0, climbY = 0, climbTilt = 0, away = 0, turnTo = 0, hold = false, calm = false;

    // ── what is new
    const rel0 = wrap(v.hero.theta - b.yaw), key = `${b.act}${a ? a.id + a.stage + a.nth : ''}`, fresh = b.act !== act, news = key !== what;
    if (b.hurt.since < struck && b.hurt.since < 200) {                                                     // a blow: away from the side it came to
      const h = 0.35 + 0.65 * b.hurt.power, q = b.hurt.part, armour = q === 'armour';
      if (q === 'batteryR' || q === 'batteryL') { const k = q === 'batteryR' ? 1 : -1; x.kick(-5.5 * h * k); roll.kick(1.9 * h * k); y.kick(1.4 * h); }
      else if (q === 'tail') { push.kick(6 * h); pitch.kick(2.6 * h); tip.v.y += 9 * h; }
      else { push.kick((armour ? -1.6 : -6.5) * h); pitch.kick((armour ? -0.5 : -2.6) * h); }
      jolt.kick((armour ? 2 : 7) * h);
    }
    struck = b.hurt.since;
    for (const e of half) { const q = e.s, dead = b.parts[e.name] <= 0; if (!dead) gone[q] = -1; else if (gone[q] < 0) { gone[q] = b.act === 'break' ? s : act === null ? 9 : 0; if (b.act === 'break') broken = q; } else gone[q] += dt; }
    if (news) {
      if (fresh && b.act === 'break') { if (b.parts.batteryR > 0) broken = 'L'; else if (b.parts.batteryL > 0) broken = 'R'; y.kick(7); jolt.kick(9); roll.kick(broken === 'R' ? 3.5 : -3.5); x.kick(broken === 'R' ? -7 : 7); }
      if (fresh && (b.act === 'stunned' || b.act === 'open') && what.startsWith('attackcharge') || what === 'attackchargehit1' && a?.stage === 'after') { pitch.kick(3.5); push.kick(-9); y.kick(4); jolt.kick(9); tip.v.set(0, 10, 26); }
      else if (fresh && b.act === 'stunned') { pitch.kick(-3); push.kick(-6); jolt.kick(8); }
      if (a?.id === 'roll' && a.stage === 'warn') { const at = wrap(v.hero.theta - b.yaw); bowl = Math.abs(at) > 0.6 ? -Math.sign(at) : a.side === 'R' ? 1 : -1; }   // beside him it takes the far claw: the near one would hang over the hero
      if (a?.stage === 'hit') {
        if (a.id === 'bolt') { tip.v.set((hash(a.nth) - 0.5) * 6, 10, -26); pitch.kick(-1.9); push.kick(-4); y.kick(-1.6); }
        if (a.id === 'wave') { y.kick(-5); jolt.kick(5); }
        if (a.id === 'stab') { y.kick(-3); jolt.kick(4); }
        if (a.id === 'roll') { roll.kick(1.6 * bowl); }
      }
      // The blade of light has struck: the shock is on its face at once, while the picture stands still.
      if (fresh && (b.act === 'defeated' || b.act === 'stunned') && b.hurt.part !== 'armour' && b.hurt.since < 60 && v.hero.act === 'epic') { Object.assign(p.now, SHOCK); y.kick(b.act === 'defeated' ? 5 : 3); push.kick(-8); jolt.kick(9); }
      if (fresh && b.act === 'open') { lay = rel0 > 0 ? -1 : 1; y.kick(-2.5); }
      if (Math.abs(spin) > 2 && Math.abs(spin) < TAU) { /* the turn goes on to its end */ } else spin = wrap(spin);
      act = b.act; what = key;
    }

    if (a && a.stage === 'warn' && a.left < FALL && dropped !== key) {                                      // the way down begins
      dropped = key; const q = a.id === 'roll' ? bowl : a.side === 'R' ? 1 : -1;
      if (a.id === 'wave') { pitch.kick(7); y.kick(-9); } else if (a.id === 'stab') { pitch.kick(3); push.kick(5); } else if (a.id === 'claw' || a.id === 'roll') { roll.kick(-2 * q); y.kick(-2); }
    } else if (!a || a.stage !== 'warn') dropped = '';

    // ── where the hero is, seen from the scorpion
    const rel = wrap(v.hero.theta - b.yaw), hx = v.hero.r * Math.sin(rel), hz = v.hero.r * Math.cos(rel), look = Math.max(-1, Math.min(1, rel)), behind = Math.abs(rel) > BOSS.back;
    want.turn = 0.42 * look; want.twist = 0.12 * look; want.lookY = 0.35 * Math.max(-1, Math.min(1, (rel - want.turn) * 1.2));
    want.aimX = hx; want.aimZ = hz;
    // rest of the tail: a big hook over the back, leaning to where the hero is
    T.set(-1.5 + 1.1 * Math.max(0, look) + 0.4 * Math.sin(t * 0.9), 5.05 + 0.14 * Math.sin(t * 1.7), 0.2); C.set(3.0 - 2.4 * Math.max(0, look) + 0.6 * Math.sin(t * 0.9 - 0.8), 6.7, -5.2);
    const toLocal = (wx: number, wz: number, out: Vector3) => { const c = Math.cos(b.yaw), q = Math.sin(b.yaw), dx = wx - b.x, dz = wz - b.z; return out.set(dx * c - dz * q, 0, dx * q + dz * c); };

    switch (b.act) {
      case 'idle': {
        const w = 2.2 + heat; calm = true;
        Y = 0.06 * Math.sin(t * w); PX = 0.015 * Math.sin(t * w + 1); RZ = 0.02 * Math.sin(t * 1.1);
        want.tiltHead = 0.04 * Math.sin(t * 1.3); want.armR = 0.06 + 0.05 * Math.sin(t * w - 0.6); want.armL = 0.06 + 0.05 * Math.sin(t * w - 1.2);
        want.openR = 0.15 + 0.4 * Math.max(0, Math.sin(t * 1.9)) ** 4; want.openL = 0.15 + 0.4 * Math.max(0, Math.sin(t * 1.9 + 2)) ** 4;
        want.glow = 0.16 + 0.07 * Math.sin(t * w); want.spark = t % 2.9 < 0.22 ? 0.45 : 0; want.lid = 0.34 - 0.1 * heat; want.lamps = 0.5 + 0.2 * heat;
        // it never just stands there: every rest begins with a clack of one claw and a nod, a longer one goes on with the other; low and loose, so it cannot be taken for a warning
        const round = s % 3.4, first = round < 1.7, show = bump((round - (first ? 0.2 : 1.9)) / 1.1), clack = Math.max(0, Math.sin((round - (first ? 0.2 : 1.9)) * TAU * 2.7)), q = first ? 1 : -1;
        if (show > 0) { if (q > 0) { want.armR += 0.3 * show; want.clawR += 0.25 * show; want.openR = lerp(want.openR, 0.95 * clack, show); } else { want.armL += 0.3 * show; want.clawL += 0.25 * show; want.openL = lerp(want.openL, 0.95 * clack, show); } want.tiltHead -= 0.17 * q * show; want.nod += 0.1 * show * clack; want.browUp = 0.1 * show; RZ -= 0.05 * q * show; X = -0.16 * q * show; }
        if (behind) { want.angry = -0.2; want.browUp = 0.14; want.wide = 0.5; want.lid = 0.08; want.jaw = 0.3; want.turn = 0.75 * Math.sign(rel); want.lookY = 0.5 * Math.sign(rel); }   // where did he go?
        break;
      }
      case 'attack': if (a) {
        const warn = a.stage === 'warn', hit = a.stage === 'hit', k = a.k, load = ease(k / 0.55), sd = a.side === 'R' ? 1 : -1, down = warn ? fall(a.left) : 1, over = a.stage === 'after' ? ease(k) : 0;
        want.angry = 1.25; want.lid = 0.42; rate = 12;
        const S = (up: number, fw: number, cl: number, nd: number, op: number, which: number) => { if (which > 0) { want.armR = up; want.fwdR = fw; want.clawR = cl; want.nodR = nd; want.openR = op; } else { want.armL = up; want.fwdL = fw; want.clawL = cl; want.nodL = nd; want.openL = op; } };
        switch (a.id) {
          case 'stab': {                                        // the tail climbs, its drill comes out, trembles over the place, falls into it
            spot.set(a.x, 0, a.z); toLocal(a.x, a.z, local); const d = Math.max(1, Math.hypot(local.x, local.z)), shiver = warn && k > 0.5 ? 0.09 * (k - 0.4) * Math.sin(t * 52) : 0;
            const ux = local.x / d, uz = local.z / d;
            // like a snake: first back and up, then it hangs over the head, near and in full view, and draws back once more before it falls
            if (down < 0.02) { const rear = bump(k / 0.4), hang2 = ease((k - 0.16) / 0.34), draw = ease((k - 0.78) / 0.14); T.set(sd * (1.3 * hang2 + 0.35 * Math.sin(t * 3.1) * hang2 * (1 - draw)) + shiver, 4.75 + 0.9 * rear + 0.15 * Math.sin(t * 4.3) + 0.75 * draw, lerp(0.3, 2.1, hang2) - 1.8 * rear - 1.0 * draw + shiver); C.set(-sd * 2.6 * hang2, 7.3 + 0.5 * draw, -3.6); follow = 11; stiff = 95; want.bend = 1.7; want.aimX = T.x + ux * 1.7 - sd * 0.5; want.aimY = 0.6; want.aimZ = T.z + uz * 1.7; }
            else { dive(ux, uz, d); follow = 90; stiff = 1700; slack = 80; want.aimX = local.x; want.aimY = 0; want.aimZ = local.z; }
            want.drill = ease((k - 0.12) / 0.3); if (!warn) want.drill = 1;
            Y = warn ? -0.28 * load : -0.25; PX = warn ? -0.1 * load + 0.4 * down : 0.18; want.back = warn ? -0.5 * load + 1.6 * down : 1.1; want.nod = warn ? 0.05 : 0.12;
            S(0.35 * load, -0.35 * load, 0.3 * load, 0, 0.6 * load, 1); S(0.35 * load, -0.35 * load, 0.3 * load, 0, 0.6 * load, -1);
            want.glow = 0.3 + 0.7 * k; want.spark = 0.25 + 0.4 * k; want.lookX = 0.2; want.spread = 0.25 * load;
            break;
          }
          case 'sweep': {                                       // crouches, tail stretched out to one side; then the whole scorpion whirls once round
            const q = warn ? lerp(2.75, 2.0, load) + 0.12 * ease((k - 0.8) / 0.2) : hit ? lerp(ARC, -ARC, k) : lerp(-ARC, -Math.PI, over);      // where the tail points, 0 = ahead, seen from boss.yaw
            const lag = hit ? 0.55 : 0.5 * (1 - over); turnTo = warn ? -0.55 * load * sd : sd * (q - Math.PI + lag); hold = true;
            const r = warn ? lerp(5, 6.6, load) : hit ? 6.9 : lerp(6.9, 6, over), w = q * sd - turnTo;                                             // -> angle in the turned picture
            T.set(Math.sin(w) * r, SWEEP_Y + (warn ? 1.6 - 0.8 * load : 0.72) + (warn ? 0.05 * Math.sin(t * 31) * load : 0), Math.cos(w) * r); C.set(Math.sin(w) * 1.6 + (hit ? -0.9 * sd : 0), warn ? 3.4 : 2.7, -5.2);
            want.aimX = T.x * 2; want.aimY = T.y; want.aimZ = T.z * 2; want.bend = 1.7; follow = warn ? 9 : 40; stiff = warn ? 90 : 600; slack = warn ? 10 : 34;
            Y = -0.42 * (warn ? load : 1 - over); PX = 0.05; RZ = warn ? -0.13 * sd * load : 0; X = warn ? -0.35 * sd * load : 0; lock = hit ? 1 : 0;
            if (warn) { want.turn = 0.55 * load * sd + 0.3 * look; want.lookY = 0.35 * sd * load; want.twist = 0; } else { want.turn = 0; want.twist = 0; want.lookY = 0; }
            S(0.1, 0.55 * load, 0, 0.3, -0.05, 1); S(0.1, 0.55 * load, 0, 0.3, -0.05, -1); want.glow = 0.3 + 0.6 * k; want.spark = 0.3 + 0.5 * k; want.jaw = hit ? 0.7 : 0.1; want.spread = 0.35;
            break;
          }
          case 'wave': {                                        // rears up with both claws in the sky, then everything comes down at once
            const u = warn ? load * (1 - down) : 0, g = ease((k - 0.7) / 0.2) * u;
            Y = warn ? 0.42 * u - 0.5 * down : -0.45 * (1 - over); PX = warn ? -0.38 * u - 0.06 * g + 0.16 * down : 0.1 * (1 - over); want.back = -0.5 * u + 0.5 * (1 - u) * (1 - over); want.paw = u;
            const up = warn ? 0.5 * u + 0.08 * g - 0.42 * down : -0.42 * (1 - over), cl = warn ? 0.42 * u + 0.1 * g + 0.04 * Math.sin(t * 40) * g - 0.3 * down : -0.3 * (1 - over);
            for (const q of [1, -1]) { const near = clamp01((rel * q - 0.6) / 0.25) * clamp01((2.6 - rel * q) / 0.4), by = u * near, out = (1 - near) * clamp01((rel * q - 0.05) / 0.2); S(up - 0.22 * by, 0.25 + (0.75 * u + 1.55 * (1 - u)) * near - 0.95 * out, cl - 0.1 * by, 0, 0.75 * u, q); }   // the claw beside the hero goes up farther ahead, not over his head; it comes down inside or outside of his way, never on him
            T.set(1.4 * Math.sin(t * 2) * u, lerp(5.2, 2.5, u), lerp(0.3, -6.3, u)); C.set(0, lerp(6.6, 4.6, u), -6.4); want.aimY = lerp(1.4, 7, u); want.aimZ = lerp(6, -9, u); want.aimX = 0; follow = 10;
            want.nod = 0.28 * u; want.jaw = 0.8 * u; want.lid = 0.2; want.glow = 0.3 * k; want.lamps = 0.5 + 0.6 * u; rate = down > 0 ? 70 : 11; want.spread = 0.3 * (1 - u);
            break;
          }
          case 'roll': {                                        // reaches behind itself, comes back with a barrel, bowls
            const sd = bowl, away = warn && rel * sd < -0.35;      // the far claw: the chest turns to the hero meanwhile
            const get = ease(k / 0.34), bring = ease((k - 0.42) / 0.3), wind = ease((k - 0.72) / 0.18), go = warn ? down : 1;
            const up = warn ? lerp(lerp(0, 0.45, get), 0.95, bring) - 1.15 * go : lerp(-0.35, 0, over), fw = warn ? lerp(lerp(0, -1.75, get), 0.1, bring) - 0.45 * wind + 1.4 * go : lerp(1.0, 0, over);
            S(up, fw, warn ? 0.3 * get + 0.75 * bring - 1.1 * go : -0.1, warn ? -0.25 * bring - 0.3 * wind + 1.0 * go : 0.5 * (1 - over), warn && k < 0.38 ? 0.9 : warn && !go ? 0.05 : 0.8 * (1 - over), sd);
            S(0.05, 0.35, 0, 0.35, 0.1, -sd);
            want.twist = sd * (warn ? (away ? -0.55 : 0.4) * get - 0.1 * bring + 0.3 * wind - 0.8 * go : -0.35 * (1 - over)); RZ = sd * (warn ? 0.1 * get - 0.18 * bring + 0.05 * go : -0.12 * (1 - over)); Y = warn ? -0.12 * get + 0.12 * bring - 0.4 * go : -0.35 * (1 - over);
            want.turn = warn && k < 0.42 ? 0.65 * sd * get : 0.3 * look; want.lookY = warn && k < 0.42 ? 0.45 * sd : 0; want.back = warn ? -0.3 * bring + 0.7 * go : 0.5 * (1 - over); PX = go && !over ? 0.12 : 0;
            want.cheek = warn && k > 0.4 ? 0.45 : 0; want.lid = 0.3; T.x = -2.6 * sd; T.y = 4.3; T.z = -2.6; C.x = -2 * sd; C.y = 5.8; rate = go ? 34 : 13;
            break;
          }
          case 'bolt': {                                        // plants itself, the cannon comes forward over the head and gathers rings of light
            const g = ease((k - 0.55) / 0.35);
            T.set(hx * 0.1 + 0.03 * k * Math.sin(t * 47), 5.45, lerp(0.6, 1.5, load) - 0.7 * (warn ? g : 0)); C.set(0, 6.9, -4.4); want.bend = 2.6; follow = 12; stiff = 130; slack = 11;
            want.aimX = a.x === 0 && a.z === 0 ? hx : (toLocal(a.x, a.z, local), local.x); want.aimZ = a.x === 0 && a.z === 0 ? hz : local.z; want.aimY = 1.1;
            Y = -0.32 * load; PX = 0.06; want.spread = 0.6 * load; S(0.12, 0.5 * load, 0.2, 0.2, -0.05, 1); S(0.12, 0.5 * load, 0.2, 0.2, -0.05, -1);
            want.glow = warn ? 0.2 + 1.0 * k : 1.1; want.rings = warn ? Math.min(1, k * 1.6) : 0; want.spark = 0.2 + 0.8 * k; want.lid = 0.6; want.nod = 0.1;
            if (a.stage === 'after') { want.glow = 0.5 * (1 - k); want.spark = 0.2; }
            break;
          }
          case 'charge': {                                      // bull: low, horns first, one foot scrapes the floor, lamps blaze
            const u = warn ? load : 1 - over, scratch = Math.sin(t * 13);
            Y = -0.46 * u + (hit ? 0.06 * Math.sin(t * 34) : 0); PX = warn ? 0.1 * load : hit ? 0.07 : -0.1 * (1 - over); want.nod = 0.3 * u; want.back = warn ? -0.75 * load + 0.12 * Math.max(0, scratch) * load : hit ? 0.7 : 0;
            S(-0.12 * u, 0.75 * u, 0, 0.55 * u, -0.1, 1); S(-0.12 * u, 0.75 * u, 0, 0.55 * u, -0.1, -1); RZ = warn ? 0.03 * scratch * load : 0;
            if (warn) { T.set(0.5 * Math.sin(t * 9) * load, lerp(5.2, 6.1, load), lerp(0.3, -4.3, load)); C.set(0, 5.2, -6.2); want.aimX = 0; want.aimY = lerp(1.4, 14, load); want.aimZ = 4; } else { T.set(0.5 * Math.sin(t * 22), 3.5, -9.2); C.set(0, 4.4, -5.4); want.aimX = 0; want.aimY = 4; want.aimZ = -20; follow = 14; stiff = 160; }
            want.lamps = 0.5 + 0.85 * u; want.glow = 0.3; want.lid = 0.62; want.jaw = hit ? 0.8 : 0.3; want.turn = 0.15 * look; want.twist = 0; want.spread = warn ? 0.25 * load : 0; want.browUp = -0.04;
            break;
          }
          case 'claw': {                                        // one claw opens high beside the head and comes across
            const u = warn ? load * (1 - down) : 0, q = ease((k - 0.7) / 0.2) * u;
            if (warn) S(0.8 * u - 0.1 * down, -0.5 * u - 0.25 * q + 1.1 * down, 0.75 * u, 0.9 * down, 0.95 * u - 0.2 * down, sd); else S(-0.1 * (1 - over), 1.25 * (1 - over), 0, 0.7 * (1 - over), -0.2, sd);
            S(0, 0.1, 0, 0.2, 0.1, -sd); want.twist = sd * (warn ? 0.35 * u - 0.6 * down : -0.6 * (1 - over)); RZ = sd * (0.12 * u - 0.1 * down * (1 - over)); want.back = warn ? -0.3 * u + 0.6 * down : 0.6 * (1 - over); T.x = -2.4 * sd; C.x = -2.4 * sd; T.z = -0.8; rate = down > 0 ? 60 : 13; want.jaw = 0.4 * u;
            break;
          }
        }
      } break;
      case 'stuck': {                                           // pulls, pants, pulls again
        toLocal(spot.x, spot.z, local); const d = Math.max(1, Math.hypot(local.x, local.z)), beat = (t * 1.25) % 1, tug = bump(beat / 0.55), free = ease((b.k - 0.9) / 0.1);
        dive(local.x / d, local.z / d, d); T.y += 0.05 * tug * Math.sin(t * 60); T.y += 2.4 * free; want.aimX = local.x; want.aimY = -0.6; want.aimZ = local.z; want.drill = 1; follow = 60; stiff = 900; slack = 44; want.bend = 3.6;
        want.back = 0.9 - 1.15 * tug; Y = -0.28 + 0.36 * tug; PX = 0.12 - 0.3 * tug; RZ = 0.05 * Math.sin(t * 19) * tug; want.spread = 0.4;
        want.armR = want.armL = 0.3 + 0.45 * tug; want.fwdR = want.fwdL = 0.4 - 0.7 * tug; want.clawR = want.clawL = 0.4 * tug; want.openR = want.openL = 0.7 * tug;
        want.angry = -0.7; want.browUp = 0.14 + 0.08 * tug; want.lid = tug > 0.4 ? 0.95 : 0.05; want.cheek = tug > 0.4 ? 0.5 : 0; want.wide = 0.5; want.lookX = -0.3; want.jaw = 0.5 + 0.4 * tug; want.nod = -0.22 * tug; want.turn = 0.2 * Math.sin(t * 2.4); want.glow = 0.1; want.spark = tug > 0.5 ? 0.4 : 0; rate = 15;
        break;
      }
      case 'open': {                                            // spent: drops on its belly, claws flat to both sides, head hanging, lamps out, the tail lies on the floor; a short one only catches its breath
        const w = t * 5.5, long = b.k > 0 ? s / b.k : 9, q = clamp01((long - 0.7) / 0.4) * (1 - ease((b.k - 0.86) / 0.14)), mix = (x: number, y: number) => lerp(x, y, q);
        Y = mix(-0.24, -0.6) + 0.06 * Math.sin(w); PX = mix(0.06, 0.15); want.nod = mix(0.16, 0.34) + 0.06 * Math.sin(w); want.tiltHead = 0.1 * q * Math.sin(t * 1.9); want.turn *= 1 - 0.7 * q; want.twist = 0;
        want.armR = want.armL = mix(-0.2, -0.16); want.fwdR = want.fwdL = mix(0, -0.55); want.nodR = want.nodL = mix(0.25, 0.1); want.clawR = want.clawL = mix(0, -0.25); want.openR = want.openL = mix(0.4, 0.85);
        want.angry = mix(0.1, -0.9); want.browUp = mix(0.06, 0.12); want.lid = mix(0.55, 0.78); want.jaw = 0.5 + 0.25 * Math.sin(w); want.spread = 1.1 * q; want.lamps = mix(0.35, 0); want.glow = 0.04;
        if (Math.abs(rel) > 2.2) lay = -Math.sign(rel);
        T.set(lerp(0.6 * Math.sin(t * 2.2), 3.4 * lay, q), mix(4.7, 0.85) + 0.05 * Math.sin(w), mix(-1.2, -4.9)); C.set(1.6 * lay * q, mix(6, 4.4), mix(-5.2, -7)); want.aimX = 7 * lay * q; want.aimY = mix(0, 0.5); want.aimZ = mix(4, -7); want.bend = mix(2.4, 1.6); follow = 9; stiff = 110; calm = true;
        break;
      }
      case 'stunned': {                                         // slow circles, legs apart, tail hangs over like a wilted flower; the chest shows
        const w = t * 2.9, q = v.phase === 2 ? 1 : 0;
        PX = -0.1 * q + 0.05 * Math.sin(w); RZ = 0.085 * Math.cos(w); X = 0.25 * Math.sin(w + 0.5); Y = -0.3 + 0.24 * q + 0.05 * Math.sin(w * 2);
        const off = rel > 0.45 ? -1 : 1; T.set(off * 2.9 + 0.5 * Math.sin(w - 0.8), 4.5 + 0.2 * Math.cos(w), -1.2); C.set(-1.6 * off + 0.7 * Math.sin(w - 0.3), 7.0, -4.8); want.aimX = 4.8 * off;      // away from the hero: nothing hangs over the battery
        want.aimY = 0; want.aimZ = 0.4; want.bend = 1.9;
        want.tiltHead = 0.19 * Math.sin(w + 0.9); want.nod = -0.1 * q + 0.05 * Math.cos(w); want.turn = 0.12 * Math.cos(w); want.twist = 0; want.lid = 0.2; want.angry = -0.8; want.browUp = 0.15; want.jaw = 0.55 + 0.15 * Math.sin(w); want.wide = 0.8;
        want.lookX = 0.42 * Math.sin(t * 6.5); want.lookY = 0.42 * Math.cos(t * 6.5); rate = 14; want.armR = -0.22 + 0.08 * Math.sin(w); want.armL = -0.22 + 0.08 * Math.sin(w + 1.5); want.fwdR = want.fwdL = -0.35 * q; want.clawR = 0.3 + 0.1 * Math.sin(w + 0.7); want.clawL = 0.3 + 0.1 * Math.sin(w + 2.2); want.openR = want.openL = 0.6;
        want.spread = 0.75; want.glow = 0.06; want.spark = t % 0.9 < 0.12 ? 0.4 : 0; want.door = q; want.lamps = hash(Math.floor(t * 11)) > 0.5 ? 0.35 : 0.05;
        break;
      }
      case 'break': {                                           // thrown into a full turn; then it looks for what is missing
        const dir = broken === 'R' ? 1 : -1, u = ease((s - 0.08) / 0.95), later = ease((s - 1.15) / 0.3); turnTo = -TAU * u * dir; hold = s < 1.1; lock = s < 1.03 ? 1 : 0;
        Y = 0.6 * bump(s / 0.55) - 0.3 * bump((s - 0.5) / 0.7); RZ = dir * (0.2 * bump(s / 1.1) - 0.1 * later); PX = -0.1 * bump(s / 0.7);
        T.set(-2.6 * dir * (1 - later) + 1.4 * dir * later, 5.6 - 0.5 * later, -2.4 + 1.6 * later); C.set(2 * dir, 6.8, -5); follow = 12;
        want.armR = want.armL = 0.75 * (1 - later); want.clawR = want.clawL = 0.7 * (1 - later); want.fwdR = want.fwdL = -0.3 * (1 - later); want.openR = want.openL = 0.8; want.lid = 0.02; want.wide = 1.2; want.angry = -1; want.browUp = 0.22; want.jaw = 1 - 0.5 * later;
        want.turn = 0.8 * dir * later; want.lookY = 0.45 * dir * later; want.lookX = lerp(0.12, 0.35, later); want.tiltHead = 0.15 * dir * later; want.spark = s < 0.7 ? 1 : 0.2; want.glow = 0.05; want.lamps = hash(Math.floor(t * 19)); want.spread = 0.4; rate = 16;
        if (s > 1.9) { const w = ease((s - 1.9) / 0.4); want.angry = lerp(-1, 1.35, w); want.browUp = lerp(0.22, -0.03, w); want.lid = 0.45 * w; want.turn *= 1 - w; want.lookY *= 1 - w; want.lookX = 0.12; want.jaw = 0.3; want.wide = 0.3; }   // now it is cross
        break;
      }
      case 'final': {                                           // on its knees; looks up, then away
        const shy = ease(Math.sin(t * 0.8) * 2 - 0.6), w = Math.sin(t * 2.6), look = Math.max(-1, Math.min(1, wrap(rel - spin)));
        Y = -0.52 + 0.025 * w; PX = 0.09; RZ = 0.02 * Math.sin(t * 1.3); want.kneel = 1; want.nod = -0.4 + 0.22 * shy; want.turn = 0.3 * look + 0.4 * shy; want.lookX = -0.2 + 0.4 * shy; want.lookY = 0.3 * shy; want.twist = 0;
        want.angry = -1.1; want.browUp = 0.2; want.lid = 0.3 + 0.25 * shy; want.cheek = 0.15; want.jaw = 0.12; want.wide = 0.7; want.armR = want.armL = -0.42; want.fwdR = want.fwdL = 0.35; want.nodR = want.nodL = 0.75; want.clawR = want.clawL = 0.1; want.openR = want.openL = 0.35;
        T.set(4.1, 1.0 + 0.03 * w, -2.6); C.set(2.0, 5.2, -7.2); want.aimX = 6; want.aimY = 0.3; want.aimZ = 4; want.bend = 1.6; follow = 4; want.glow = 0.02; want.lamps = 0.12; want.door = v.phase === 2 ? 0.55 : 0; rate = 7;
        break;
      }
      case 'defeated': {                                        // in slow motion: struck, the legs give way, tail and lights go down; then it sits up, tail in a knot, and waves
        const up2 = ease((s - 1.05) / 0.45), down2 = (1 - up2) * ease((s - 0.04) / 0.16), wave = s > 1.5 ? ease((s - 1.5) / 0.4) : 0, w = Math.sin(t * 6), look = Math.max(-1, Math.min(1, wrap(rel - spin))), mix = (x: number, y: number) => lerp(x, y, up2);
        Y = mix(0.25 * bump(s / 0.16) - 0.66 * down2, -0.6 + 0.03 * Math.sin(t * 2)); RZ = mix(0.2 * down2, 0.03 * Math.sin(t * 1.5)); PX = mix(0.12 * down2, -0.12); X = 0.25 * down2; want.twist = 0; want.knot = up2; want.bend = 1.6; rate = s < 0.4 ? 24 : 6;
        T.set(mix(4.6, 3), mix(0.7, 4.4), mix(-2.2, 0)); C.set(mix(3, 2), mix(lerp(5.2, 2.2, down2), 6.6), mix(-6.4, -4)); want.aimX = mix(9, 6); want.aimY = mix(0.4, 2); want.aimZ = mix(1, 4); if (s < 1.05) { follow = 22; stiff = 260; slack = 15; }
        want.sit = up2; want.spread = mix(1.6 * down2, 0.4); want.nod = mix(0.62 * down2 - 0.3 * bump(s / 0.16), -0.02); want.turn = 0.3 * look * up2; want.tiltHead = mix(0.22 * down2, 0.12 + 0.05 * Math.sin(t * 1.5)); want.lid = mix(1.1 * ease((s - 0.2) / 0.14), 0.02); want.cheek = 0.55 * up2; want.angry = mix(-1.2, -0.7); want.browUp = mix(0.26, 0.3); want.wide = mix(1.2, 0.6); want.smile = up2; want.jaw = mix(0.9 - 0.4 * down2, 0.35); want.lookX = 0; want.lookY = 0.2 * look;
        want.armR = mix(-0.15, -0.42); want.fwdR = mix(-0.5 * down2, 0.55); want.nodR = mix(0.1, 0.7); want.openR = mix(0.9, 0.3); want.armL = mix(-0.15, lerp(0.1, 0.8 + 0.1 * w, wave)); want.fwdL = mix(-0.5 * down2, 0); want.clawL = mix(-0.2, lerp(0.1, 0.9 + 0.25 * w, wave)); want.openL = mix(0.9, 0.4 + 0.2 * w * wave); want.glow = 0.1 * up2; want.lamps = s < 0.3 ? hash(Math.floor(t * 40)) : 0.4 * up2; want.spark = s < 0.3 ? 1 : 0;
        break;
      }
      case 'intro': {                                           // claws over the edge, up, across the floor, and a roar of sparks; the rules end it at 2.6 s or later
        const climb = ease(s / 0.85), run = clamp01((s - 0.75) / 0.9), rise = ease((s - 1.6) / 0.25) * (1 - ease((s - 3.1) / 0.4)), far = 15.2 + b.x * Math.sin(b.yaw) + b.z * Math.cos(b.yaw);
        climbY = -5 * (1 - climb); climbTilt = -1.15 * (1 - ease((s - 0.25) / 0.6)); away = -far + 2.4 * climb + (far - 2.4) * ease(run); lock = s < 0.8 ? 1 : 0; if (s < dt * 2) spin = 0;
        rate = 14; Y = lerp(-0.25, 0.28, rise) + (run > 0 && run < 1 ? 0.1 * Math.abs(Math.sin(t * 15)) : 0); PX = -0.3 * rise + (run > 0 && run < 1 ? 0.1 : 0); want.paw = rise; want.turn = 0; want.twist = 0; want.lookY = 0;
        const grab = s < 0.8 ? 1 : 0, snap = Math.sin(s * 19) > 0 ? 0.8 : -0.12;
        want.armR = grab * (0.7 + 0.35 * Math.sin(s * 9)) + 0.55 * rise; want.armL = grab * (0.7 - 0.35 * Math.sin(s * 9)) + 0.55 * rise; want.fwdR = want.fwdL = 0.7 * grab; want.nodR = want.nodL = 0.5 * grab; want.clawR = want.clawL = 0.4 * rise; want.openR = want.openL = rise > 0.3 ? snap : 0.4 * grab;
        T.set(rise ? 1.6 * Math.sin(s * 5) : 0, lerp(3.2, 5.6, rise), lerp(-6.5, 0.3, rise)); C.set(rise ? 2.6 * Math.sin(s * 5 - 0.8) : 0, lerp(3.8, 6.9, rise), -5.4); want.aimX = 0; want.aimY = lerp(3.4, 6, rise); want.aimZ = lerp(-14, 9, rise);
        want.glow = 0.2 + 0.9 * rise; want.spark = rise * 1.2; want.jaw = rise; want.nod = 0.1 * rise; want.lid = rise ? 0.12 : 0.5; want.lamps = lerp(0.25, 1.3, rise); follow = 10;
        break;
      }
    }
    if (v.phase === 2 && b.act !== 'final' && b.act !== 'defeated') { want.spark = Math.max(want.spark, hash(Math.floor(t * 7)) > 0.8 ? 0.35 : 0); if (!want.door) want.door = 0.05 + 0.03 * Math.sin(t * 9); }
    if (b.exposed === 'core') want.door = 1;
    // The claw on his side folds in before the face, so that it never stands between the player and the place he strikes.
    const free = b.act === 'idle' || b.act === 'open' || b.act === 'stuck' || b.act === 'stunned' || b.act === 'break' && s > 1.15 || b.act === 'attack' && a !== null && (a.id === 'bolt' || a.id === 'stab'), round = Math.abs(rel), beside = free ? ease((round - 0.38) / 0.4) * (1 - ease((round - 2.45) / 0.35)) : 0;
    tuckR = damp(tuckR, rel > 0 ? beside : 0, 13, dt); tuckL = damp(tuckL, rel < 0 ? beside : 0, 13, dt); const over = b.act === 'open' ? 1.1 : 0;          // spread wide it comes in over his head, not through him
    if (tuckR > 0.01) { want.fwdR = lerp(want.fwdR, 1.95, tuckR); want.armR = lerp(want.armR, -0.08, tuckR) + over * bump(tuckR); want.clawR = lerp(want.clawR, -0.05, tuckR); want.nodR = lerp(want.nodR, 0.4, tuckR); }
    if (tuckL > 0.01) { want.fwdL = lerp(want.fwdL, 1.95, tuckL); want.armL = lerp(want.armL, -0.08, tuckL) + over * bump(tuckL); want.clawL = lerp(want.clawL, -0.05, tuckL); want.nodL = lerp(want.nodL, 0.4, tuckL); }
    if (calm && (blink = (blink + dt) % 3.9) < 0.13) { want.lid = 1.2; want.cheek = 0.5; rate = 40; }
    if (calm || b.act === 'attack' && a?.stage === 'warn') { const w = v.hero.r < 5 ? 0.05 : 0; want.lookX += w; }

    p.to(want, rate, dt); y.to(Y, dt); pitch.to(PX, dt); roll.to(RZ, dt); x.to(X, dt); push.to(0, dt); jolt.to(0, dt);
    hang(tip, T, follow, stiff, slack, dt); hang(swing, C, follow * 0.8, stiff * 0.6, slack * 0.8, dt);
    const o = p.now; if (stiff > 1000) { o.aimX = want.aimX; o.aimY = want.aimY; o.aimZ = want.aimZ; }

    // ── turn of the picture: told by the attack, otherwise home by the shorter way it was going
    if (act === 'final' || act === 'defeated') spin += wrap(rel - spin) * (1 - Math.exp(-(act === 'final' ? 5 : 3) * dt));              // the last blow and the goodbye: face to face
    else if (hold) spin = act === 'break' || a?.stage !== 'warn' ? turnTo : damp(spin, turnTo, 9, dt); else { const home = Math.abs(spin) > 2 ? TAU * Math.sign(spin) : 0; spin = damp(spin, home, 7, dt); if (home && Math.abs(spin - home) < 0.02) { spin = 0; turned -= home; } }
    const F = b.yaw + spin, sin = Math.sin(F), cos = Math.cos(F);
    if (Math.hypot(b.x - wasX, b.z - wasZ) > 0.3 && a?.id !== 'charge' && !away) { slipX += wasX - b.x; slipZ += wasZ - b.z; }                 // pushed by a blow: slides there
    wasX = b.x; wasZ = b.z; slipX = damp(slipX, 0, 14, dt); slipZ = damp(slipZ, 0, 14, dt);
    root.position.set(b.x + slipX + away * Math.sin(b.yaw), 0, b.z + slipZ + away * Math.cos(b.yaw)); root.rotation.y = F; inner.position.y = climbY; inner.rotation.x = climbTilt;

    // ── body and head
    n.body.position.set(bodyRest.x + x.x, bodyRest.y + Math.max(-0.66, y.x), bodyRest.z + o.back + push.x); n.body.rotation.set(pitch.x, o.twist - roll.x * 0.2, roll.x);
    n.head.rotation.set(o.nod - pitch.x * 0.35 + jolt.x * 0.1, o.turn, -o.tiltHead - roll.x * 0.3);
    const wide = 1 + 0.1 * o.wide;
    for (let i = 0; i < 2; i++) {
      const h = half[i], k = h.k, brow = h.brow, up = i ? o.armL : o.armR, fw = i ? o.fwdL : o.fwdR;
      h.eye.rotation.set(o.lookX, o.lookY, 0); h.eye.scale.setScalar(wide); h.lid.scale.setScalar(wide); h.cheek.scale.setScalar(wide);
      h.lid.rotation.set(o.lid, 0, (o.angry > 0 ? 0.42 : 0.15) * o.angry * k); h.cheek.rotation.set(-lerp(-0.25, 0.85, o.cheek), 0, -0.12 * o.cheek * k);
      brow.rotation.z = (o.angry - 1) * 0.24 * k; brow.position.copy(h.browRest); brow.position.y += o.browUp + jolt.x * 0.05;
      h.jaw.rotation.set(-0.25 * o.jaw, 0, (0.45 * o.jaw + 0.35 * o.smile) * k);
      h.arm.rotation.set(-pitch.x * 0.4, -fw * k, up * k - roll.x * 0.25, 'YXZ'); h.claw.rotation.set(i ? o.nodL : o.nodR, 0, (i ? o.clawL : o.clawR) * k); h.thumb.rotation.z = -(i ? o.openL : o.openR) * k;
      h.door.rotation.y = 2.05 * o.door * k;
    }
    n.smile.visible = o.smile > 0.3; n.smile.scale.setScalar(Math.max(0.01, o.smile));
    clock += dt * (4 + 26 * o.glow + 14 * heat) * (b.act === 'final' || b.act === 'defeated' ? 0.12 : 1); n.fan.quaternion.setFromAxisAngle(fanAxis, clock);
    n.body.updateMatrix();

    // ── legs: which foot may step
    let busy = 0; for (const l of legs) if (l.u < 0.75) busy |= 1 << l.group;
    const turning = Math.abs(wrap(F - turned)) / Math.max(dt, 1e-3); turned = F;
    for (const l of legs) {
      const scrape = b.act === 'attack' && a?.id === 'charge' && a.stage === 'warn' && l.i === 0 && l.side > 0 ? o.spread * 4 : 0;
      v1.copy(l.foot); v1.x += l.side * (0.7 * o.spread * (l.i === 1 ? 1 : 0.7) - 0.25 * o.kneel + 0.15 * o.sit) + x.x * 0.2; v1.z += (0.9 - l.i) * 0.25 * o.spread + (l.i === 0 ? -0.9 * o.kneel + 1.0 * o.sit : 0);
      l.goal.set(root.position.x + v1.x * cos + v1.z * sin, 0, root.position.z - v1.x * sin + v1.z * cos);
      if (Number.isNaN(l.at.x)) { l.at.copy(l.goal); l.last.copy(l.goal); }
      if (dt > 0) { l.v.lerp(v2.subVectors(l.goal, l.last).divideScalar(dt), 1 - Math.exp(-20 * dt)); l.last.copy(l.goal); }
      const speed = l.v.length(), off = l.at.distanceTo(l.goal);
      let lift = 0;
      if (lock || off > 5) { l.at.copy(l.goal); l.u = 1; lift = lock * 0.4 * Math.max(0, Math.sin(t * 26 + l.group * Math.PI)); }
      else if (l.u < 1) {
        l.u = Math.min(1, l.u + dt / l.dur); l.to.copy(l.goal).addScaledVector(l.v, l.dur * 1.05); l.at.lerpVectors(l.from, l.to, ease(l.u)); lift = l.high * Math.sin(Math.PI * l.u); if (l.u === 1 && speed > 0.5) y.kick(-0.35);
      } else if (off > (speed > 0.4 || turning > 0.25 ? 0.38 : 0.14) && !(busy & (1 << (1 - l.group))) && (l.group === group || !busy) || off > 1.5) {
        l.from.copy(l.at); l.u = 0; l.dur = Math.max(0.09, 0.25 - speed * 0.018); l.high = 0.22 + 0.16 * Math.min(1.6, off); busy |= 1 << l.group; group = 1 - l.group;
      }
      // back into the axes of the model
      const dx = l.at.x - root.position.x, dz = l.at.z - root.position.z; v1.set(dx * cos - dz * sin, lift, dx * sin + dz * cos);
      if (scrape) { const q = Math.max(0, Math.sin(t * 13)); v1.z += 0.55 * Math.cos(t * 13) * Math.min(1, scrape); v1.y += 0.3 * q * Math.min(1, scrape); }
      v0.copy(l.hip).sub(bodyRest).applyMatrix4(n.body.matrix);                                                             // hip
      if (l.i === 0 && o.paw > 0.01) { v2.copy(l.foot); v2.x += l.side * 0.25; v2.z += 0.75; v2.y += 0.95 + 0.15 * Math.sin(t * 9 + l.side); v2.sub(bodyRest).applyMatrix4(n.body.matrix); v1.lerp(v2, o.paw); }
      else if (l.i === 0 && o.sit > 0.01) v1.y += 0.35 * o.sit;
      v2.subVectors(v1, v0); const d = Math.min(v2.length(), (l.a + l.b) * 0.995); v2.normalize();
      const s0 = (l.a * l.a - l.b * l.b + d * d) / (2 * d), high = Math.sqrt(Math.max(0, l.a * l.a - s0 * s0));
      up.set(l.side * 0.85, 1, l.i ? -0.25 * l.i : 0.25); up.addScaledVector(v2, -up.dot(v2)).normalize();                  // the knee points up and out
      l.thigh.position.copy(v0); l.shin.position.copy(v0).addScaledVector(v2, s0).addScaledVector(up, high); v1.copy(v0).addScaledVector(v2, d);
      l.thigh.quaternion.setFromUnitVectors(l.up, fwd.subVectors(l.shin.position, v0).normalize()); l.shin.quaternion.setFromUnitVectors(l.down, fwd.subVectors(v1, l.shin.position).normalize());
    }

    // ── tail
    P[0].copy(base).applyMatrix4(n.body.matrix); P[1].copy(swing.at); P[3].copy(tip.at); P[1].x += x.x * 0.5;
    fwd.set(o.aimX, o.aimY, o.aimZ).sub(P[3]); if (fwd.lengthSq() < 0.04) fwd.set(0, -1, 0.2); fwd.normalize(); aim.lerp(fwd, 1 - Math.exp(-(stiff > 1000 ? 80 : stiff > 300 ? 40 : 12) * dt)).normalize();
    P[2].copy(P[3]).addScaledVector(aim, -o.bend); P[2].y += 0.45;
    for (let i = 0; i < 33; i++) {
      const u = i / 32, w = 1 - u;
      pts[i].copy(P[0]).multiplyScalar(w * w * w).addScaledVector(P[1], 3 * w * w * u).addScaledVector(P[2], 3 * w * u * u).addScaledVector(P[3], u * u * u);
      if (o.knot > 0.01) pts[i].lerp(v2.copy(knot[i]).applyMatrix4(n.body.matrix), o.knot);
      len[i] = i ? len[i - 1] + pts[i].distanceTo(pts[i - 1]) : 0;
    }
    const gap = len[32] / (SEG + 0.5), e = Math.min(1.32, Math.max(0.8, gap / LONG)), busyTail = clamp01(o.glow * 1.3); side.set(1, 0, 0);
    for (let i = 0; i <= SEG; i++) {
      along(i < SEG ? gap * (i + 0.42) : len[32], pos, fwd); if (i === SEG) fwd.copy(aim);
      side.addScaledVector(fwd, -side.dot(fwd)).normalize(); up.crossVectors(side, fwd); quat.setFromRotationMatrix(M.makeBasis(side, fwd, up));                                    // no twist: the lamps look outwards
      if (i === SEG) { n.tip.position.copy(pos); n.tip.quaternion.copy(quat); break; }
      const g = (1.1 - 0.045 * i) * (1 - (e - 1) * 0.2); M.compose(pos, quat, size.set(g, e, g)); segs.setMatrixAt(i, M);
      const wave = 0.5 + 0.5 * Math.cos((i / SEG - t * (0.5 + 1.6 * busyTail)) * TAU), f = (0.5 + 0.2 * wave) * (1 - busyTail) + busyTail * (0.35 + 0.95 * wave * wave * wave);   // light runs up the tail while something is brewing
      tone.lerpColors(EMBER, GOLD, clamp01(f * 1.5)); if (f > 0.7) tone.lerp(HOT, clamp01((f - 0.7) * 1.8));
      for (let j = 0; j < 4; j++) { bars.setMatrixAt(i * 4 + j, side4.multiplyMatrices(M, BAR[j])); bars.setColorAt(i * 4 + j, tone); }
    }
    segs.instanceMatrix.needsUpdate = bars.instanceMatrix.needsUpdate = bars.instanceColor!.needsUpdate = true;
    hose.update(pts);
    n.drill.visible = o.drill > 0.03; n.drill.scale.set(0.5 + 0.75 * o.drill, 1.25 * Math.max(0.02, o.drill), 0.5 + 0.75 * o.drill); n.drill.rotation.y = -t * (b.act === 'stuck' ? 5 * Math.sign(Math.sin(t * 9)) * 0.4 : 17); n.spark.visible = o.drill < 0.5;

    // ── lights
    const g = o.glow, beat = 1 + 0.06 * Math.sin(t * 41) * clamp01(g), ago = b.hurt.since, flash = ago < 160 ? (1 - ago / 160) * (0.4 + 0.6 * b.hurt.power) : 0;
    lampColor.lerpColors(COOL, GOLD, ease((g - 0.35) / 0.5)).multiplyScalar(0.75 + 0.35 * clamp01(g * 1.5)); sparkColor.lerpColors(DIM, HOT, ease(g * 1.05));
    n.spark.scale.set((0.85 + 0.35 * g) * beat, (0.7 + 1.1 * g) * beat, (0.85 + 0.35 * g) * beat);
    mouth.scale.setScalar((1.0 + 3.1 * g) * beat); mouth.material.opacity = clamp01(0.1 + 0.75 * g) * (o.drill > 0.5 ? 0.35 : 1);
    sparks.update(o.spark, t);
    rings.visible = o.rings > 0.03;
    if (rings.visible) { for (let i = 0; i < 3; i++) { const q = (t * 1.7 + i / 3) % 1, r = lerp(2.3, 0.45, ease(q)); rings.setMatrixAt(i, M.compose(pos.set(0, 1.9 * (1 - q), 0), quat.identity(), size.set(r, 1.4, r))); rings.setColorAt(i, tone.lerpColors(DIM, GOLD, q).multiplyScalar(o.rings * Math.sin(Math.PI * Math.min(1, q * 1.15)))); } rings.instanceMatrix.needsUpdate = rings.instanceColor!.needsUpdate = true; }
    const lampOn = o.lamps; lightColor.lerpColors(EMBER, GOLD, clamp01(lampOn * 2.2)).lerp(HOT, clamp01(lampOn * 1.6 - 0.5)); beamR.visible = beamL.visible = lampOn > 0.55; beamR.scale.setScalar(4.2 * (lampOn - 0.45)); beamL.scale.copy(beamR.scale); beamR.material.opacity = beamL.material.opacity = clamp01((lampOn - 0.5) * 1.2);
    paint.emissiveIntensity = flash * 0.03;
    if (ago < 420) { const q = b.hurt.part, armour = q === 'armour', c = blow.uHitAt.value; if (armour) c.set(v.hero.x, 1.5, v.hero.z).lerp(root.position, 0.42).setY(1.5); else at[q].getWorldPosition(c); blow.uHit.value.set(ago * 0.017, (1 - ago / 420) ** 2 * (armour ? 0.3 : 0.4 + 0.4 * b.hurt.power)); blow.uHitTint.value.copy(armour ? CREAM : ICE); } else blow.uHit.value.y = 0;
    const tailOn = b.exposed === 'tail' ? 0.75 + 0.25 * Math.sin(t * 9) : 0.38 + 0.12 * Math.sin(t * 2.6), tailHit = b.hurt.part === 'tail' ? flash : 0, sad = b.act === 'final' || b.act === 'defeated' ? 0.35 : 1;
    ringColor.lerpColors(EMBER, GOLD, clamp01(tailOn * 2.4 * sad)).lerp(HOT, clamp01(tailOn * 0.8) * sad).lerp(WHITE, tailHit); glowTail.scale.setScalar(3.2 + tailOn + 3 * tailHit); glowTail.material.opacity = clamp01((tailOn * 0.55 + tailHit) * sad);
    const full = b.parts.core, coreOn = v.phase === 2 ? (0.75 + 0.25 * Math.sin(t * (9 + 6 * o.door))) * (0.45 + 0.55 * full) * (full > 0 ? 1 : 0.2) : 0.3, coreHit = b.hurt.part === 'core' ? flash : 0;
    coreColor.lerpColors(EMBER, GOLD, clamp01(coreOn * 1.3)).lerp(HOT, clamp01(coreOn * o.door)).lerp(WHITE, coreHit); n.core.scale.setScalar(1 + 0.07 * coreOn * Math.sin(t * 9) + 0.25 * coreHit); glowCore.scale.setScalar(1.2 + 1.9 * o.door + 2 * coreHit); glowCore.material.opacity = v.phase === 2 ? clamp01(0.25 + 0.5 * o.door + coreHit) * coreOn : 0;

    const helpless = b.act === 'open' || b.act === 'stuck' || b.act === 'stunned';
    // ── batteries: a lit cell for every fifth of the charge, unsteady when little is left
    for (let i = 0; i < 2; i++) {
      const e = half[i], name = e.name, k = b.parts[name], whole = k > 0, hot = b.hurt.part === name ? flash : 0, aimed = b.exposed === name || b.exposed === null && whole && helpless && rel * e.k >= 0 ? 1 : 0, low = k < 0.4 && hash(Math.floor(t * 17) + i * 9) < 0.24 ? 0.5 : 1;
      e.battery.visible = e.coil.visible = whole; e.wreck.visible = !whole;
      const pulse = 0.82 + (0.1 + 0.08 * aimed) * Math.sin(t * (4 + 5 * aimed) + i);
      for (let j = 0; j < CELLS; j++) {
        const part = clamp01(k * CELLS - j); if (whole) tone.lerpColors(DEAD, GOLD, part > 0 ? (0.6 + 0.4 * part) * pulse * low + 0.12 * Math.sin(t * 5 - j * 1.1) : 0).lerp(HOT, clamp01(part * (0.32 + 0.3 * aimed)) * low).lerp(WHITE, hot); else tone.setRGB(0, 0, 0);
        const c = i * CELLS + j; cells.setColorAt(c, tone); const r = whole ? 1 + 0.12 * hot : 0; cells.setMatrixAt(c, M.compose(pos.copy(e.at).setZ(e.at.z + (j - (CELLS - 1) / 2) * 0.35), quat.identity(), size.set(r, r, r)));
      }
      const h = e.glow; h.visible = whole; h.scale.setScalar((2.3 + 0.5 * k + 0.4 * aimed) * pulse + 2.5 * hot); h.material.opacity = clamp01((0.2 + 0.25 * k + 0.2 * aimed) * low + hot);
      const since = gone[e.s]; e.arcs.update(whole || sad < 1 ? 0 : since < 0.6 ? 1.2 : hash(Math.floor(t * 3) + i * 5) > 0.62 ? 0.5 : 0, t + i * 3);
    }
    cells.instanceColor!.needsUpdate = cells.instanceMatrix.needsUpdate = true; glass.emissiveIntensity = 0.12 + 0.5 * flash;

    // ── armour that leaves with its battery
    for (const f of loose) {
      const u = gone[f.s] - f.i * 0.06, off = gone[f.s] >= 0; f.o.visible = !off || u < 1; f.o.position.copy(f.rest); f.o.rotation.set(0, 0, 0);
      if (off && u > 0 && f.o.visible) { f.o.position.x += f.side * (4.5 + f.i) * u; f.o.position.y += (6 - f.i) * u - 9 * u * u; f.o.position.z += (1.6 - f.i * 1.8) * u; f.o.rotation.set(8 * u, 4 * u, -7 * u * f.side); f.o.scale.setScalar(1 - ease((u - 0.7) / 0.3)); } else f.o.scale.setScalar(1);
    }
    root.updateWorldMatrix(true, true);                         // point() is read right after update()

    // ── the barrel in the claw, until the rules let it roll
    if (barrel) {
      const on = b.act === 'attack' && a?.id === 'roll' && a.stage === 'warn' ? ease((a.k - 0.3) / 0.1) : 0; barrel.visible = on > 0.02;
      if (barrel.visible) { const q = bowl > 0 ? 'R' : 'L', e = half[q === 'R' ? 0 : 1]; inner.worldToLocal(e.grip.getWorldPosition(barrel.position)); const c = ease((a!.k - 0.42) / 0.28); const w = ease((a!.k - 0.72) / 0.18), k = q === 'R' ? 1 : -1; barrel.position.lerp(pos.set(1.75 * k, 5.0 + 0.2 * w, 0.9 - 0.9 * w), c); barrel.position.lerp(pos.set(0, 0.45, 3), fall(a!.left)); barrel.position.y = Math.max(0.5, barrel.position.y); barrel.rotation.y = e.arm.rotation.y * (1 - c); barrel.rotation.z = (q === 'R' ? 1 : -1) * 0.12 * Math.sin(t * 11); barrel.scale.setScalar(on * 0.765); barrel.updateWorldMatrix(false, true); }
    }
  }
  const side4 = new Matrix4();
  /** Tail down into the floor in the direction (ux, uz), d away. */
  function dive(ux: number, uz: number, d: number) { T.set(ux * (d - 0.2), 2.0, uz * (d - 0.2)); C.set(ux * 0.6, 7.0, -2.2 + uz * 0.8); want.bend = 3.6; }

  const at: Record<string, Object3D> = { batteryR: n.battery_R, batteryL: n.battery_L, core: n.core, tail: n.ring, cannon: n.muzzle, clawL: n.grip_L, clawR: n.grip_R, head: n.crown };
  const rig: BossRig = { root, update, point: (w, out) => (w === 'stinger' ? n.drill.visible && p.now.drill > 0.3 ? floor(n.drill.localToWorld(out.set(0, 1.4, 0))) : n.muzzle.getWorldPosition(out) : at[w].getWorldPosition(out)) };
  return rig;
};
export default makeBoss;

const v3 = (v: Vector3) => v.clone(), floor = (v: Vector3) => { v.y = Math.max(0.1, v.y); return v; };
/** Soft round glow. */
function glowMap() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(0.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}
/** Little lightning around a mouth or a socket: flat zigzags facing along +y, new ones 14 times a second. One draw call. */
function makeSparks(ARMS: number) {
  const KNOTS = 6, pos = new Float32Array(ARMS * KNOTS * 2 * 3), idx: number[] = [];
  for (let a = 0; a < ARMS; a++) for (let k = 0; k < KNOTS - 1; k++) { const i = (a * KNOTS + k) * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  const geo = new BufferGeometry(), at = new BufferAttribute(pos, 3); geo.setAttribute('position', at); geo.setIndex(idx);
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color: new Color('#FFE58A'), side: DoubleSide, toneMapped: false, fog: false })); mesh.frustumCulled = false; mesh.visible = false;
  return {
    mesh,
    update(k: number, t: number) {
      mesh.visible = k > 0.08; if (!mesh.visible) return;
      const seed = Math.floor(t * 14);
      for (let a = 0; a < ARMS; a++) {
        const n = seed * 31.7 + a * 7.3, on = hash(n) < 0.35 + 0.65 * k, dir = (a + hash(n + 3.1)) / ARMS * TAU, L = on ? (0.5 + 1.1 * hash(n + 6.2)) * (0.35 + 0.75 * k) : 0;
        for (let i = 0; i < KNOTS; i++) {
          const f = i / (KNOTS - 1), r = 0.42 + L * f, b = dir + (i % 2 ? 1 : -1) * (0.1 + 0.28 * hash(n + 15.5 + i * 3.1)) * f, w = on ? 0.075 * (1 - f * 0.85) : 0, c = Math.cos(b), s = Math.sin(b), o = (a * KNOTS + i) * 6;
          pos[o] = c * r - s * w; pos[o + 2] = s * r + c * w; pos[o + 3] = c * r + s * w; pos[o + 5] = s * r - c * w; pos[o + 1] = pos[o + 4] = -0.12 + f * 0.25;
        }
      }
      at.needsUpdate = true;
    },
  };
}
/** The dark flexible core of the tail, seen between the segments. */
function makeHose(rings: number) {
  const N = 8, pos = new Float32Array(rings * N * 3), nor = new Float32Array(rings * N * 3), idx: number[] = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; idx.push(a, b, a + N, b, b + N, a + N); }
  const geo = new BufferGeometry(), P = new BufferAttribute(pos, 3), Q = new BufferAttribute(nor, 3); geo.setAttribute('position', P); geo.setAttribute('normal', Q); geo.setIndex(idx);
  const mesh = new Mesh(geo, new MeshStandardMaterial({ color: '#23242C', roughness: 0.62, metalness: 0.2 })); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  const x = new Vector3(), y = new Vector3(), d = new Vector3(), r = new Vector3();
  return {
    mesh,
    update(pts: Vector3[]) {
      x.set(1, 0, 0);
      for (let i = 0; i < rings; i++) {
        d.subVectors(pts[Math.min(rings - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); x.addScaledVector(d, -x.dot(d)).normalize(); y.crossVectors(d, x);
        const R = 0.5 - 0.12 * i / rings;
        for (let j = 0; j < N; j++) { const a = j / N * TAU; r.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); r.toArray(nor, (i * N + j) * 3); r.multiplyScalar(R).add(pts[i]).toArray(pos, (i * N + j) * 3); }
      }
      P.needsUpdate = Q.needsUpdate = true;
    },
  };
}
