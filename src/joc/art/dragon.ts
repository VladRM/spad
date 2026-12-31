/**
 * Level 5: the solar dragon (blender/dragon.py). Same pattern as dummy.ts: mood -> target numbers -> damp / springs -> nodes.
 * What is different: neck, tail, arms and wings are CHAINS. Each frame a curve is drawn between two moving ends (chest and head,
 * shoulder and hand ...) and instanced armour blocks are laid along it; the wing membranes are a small mesh stretched between the
 * wing fingers. So the wings really fold and flap, and the neck follows the head, at one draw call per kind of block.
 * Space S = the model's root. "chest space" points are carried by the chest, so whatever the body does, everything follows.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, type Material, Mesh, MeshBasicMaterial, type Object3D, Quaternion, Vector3 } from 'three';
import type { EnemyRig, EnemyView, MakeEnemy } from '../types.ts';
import { COLORS } from '../../comun/frame.ts';
import { bump, clamp01, damp, ease, lerp, loadModel, pose, springy, srgb } from '../../comun/load.ts';

const SIDES = ['R', 'L'] as const, SIGN = { R: 1, L: -1 } as const;
type Side = (typeof SIDES)[number];
const REST = {
  x: 0, y: 0.42, z: 0, pitch: 0, yaw: 0, roll: 0,                                 // body, hovering
  bend: 0, twist: 0, side: 0,                                                    // chest over the hips
  hx: 0.62, hy: 4.42, hz: 1.7, hp: 0.16, hyaw: -0.1, hr: 0, arch: 1,               // head: place (chest space), pitch, yaw, roll; how far the neck swings out
  jaw: 0.1, flame: 0, lid: 0.3, low: 0, brow: 0.1, browY: 0, lookX: 0.24, lookY: 0.06,
  xR: 3.15, yR: 2.95, zR: 1.75, pR: -0.12, rR: 0, xL: 3.15, yL: 2.95, zL: 1.75, pL: -0.12, rL: 0, claw: 0,  // hands: place (chest space, outwards), pitch, roll; claw 1 = closed
  upR: 0.6, fanR: 0.32, openR: 1, sweepR: 0, upL: 0.6, fanL: 0.32, openL: 1, sweepL: 0, // wings: angle of the arm, of the first finger; unfolded; swung forward
  leg: 0, foot: 0, tail: 0,
  sun: 0.35, mouth: 0.4, hubR: 0.2, hubL: 0.2,                                    // lights
};
type Pose = typeof REST;
/** Golden plates: 14 cuts over 7 places, two each. The place looses its armour at the first cut and drops it at the second. */
const ORDER = [0, 2, 1, 4, 3, 6, 5, 3, 1, 5, 4, 2, 6, 0];
const PIECES = ['piece_0', 'piece_1_R', 'piece_1_L', 'piece_3_R', 'piece_3_L', 'piece_5_R', 'piece_5_L'];
/** Where the plate floats, relative to the piece's pivot: in front of the armour. */
const SPOT = [[0, 0.1, 0.75], [0.35, 0, 0.95], [-0.35, 0, 0.95], [0, 0.15, 0.85], [0, 0.15, 0.85], [0, 0, 0.6], [0, 0, 0.6]].map((p) => new Vector3(...p));
const NECK = 10, TAIL = 14, BARS = 6, FINGERS = 4, U = 7, W = 6;

const bez = (o: Vector3, a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) => {
  const i = 1 - t; return o.set(0, 0, 0).addScaledVector(a, i * i * i).addScaledVector(b, 3 * i * i * t).addScaledVector(c, 3 * i * t * t).addScaledVector(d, t * t * t);
};
const bez2 = (o: Vector3, a: Vector3, b: Vector3, c: Vector3, t: number) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(a, i * i).addScaledVector(b, 2 * i * t).addScaledVector(c, t * t); };

const makeDragon: MakeEnemy = async () => {
  const m = await loadModel('dragon'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)])), root = new Group();
  root.add(...m.root.children); root.scale.setScalar(0.94);

  // ── building blocks -> instances
  const block = (name: string, count: number) => {
    const src = n[name], out: InstancedMesh[] = []; src.updateMatrixWorld(true);
    src.traverse((o) => {
      const q = o as Mesh; if (!q.isMesh) return;
      const from = q.material as Material, mat = from.clone(); mat.onBeforeCompile = from.onBeforeCompile;      // own copy: never switches between plain and instanced
      const i = new InstancedMesh(q.geometry, mat, count); i.frustumCulled = false; i.castShadow = i.receiveShadow = q.castShadow; out.push(i);
    });
    src.removeFromParent(); root.add(...out);
    return { all: out, set(i: number, mx: Matrix4) { for (const q of out) q.setMatrixAt(i, mx); }, tint(i: number, c: Color) { for (const q of out) q.setColorAt(i, c); }, done() { for (const q of out) q.instanceMatrix.needsUpdate = true; } };
  };
  const seg = block('i_seg', NECK + TAIL), sleeve = block('i_sleeve', 10), bar = block('i_bar', 2 * (FINGERS * BARS + 1)), tip = block('i_tip', 2 * FINGERS), hub = block('i_hub', 2);
  const gold = new Color(COLORS.dragonGold), bronze = new Color('#A5713C');
  SIDES.forEach((_, s) => { for (let f = 0; f < FINGERS; f++) { for (let b = 0; b < BARS; b++) bar.tint((s * FINGERS + f) * BARS + b, f ? bronze : gold); tip.tint(s * FINGERS + f, f ? bronze : gold); } bar.tint(2 * FINGERS * BARS + s, gold); });

  // ── lights of its own: the diamond, the mouth
  const own = (names: string[]) => { const c = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }); for (const k of names) n[k].traverse((o) => { if (((o as Mesh).material as Material)?.name === 'glow') (o as Mesh).material = c; }); return c.color; };
  const sunLight = own(['diamond']), mouthLight = own(['head', 'jaw']);
  const hubGlow = hub.all.find((q) => q.material instanceof MeshBasicMaterial)!;

  // ── membranes: 4 per wing between 5 ribs, flat patches of light like stained glass
  const cells = 2 * FINGERS * U * W, pos = new BufferAttribute(new Float32Array(cells * 18), 3), col = new BufferAttribute(new Float32Array(cells * 18), 3), geo = new BufferGeometry();
  geo.setAttribute('position', pos); geo.setAttribute('color', col);
  { const deep = srgb('#E8620F'), mid = srgb('#FF9420'), high = srgb('#FFC63E'), rim = srgb('#FFDC66'), c = new Color(); let i = 0, seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let g = 0; g < 2 * FINGERS; g++) for (let u = 0; u < U; u++) for (let w = 0; w < W; w++) {
      const edge = Math.max((u + 0.5) / U, Math.abs((w + 0.5) / W * 2 - 1) * 0.8);
      const r = rnd(); c.copy(deep).lerp(mid, clamp01(edge * 1.1 + (r - 0.5) * 0.7)).lerp(high, clamp01((edge - 0.55) * 1.2 + (rnd() - 0.6) * 0.7));
      if (u === U - 1) c.copy(rim);
      for (let k = 0; k < 6; k++) c.toArray(col.array, i++ * 3);
    } }
  const skin = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }), web = new Mesh(geo, skin); web.frustumCulled = false; root.add(web);

  const p = pose(REST), sprX = springy(0, 85, 5), sprZ = springy(0, 85, 5), sprY = springy(0, 110, 6), headP = springy(0, 130, 6), headR = springy(0, 120, 6), flap = springy(0, 60, 7);
  const rest = Object.fromEntries(m.names.map((k) => [k, m.rest(k)]));
  const loose = PIECES.map(() => springy(0, 140, 6)), gone = PIECES.map(() => 0);
  const M = new Matrix4(), chestM = new Matrix4(), bodyM = new Matrix4(), q = new Quaternion();
  const [ax, ay, az, sc, mid] = Array.from({ length: 5 }, () => new Vector3()), pts = Array.from({ length: 24 }, () => new Vector3()), A = Array.from({ length: 8 }, () => new Vector3());
  /** One block from a to b, its back towards `back`. */
  const lay = (to: { set(i: number, mx: Matrix4): void }, i: number, a: Vector3, b: Vector3, back: Vector3, w: number, h: number, over = 1.12) => {
    az.subVectors(b, a); const len = az.length() || 1e-3; az.divideScalar(len);
    ax.crossVectors(back, az).normalize(); ay.crossVectors(az, ax);
    M.makeBasis(ax, ay, az).scale(sc.set(w, h, len * over)).setPosition(mid.addVectors(a, b).multiplyScalar(0.5)); to.set(i, M);
  };
  const ribs = Array.from({ length: 2 * (FINGERS + 1) }, () => [new Vector3(), new Vector3(), new Vector3()]), hubs = { R: new Vector3(), L: new Vector3() }, hands = { R: new Vector3(), L: new Vector3() };
  const tmp = new Color(), back = new Vector3(), v0 = new Vector3(), v1 = new Vector3(), grid = Array.from({ length: (U + 1) * (W + 1) }, () => new Vector3());
  let mood: EnemyView['mood'] | null = null, wingSide: Side = 'R', first = true;

  function update(v: EnemyView, t: number, dt: number) {
    const s = v.since / 1000, want: Partial<Pose> = {}, w = want as Pose;
    let rate = 7, lx = 0, lz = 0, eyeOut = 0, shake = 0;
    if (v.mood !== mood) {                                          // one push at the start of a mood; the springs do the rest
      if (v.mood === 'blocked') { sprX.kick(-3.4); headP.kick(-4.5); headR.kick(wingSide === 'R' ? 3 : -3); flap.kick(5); sprY.kick(1.5); }
      if (v.mood === 'cut') { sprY.kick(4.5); sprX.kick(-1.8); headR.kick(v.cut % 2 ? 5 : -5); sprZ.kick(v.cut % 2 ? 2 : -2); flap.kick(8); }
      if (v.mood === 'laugh') headP.kick(-3);
      mood = v.mood;
    }
    const beat = Math.sin(t * 2.3), beat2 = Math.sin(t * 2.3 - 0.9);     // wings push down, the body rises a little later
    const breathe = (k: number) => { w.y = REST.y - 0.13 * beat2 * k; w.upR = REST.upR + 0.15 * beat * k; w.upL = REST.upL + 0.15 * beat * k; w.fanR = REST.fanR + 0.2 * beat2 * k; w.fanL = REST.fanL + 0.2 * beat2 * k; };
    breathe(1);
    switch (v.mood) {
      case 'intro': {                                              // dives out of the sun, stops with open wings, shows the golden chest
        const fall = 1 - ease(s / 0.95), show = ease((s - 0.75) / 0.25) * (1 - ease((s - 1.7) / 0.4));
        w.y = REST.y + 5.5 * fall * fall - 0.35 * bump((s - 0.8) / 0.5); w.z = -5 * fall; w.pitch = 0.5 * fall - 0.14 * show; rate = 14;
        w.upR = w.upL = lerp(REST.upR, 1.15, fall) + 0.25 * show; w.fanR = w.fanL = lerp(REST.fanR, 1.2, fall) + 0.22 * show; w.openR = w.openL = 1 - 0.35 * fall;
        w.xR = w.xL = 3.1 + 0.9 * show; w.yR = w.yL = 3 + 1.2 * show; w.pR = w.pL = -0.5 * show; w.hy = REST.hy + 0.35 * show; w.hp = 0.2 - 0.3 * show; w.jaw = 0.1 + 0.55 * show; w.mouth = show; w.sun = 0.35 + show; w.leg = 0.5 * fall; w.claw = 0.6 * fall;
        break;
      }
      case 'idle':
        w.hx = REST.hx + 0.14 * Math.sin(t * 0.9); w.hy = REST.hy + 0.1 * Math.sin(t * 2.3 - 1.7); w.hr = 0.06 * Math.sin(t * 0.7); w.hyaw = REST.hyaw + 0.1 * Math.sin(t * 0.55);
        w.yR = REST.yR + 0.12 * Math.sin(t * 2.3 - 1.2); w.yL = REST.yL + 0.12 * Math.sin(t * 2.3 - 1.6); w.claw = 0.12 + 0.14 * Math.sin(t * 1.4); lz = 0.025 * Math.sin(t * 0.8);
        w.sun = 0.35 + 0.12 * Math.sin(t * 2.3);
        if (t % 4.1 < 0.14) { w.lid = 1.2; w.low = 0.3; rate = 38; }
        break;
      case 'windup': case 'strike': {
        const strike = v.mood === 'strike', k = strike ? 1 : clamp01(v.k), line = ((v.attack?.line ?? 0) % 180 + 180) % 180, sd = line > 90 ? -1 : 1, a = (line > 90 ? line - 180 : line) * Math.PI / 180, elev = Math.abs(a), lean = Math.sin(2 * a) * 0.8;   // lean: signed slope of the line, 0 for flat and upright ones
        const load = ease(k / 0.72), go = strike ? 1 : ease((k - 0.84) / 0.16), hold = load * (1 - go);
        wingSide = sd > 0 ? 'R' : 'L'; rate = 11; w.brow = 0.36; w.browY = -0.03; w.lid = 0.42; w.low = 0.22; w.claw = 0.35 * load;
        if (v.attack?.id === 'wing') {                                // the wing on that side becomes the line, swings back, then across
          const o: Side = sd > 0 ? 'L' : 'R', me = wingSide;
          w[`up${me}`] = lerp(REST.upR, 0.22 + elev * 0.8, load) - 0.25 * go; w[`fan${me}`] = lerp(REST.fanR, elev, load) - 0.3 * go; w[`sweep${me}`] = -0.55 * hold + 0.95 * go;
          w[`up${o}`] = REST.upR + 0.12 * load; w[`fan${o}`] = REST.fanR - 0.55 * load; w[`open${o}`] = 1 - 0.4 * load; w[`hub${me}`] = 0.2 + 1.1 * k;
          w.twist = -sd * 0.25 * hold; w.yaw = sd * (0.34 * hold - 0.42 * go); w.roll = sd * (0.2 * hold - 0.24 * go) * (0.5 + 0.5 * Math.sin(elev)); w.x = -sd * 0.45 * hold + sd * 0.5 * go;
          w.hx = REST.hx - sd * 0.75 * hold + sd * 0.35 * go; w.hy = REST.hy - 0.3 * hold; w.hz = REST.hz - 0.25 * hold + 0.5 * go; w.hr = -a * 0.25 * load; w.hyaw = -w.yaw * 0.8; w.jaw = 0.12 + 0.3 * go;
          w[`y${me}`] = REST.yR - 0.7 * load; w[`y${o}`] = REST.yR + 0.8 * load; w[`x${o}`] = 2.7; w.sun = 0.35 + 0.3 * k;
        } else {                                                     // fire: the head goes to the upper end of the line and rolls with it; the hands stretch along it
          const c = Math.cos(a), sn = Math.sin(elev), up = sd > 0 ? 'R' : 'L', down = sd > 0 ? 'L' : 'R';
          w.hx = lerp(REST.hx, sd * 1.05 * Math.min(1, elev * 3) * c + 0.1, load) - sd * 0.5 * go * c * sn; w.hy = REST.hy + (0.1 + 0.4 * sn) * hold - 0.3 * go; w.hz = REST.hz - 0.95 * hold + 0.75 * go;
          w.hr = lean * 0.55 * load; w.hp = REST.hp - 0.26 * hold - 0.08 * go; w.arch = 1 + 0.2 * hold - 0.4 * go - 0.35 * sn * sn * load; w.jaw = 0.12 + 0.24 * load + 0.42 * go; w.flame = 0.5 * ease((k - 0.45) / 0.4) + 0.6 * go; w.mouth = 0.4 + 1.1 * k; w.sun = 0.35 + 1.15 * k;
          const high = REST.yR + (0.1 + 1.55 * sn) * load, low = REST.yR + (0.1 - 1.0 * sn) * load, wide = lerp(3.15, 3.75 - 1.3 * sn * sn, load);   // flat: arms wide; upright: one hand above the other
          w[`y${up}`] = high; w[`y${down}`] = low; w[`x${up}`] = w[`x${down}`] = wide; w[`r${up}`] = 0.5 * sn * load; w[`r${down}`] = -0.3 * sn * load; w.pR = w.pL = -0.12 - 0.25 * hold;
          const tall = 0.55 * sn * sn * sn * sn, wing = (0.05 + tall) * load, flat = -0.14 * (1 - sn) * load;
          w.upR = lerp(w.upR, REST.upR + lean * 0.4, load) + wing + flat; w.upL = lerp(w.upL, REST.upL - lean * 0.4, load) + wing + flat; w.fanR = lerp(w.fanR, REST.fanR + lean * 0.6, load) + wing + flat; w.fanL = lerp(w.fanL, REST.fanL - lean * 0.6, load) + wing + flat; w.sweepR = w.sweepL = -0.3 * hold + 0.3 * go;
          w.roll = -lean * 0.22 * load; w.bend = -0.2 * hold + 0.22 * go; w.z = -0.35 * hold + 0.35 * go; w.y = REST.y + (0.1 + 0.25 * sn) * hold; w.x = -lean * 0.45 * hold;
          if (strike) { rate = 9; shake = 0.025; w.y = REST.y + 0.06 * Math.sin(t * 6); w.jaw = 0.78 + 0.05 * Math.sin(t * 21); lz = 0.02 * Math.sin(t * 5); }
        }
        break;
      }
      case 'blocked':
        rate = 16; w.z = -0.6; w.jaw = 0.42; w.hz = REST.hz - 0.8; w.hy = REST.hy + 0.35; w.hp = -0.12; w.lid = 0; w.brow = -0.2; w.browY = 0.1; w.lookX = 0.1; w.mouth = 0.15; w.sun = 0.15; eyeOut = 0.08;
        w.xR = w.xL = 3.7; w.yR = w.yL = 3.9; w.pR = w.pL = -0.8; w.claw = -0.25; w.sweepR = w.sweepL = -0.45; w.upR = w.upL = 0.85; w.fanR = w.fanL = 0.75; w.leg = -0.35;
        break;
      case 'laugh': {
        const h = Math.abs(Math.sin(t * 9.5));
        rate = 15; w.y = REST.y + 0.16 * h; w.hp = -0.14 + 0.1 * h; w.hr = 0.16 * Math.sin(t * 4.7); w.hy = REST.hy + 0.2 + 0.1 * h; w.jaw = 0.28 + 0.26 * h; w.lid = 0.05; w.low = 0.84; w.brow = -0.16; w.browY = 0.12; w.lookX = 0; w.mouth = 0.5;
        w.xR = w.xL = 1.75; w.yR = w.yL = 2.0 + 0.14 * h; w.zR = w.zL = 1.75; w.rR = w.rL = -0.6; w.pR = w.pL = 0.15; w.claw = 0.55; w.upR = w.upL = 0.55 + 0.12 * h; w.fanR = w.fanL = 0.15 + 0.2 * h; w.bend = -0.1; w.tail = 0.5 * Math.sin(t * 9);
        break;
      }
      case 'dizzy': {                                               // slow circles; guard open, the plates easy to follow
        const c = t * 2.9;
        rate = 10; lx = 0.07 * Math.sin(c); lz = 0.09 * Math.cos(c); w.y = REST.y - 0.18 + 0.07 * Math.sin(c); w.hx = REST.hx + 0.5 * Math.sin(c); w.hy = REST.hy + 0.12 + 0.16 * Math.cos(c); w.hr = 0.34 * Math.sin(c + 0.8); w.hp = 0.12 + 0.1 * Math.cos(c); w.hyaw = 0;
        w.jaw = 0.32; w.lid = 0.12; w.low = 0.1; w.brow = -0.24; w.browY = 0.09; w.lookX = 0.42 * Math.sin(t * 7); w.lookY = 0.42 * Math.cos(t * 7); eyeOut = 0.05; w.mouth = 0.1; w.sun = 0.12 + 0.1 * Math.sin(t * 9);
        w.xR = 3.05 + 0.1 * Math.sin(c); w.xL = 3.05 - 0.1 * Math.sin(c); w.yR = 2.5 + 0.14 * Math.sin(c + 1); w.yL = 2.5 - 0.14 * Math.sin(c + 1); w.pR = w.pL = 0.3; w.claw = -0.1; w.zR = w.zL = 1.35;
        w.upR = 0.42 + 0.12 * Math.sin(c); w.upL = 0.42 - 0.12 * Math.sin(c); w.fanR = 0.02 + 0.16 * Math.sin(c - 0.6); w.fanL = 0.02 - 0.16 * Math.sin(c - 0.6); w.openR = w.openL = 0.86; w.tail = 0.3 * Math.sin(c);
        break;
      }
      case 'cut': {
        const j = bump(s / 0.45), o = v.cut % 2 ? 1 : -1;
        rate = 19; w.y = REST.y + 0.45 * j; w.jaw = 0.5; w.lid = -0.05; w.brow = -0.34; w.browY = 0.16; w.lookX = 0.35; eyeOut = 0.1; w.hy = REST.hy + 0.35; w.hp = 0.05; w.hr = 0.2 * o * bump(s / 0.6); w.hyaw = 0.3 * o * bump(s / 0.6); w.yaw = 0.16 * o * bump(s / 0.6);
        w.xR = w.xL = 3.6; w.yR = w.yL = 3.7; w.pR = w.pL = -0.6; w.claw = -0.3; w.upR = w.upL = 0.95; w.fanR = w.fanL = 0.9 - 0.4 * j; w.leg = -0.5 * j; w.sun = 0.1; w.mouth = 0.15; w.tail = 0.6 * o;
        break;
      }
      case 'defeated': {                                            // a bow, then it sits down and waves
        const bow = bump((s - 0.55) / 1.1), sit = ease(s / 0.7), wave = ease((s - 1.4) / 0.5);
        rate = 6.5; w.y = -0.52 * sit + 0.02 * Math.sin(t * 2); w.leg = -0.4 * sit; w.foot = -0.12 * sit; w.bend = 0.3 * bow; w.hx = 0.35; w.hy = 4.5 - 0.95 * bow; w.hz = 1.75 + 0.35 * bow; w.hp = 0.14 + 0.5 * bow; w.hr = 0.18 * (1 - bow) + 0.05 * Math.sin(t * 1.7); w.arch = 1.05;
        w.jaw = 0.2 + 0.05 * Math.sin(t * 2.2); w.lid = 0.05; w.low = 0.78; w.brow = -0.24; w.browY = 0.13; w.mouth = 0.45; w.sun = 0.5 + 0.12 * Math.sin(t * 2); w.lookX = 0.08;
        w.xL = 2.35; w.yL = 2.0; w.zL = 1.45; w.pL = 0.35; w.rL = -0.3; w.claw = 0.1; w.xR = lerp(2.0, 3.6, wave); w.yR = lerp(1.75, 3.55, wave); w.zR = 1.6; w.pR = lerp(0.35, -1.15, wave); w.rR = lerp(-0.3, 0.32 * Math.sin(t * 6.5), wave);
        w.upR = w.upL = 0.72 + 0.03 * Math.sin(t * 2); w.fanR = w.fanL = -0.1; w.openR = w.openL = 0.42; w.tail = 0.55 * Math.sin(t * 3.2);
        break;
      }
    }
    if (first) { p.to(want, 1e3, 1); first = false; } else p.to(want, rate, dt);
    sprX.to(lx, dt); sprZ.to(lz, dt); sprY.to(0, dt); headP.to(0, dt); headR.to(0, dt);
    const c = p.now; flap.to(0, dt);
    const jx = shake * Math.sin(t * 61), jy = shake * Math.sin(t * 47 + 1);

    // ── body, chest, legs
    n.body.position.copy(rest.body).add(v0.set(c.x + sprZ.x * 0.4, Math.max(-0.56, c.y + sprY.x * 0.6), c.z + sprX.x * 0.6)); n.body.rotation.set(c.pitch + sprX.x * 0.6, c.yaw, c.roll - sprZ.x * 0.7);
    n.chest.rotation.set(c.bend + sprX.x * 0.6, c.twist, c.side - sprZ.x * 0.6);
    for (const o of SIDES) { n[`thigh_${o}`].rotation.set(c.leg + 0.1 * Math.sin(t * 2.3 - 2) + sprX.x * 0.8, 0, SIGN[o] * (0.08 - c.leg * 0.18)); n[`foot_${o}`].rotation.x = c.foot + 0.22 * (c.y > 0 ? 1 : 0) * clamp01(c.y * 3) + 0.08 * Math.sin(t * 2.3 - 2.6); }
    n.body.updateMatrix(); n.chest.updateMatrix(); bodyM.copy(n.body.matrix); chestM.multiplyMatrices(bodyM, n.chest.matrix);
    const inChest = (o: Vector3, x: number, y: number, z: number) => o.set(x - rest.body.x - rest.chest.x, y - rest.body.y - rest.chest.y, z - rest.body.z - rest.chest.z).applyMatrix4(chestM);
    const inBody = (o: Vector3, x: number, y: number, z: number) => o.set(x - rest.body.x, y - rest.body.y, z - rest.body.z).applyMatrix4(bodyM);

    // ── head
    inChest(n.head.position, c.hx + jx + headR.x * 0.25, c.hy + jy + sprY.x * 0.25, c.hz + headP.x * 0.35);
    n.head.rotation.set(c.hp + headP.x * 0.35 + n.body.rotation.x * 0.4, c.hyaw + n.body.rotation.y * 0.3, c.hr + headR.x * 0.35, 'YXZ');
    n.jaw.rotation.x = Math.max(0, c.jaw);
    n.flame.visible = c.flame > 0.05; n.flame.scale.set(c.flame * (0.9 + 0.12 * Math.sin(t * 33)), c.flame * (0.9 + 0.14 * Math.sin(t * 41 + 1)), c.flame * (1 + 0.16 * Math.sin(t * 27 + 2)));
    for (const o of SIDES) {
      const g = SIGN[o], dizzy = v.mood === 'dizzy' && o === 'L' ? -1 : 1;
      n[`eye_${o}`].rotation.set(c.lookX, c.lookY * dizzy, 0); n[`eye_${o}`].scale.setScalar(1 + eyeOut);
      n[`lid_${o}`].rotation.set(c.lid, 0, g * Math.max(-0.08, c.brow * 1.5)); n[`low_${o}`].rotation.set(-c.low, 0, 0);
      n[`brow_${o}`].rotation.z = g * c.brow; n[`brow_${o}`].position.copy(rest[`brow_${o}`]).y += c.browY;
    }
    // ── neck: out of the chest to one side, over, and down into the back of the head
    n.head.updateMatrix(); const H = n.head.matrix;
    inChest(A[0], 0, 3.95, -0.3); inChest(A[1], -3.9 * c.arch, 5.0, -1.1); A[3].set(0, 0.12, -0.62).applyMatrix4(H); A[2].set(-3.1 * c.arch, 2.2, -1.5).applyMatrix4(H);
    for (let i = 0; i <= NECK; i++) bez(pts[i], A[0], A[1], A[2], A[3], i / NECK);
    A[4].addVectors(A[0], A[3]).multiplyScalar(0.5); A[4].x += 0.7; A[4].z += 1.7;
    for (let i = 0; i < NECK; i++) { const r = lerp(0.62, 0.5, i / (NECK - 1)); back.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5).sub(A[4]); lay(seg, i, pts[i], pts[i + 1], back, r, r); }
    // ── tail: behind the right side, its tip up; a wave runs through it
    inBody(A[0], 0.1, 1.45, -0.9); inBody(A[1], 2.4, 0.2, -2.6); A[2].set(6.6, 0.0, -2.8); A[3].set(4.75 + 0.5 * Math.sin(t * 1.1) + c.tail, 3.3 + 0.3 * Math.sin(t * 1.6), -2.1);
    for (let i = 0; i <= TAIL; i++) { const u = i / TAIL; bez(pts[i], A[0], A[1], A[2], A[3], u); pts[i].y = Math.max(0.35 - 0.1 * u, pts[i].y + 0.16 * u * Math.sin(t * 2 - u * 6)); pts[i].z += 0.2 * u * Math.sin(t * 1.5 - u * 5); }
    A[4].set(3.9, 2.3, 0.4);
    for (let i = 0; i < TAIL; i++) { const r = lerp(0.62, 0.17, (i / (TAIL - 1)) ** 0.9); back.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5).sub(A[4]); lay(seg, NECK + i, pts[i], pts[i + 1], back, r, r); }
    az.subVectors(pts[TAIL], pts[TAIL - 1]).normalize(); back.set(0, 0, 1); ax.crossVectors(back, az).normalize(); ay.crossVectors(az, ax);
    n.i_fan.quaternion.setFromRotationMatrix(M.makeBasis(ax, ay, az)); n.i_fan.position.copy(pts[TAIL]).addScaledVector(az, 0.55); n.i_fan.scale.setScalar(0.72);

    // ── arms: the hand goes where the pose says, the elbow finds its place
    SIDES.forEach((o, j) => {
      const g = SIGN[o], sh = inChest(A[0], 1.5 * g, 3.5, -0.05), hand = inChest(hands[o], c[`x${o}`] * g, c[`y${o}`], c[`z${o}`]), L1 = 1.45, L2 = 1.6;
      v0.subVectors(hand, sh); let d = v0.length(); if (d > L1 + L2 - 0.05) { hand.copy(sh).addScaledVector(v0, (L1 + L2 - 0.05) / d); d = L1 + L2 - 0.05; } v0.normalize();
      const along = (d * d + L1 * L1 - L2 * L2) / (2 * d), off = Math.sqrt(Math.max(0, L1 * L1 - along * along));
      v1.set(0.75 * g, -1, -0.35); v1.addScaledVector(v0, -v1.dot(v0)).normalize();
      const elbow = A[1].copy(sh).addScaledVector(v0, along).addScaledVector(v1, off);
      back.set(0, 1, 0.3); lay(sleeve, j * 5, A[2].copy(sh).lerp(elbow, 0.12), A[3].copy(sh).lerp(elbow, 0.82), back, 0.4, 0.42, 0.95); lay(sleeve, j * 5 + 1, A[2].copy(elbow).lerp(hand, 0.08), A[3].copy(elbow).lerp(hand, 0.66), back, 0.44, 0.46, 0.95);
      const node = n[`hand_${o}`]; node.position.copy(hand); node.rotation.set(c[`p${o}`] + 0.1, -0.12 * g, c[`r${o}`] * g); n[`fingers_${o}`].rotation.x = c.claw * 0.8;
      const cuff = n[`piece_3_${o}`]; az.subVectors(hand, elbow).normalize(); ax.crossVectors(back, az).normalize(); ay.crossVectors(az, ax); cuff.quaternion.setFromRotationMatrix(M.makeBasis(ax, ay, az)); cuff.position.copy(hand).addScaledVector(az, -0.55);
    });

    // ── wings
    const swing = -flap.x * 0.18;
    SIDES.forEach((o, j) => {
      const g = SIGN[o], up = c[`up${o}`] - swing * 0.6, fan = c[`fan${o}`] - swing, open = c[`open${o}`], sweep = c[`sweep${o}`], cs = Math.cos(sweep), sn = Math.sin(sweep);
      const P: [number, number, number] = [1.1, 3.85, -0.85];
      /** A point of the wing: x outwards and y up from the shoulder, z forward; swung by `sweep` around the shoulder. */
      const at = (out: Vector3, x: number, y: number, z: number) => inChest(out, g * (P[0] + x * cs - z * sn), P[1] + y, P[2] + x * sn + z * cs);
      const hx = 3.1 * Math.cos(up), hy = 3.1 * Math.sin(up); at(hubs[o], hx, hy, 0);
      const elbowBack = v1.set(-0.25 * g, 0.3, 1);
      at(A[0], 0, 0, 0); for (let i = 0; i < 3; i++) lay(sleeve, j * 5 + 2 + i, A[2].lerpVectors(A[0], hubs[o], 0.06 + i * 0.27), A[3].lerpVectors(A[0], hubs[o], 0.06 + (i + 1) * 0.27), elbowBack, 0.36 - i * 0.03, 0.4 - i * 0.03, 0.96);
      lay(bar, 2 * FINGERS * BARS + j, A[2].lerpVectors(A[0], hubs[o], 0.8), A[3].copy(hubs[o]), elbowBack, 0.3, 0.3, 1.3);
      // the hub looks at the camera
      M.lookAt(v0.set(0, 0.12, 1).add(hubs[o]), hubs[o], back.set(0, 1, 0)); q.setFromRotationMatrix(M); M.compose(v0.copy(hubs[o]).add(mid.set(0, 0, 0.1)), q, sc.set(0.52, 0.52, 0.5)); hub.set(j, M);
      hubGlow.setColorAt(j, tmp.setScalar(0.85 + 0.9 * c[`hub${o}`]));
      const LEN = [6.6, 5.6, 4.0, 3.0], OPEN = [0, 0.72, 1.42, 2.02], SHUT = [-1.02, -1.2, -1.38, -1.56], BOW = [0.5, 0.55, 0.4, 0.22];
      for (let f = 0; f < FINGERS; f++) {
        const ang = lerp(SHUT[f], fan - OPEN[f], open), len = LEN[f] * lerp(0.62, 1, open), dx = Math.cos(ang), dy = Math.sin(ang), r = ribs[j * 5 + f];
        r[0].copy(hubs[o]); at(r[1], hx + dx * len * 0.5 - dy * BOW[f] * 1.3, hy + dy * len * 0.5 + dx * BOW[f] * 1.3, -0.1 + 0.2 * f - swing * 0.5); at(r[2], hx + dx * len, hy + dy * len, 0.1 - 0.12 * f - swing * 1.5);
        for (let i = 0; i <= BARS; i++) bez2(pts[i], r[0], r[1], r[2], i / BARS);
        const th = f ? 0.115 : 0.2; back.set(-dy * g, dx, 0).applyQuaternion(n.body.quaternion);
        for (let i = 0; i < BARS; i++) { const k = th * (1 - 0.45 * i / BARS); lay(bar, (j * FINGERS + f) * BARS + i, pts[i], pts[i + 1], back, k, k, 1.05); }
        az.subVectors(pts[BARS], pts[BARS - 1]).normalize(); lay(tip, j * FINGERS + f, A[2].copy(pts[BARS]).addScaledVector(az, -0.08), A[3].copy(pts[BARS]).addScaledVector(az, f ? 0.42 : 0.62), back, th * 0.62, th * 0.8, 1);
      }
      const last = ribs[j * 5 + 4]; last[0].copy(hubs[o]); at(last[1], 0.2, 0.55, -0.1); inChest(last[2], 1.1 * g, 2.5, -1.0);
      // membranes between neighbours, with a scalloped lower edge
      for (let f = 0; f < FINGERS; f++) {
        const a = ribs[j * 5 + f], b = ribs[j * 5 + f + 1];
        for (let u = 0; u <= U; u++) for (let x = 0; x <= W; x++) {
          const k = x / W, belly = Math.sin(Math.PI * k), uu = (u === U ? 1 : u / (U - 1) * 0.955) * (1 - 0.27 * belly * (u / U));
          const o2 = grid[u * (W + 1) + x]; bez2(o2, a[0], a[1], a[2], uu); bez2(v0, b[0], b[1], b[2], uu); o2.lerp(v0, k); o2.z += -0.32 * belly * uu * (1 + swing) - 0.04;
        }
        let i = (j * FINGERS + f) * U * W * 6;
        for (let u = 0; u < U; u++) for (let x = 0; x < W; x++) { const g0 = grid[u * (W + 1) + x], g1 = grid[(u + 1) * (W + 1) + x], g2 = grid[(u + 1) * (W + 1) + x + 1], g3 = grid[u * (W + 1) + x + 1]; for (const k of [g0, g1, g2, g0, g2, g3]) k.toArray(pos.array, i++ * 3); }
      }
    });
    pos.needsUpdate = true; hubGlow.instanceColor!.needsUpdate = true;
    for (const b of [seg, sleeve, bar, tip, hub]) b.done();

    // ── lights
    n.diamond.scale.setScalar(1 + 0.09 * Math.max(0, c.sun - 0.4) * (1 + 0.5 * Math.sin(t * 24))); sunLight.setScalar(0.62 + 0.75 * c.sun); mouthLight.setScalar(0.35 + 0.75 * c.mouth); skin.color.setScalar(0.86 + 0.16 * c.sun);

    // ── armour: loose after the first cut on its place, gone after the last
    PIECES.forEach((name, i) => {
      let all = 0, left = 0; for (let j = 0; j < v.plates; j++) if (ORDER[j % 14] === i) { all++; if (j >= v.cut) left++; }
      const node = n[name], off = all > 0 && !left; loose[i].to(all > left ? 1 : 0, dt);
      gone[i] = off ? damp(gone[i], 1, 5, dt) : 0; node.visible = gone[i] < 0.97;
      const l = loose[i].x, g = name.endsWith('L') ? -1 : name.endsWith('R') ? 1 : i % 2 ? 1 : -1, f = gone[i];
      if (i !== 3 && i !== 4) { node.position.copy(rest[name]); node.rotation.set(0.1 * l, 0, 0); }
      node.position.x += g * (0.06 * l + 1.6 * f); node.position.y += -0.08 * l + 1.2 * f - 3.4 * f * f; node.position.z += 0.05 * l + 1.0 * f;
      node.rotateZ(-g * (0.2 * l + 2.2 * f)); node.rotateX(1.5 * f); node.scale.setScalar(1 - 0.5 * f);
    });
    root.updateWorldMatrix(true, true);
  }
  const spot = [n.body, n.chest, n.chest, null, null, n.thigh_R, n.thigh_L];
  const rig: EnemyRig = {
    root, update,
    muzzle: (attack, out) => attack === 'wing' ? root.localToWorld(out.copy(hubs[wingSide])) : n.head.localToWorld(out.set(0, -0.62, 1.75)),
    plate(i, out) {
      const k = ORDER[((i % 14) + 14) % 14], at = spot[k];
      if (at) at.localToWorld(out.copy(rest[PIECES[k]]).add(SPOT[k])); else root.localToWorld(out.copy(hands[k === 3 ? 'R' : 'L']).add(SPOT[k]));
      root.getWorldPosition(v0);                                    // it stays where the sword can reach it, also while the body jumps
      out.x = v0.x + Math.max(-3, Math.min(3, out.x - v0.x)); out.y = v0.y + Math.max(1.65, Math.min(4.9, out.y - v0.y));
      return out;
    },
  };
  return rig;
};
export default makeDragon;
