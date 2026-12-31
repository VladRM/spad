/**
 * The Mosquito: vain, nervous, very long lance (blender/garzi_lance.py). lance_pose.ts says where hips, hands, feet and lance are; here two-bone arms and legs
 * follow, everything soft lags behind on springs (feelers, tail, nose, jolts of a hit), the eye has its moods, and armour flies off.
 * All nodes of the model are melted into one skinned mesh with a bone each: 5 draw calls in all (body, wings, eye, glow, a plain body for the shadow).
 */
import { AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CanvasTexture, Matrix4, Mesh, MeshBasicMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, Sprite, SpriteMaterial, Vector3, type Material } from 'three';
import { clamp01, damp, ease, lerp, loadModel, springy } from '../../joc/art/load.ts';
import type { GuardRig, MakeGuard } from '../look.ts';
import type { GuardView, GuardsView } from '../types.ts';
import { act, blank, danger, I, mocks } from './lance_pose.ts';
import { eyeGlass, GOLD, KINDS, makeArmour, makeEye, makeWings } from './lance_look.ts';

const FEELERS = 5, SEG = 0.19, UPPER = 0.58, FORE = 0.56, THIGH = 0.8, SHIN = 0.8, ANKLE = 0.16, TIP = 2.1, SIDES = [1, -1] as const, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/** The head is bigger than it was modelled. */
const BIG = 1.12;
const EYE = new Vector3(0, 0.4, 0.03);
const PAIRS = ['thigh', 'shin', 'foot', 'upper', 'pad', 'fore', 'hand', 'finger', 'wing'];
/** What flies off when a plate goes, and what is left bare. */
const SETS = [['helmet'], ['skirt', 'shell'], ['breast', 'pad0', 'pad1']] as const;

const makeGuard: MakeGuard = async () => {
  const m = await loadModel('garzi/lance'), root = new Object3D(), inner = new Object3D(); root.name = 'mosquito'; root.add(inner);
  // ───────────── one mesh out of many nodes
  const bones: Bone[] = [], bone: Record<string, Bone> = {}, add = (n: string) => { const b = bone[n] = new Bone(); b.name = n; bones.push(b); inner.add(b); return bones.length - 1; };
  const bag = () => ({ at: [] as number[], nor: [] as number[], col: [] as number[], kind: [] as number[], skin: [] as number[], index: [] as number[] }), solid = bag(), film = bag(), plain = bag(), box = { lo: new Vector3(), hi: new Vector3() };
  const pour = (node: string, name: string, flip: boolean, what: 'all' | 'film') => {
    const id = add(name); box.lo.setScalar(9); box.hi.setScalar(-9);
    m.part(node).traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh) return; const mat = (mesh.material as Material).name, wing = mat === 'wing', b = wing ? film : solid; if (what === 'film' && !wing) return;
      const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, from = b.at.length / 3, s = flip ? -1 : 1, kind = Math.max(0, KINDS.indexOf(mat as 'paint'));
      for (let i = 0; i < p.count; i++) { b.at.push(p.getX(i) * s, p.getY(i), p.getZ(i)); b.nor.push(n.getX(i) * s, n.getY(i), n.getZ(i)); b.col.push(c.getX(i), c.getY(i), c.getZ(i)); b.kind.push(kind); b.skin.push(id, 0, 0, 0); box.lo.min(T.fromBufferAttribute(p, i)); box.hi.max(T); }
      const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const [u, v, w] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; b.index.push(from + u, from + (flip ? w : v), from + (flip ? v : w)); }
    });
    // the shadow is thrown by plain eggs: a tenth of the triangles
    if (['shorts', 'hair', 'finger', 'shell', 'wing', 'pad', 'feeler', 'bulb', 'breast', 'skirt', 'nose'].includes(node)) return;
    const q = new SphereGeometry(1, 6, 5), h = box.hi.clone().sub(box.lo).multiplyScalar(0.44), k = box.hi.clone().add(box.lo).multiplyScalar(0.5); if (flip) k.x *= -1; q.scale(h.x, h.y, h.z).translate(k.x, k.y, k.z);
    const from = plain.at.length / 3; plain.at.push(...q.attributes.position.array); plain.nor.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) plain.skin.push(id, 0, 0, 0); for (const i of q.index!.array) plain.index.push(from + i);
  };
  const T = new Vector3();
  for (const n of ['hips', 'shorts', 'skirt', 'tail', 'shell', 'chest', 'breast', 'head', 'helmet', 'hair', 'nose', 'lance']) pour(n, n, false, 'all');
  for (const s of [0, 1]) { for (const n of PAIRS) pour(n, n + s, s === 1, 'all'); pour('wing', 'ghost' + s, s === 1, 'film'); for (let i = 0; i < FEELERS; i++) pour(i < FEELERS - 1 ? 'feeler' : 'bulb', `feeler${s}${i}`, s === 1, 'all'); }
  const melt = (b: ReturnType<typeof bag>) => {
    const g = new BufferGeometry(), n = b.at.length / 3, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; const f = (a: number[], k: number) => new BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(b.at, 3)); g.setAttribute('normal', f(b.nor, 3)); if (b.col.length) { g.setAttribute('color', f(b.col, 3)); g.setAttribute('aKind', f(b.kind, 1)); } g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(b.skin), 4)); g.setAttribute('skinWeight', new BufferAttribute(w, 4)); g.setIndex(b.index); return g;
  };
  const armour = makeArmour(), skeleton = new Skeleton(bones, bones.map(() => new Matrix4())), one = new Matrix4();
  const skin = (b: ReturnType<typeof bag>, mat: Material, name: string) => { const k = new SkinnedMesh(melt(b), mat); k.name = name; k.bind(skeleton, one); k.frustumCulled = false; root.add(k); return k; };
  skin(solid, armour.material, 'mosquito_body').receiveShadow = true; const wings = skin(film, makeWings(), 'mosquito_wings'); wings.renderOrder = 2; skin(plain, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 'mosquito_shadow').castShadow = true;
  const eye = makeEye(), glass = new Mesh(eyeGlass(), eye.material), look = eye.uniforms; glass.position.copy(EYE); bone.head.add(glass);
  const flare = new Sprite(new SpriteMaterial({ map: glint(), color: GOLD, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); flare.position.z = TIP - 0.12; flare.renderOrder = 3; bone.lance.add(flare);
  const half = SIDES.map((x, i) => ({ x, thigh: bone['thigh' + i], shin: bone['shin' + i], foot: bone['foot' + i], upper: bone['upper' + i], pad: bone['pad' + i], fore: bone['fore' + i], hand: bone['hand' + i], finger: bone['finger' + i], wing: bone['wing' + i], ghost: bone['ghost' + i], feelers: Array.from({ length: FEELERS }, (_, k) => ({ b: bone[`feeler${i}${k}`], d: new Vector3(0, 1, 0), v: new Vector3(), stiff: 420 - k * 70, loose: 15 - k * 2 })) }));

  // ───────────── what is remembered from picture to picture
  const pose = blank(), shown = blank(), base = blank(); let was_: GuardView['act'] | '' = '', wasBlow: GuardView['blow'] = null, wasNth = 0, lastSince = 0, lastHit = 1e9, fresh = true, wide = 0, clock = 0, off = 3, flap = 0, wasX = 0, wasZ = 0, away = 0, blink = 2, shape = 0, wantShape = 0, squint = 1, looked = 0;
  const bend = springy(0, 150, 9), twist = springy(0, 150, 8), squash = springy(1, 260, 11), noseY = springy(0, 260, 7), noseX = springy(0, 260, 7), shirt = springy(1, 180, 8), shorts = springy(1, 180, 8), hair = springy(0, 160, 7);
  const tail = { d: new Vector3(0, 0, -1), v: new Vector3() }, was = new Vector3(), wasV = new Vector3(), push = new Vector3(), now = new Vector3(), lid = { t: 1, a: 0, s: 0, l: -1, p: 1, x: 0, y: 0, o: 1 };
  interface Loose { b: Bone; p: Vector3; v: Vector3; q: Quaternion; w: Vector3; age: number; r: number } const loose: Loose[] = [];
  // ───────────── scratch
  const qHips = new Quaternion(), qChest = new Quaternion(), qHead = new Quaternion(), qA = new Quaternion(), qB = new Quaternion(), qWing = new Quaternion(), hips = new Vector3(), waist = new Vector3(), neck = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), e = new Vector3(), f = new Vector3(), dir = new Vector3(), pole = new Vector3(), grip = new Vector3(), M = new Matrix4(), W = new Matrix4(), scale = new Vector3(), PIVOT = new Vector3(0, 1.25, 0);
  const turn = (q: Quaternion, x: number, y: number, z: number) => q.setFromAxisAngle(Y, y).multiply(qA.setFromAxisAngle(X, x)).multiply(qA.setFromAxisAngle(Z, z));
  /** Along -y from p towards `to`, z on the side of `front`. */
  const lay = (o: Object3D, p: Vector3, to: Vector3, front: Vector3, long: number) => { b.subVectors(p, to); const l = b.length() || 1e-5; b.divideScalar(l); c.copy(front).addScaledVector(b, -front.dot(b)); if (c.lengthSq() < 1e-6) c.set(b.y, -b.x, 0.01); c.normalize(); a.crossVectors(b, c); o.quaternion.setFromRotationMatrix(M.makeBasis(a, b, c)); o.position.copy(p); o.scale.set(1, l / long, 1); };
  /** Two bones from p to q, the joint towards `pole`; too far = both get longer, that looks like force. The joint comes back in `e`. */
  const reach = (up: Object3D, low: Object3D, p: Vector3, q: Vector3, l1: number, l2: number) => {
    f.subVectors(q, p); const d = f.length() || 1e-5; f.divideScalar(d); const along = d >= l1 + l2 ? d * l1 / (l1 + l2) : (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = d >= l1 + l2 ? 0 : Math.sqrt(Math.max(0, l1 * l1 - along * along));
    c.copy(pole).addScaledVector(f, -pole.dot(f)); if (c.lengthSq() < 1e-6) c.set(0, 0, 1); c.normalize(); e.copy(p).addScaledVector(f, along).addScaledVector(c, h); T.copy(c); lay(up, p, e, T, l1); T.copy(pole); lay(low, e, q, T, l2);
  };
  const hang = (s: { d: Vector3; v: Vector3 }, goal: Vector3, stiff: number, loosen: number, dt: number) => { for (let n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n; n-- > 0;) { s.v.x += ((goal.x - s.d.x) * stiff - s.v.x * loosen) * h; s.v.y += ((goal.y - s.d.y) * stiff - s.v.y * loosen) * h; s.v.z += ((goal.z - s.d.z) * stiff - s.v.z * loosen) * h; s.d.addScaledVector(s.v, h); } s.d.normalize(); };

  /** A piece comes off where it is and flies on by itself. */
  function shed(name: string, power: number) {
    const o = bone[name]; if (o.parent !== inner) return; o.updateWorldMatrix(true, false); const l: Loose = { b: o, p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), age: 0, r: name === 'lance' ? 0.1 : 0.16 }; o.matrixWorld.decompose(l.p, l.q, T); root.add(o); o.scale.setScalar(1);
    const n = loose.length, s = name.endsWith('0') ? 1 : name.endsWith('1') ? -1 : n % 2 ? 0.45 : -0.45, yaw = root.rotation.y, away_ = name === 'shell' || name === 'lance' ? -0.8 : 1.5; l.v.set(Math.cos(yaw) * s * 3.4 + Math.sin(yaw) * away_, 4.6 + (n * 0.37 % 1) * 1.6, -Math.sin(yaw) * s * 3.4 + Math.cos(yaw) * away_).multiplyScalar(0.75 + power * 0.35); l.w.set(7 + n % 3 * 3, 4 * s, 9 * s); if (name === 'helmet') { l.v.y += 2; l.w.set(3, 9, 2); } if (name === 'lance') { l.v.y = 4.2; l.w.set(Math.sin(yaw) * -5, 0, Math.cos(yaw) * -5); }
    loose.push(l);
  }
  function strip(to: number, silent: boolean) {
    while (off > to) { off--; if (silent) { for (const n of SETS[off]) { root.add(bone[n]); bone[n].position.set(0, -50, 0); } } else for (const n of SETS[off]) shed(n, 1); if (off === 2) { shirt.kick(silent ? 0 : 9); } else if (off === 1) shorts.kick(silent ? 0 : 10); else hair.kick(silent ? 0 : 14); }
  }

  /** What the eye does. */
  function face(v: GuardsView, g: GuardView, t: number, dt: number) {
    let to = 0, top = 0.55, anger = 0, slant = 0.1, low = -1, size = 1, x = Math.sin(t * 0.9 + g.id) * 0.25, y = -0.05; const s = g.since, hit = g.hurt.since, glee = v.hero.act === 'hurt' || v.hero.act === 'down' || v.state === 'lost' || mocks(v, g);
    const jump = Math.floor(t * 1.7 + g.id * 0.37); x += (Math.sin(jump * 12.99) * 43758.5 % 1) * 0.45; const scared = v.hero.act === 'raise' && g.act !== 'stunned';
    switch (g.act) {
      case 'enter': if (g.k < 0.42) { top = 1; size = 0.62; y = -0.3; x = 0; slant = 0; } else { top = 0.28; slant = 0.22; x = 0; } break;
      case 'warn': x = 0; if (g.blow === 'low') { top = 0.28; anger = 0.5; y = -0.02; } else if (g.blow === 'high') { top = 0.75; anger = 0.42; size = 0.7; y = -0.3; low = -0.95; } else { top = 0.14; anger = 0.32; low = -0.42; size = 0.62; y = -0.12; } break;
      case 'strike': top = 0.6; anger = 0.6; size = 0.75; x = 0; break;
      case 'after': if (glee) to = 1; else { top = 1; slant = 0; size = 0.55 + 0.05 * Math.sin(t * 40); x = Math.sin(s * 11) * 0.2; y = -0.1; } break;
      case 'open': top = 0.02 + Math.sin(t * 8.5) * 0.16; slant = -0.12; y = -0.3; x = Math.sin(t * 2.6) * 0.4; low = -0.8; break;
      case 'hurt': if (g.k < 0.6) to = 2; else { top = 0.9; size = 0.7; x = 0; } break;
      case 'stunned': to = 3; if (s < 0.22) to = 2; else if (g.hurt.by === 'friend' && g.k > 0.5 && g.k < 0.82) { to = 0; top = 0.4; anger = 0.5; x = 0.3; } else if (g.k > 0.84) { to = 0; top = 0.9; size = 0.7; } break;
      case 'beaten': to = s < 0.22 ? 2 : 4; break;
      default: if (glee) to = 1; else if (scared) { top = 1; size = 0.5; slant = 0; x = 0; y = 0.1; }
    }
    if (scared && to === 0) { top = 1; size = 0.5; anger = 0; }
    if (hit < 170 && to === 0) to = 2;
    // a new expression comes in behind a blink
    if (to !== wantShape) { wantShape = to; } if (shape !== wantShape) { squint = Math.max(0, squint - dt * 26); if (squint <= 0.02) shape = wantShape; } else squint = Math.min(1, squint + dt * 13);
    blink -= dt; if (blink < 0) blink = 1.4 + (t * 7.3 % 1) * 2.6; const wink = shape === 0 && g.act === 'idle' && blink < 0.13 ? Math.abs(blink - 0.065) / 0.065 : 1, quick = g.act === 'idle' ? 22 : 16;
    lid.t = damp(lid.t, top, 16, dt); lid.a = damp(lid.a, anger, 16, dt); lid.s = damp(lid.s, slant, 10, dt); lid.l = damp(lid.l, low, 14, dt); lid.p = damp(lid.p, size, 18, dt); lid.x = damp(lid.x, x, quick, dt); lid.y = damp(lid.y, y, quick, dt);
    look.uShape.value = shape; look.uOpen.value = Math.max(0.03, ease(squint) * wink * (g.act === 'after' || scared ? 1.08 : 1)); look.uLid.value.set(lid.t, lid.a, lid.s, lid.l); look.uLook.value.set(lid.x, lid.y); look.uPupil.value = lid.p; look.uSpin.value = (look.uSpin.value + dt * 1.5 * Math.max(0.25, v.pace)) % 1; look.uLight.value = g.act === 'open' ? 0.86 : 1.05;
  }

  function update(v: GuardsView, g: GuardView, t: number, dt: number) {
    clock += dt; const slow = Math.max(0.3, v.pace), P = pose; root.position.set(g.x, 0, g.z); root.rotation.y = g.yaw; const gone = g.act === 'beaten' && g.since > 1.55; inner.visible = !gone; glass.visible = !gone;
    if (fresh) { strip(g.plates, true); wasX = g.x; wasZ = g.z; lastHit = 1e9; }
    // ── the pose, from where he was when this act began
    if (fresh || g.act !== was_ || g.blow !== wasBlow || g.nth !== wasNth || g.since < lastSince - 0.02) { if (fresh) act(shown, shown, { ...g, act: g.act === 'enter' ? 'enter' : 'idle', since: 9 }, v, t, 3.5); base.set(shown); base[I.turn] -= Math.PI * 2 * Math.round(base[I.turn] / (Math.PI * 2)); if (g.act !== 'beaten' && base[I.roll] > 3) base[I.roll] = 0; was_ = g.act; wasBlow = g.blow; wasNth = g.nth; } lastSince = g.since;
    act(P, base, g, v, t, Math.hypot(v.hero.x - g.x, v.hero.z - g.z));
    // hurrying to his place he does not walk: he flies
    const ran = dt > 1e-4 ? Math.hypot(g.x - wasX, g.z - wasZ) / dt : 0; wasX = g.x; wasZ = g.z; away = damp(away, (g.act === 'idle' || g.act === 'warn') && ran > 1.1 && ran < 20 ? 1 : 0, 9, dt);
    // ── hits: a jerk away from the cut, a squash, nose and feelers ring on
    const hit = g.hurt.since; if (hit < lastHit - 1 && hit < 400) { const w = v.hero.degrees * Math.PI / 180, big = g.hurt.by === 'burst' ? 0.75 + g.hurt.power * 0.5 : 0.5; twist.kick(-Math.cos(w) * 9 * big * (Math.abs(Math.cos(w)) < 0.2 ? 2 : 1)); bend.kick(-7 * big); squash.kick(-3.4 * big); noseY.kick(-16); noseX.kick(-Math.cos(w) * 20); if (off < 3) shirt.kick(4); if (off < 2) shorts.kick(4); }
    lastHit = hit; if (off > g.plates || (g.act === 'beaten' && off > 0)) strip(g.act === 'beaten' ? 0 : g.plates, false); if (g.act === 'beaten' && g.since > 0.03) shed('lance', 0.6);
    bend.to(0, dt); twist.to(0, dt); squash.to(1, dt); noseX.to(0, dt); noseY.to(0, dt); shirt.to(off < 3 ? 1.14 : 0.96, dt); shorts.to(off < 2 ? 1.28 : 0.92, dt); hair.to(off < 1 ? 1.5 : 0, dt);
    const pow = g.hurt.by === 'burst' ? 0.25 + g.hurt.power * 0.2 : 0.5; armour.uniforms.uFlash.value = hit < 40 ? pow : pow * Math.exp(-(hit - 40) / 32);
    shown.set(P);

    // ── whole figure
    const sq = Math.max(0.35, P[I.squash] * squash.x), fat = 1 / Math.sqrt(sq), jit = hit < 130 && g.act !== 'idle' ? (1 - hit / 130) * 0.05 * Math.sin(clock * 190) : 0; inner.quaternion.copy(turn(qB, P[I.roll], P[I.turn], P[I.wheel])); inner.scale.set(fat, sq, fat * P[I.long]);
    a.copy(PIVOT).multiply(inner.scale); b.copy(a).applyQuaternion(inner.quaternion); inner.position.set(P[I.aside] + jit, P[I.lift] + away * 0.2, P[I.ahead]).add(a).sub(b); const end = g.act === 'beaten' ? 1 - ease((g.since - 1.2) / 0.35) : 1; inner.scale.multiplyScalar(Math.max(0.001, end));
    // ── trunk
    const bd = P[I.bend] + bend.x + away * 0.2, tw = P[I.twist] + twist.x, ti = P[I.tilt]; hips.set(P[I.hip], P[I.hip + 1], P[I.hip + 2]); turn(qHips, bd * 0.35, tw * 0.35, ti * 0.5); turn(qChest, bd, tw, ti); waist.set(0, 0.3, 0).applyQuaternion(qHips).add(hips); neck.set(0, 0.65, 0.02).applyQuaternion(qChest).add(waist);
    turn(qHead, P[I.nod] + bd * 0.22 + bend.x * 0.8, P[I.look] + tw * 0.16 + twist.x * 0.9, P[I.cock] + ti * 0.35 - twist.x * 0.4);
    const set = (o: Bone, p: Vector3, q: Quaternion, s = 1) => { if (o.parent !== inner) return; o.position.copy(p); o.quaternion.copy(q); o.scale.setScalar(s); };
    set(bone.hips, hips, qHips); set(bone.shorts, hips, qHips, shorts.x); set(bone.skirt, hips, qHips); set(bone.chest, waist, qChest, shirt.x > 1 ? 1 + (shirt.x - 1) * 0.6 : 1); set(bone.breast, waist, qChest); set(bone.head, neck, qHead, BIG); set(bone.helmet, neck, qHead, BIG); set(bone.hair, neck, qHead, Math.max(0.001, hair.x)); a.set(0, 0.74 * (BIG - hair.x), 0).applyQuaternion(qHead); bone.hair.position.add(a);
    a.set(0, 0.24, 0.35).multiplyScalar(BIG).applyQuaternion(qHead).add(neck); set(bone.nose, a, turn(qB, 0.5 + noseY.x, noseX.x, 0).premultiply(qHead));
    // ── the lance
    grip.set(P[I.grip], P[I.grip + 1], P[I.grip + 2]); dir.set(P[I.dir], P[I.dir + 1], P[I.dir + 2]); if (dir.lengthSq() < 1e-4) dir.set(0, 1, 0); dir.normalize(); qB.setFromUnitVectors(Z, dir); set(bone.lance, grip, qB); const hot = danger(g); armour.uniforms.uHot.value = hot * (0.86 + 0.14 * Math.sin(clock * 26));
    flare.material.opacity = hot * 0.9; const aim = Math.max(0, dir.z) * (g.blow === 'thrust' ? 1 : 0.4); flare.scale.setScalar((0.55 + 0.75 * aim + 0.12 * Math.sin(clock * 26)) * (0.4 + 0.6 * hot) * (g.act === 'strike' ? 1.5 : 1)); flare.visible = hot > 0.01 && bone.lance.parent === inner; flare.material.rotation = clock * 0.7;
    // ── arms and legs
    for (let i = 0; i < 2; i++) {
      const h = half[i], x = h.x, free = bone.lance.parent === inner ? clamp01(P[I.free + i]) : 1, hi = i ? I.handR : I.handL, fo = i ? I.footR : I.footL;
      now.set(x * 0.3, 0.43, 0).applyQuaternion(qChest).add(waist); T.copy(dir).multiplyScalar(P[I.u + i]).add(grip); push.set(P[hi], P[hi + 1], P[hi + 2]).sub(T).multiplyScalar(free).add(T);
      pole.set(x * 0.85, -0.55, -0.45); reach(h.upper, h.fore, now, push, UPPER, FORE); set(h.pad, now, h.upper.quaternion);
      // the hand: closed round the shaft, or open in the air
      b.set(0, 1, 0).applyQuaternion(h.fore.quaternion).negate(); T.copy(dir); a.copy(b).addScaledVector(T, -b.dot(T)); if (a.lengthSq() < 1e-3) a.set(0, 1, 0).addScaledVector(T, -T.y); a.normalize(); c.crossVectors(a, T); qA.setFromRotationMatrix(M.makeBasis(c, a, T));
      T.set(-x * 0.3, 0.15, 1); T.addScaledVector(b, -T.dot(b)).normalize(); c.crossVectors(b, T); qB.setFromRotationMatrix(M.makeBasis(c, b, T)); h.hand.position.copy(push); h.hand.quaternion.copy(qA).slerp(qB, free); h.hand.scale.setScalar(1.12); h.finger.position.copy(push); h.finger.quaternion.copy(h.hand.quaternion).multiply(qB.setFromAxisAngle(Z, x * P[I.open + i] * free * 1.35)); h.finger.scale.setScalar(1.12);
      // legs: knees out and forward, like a spider when he is low
      now.set(x * 0.15, -0.03, 0).applyQuaternion(qHips).add(hips); push.set(P[fo], P[fo + 1] + ANKLE, P[fo + 2]); if (away > 0.01) { push.y += 0.1 * away; push.z -= 0.3 * away; } pole.set((push.x - now.x) * 1.1 + x * 0.22, 0.3, 0.95); reach(h.thigh, h.shin, now, push, THIGH, SHIN);
      h.foot.position.copy(push); turn(h.foot.quaternion, P[I.toe + i] + away * 0.7, (push.x - hips.x) * 0.55, 0); h.foot.scale.setScalar(1);
      // wings: the buzz is a blur of two pictures of the same wing
      const buzz = clamp01(Math.max(P[I.buzz], away, hit < 260 ? 0.8 : 0)); if (i === 0) { wide = damp(wide, P[I.out], 14, dt); looked = damp(looked, P[I.back], 14, dt); flap += dt * (18 + 95 * buzz) * slow; } const beat = Math.sin(flap) * (0.05 + 0.34 * buzz); now.set(x * 0.13, 0.5, -0.25).applyQuaternion(qChest).add(waist);
      if (i === 0) turn(qWing, bd * 0.8, tw * 0.4, ti); turn(qB, -looked + beat * 0.3, x * 0.25, -x * (wide + beat)).premultiply(qWing); h.wing.position.copy(now); h.wing.quaternion.copy(qB); h.wing.scale.setScalar(1.18); turn(qB, -looked - beat * 0.3, x * 0.25, -x * (wide - beat)).premultiply(qWing); h.ghost.position.copy(now); h.ghost.quaternion.copy(qB); h.ghost.scale.setScalar(buzz > 0.15 ? 1.18 : 0.001);
    }
    // ── soft things feel the world: how the head has moved since the last picture
    inner.updateMatrix(); W.compose(root.position, root.quaternion, root.scale).multiply(inner.matrix); now.copy(neck).applyMatrix4(W); qB.copy(root.quaternion).multiply(inner.quaternion).invert();
    if (fresh) { was.copy(now); wasV.set(0, 0, 0); } if (dt > 1e-4) { T.subVectors(now, was).divideScalar(dt); push.subVectors(T, wasV).multiplyScalar(-0.12).clampLength(0, 1.4).addScaledVector(T, -0.09).clampLength(0, 1.6).applyQuaternion(qB); wasV.copy(T); was.copy(now); } else push.set(0, 0, 0);
    for (let i = 0; i < 2; i++) {
      const h = half[i]; a.set(h.x * 0.15, 0.36, 0.1).add(EYE).multiplyScalar(BIG).applyQuaternion(qHead).add(neck); const perk = g.act === 'open' || g.act === 'beaten' ? 0.55 : g.act === 'warn' ? -0.12 : 0;
      for (let n = 0; n < FEELERS; n++) { const s = h.feelers[n]; T.set(h.x * (0.45 + 0.14 * n + perk), 1 - 0.2 * n - perk * (0.5 + 0.2 * n), -0.15 + 0.3 * n).normalize().applyQuaternion(qHead); T.addScaledVector(push, 0.25 + 0.2 * n); if (fresh) s.d.copy(T).normalize(); else hang(s, T, s.stiff, s.loose, Math.min(dt, 0.05)); s.b.position.copy(a); s.b.quaternion.setFromUnitVectors(Y, s.d); s.b.scale.setScalar(1.15); a.addScaledVector(s.d, SEG * 1.15); }
    }
    T.set(0, Math.sin(P[I.tail] - 0.35), -Math.cos(P[I.tail] - 0.35)).applyQuaternion(qHips).addScaledVector(push, 0.5); if (fresh) tail.d.copy(T).normalize(); else hang(tail, T, 130, 8, Math.min(dt, 0.05)); a.set(0, 0.02, -0.17).applyQuaternion(qHips).add(hips); pole.set(1, 0, 0); b.copy(tail.d).negate(); c.crossVectors(pole, b).negate(); c.crossVectors(b, pole).normalize(); pole.crossVectors(c, b).normalize(); qB.setFromRotationMatrix(M.makeBasis(pole, c, b)); set(bone.tail, a, qB); set(bone.shell, a, qB);
    // ── pieces in the air and on the floor
    for (let i = loose.length; i-- > 0;) {
      const l = loose[i], h = dt * slow; l.age += h; l.v.y -= 15 * h; l.p.addScaledVector(l.v, h); const w = l.w.length(); if (w > 0.01) l.q.premultiply(qA.setFromAxisAngle(T.copy(l.w).divideScalar(w), w * h)); if (l.p.y < l.r) { l.p.y = l.r; if (l.v.y < 0) { l.v.y *= -0.42; l.v.x *= 0.6; l.v.z *= 0.6; l.w.multiplyScalar(0.5); } }
      l.b.position.copy(l.p).sub(root.position).applyQuaternion(qA.copy(root.quaternion).invert()); l.b.quaternion.copy(qA).multiply(l.q); l.b.scale.setScalar(Math.max(0.001, 1 - ease((l.age - 1.5) / 0.5))); if (l.age > 2.1) { l.b.position.y = -50; loose.splice(i, 1); }
    }
    face(v, g, t, dt); fresh = false; root.updateMatrixWorld(true);
  }
  function reset() { for (const o of bones) if (o.parent !== inner) inner.add(o); loose.length = 0; off = 3; fresh = true; was_ = ''; shape = wantShape = 0; squint = 1; shown.fill(0); away = 0; }
  const point: GuardRig['point'] = (what, out) => what === 'head' ? out.copy(EYE).applyMatrix4(bone.head.matrixWorld) : what === 'chest' ? out.set(0, 0.32, 0).applyMatrix4(bone.chest.matrixWorld) : out.set(0, 0, what === 'weapon' ? TIP : 0).applyMatrix4(bone.lance.matrixWorld);
  reset(); return { root, point, update, reset };
};
/** A soft spot with four rays. */
function glint() {
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d')!, r = g.createRadialGradient(48, 48, 0, 48, 48, 46); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.16, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.13)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 96, 96);
  g.globalCompositeOperation = 'lighter'; g.translate(48, 48); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-4, 0); g.quadraticCurveTo(0, -4, 0, -46); g.quadraticCurveTo(0, -4, 4, 0); g.fill(); } return new CanvasTexture(c);
}
export default makeGuard;
