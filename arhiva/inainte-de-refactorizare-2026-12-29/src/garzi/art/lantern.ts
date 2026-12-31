/**
 * The Lantern, watchman of the gate (blender/garzi_lantern.py). lantern-pose.ts says where hips, hands, feet and lance are; here two-bone arms and legs follow, everything soft lags
 * behind on springs (coat tails, keys, jolts of a hit), the roof is a loose hat that feels every jump of the head, the flame in the lantern is his face (flame.ts), and armour flies off.
 * All nodes of the model are melted into one skinned mesh with a bone each. Draw calls: body, plain body for the shadow, glass, halo, glint on the point, and the flame (2).
 */
import { AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CanvasTexture, Matrix4, Mesh, MeshBasicMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, Sprite, SpriteMaterial, Vector3, type Material } from 'three';
import { clamp01, damp, ease, lerp, loadModel, springy } from '../../joc/art/load.ts';
import type { GuardRig, MakeGuard, Mood } from '../look.ts';
import type { GuardView, GuardsView } from '../types.ts';
import { makeFlame } from './flame.ts';
import { act, blank, danger, glad, I, mocks, other, TIP } from './lantern-pose.ts';
import { GOLD, KINDS, makeBody, makeGlass } from './lantern-look.ts';

/** He is bigger than the numbers of the poses, his head more so, his legs shorter; the lance alone keeps its place and reach. */
const BIG = 1.062, HEAD = 1.13, SHORT = 0.88, LIMB = 0.46, STOUT = 1.15, FIST = 1.2;
const UPPER = 0.54, FORE = 0.66, THIGH = 0.4, SHIN = 0.4, ANKLE = 0.2, SIDES = [1, -1] as const, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/** In the head: where the roof sits, where the flame stands, the middle of his face, and his light (before the glass, so that it falls on the breast). */
const ROOF = 0.83, FLOOR = 0.2, FACE = new Vector3(0, 0.42, 0.1), LAMP = new Vector3(0, 0.3, 0.42);
/** The camera usually stands so far to his right (radians): his face is turned more than half way there. */
const USUAL = -0.2;
const ONE = ['hips', 'night', 'coat', 'flap', 'tail', 'tail2', 'chest', 'breast', 'head', 'roof', 'ring', 'lance'], PAIRS = ['side', 'thigh', 'shin', 'sock', 'cuff', 'foot', 'upper', 'pad', 'fore', 'sleeve', 'gauntlet', 'hand', 'finger', 'tip'];
/** Too small or too thin to be missed in the shadow. */
const NO_SHADOW = ['night', 'ring', 'key', 'finger', 'tip', 'sock', 'sleeve', 'breast', 'gauntlet', 'pad', 'side'];
/** What flies off when a plate goes, and what is left bare: sleeves and socks, the hem, the striped breast. */
const SETS = [['gauntlet0', 'gauntlet1', 'cuff0', 'cuff1'], ['coat', 'flap', 'side0', 'side1', 'tail', 'tail2'], ['breast', 'pad0', 'pad1']] as const;
const LIGHT_BLOW = 0.34;

const makeGuard: MakeGuard = async () => {
  const m = await loadModel('garzi/lantern'), root = new Object3D(), inner = new Object3D(); root.name = 'lantern'; root.add(inner);
  // ───────────── one mesh out of many nodes
  const bones: Bone[] = [], bone: Record<string, Bone> = {}, add = (n: string) => { const b = bone[n] = new Bone(); b.name = n; bones.push(b); inner.add(b); return bones.length - 1; };
  const bag = () => ({ at: [] as number[], nor: [] as number[], col: [] as number[], kind: [] as number[], skin: [] as number[], index: [] as number[] }), solid = bag(), plain = bag(), box = { lo: new Vector3(), hi: new Vector3() }, T = new Vector3();
  const pour = (node: string, name: string, flip: boolean) => {
    const id = add(name); box.lo.setScalar(9); box.hi.setScalar(-9);
    m.part(node).traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh) return; const mat = (mesh.material as Material).name, b = solid, g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, from = b.at.length / 3, s = flip ? -1 : 1, kind = Math.max(0, KINDS.indexOf(mat as 'paint'));
      for (let i = 0; i < p.count; i++) { b.at.push(p.getX(i) * s, p.getY(i), p.getZ(i)); b.nor.push(n.getX(i) * s, n.getY(i), n.getZ(i)); b.col.push(c.getX(i), c.getY(i), c.getZ(i)); b.kind.push(kind); b.skin.push(id, 0, 0, 0); box.lo.min(T.fromBufferAttribute(p, i)); box.hi.max(T); }
      const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const [u, v, w] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; b.index.push(from + u, from + (flip ? w : v), from + (flip ? v : w)); }
    });
    // the shadow is thrown by plain eggs: a tenth of the triangles
    if (NO_SHADOW.includes(node)) return;
    const q = new SphereGeometry(1, 6, 5), h = box.hi.clone().sub(box.lo).multiplyScalar(0.45), k = box.hi.clone().add(box.lo).multiplyScalar(0.5); if (flip) k.x *= -1; q.scale(h.x, h.y, h.z).translate(k.x, k.y, k.z);
    const from = plain.at.length / 3; plain.at.push(...q.attributes.position.array); plain.nor.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) plain.skin.push(id, 0, 0, 0); for (const i of q.index!.array) plain.index.push(from + i);
  };
  for (const n of ONE) pour(n, n, false); for (const n of ['keyA', 'keyB']) pour('key', n, false); for (const s of [0, 1]) for (const n of PAIRS) pour(n, n + s, s === 1);
  const melt = (b: ReturnType<typeof bag>) => {
    const g = new BufferGeometry(), n = b.at.length / 3, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; const f = (a: number[], k: number) => new BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(b.at, 3)); g.setAttribute('normal', f(b.nor, 3)); if (b.col.length) { g.setAttribute('color', f(b.col, 3)); g.setAttribute('aKind', f(b.kind, 1)); } g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(b.skin), 4)); g.setAttribute('skinWeight', new BufferAttribute(w, 4)); g.setIndex(b.index); return g;
  };
  const eye = new Vector3(); let seen = false, toEye = USUAL, side = 0, joy = 0, mocking = false, /** this blow has struck home */ smug = false;
  const cover = makeBody(), look = cover.uniforms, skeleton = new Skeleton(bones, bones.map(() => new Matrix4())), one = new Matrix4(), lamp = new Vector3();
  const skin = (b: ReturnType<typeof bag>, mat: Material, name: string) => { const k = new SkinnedMesh(melt(b), mat); k.name = name; k.bind(skeleton, one); k.frustumCulled = false; root.add(k); return k; };
  const body = skin(solid, cover.material, 'lantern_body'); body.receiveShadow = true; body.onBeforeRender = (_r, _s, camera) => { look.uLamp.value.copy(lamp).applyMatrix4(camera.matrixWorldInverse); eye.setFromMatrixPosition(camera.matrixWorld); seen = true; };
  skin(plain, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 'lantern_shadow').castShadow = true;
  const glassMat = makeGlass(), panes: Mesh[] = []; m.part('glass').traverse((o) => { if ((o as Mesh).isMesh) panes.push(o as Mesh); }); const glass = new Mesh(panes[0].geometry, glassMat.material); glass.renderOrder = 4; bone.head.add(glass);
  const flame = makeFlame(); flame.root.position.y = FLOOR; flame.root.scale.setScalar(1.45); bone.head.add(flame.root); const want = { mood: 'proud' as Mood, power: 1, lookX: 0, lookY: 0, leanX: 0, leanZ: 0, talk: 0, danger: 0, flash: 0 };
  const flare = new Sprite(new SpriteMaterial({ map: glint(), color: GOLD, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); flare.position.z = TIP - 0.12; flare.renderOrder = 5; bone.lance.add(flare);
  const halo = new Sprite(new SpriteMaterial({ map: soft(), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); halo.position.set(0, 0.45, -0.6); halo.renderOrder = 1; bone.head.add(halo); let shine = 0;
  const half = SIDES.map((x, i) => ({ x, ...Object.fromEntries(PAIRS.map((n) => [n, bone[n + i]])) as Record<'side' | 'thigh' | 'shin' | 'sock' | 'cuff' | 'foot' | 'upper' | 'pad' | 'fore' | 'sleeve' | 'gauntlet' | 'hand' | 'finger' | 'tip', Bone> }));

  // ───────────── what is remembered from picture to picture
  const pose = blank(), shown = blank(), base = blank(); let was_: GuardView['act'] | '' = '', wasBlow: GuardView['blow'] = null, wasNth = 0, lastSince = 0, lastHit = 1e9, fresh = true, clock = 0, off = 3, wasX = 0, wasZ = 0, away = 0, walked = 0, words = 0, thump = 0, roofY = 0, roofV = 0, drop = 0;
  const bend = springy(0, 150, 9), twist = springy(0, 150, 8), squash = springy(1, 260, 11), hatX = springy(0, 150, 6), hatZ = springy(0, 150, 6), hatTurn = springy(0, 60, 6), shirt = springy(1, 180, 8), hem = springy(0, 150, 7), cuffs = springy(1, 180, 8), blown = springy(0, 90, 6), dent = springy(0, 60, 9);
  const rope = (x: number, y: number, z: number) => ({ d: new Vector3(x, y, z), v: new Vector3() }), front = rope(0, -1, 0), tails = [rope(0, -1, 0), rope(0, -1, 0)], sides = [rope(0, -1, 0), rope(0, -1, 0)], ring = rope(0, -1, 0), keys = [rope(0, -1, 0), rope(0, -1, 0)];
  const was = new Vector3(), wasV = new Vector3(), push = new Vector3(), now = new Vector3();
  interface Loose { b: Bone; p: Vector3; v: Vector3; q: Quaternion; w: Vector3; age: number; r: number } const loose: Loose[] = [];
  // ───────────── scratch
  const qHips = new Quaternion(), qChest = new Quaternion(), qHead = new Quaternion(), qA = new Quaternion(), qB = new Quaternion(), qC = new Quaternion(), hips = new Vector3(), waist = new Vector3(), neck = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), e = new Vector3(), f = new Vector3(), dir = new Vector3(), pole = new Vector3(), grip = new Vector3(), M = new Matrix4(), W = new Matrix4(), PIVOT = new Vector3(0, 1.0, 0);
  const turn = (q: Quaternion, x: number, y: number, z: number) => q.setFromAxisAngle(Y, y).multiply(qA.setFromAxisAngle(X, x)).multiply(qA.setFromAxisAngle(Z, z));
  /** Along -y from p towards `to`, z on the side of `front_`. */
  const lay = (o: Object3D, p: Vector3, to: Vector3, front_: Vector3, long: number) => { b.subVectors(p, to); const l = b.length() || 1e-5; b.divideScalar(l); c.copy(front_).addScaledVector(b, -front_.dot(b)); if (c.lengthSq() < 1e-6) c.set(b.y, -b.x, 0.01); c.normalize(); a.crossVectors(b, c); o.quaternion.setFromRotationMatrix(M.makeBasis(a, b, c)); o.position.copy(p); o.scale.set(1, l / long, 1); };
  /** Two bones from p to q, the joint towards `pole`; too far = both get longer, that looks like force. */
  const reach = (up: Object3D, low: Object3D, p: Vector3, q: Vector3, l1: number, l2: number) => {
    f.subVectors(q, p); const d = f.length() || 1e-5; f.divideScalar(d); const along = d >= l1 + l2 ? d * l1 / (l1 + l2) : (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = d >= l1 + l2 ? 0 : Math.sqrt(Math.max(0, l1 * l1 - along * along));
    c.copy(pole).addScaledVector(f, -pole.dot(f)); if (c.lengthSq() < 1e-6) c.set(0, 0, 1); c.normalize(); e.copy(p).addScaledVector(f, along).addScaledVector(c, h); T.copy(c); lay(up, p, e, T, l1); T.copy(pole); lay(low, e, q, T, l2);
  };
  const hang = (s: { d: Vector3; v: Vector3 }, goal: Vector3, stiff: number, loosen: number, dt: number) => { if (fresh) { s.d.copy(goal).normalize(); s.v.set(0, 0, 0); return; } dt = Math.min(dt, 0.05); for (let n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n; n-- > 0;) { s.v.x += ((goal.x - s.d.x) * stiff - s.v.x * loosen) * h; s.v.y += ((goal.y - s.d.y) * stiff - s.v.y * loosen) * h; s.v.z += ((goal.z - s.d.z) * stiff - s.v.z * loosen) * h; s.d.addScaledVector(s.v, h); } s.d.normalize(); };
  /** A piece that hangs from p along d, its broad side towards `out`. */
  const drape = (o: Bone, p: Vector3, d: Vector3, out: Vector3) => { if (o.parent !== inner) return; o.position.copy(p); b.copy(d).negate(); c.copy(out).addScaledVector(b, -out.dot(b)); if (c.lengthSq() < 1e-5) c.set(0, 0, 1); c.normalize(); a.crossVectors(b, c); o.quaternion.setFromRotationMatrix(M.makeBasis(a, b, c)); o.scale.setScalar(1); };
  const set = (o: Bone, p: Vector3, q: Quaternion, s = 1) => { if (o.parent !== inner) return; o.position.copy(p); o.quaternion.copy(q); o.scale.setScalar(s); };

  /** A piece comes off where it is and flies on by itself. */
  function shed(name: string, power: number) {
    const o = bone[name]; if (o.parent !== inner) return; o.updateWorldMatrix(true, false); const l: Loose = { b: o, p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), age: 0, r: name === 'lance' ? 0.1 : 0.14 }; o.matrixWorld.decompose(l.p, l.q, T); root.add(o); o.scale.copy(T);
    const n = loose.length, s = name.endsWith('0') ? 1 : name.endsWith('1') ? -1 : n % 2 ? 0.55 : -0.55, yaw = root.rotation.y, back = name.startsWith('tail') || name === 'lance' ? -0.8 : 1.5; l.v.set(Math.cos(yaw) * s * 3.4 + Math.sin(yaw) * back, 4.6 + (n * 0.37 % 1) * 1.6, -Math.sin(yaw) * s * 3.4 + Math.cos(yaw) * back).multiplyScalar(0.75 + power * 0.35); l.w.set(7 + n % 3 * 3, 4 * s, 9 * s); if (name === 'lance') { l.v.set(Math.cos(yaw) * -1.6, 3.2, Math.sin(yaw) * 1.6); l.w.set(Math.sin(yaw) * -4, 0, Math.cos(yaw) * -4); }
    loose.push(l);
  }
  function strip(to: number, silent: boolean) {
    while (off > to) { off--; if (silent) { for (const n of SETS[off]) { root.add(bone[n]); bone[n].position.set(0, -50, 0); } } else for (const n of SETS[off]) shed(n, 1); (off === 2 ? shirt : off === 1 ? hem : cuffs).kick(silent ? 0 : 9); }
  }

  /** What the flame does: his face. */
  function face(v: GuardsView, g: GuardView, t: number, dt: number) {
    const s = g.since, hit = g.hurt.since, glee = glad(v) || mocking || smug, scared = v.hero.act === 'raise' && g.act !== 'stunned' && g.act !== 'beaten', friend = v.guards.length > 1 ? other(g, v) : 0; let mood: Mood = 'proud', power = 1.08, x = 0.12, y = -0.16;
    const q = s % 6.4, idle = g.act === 'idle';
    switch (g.act) {
      case 'enter': power = 1.05; if (g.k > 0.5 && g.k < 0.86) { mood = 'laugh'; power = 1.15; } break;
      case 'warn': mood = g.blow === 'low' && g.k < 0.6 ? 'proud' : 'furious'; power = 1 + 0.3 * ease(g.k * 1.4); x = 0.05; y = -0.05; break;
      case 'strike': mood = 'furious'; power = 1.35; break;
      case 'after': mood = glee ? 'laugh' : s > 0.05 ? 'shocked' : 'furious'; power = 0.95; if (!glee) { x = Math.sin(s * 11) * 0.5; y = -0.2; } break;
      case 'open': mood = 'tired'; power = 0.55 + 0.08 * Math.sin(t * 6.8); x = 0.1; y = -0.3; break;
      case 'hurt': mood = g.k < 0.55 ? 'shocked' : g.hurt.by === 'smash' || g.hurt.by === 'burst' ? 'dizzy' : 'furious'; power = 0.75; break;
      case 'stunned': mood = s < 0.2 ? 'shocked' : 'dizzy'; power = 0.8; if (g.hurt.by === 'friend' && g.k > 0.5 && g.k < 0.84) { mood = 'furious'; power = 1.15; x = friend * 0.95; y = 0; } else if (g.k > 0.86) mood = 'shocked'; break;
      case 'beaten': mood = s < 0.2 ? 'shocked' : 'out'; power = s < 0.2 ? 0.8 : 0; break;
    }
    if (idle) {
      if (glee) { mood = 'laugh'; power = 1.1; if (mocking) x = friend * 0.6; } else if (scared) { mood = 'shocked'; power = 0.85; x = 0.5; y = 0.5; }
      else if (q > 0.5 && q < 2.6) { x = 0.8; y = -0.7; } else if (q > 2.8 && q < 3.4) { x = -1; y = 0.35; } else if (q > 5.1 && q < 5.9) { x = 0.3; y = 0.9; } else if (friend && q > 3.9 && q < 4.7) x = friend;
    }
    if (hit < 190 && mood !== 'out') mood = 'shocked'; if (hit < 260 && mood !== 'out') power *= 0.8;
    // what he says: good evening, a groan, a scolding
    if (dt > 0) words = Math.max(0, words - dt); const say = words > 0 || (g.act === 'stunned' && mood === 'furious') ? 1 : 0;
    want.mood = mood; want.power = clampTo(power - Math.abs(blown.x) * 1.2, 0, 1.4); want.lookX = x; want.lookY = y; want.talk = say * (0.5 + 0.5 * Math.sin(clock * 19)) * (0.65 + 0.35 * Math.sin(clock * 7.3 + 1)); want.danger = danger(g); want.flash = look.uFlash.value / LIGHT_BLOW * 0.7;
    want.leanX = clampTo(push.x * 0.075 + blown.x, -0.2, 0.2); want.leanZ = clampTo(push.z * 0.06, -0.2, 0.2); flame.update(want, dt);
    const u = glassMat.uniforms; look.uLampC.value.copy(flame.light); u.uLampC.value.copy(flame.light); look.uLampP.value = u.uLampP.value = flame.power; shine = damp(shine, mood === 'out' ? 0 : mood === 'furious' ? 0.75 : mood === 'shocked' || mood === 'dizzy' ? 0.2 : mood === 'tired' ? 0.16 : 0.4, 12, dt); halo.material.color.copy(flame.light); halo.material.opacity = shine * (0.4 + 0.6 * Math.min(1.2, flame.power)); halo.scale.setScalar(2.1 + shine * 1.5); u.uSway.value = clampTo(push.x * 0.4, -1, 1);
  }

  function update(v: GuardsView, g: GuardView, t: number, dt: number) {
    clock += dt; const slow = Math.max(0.3, v.pace), P = pose, down = g.act === 'beaten'; root.position.set(g.x, 0, g.z); root.rotation.y = g.yaw;
    let at = seen ? Math.atan2(eye.x - g.x, eye.z - g.z) - g.yaw : USUAL; at -= Math.PI * 2 * Math.round(at / (Math.PI * 2)); if (Math.abs(at) > 1.7) at = USUAL; toEye = fresh ? at : damp(toEye, at, 9, dt); side = fresh ? (at < -0.5 ? 1 : 0) : damp(side, at < (side > 0.5 ? -0.36 : -0.5) ? 1 : 0, 9, dt); mocking = mocks(v, g, mocking); if (g.act !== was_) smug = false; if (g.act === 'after' && glad(v)) smug = true; const merry = glad(v) || mocking || smug ? 1 : 0; joy = fresh ? merry : damp(joy, merry, 14, dt);
    if (fresh) { strip(g.plates, true); wasX = g.x; wasZ = g.z; lastHit = 1e9; }
    // ── the pose, from where he was when this act began
    if (fresh || g.act !== was_ || g.blow !== wasBlow || g.nth !== wasNth || g.since < lastSince - 0.02) {
      if (fresh) act(shown, shown, { ...g, act: g.act === 'enter' ? 'enter' : 'idle', since: g.act === 'enter' ? 0 : 6.4 }, v, t, 3.5, side, joy); base.set(shown); base[I.turn] -= Math.PI * 2 * Math.round(base[I.turn] / (Math.PI * 2)); if (g.act === 'enter') words = 2.2; else if (g.act === 'open') words = 1.5; else if (g.act === 'warn' || g.act === 'beaten') words = 0;
      if (g.act === 'enter') thump = 0; was_ = g.act; wasBlow = g.blow; wasNth = g.nth;
    } lastSince = g.since;
    act(P, base, g, v, t, Math.hypot(v.hero.x - g.x, v.hero.z - g.z), side, joy);
    if (g.act === 'enter' && !thump && g.k > 0.45) { thump = 1; squash.kick(-1.6); roofV = 2.6; hatX.kick(2); }
    // hurrying to his place: quick, important steps
    const ran = dt > 1e-4 ? Math.hypot(g.x - wasX, g.z - wasZ) / dt : 0; wasX = g.x; wasZ = g.z; away = damp(away, (g.act === 'idle' || g.act === 'warn') && ran > 0.7 && ran < 20 ? 1 : 0, 10, dt); walked += dt * (7 + 2.4 * Math.min(ran, 6));
    // ── hits: a jerk away from the cut, the hat goes up, the flame is blown aside
    const hit = g.hurt.since;
    if (hit < lastHit - 1 && hit < 400) {
      const w = v.hero.degrees * Math.PI / 180, small = g.hurt.by === 'burst', big = small ? 0.7 + g.hurt.power * 0.5 : 0.5, way = Math.cos(w); twist.kick(-way * 9 * big * (Math.abs(way) < 0.2 ? 2 : 1)); bend.kick(-7 * big); squash.kick(-3.2 * big);
      roofV = Math.max(roofV, small ? 1.6 + 2.2 * g.hurt.power : g.hurt.by === 'smash' ? 2.2 : g.hurt.by === 'legs' ? 4 : g.hurt.by === 'return' ? 4.4 : 3.8); hatZ.kick(way * (small ? 3 : 7)); hatX.kick(small ? -2 : -5); if (!small) hatTurn.kick(way > 0 ? 9 : -9); blown.kick(-Math.sign(way || 1) * (small ? 1.1 : 2.4)); if (off < 3) shirt.kick(4); if (off < 2) hem.kick(4);
    }
    lastHit = hit; if (off > g.plates || (down && off > 0)) strip(down ? 0 : g.plates, false); if (down && g.since > 0.05) shed('lance', 0.6); if (down && drop === 0 && g.since > 0.18) { drop = 1; roofV = 5.6; hatTurn.kick(12); hatZ.kick(4); blown.kick(3); } if (down && drop === 1 && g.since > 0.87) { drop = 2; squash.kick(-1); }
    bend.to(0, dt); twist.to(0, dt); squash.to(1, dt); hatX.to(0, dt); hatZ.to(down && g.since > 0.5 ? 0.24 : 0, dt); hatTurn.to(0, dt); blown.to(0, dt); dent.to(0, dt); shirt.to(off < 3 ? 1.12 : 0.97, dt); hem.to(off < 2 ? 1.12 : 0, dt); cuffs.to(off < 1 ? 1.12 : 0.9, dt);
    look.uFlash.value = hit < 40 ? LIGHT_BLOW : hit < 400 ? LIGHT_BLOW * Math.exp(-(hit - 40) / 30) : 0;
    shown.set(P);

    // ── whole figure
    const sq = Math.max(0.4, P[I.squash] * squash.x), fat = 1 / Math.sqrt(sq), jit = hit < 130 && g.act !== 'idle' ? (1 - hit / 130) * 0.045 * Math.sin(clock * 190) : 0; inner.quaternion.copy(turn(qB, P[I.roll], P[I.turn], P[I.wheel])); inner.scale.set(BIG * fat, BIG * sq, BIG * fat * P[I.long]);
    a.copy(PIVOT).multiplyScalar(down ? 0.0 : 1).multiply(inner.scale); b.copy(a).applyQuaternion(inner.quaternion); inner.position.set(P[I.aside] + jit, P[I.lift], P[I.ahead]).add(a).sub(b);
    // ── trunk
    const step = away > 0.01 ? Math.sin(walked) : 0, bd = P[I.bend] + bend.x + away * 0.12, tw = P[I.twist] + twist.x + away * step * 0.16, ti = P[I.tilt] + away * step * 0.07; hips.set(P[I.hip], P[I.hip + 1] * SHORT + away * Math.abs(step) * 0.05, P[I.hip + 2]); turn(qHips, bd * 0.35, tw * 0.35, ti * 0.5); turn(qChest, bd, tw, ti); waist.set(0, 0.27, 0).applyQuaternion(qHips).add(hips); neck.set(0, 0.48, 0).applyQuaternion(qChest).add(waist);
    // the head keeps to the camera, whatever the body does under it
    turn(qHead, P[I.nod] + bend.x * 0.4, P[I.look] + clampTo(toEye * 0.62, -0.72, 0.72) + twist.x * 0.55, -P[I.cock] - ti * 0.15 + twist.x * 0.3); const long = 1 / P[I.long];
    set(bone.hips, hips, qHips); set(bone.coat, hips, qHips); set(bone.chest, waist, qChest, shirt.x); set(bone.breast, waist, qChest); set(bone.head, neck, qHead); bone.head.scale.set(HEAD / fat, HEAD / sq, HEAD * long / fat);
    set(bone.night, hips, qHips, Math.max(0.001, Math.min(1, hem.x * 1.2))); bone.night.scale.y *= Math.max(0.2, Math.min(1.2, hem.x)) * (hips.y < 0.55 ? Math.max(0.35, hips.y / 0.55) : 1);
    // ── the lance
    grip.set(P[I.grip], P[I.grip + 1], P[I.grip + 2]).divideScalar(BIG); dir.set(P[I.dir], P[I.dir + 1], P[I.dir + 2]); if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0); dir.normalize(); qB.setFromUnitVectors(Z, dir); set(bone.lance, grip, qB); if (bone.lance.parent === inner) bone.lance.scale.set(STOUT / BIG, STOUT / BIG, 1 / BIG); const hot = danger(g); look.uHot.value = hot * (0.88 + 0.12 * Math.sin(clock * 26));
    flare.material.opacity = hot * 0.85; const aim = Math.max(0, dir.z) * (g.blow === 'thrust' ? 1 : 0.4); flare.scale.setScalar((0.55 + 0.75 * aim + 0.12 * Math.sin(clock * 26)) * (0.4 + 0.6 * hot) * (g.act === 'strike' ? 1.5 : 1)); flare.visible = hot > 0.01 && bone.lance.parent === inner; flare.material.rotation = clock * 0.7;
    // ── arms and legs
    for (let i = 0; i < 2; i++) {
      const h = half[i], x = h.x, free = bone.lance.parent === inner ? clamp01(P[I.free + i]) : 1, hi = i ? I.handR : I.handL, fo = i ? I.footR : I.footL, open = clamp01(P[I.open + i] * free);
      now.set(x * 0.3, 0.335, 0).applyQuaternion(qChest).add(waist); T.copy(dir).multiplyScalar(P[I.u + i] / BIG).add(grip); push.set(P[hi], P[hi + 1] * 0.92, P[hi + 2]).sub(T).multiplyScalar(free).add(T); if (away > 0.01) push.z += away * step * x * 0.12 * free;
      pole.set(x * 0.9, -0.5, -0.4); reach(h.upper, h.fore, now, push, UPPER, FORE); h.upper.scale.y *= UPPER / 0.5; h.fore.scale.y *= FORE / 0.62; T.set(0, -1, 0).applyQuaternion(h.upper.quaternion).applyQuaternion(qB.copy(qChest).invert()); qC.copy(qChest).multiply(qB.setFromAxisAngle(Z, x * 0.34 * Math.min(1.7, Math.acos(clampTo(-T.y, -1, 1))))).multiply(qB.setFromAxisAngle(X, -T.z * 0.4)); set(h.pad, now, qC);
      set(h.sleeve, h.fore.position, h.fore.quaternion, cuffs.x); set(h.gauntlet, h.fore.position, h.fore.quaternion); if (h.gauntlet.parent === inner) h.gauntlet.scale.y = h.fore.scale.y;
      // the hand: closed round the shaft, or open in the air, or flat on the floor
      b.set(0, 1, 0).applyQuaternion(h.fore.quaternion).negate(); T.copy(dir); a.copy(b).addScaledVector(T, -b.dot(T)); if (a.lengthSq() < 1e-3) a.set(0, 1, 0).addScaledVector(T, -T.y); a.normalize(); c.crossVectors(a, T); qA.setFromRotationMatrix(M.makeBasis(c, a, T));
      T.set(-x * 0.3, 0.15, 1); T.addScaledVector(b, -T.dot(b)).normalize(); c.crossVectors(b, T); qB.setFromRotationMatrix(M.makeBasis(c, b, T)); const flat = free * clamp01((0.34 - push.y) / 0.14); if (flat > 0) { a.set(0, x, 0); b.set(x * 0.45, 0, 0.9).normalize(); c.crossVectors(a, b); qB.slerp(qC.setFromRotationMatrix(M.makeBasis(a, b, c)), flat); }
      h.hand.position.copy(push); h.hand.quaternion.copy(qA).slerp(qB, free); h.hand.scale.setScalar(FIST); const fist = 1 - open;
      h.finger.position.set(x * 0.1, -0.035, 0).multiplyScalar(FIST).applyQuaternion(h.hand.quaternion).add(push); h.finger.quaternion.copy(h.hand.quaternion).multiply(qB.setFromAxisAngle(Z, x * lerp(-0.12, 0.28, fist))); h.finger.scale.setScalar(FIST);
      h.tip.position.set(0, 0.118 * FIST, 0).applyQuaternion(h.finger.quaternion).add(h.finger.position); h.tip.quaternion.copy(h.finger.quaternion).multiply(qB.setFromAxisAngle(Z, x * lerp(0.12, 1.55, fist))); h.tip.scale.setScalar(FIST);
      // legs: knees out and forward, a frog when he is low
      now.set(x * 0.15, -0.05, 0).applyQuaternion(qHips).add(hips); push.set(P[fo], P[fo + 1] + ANKLE, P[fo + 2]); let toe = P[I.toe + i]; if (away > 0.01) { const w = step * x; push.y += Math.max(0, w) * 0.2 * away; push.z += Math.cos(walked) * x * 0.24 * away; toe -= Math.max(0, w) * 0.4 * away; } pole.set((push.x - now.x) * 1.1 + x * 0.16, 0.3, 0.95); reach(h.thigh, h.shin, now, push, THIGH, SHIN); h.thigh.scale.y *= THIGH / LIMB; h.shin.scale.y *= SHIN / LIMB;
      a.lerpVectors(h.shin.position, push, 0.5); set(h.cuff, a, h.shin.quaternion); set(h.sock, a, h.shin.quaternion, cuffs.x);
      h.foot.position.copy(push); turn(h.foot.quaternion, toe, (push.x - hips.x) * 0.55 + x * 0.12, 0); h.foot.scale.setScalar(1);
    }
    // ── soft things feel the world: how the head has moved since the last picture
    inner.updateMatrix(); W.compose(root.position, root.quaternion, root.scale).multiply(inner.matrix); now.copy(neck).applyMatrix4(W); qB.copy(root.quaternion).multiply(inner.quaternion).invert(); let fall = 0;
    if (fresh) { was.copy(now); wasV.set(0, 0, 0); } if (dt > 1e-4) { T.subVectors(now, was).divideScalar(dt); fall = T.y; push.subVectors(T, wasV).multiplyScalar(-0.12).clampLength(0, 1.4).addScaledVector(T, -0.09).clampLength(0, 1.6).applyQuaternion(qB); wasV.copy(T); was.copy(now); } else push.set(0, 0, 0);
    // the hat: thrown up it flies by itself, falls back, hops once
    const h = Math.min(dt, 0.05) * slow; if (roofY > 0.0005 || roofV > 0 || fall < -1.6) { roofV -= 17 * h; roofY += (roofV - clampTo(fall, -5, 3) * 0.8) * h; if (roofY <= 0) { roofY = 0; if (roofV < -1.4) { roofV *= -0.3; hatX.kick(roofV * 1.4); squash.kick(-0.5); } else roofV = 0; } if (roofY > 0.72) { roofY = 0.72; roofV = Math.min(roofV, 0); } }
    const tipX = P[I.hatNod] + hatX.x - push.z * 0.06, tipZ = -P[I.hatTip] + hatZ.x + push.x * 0.07; a.set(0, ROOF + P[I.hat] + roofY + (Math.abs(tipX) + Math.abs(tipZ)) * 0.36, 0); a.x = -P[I.hatTip] * 0.35 * clamp01(P[I.hat] * 4); a.applyQuaternion(qHead).multiply(bone.head.scale).add(neck); turn(qB, tipX, hatTurn.x, tipZ).premultiply(qHead); set(bone.roof, a, qB); bone.roof.scale.copy(bone.head.scale);
    // coat tails and keys
    const low = clamp01((0.92 - hips.y) / 0.6), air = Math.abs(step) * away * 0.2;
    T.set(0, -1 + 0.6 * low, 0.24 + 0.75 * low + air).applyQuaternion(qHips).addScaledVector(push, 0.5); hang(front, T, 150, 8, dt); a.set(0, 0.03, 0.205).applyQuaternion(qHips).add(hips); pole.set(0, 0.2, 1).applyQuaternion(qHips); drape(bone.flap, a, front.d, pole);
    for (let i = 0; i < 2; i++) { const x = SIDES[i]; T.set(x * (0.5 + 0.6 * low), -1 + 0.6 * low, 0.24 + 0.3 * low).applyQuaternion(qHips).addScaledVector(push, 0.5); hang(sides[i], T, 170, 9, dt); a.set(x * 0.18, 0.03, 0.12).applyQuaternion(qHips).add(hips); pole.set(x, 0.2, 0.75).applyQuaternion(qHips); drape(half[i].side, a, sides[i].d, pole); }
    T.set(0.06 * Math.sin(clock * 1.7), -1 + 0.55 * low, -0.42 - 0.6 * low - air).applyQuaternion(qHips).addScaledVector(push, 0.7); hang(tails[0], T, 120, 7, dt); a.set(0, 0.03, -0.17).applyQuaternion(qHips).add(hips); pole.set(0, 0.2, -1).applyQuaternion(qHips); drape(bone.tail, a, tails[0].d, pole);
    T.set(0.12 * Math.sin(clock * 1.7 - 0.8), -0.75 + 0.6 * low, -0.7 - 0.4 * low - air).applyQuaternion(qHips).addScaledVector(push, 1); hang(tails[1], T, 80, 5.5, dt); e.copy(tails[0].d).multiplyScalar(0.385).add(T.set(0, 0.03, -0.17).applyQuaternion(qHips)).add(hips); drape(bone.tail2, e, tails[1].d, pole);
    const kk = clamp01(P[I.keys]), sp = P[I.spin]; a.set(0.19, 0.03, 0.225).applyQuaternion(qHips).add(hips); e.set(0, 0.02, 0.17).add(half[0].hand.position); a.lerp(e, kk); T.set(0, -1, 0.08).addScaledVector(push, 0.6); if (kk > 0.3) T.set(Math.sin(sp) * kk, -Math.cos(sp), 0.25); hang(ring, T, kk > 0.3 ? 900 : 190, kk > 0.3 ? 34 : 6, dt); pole.set(0, 0, 1); drape(bone.ring, a, ring.d, pole);
    e.copy(ring.d).multiplyScalar(0.125).add(bone.ring.position); for (let i = 0; i < 2; i++) { T.copy(ring.d); T.x += i ? 0.24 : -0.2; T.z += i ? 0.05 : 0.12; T.addScaledVector(push, 0.4); hang(keys[i], T, i ? 260 : 190, 7, dt); drape(i ? bone.keyB : bone.keyA, e, keys[i].d, pole); }
    // ── pieces in the air and on the floor
    for (let i = loose.length; i-- > 0;) {
      const l = loose[i], h = dt * slow; l.age += h; l.v.y -= 15 * h; l.p.addScaledVector(l.v, h); const w = l.w.length(); if (w > 0.01) l.q.premultiply(qA.setFromAxisAngle(T.copy(l.w).divideScalar(w), w * h)); if (l.p.y < l.r) { l.p.y = l.r; if (l.v.y < 0) { l.v.y *= -0.42; l.v.x *= 0.6; l.v.z *= 0.6; l.w.multiplyScalar(0.5); } if (l.b === bone.lance) { T.set(0, 0, 1).applyQuaternion(l.q); a.set(-T.z, 0, T.x); if (a.lengthSq() > 1e-4) l.q.premultiply(qA.setFromAxisAngle(a.normalize(), -Math.asin(clampTo(T.y, -1, 1)) * Math.min(1, h * 9))); } }
      l.b.position.copy(l.p).sub(root.position).applyQuaternion(qA.copy(root.quaternion).invert()); l.b.quaternion.copy(qA).multiply(l.q); l.b.scale.setScalar(Math.max(0.001, (l.b === bone.lance ? 1 : BIG) * (1 - ease((l.age - 1.5) / 0.5)))); if (l.age > 2.1) { l.b.position.y = -50; loose.splice(i, 1); }
    }
    face(v, g, t, dt); fresh = false; root.updateMatrixWorld(true); lamp.copy(LAMP).applyMatrix4(bone.head.matrixWorld);
  }
  function reset() { for (const o of bones) if (o.parent !== inner) inner.add(o); loose.length = 0; off = 3; fresh = true; was_ = ''; shown.fill(0); mocking = smug = false; away = roofY = roofV = drop = thump = words = 0; flame.reset(); }
  const point: GuardRig['point'] = (what, out) => what === 'head' ? out.copy(FACE).applyMatrix4(bone.head.matrixWorld) : what === 'chest' ? out.set(0, 0.14, 0.05).applyMatrix4(bone.chest.matrixWorld) : out.set(0, 0, what === 'weapon' ? TIP : 0).applyMatrix4(bone.lance.matrixWorld);
  reset(); return { root, point, update, reset };
};
const clampTo = (x: number, lo: number, hi: number) => x < lo ? lo : x > hi ? hi : x;
/** Warm air round the lantern. */
function soft() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 8, 64, 64, 64); for (let i = 0; i <= 8; i++) { const k = 1 - i / 8; r.addColorStop(i / 8, `rgba(255,255,255,${(k * k * (3 - 2 * k) * 0.8).toFixed(3)})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new CanvasTexture(c); }
/** A soft spot with four rays. */
function glint() {
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d')!, r = g.createRadialGradient(48, 48, 0, 48, 48, 46); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96);
  g.globalCompositeOperation = 'lighter'; g.translate(48, 48); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-4, 0); g.quadraticCurveTo(0, -4, 0, -46); g.quadraticCurveTo(0, -4, 4, 0); g.fill(); } return new CanvasTexture(c);
}
export default makeGuard;
