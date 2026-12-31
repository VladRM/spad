/**
 * The hero, seen from behind. The sword comes first: it copies SwordSample.angle in the plane z = DUEL_Z with ~20 ms of
 * smoothing and nothing else on top; the body then arranges itself around the hand (two-bone arms and legs, planted feet).
 * Everything inside is computed for a right-handed hero; for the left hand the whole figure is mirrored.
 *   const hero = await makeHero(); hero.hand('left'); hero.speaker = helper.root;   // both optional
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, GreaterDepth, Group, InstancedMesh, LessEqualDepth, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, PointLight, Quaternion, ShaderMaterial, Vector3, type Object3D } from 'three';
import type { BattleView, Hand, HeroRig } from '../types.ts';
import { BLADE, COLORS, DUEL_Z, SW } from '../../comun/frame.ts';
import { bump, clamp01, damp, ease, loadModel, pose, springy, srgb } from '../../comun/load.ts';

export interface Hero extends HeroRig {
  /** The hand that holds the sword; right until told otherwise. */
  hand(h: Hand): void;
  readonly left: boolean;
  /** Where the helper is, so the hero looks there while it speaks (world position is read each frame). */
  speaker: Object3D | null;
}
const RAD = Math.PI / 180, DOWN = new Vector3(0, -1, 0), HEAD = { x: 0, y: 1.24, r: 0.52 };
/** He stands this far in front of his origin, so that the arm reaches the plane of the duel. */
const Z0 = -0.46, GRIP = 0.19;
/** Where the hand holds the sword when the tip points to 0, 45, .. 315 degrees: always beside or above the head, never behind it. */
const HOLD = [[-0.16, 1.72], [0.06, 1.77], [0.7, 1.26], [0.74, 1.44], [0.5, 1.72], [-0.2, 1.8], [0.82, 1.82], [0.34, 1.76]];
/** After the victory: sword up and out to its own side, so that the face of the new friend stays free. */
const CHEER = new Vector3(0.78, 1.36, 0);
const wrap = (a: number) => ((a + 180) % 360 + 360) % 360 - 180, lim = (x: number, m: number) => Math.max(-m, Math.min(m, x));

const REST = {
  crouch: 0.075, sway: 0, back: 0, lean: -0.16, twist: 0, roll: 0,  // hips and chest; lean < 0 = towards the enemy
  nod: 0.1, turn: 0, tilt: 0,                                      // head
  hx: -0.27, hy: -0.4, hz: -0.1,                                    // the free hand, from its shoulder
  step: 0, lift: 0, glad: 0,                                       // right foot back; both feet off the ground
};

export default async function makeHero(): Promise<Hero> {
  const m = await loadModel('hero'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)]));
  const root = new Group(), flip = new Group(); root.add(flip); flip.add(m.root);
  const blade = makeBlade(), sword = new Group(); flip.add(sword);
  n.hilt.position.set(0, 0, 0); sword.add(n.hilt, blade.root);
  const cape = makeCape(); flip.add(cape.mesh);
  const p = pose(REST), pushZ = springy(0, 110, 11), rock = springy(0, 90, 8), shake = springy(0, 900, 14), tail = springy(0, 60, 5);
  const worn = { spark: false, shield: false, tail: false, wing: false };
  let mirrored = false, ang = 60, spin = 0, ox = 0, oy = 0, seen = false, mood: BattleView['hero']['mood'] = 'ready';
  const H = new Vector3(), grip = new Vector3(), S = new Vector3(), E = new Vector3(), a = new Vector3(), b = new Vector3(), inv = new Matrix4(), q = new Quaternion();
  const feet = [n.foot_R, n.foot_L], twoBones = makeBones();
  const rig: Hero = { root, hilt: new Vector3(), tip: new Vector3(), speaker: null, update, wear, get left() { return mirrored; }, hand(h) { mirrored = h === 'left'; flip.scale.x = mirrored ? -1 : 1; } };

  function wear(ids: string[]) {
    const has = (id: string) => ids.includes(id);
    worn.spark = has('spark'); worn.shield = n.shield.visible = has('crabShield'); n.horns.visible = has('beetleHorns');
    worn.tail = n.tail.visible = has('scorpionTail'); worn.wing = n.wing_R.visible = n.wing_L.visible = has('dragonWing');
    blade.spark(worn.spark);
  }
  /** Position in the figure's own space of a point given in the rest pose of the chest. */
  const onChest = (x: number, y: number, z: number, out: Vector3) => out.set(x, y, z).sub(chestRest).applyMatrix4(n.chest.matrixWorld).applyMatrix4(inv);
  const chestRest = m.rest('hips').clone().add(m.rest('chest')), hipsRest = m.rest('hips'), shoulder = m.rest('arm_R'), hip = m.rest('thigh_R'), ankle = m.rest('foot_R');
  const LU = shoulder.y - m.rest('fore_R').y, LF = m.rest('fore_R').y - m.rest('hand_R').y, LT = hip.y - m.rest('shin_R').y, LS = m.rest('shin_R').y - ankle.y;

  function update(v: BattleView, t: number, dt: number) {
    // ── the sword
    const s = v.sword;
    if (s && !s.trouble) {
      const want = mirrored ? 180 - s.angle : s.angle, was = ang;
      ang = seen ? ang + wrap(want - ang) * (1 - Math.exp(-55 * dt)) : want;
      const kx = lim(((mirrored ? -s.hilt.x : s.hilt.x) - 0.35) * SW * 0.75, 0.3), ky = Math.max(-0.12, Math.min(0.3, (s.hilt.y + 0.4) * SW * 0.75));
      ox = seen ? damp(ox, kx, 45, dt) : kx; oy = seen ? damp(oy, ky, 45, dt) : ky; seen = true;
      if (dt > 0) spin = damp(spin, lim((ang - was) / dt, 1500), 18, dt);
    } else spin = damp(spin, 0, 6, dt);
    const since = v.hero.since / 1000, won = v.hero.mood === 'won' || v.state === 'won', raise = won ? ease(since / 0.5) : 0;
    const shown = ang + wrap(46 - ang) * raise, r = shown * RAD, ux = Math.cos(r), uy = Math.sin(r);
    hold(shown, H); H.lerp(CHEER, raise); H.x += ox * (1 - raise); H.y += oy * (1 - raise);
    // Keep the blade clear of the head: push it straight away from the nearest point. Only while the tip swings past straight down
    // must it cross in front of him (from one side to the other), so there the push fades out instead of flipping over.
    const free = ease((Math.abs(wrap(shown + 113)) - 14) / 16);
    const near = Math.max(0, Math.min(BLADE, (HEAD.x - H.x) * ux + (HEAD.y - H.y) * uy)), dx = H.x + ux * near - HEAD.x, dy = H.y + uy * near - HEAD.y, far = Math.hypot(dx, dy) || 1e-3;
    if (far < HEAD.r) { H.x += dx / far * (HEAD.r - far) * free; H.y += dy / far * (HEAD.r - far) * free; }

    // ── the body: targets of the mood
    if (v.hero.mood !== mood) {
      mood = v.hero.mood;
      if (mood === 'blocked') { pushZ.kick(4.6); shake.kick(1.8); tail.kick(2); }
      if (mood === 'hurt') { pushZ.kick(5); rock.kick(ux > 0 ? 5 : -5); tail.kick(-4); }
      if (mood === 'cut') { pushZ.kick(-1.5); tail.kick(3); }
    }
    const want: Partial<typeof REST> = {}, breath = Math.sin(t * 2.3); let rate = 9, shut = t % 4.3 < 0.12, twist = lim(-H.x * 0.4 + 0.1, 0.45) - lim(spin / 1500, 1) * 0.3, look = 0;
    want.crouch = REST.crouch + 0.008 * breath - 0.03 * ease((H.y - 1.4) / 0.4); want.sway = lim(H.x * 0.12, 0.08); want.roll = lim(-H.x * 0.1, 0.1) + 0.01 * Math.sin(t * 1.1);
    want.turn = -ux * 0.16; want.nod = REST.nod + uy * 0.06; want.hy = REST.hy + 0.012 * breath;
    if (worn.shield) { want.hx = -0.47; want.hy = 0.1; want.hz = -0.22; }
    switch (v.state === 'lost' ? 'lost' : won ? 'won' : mood) {
      case 'blocked': want.crouch = 0.13; want.lean = -0.3; want.step = 0.16; want.nod = 0.18; want.hx = -0.34; want.hy = -0.2; want.hz = -0.24; rate = 20; break;
      case 'hurt':                                              // two small steps, one wing-like arm for balance, a surprised blink
        want.step = 0.2 * bump(since / 0.5); want.lean = 0.12; want.tilt = 0.24 * Math.sin(since * 9) * Math.exp(-since * 2.5); want.hx = -0.5; want.hy = 0.02 + 0.12 * Math.sin(since * 16); want.hz = 0; want.nod = -0.05;
        shut = since < 0.9 && since * 1000 % 260 < 120; rate = 14; break;
      case 'cut': want.lean = -0.3; twist -= 0.25 * Math.sign(spin || 1) * bump(since / 0.5); want.hx = -0.42; want.hy = -0.2; want.hz = 0.05; want.step = -0.12; want.lift = 0.05 * bump(since / 0.3); rate = 18; break;
      case 'won': {
        const hop = Math.max(0, Math.sin(since * 7)) * Math.exp(-Math.max(0, since - 2.5) * 0.8);
        want.lift = 0.2 * hop * raise; want.crouch = 0.05 + 0.06 * (1 - hop); want.lean = -0.02; want.hx = -0.34; want.hy = 0.34 + 0.05 * Math.sin(t * 9); want.hz = -0.08; want.nod = 0.22; want.glad = 1; want.tilt = 0.07 * Math.sin(t * 4); rate = 16; break;
      }
      case 'lost': want.crouch = 0.14; want.lean = -0.3; want.nod = -0.25; want.hy = -0.5; want.hx = -0.12; rate = 4; break;
      default: if (v.beat?.kind === 'say' && v.state !== 'paused') look = 1;
    }
    if (look) {                                                 // turn to whoever speaks
      if (v.beat?.kind === 'say' && v.beat.who === 'enemy') a.set(0, 3, -7);
      else if (rig.speaker) root.worldToLocal(rig.speaker.getWorldPosition(a)); else a.set(-2.1, 2.2, -1.6);
      if (mirrored) a.x = -a.x;
      a.sub(b.set(0, 1.25, Z0));
      want.turn = lim(Math.atan2(-a.x, -a.z) - p.now.twist * 0.6, 1.15); want.nod = lim(Math.atan2(a.y, Math.hypot(a.x, a.z)), 0.5) - p.now.lean * 0.6; want.tilt = 0.06 * Math.sin(t * 1.7); rate = 7;
    }
    want.twist = twist; p.to(want, rate, dt); pushZ.to(0, dt); rock.to(0, dt); shake.to(0, dt); tail.to(-p.now.twist, dt);
    const c = p.now;

    // ── hips, chest, head
    n.hips.position.copy(hipsRest).add(a.set(c.sway + rock.x * 0.25, c.lift - c.crouch, Z0 + pushZ.x * 0.7)); n.hips.rotation.set(c.lean * 0.3, c.twist * 0.35, c.roll * 0.4 + rock.x * 0.2);
    n.chest.rotation.set(c.lean * 0.7 + pushZ.x * 0.6, c.twist * 0.65, c.roll * 0.6 + rock.x * 0.5);
    n.head.rotation.set(c.nod - pushZ.x * 0.5, c.turn - c.twist * 0.6, c.tilt - rock.x * 0.4);
    n.eye_R.visible = n.eye_L.visible = c.glad < 0.5; n.glad_R.visible = n.glad_L.visible = c.glad >= 0.5;
    n.eye_R.scale.y = n.eye_L.scale.y = damp(n.eye_R.scale.y, shut ? 0.1 : 1, 40, dt);
    n.tail.rotation.set(0, 0.12 * Math.sin(t * 1.6) + tail.x * 0.4, 0.06 * Math.sin(t * 2.1)); n.tailtip.rotation.set(0, 0, 0.18 * Math.sin(t * 2.1 - 0.8));
    const flap = 0.12 * Math.sin(t * 2.6) + c.lift * 2 * Math.sin(t * 22); n.wing_R.rotation.set(0, -0.15 - flap, flap * 0.5); n.wing_L.rotation.set(0, 0.15 + flap, -flap * 0.5);

    // ── the sword goes where it was told; the arms and legs follow
    H.x += shake.x * 0.6; H.y += shake.x * 0.3 + c.lift * 0.8;
    sword.position.set(H.x, H.y, DUEL_Z); sword.rotation.z = r - Math.PI / 2;
    root.updateWorldMatrix(true, true); inv.copy(m.root.matrixWorld).invert();
    grip.set(H.x - ux * GRIP, H.y - uy * GRIP, DUEL_Z);
    onChest(shoulder.x, shoulder.y, shoulder.z, S); a.copy(grip).sub(S);
    S.addScaledVector(a, Math.min(0.16, Math.max(0, a.length() - 0.5) * 0.4) / a.length());       // the shoulder gives a little too
    twoBones(S, grip, LU, LF, b.set(0.8, -0.7, 0.35), n.arm_R, n.fore_R);
    n.hand_R.position.copy(grip); n.hand_R.rotation.set(0, 0, r - Math.PI / 2);
    onChest(-shoulder.x, shoulder.y, shoulder.z, S); E.copy(S).add(a.set(c.hx, c.hy, c.hz));
    twoBones(S, E, LU, LF, b.set(-0.8, -0.3, 0.5), n.arm_L, n.fore_L);
    if (worn.shield) {                                          // on the outside of the forearm, turned so that it is seen from behind
      n.shield.position.copy(n.fore_L.position).lerp(E, 0.55).add(a.set(-0.1, 0.02, 0.06)); a.copy(E).sub(n.fore_L.position);
      n.shield.rotation.set(0, 0.72, 0.2 - 0.5 * Math.atan2(a.x, a.y));
    }
    n.hand_L.position.copy(E); n.hand_L.quaternion.copy(n.fore_L.quaternion);
    for (let i = 0; i < 2; i++) {
      const k = i ? -1 : 1, x = i ? 'L' : 'R', st = i ? -c.step * 0.5 : c.step, foot = feet[i];
      foot.position.set(k * 0.27 + rock.x * 0.12 * (k * rock.x > 0 ? 1 : 0), ankle.y + c.lift * 0.9 + 0.05 * Math.abs(bump(Math.abs(st) * 4)) * (mood === 'hurt' ? 1 : 0), Z0 + 0.03 - k * 0.05 + st);
      foot.rotation.set(-c.lift * 1.5, -k * 0.32, 0);
      n.hips.localToWorld(a.set(k * hip.x, hip.y, hip.z).sub(hipsRest)).applyMatrix4(inv);
      twoBones(a, foot.position, LT, LS, b.set(k * 0.5, 0.1, -1), n[`thigh_${x}`], n[`shin_${x}`]);
      n[`shin_${x}`].quaternion.slerp(q.setFromAxisAngle(b.set(0, 1, 0), -k * 0.32), 0.5);         // flared greaves stay nearly upright on the boot
    }
    cape.update(onChest, t, dt, pushZ.x, worn.shield ? 2.2 : 1);
    blade.update(t);
    root.updateWorldMatrix(true, true);
    rig.hilt.set(0, 0, 0).applyMatrix4(sword.matrixWorld); rig.tip.set(0, BLADE, 0).applyMatrix4(sword.matrixWorld);
  }
  wear([]);
  return rig;
}

/** Smooth closed curve through HOLD. */
function hold(deg: number, out: Vector3) {
  const f = ((deg % 360) + 360) % 360 / 45, i = Math.floor(f), k = f - i, g = (j: number, c: number) => HOLD[(i + j + 8) % 8][c];
  const at = (c: number) => { const [a, b, d, e] = [g(-1, c), g(0, c), g(1, c), g(2, c)]; return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a))); };
  return out.set(at(0), at(1), 0);
}

/** Places two hanging segments from `from` to `to`, the middle joint on the side of `pole`. Too far: both stretch, like a telescope. */
function makeBones() {
  const d = new Vector3(), side = new Vector3(), mid = new Vector3();
  return (from: Vector3, to: Vector3, l1: number, l2: number, pole: Vector3, upper: Object3D, lower: Object3D) => {
    d.copy(to).sub(from); const l = Math.max(1e-3, d.length()), k = Math.max(1, l / ((l1 + l2) * 0.985)), p = l1 * k, r = l2 * k; d.divideScalar(l);
    const x = (l * l + p * p - r * r) / (2 * l); side.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    mid.copy(from).addScaledVector(d, x).addScaledVector(side, Math.sqrt(Math.max(0, p * p - x * x)));
    upper.position.copy(from); upper.quaternion.setFromUnitVectors(DOWN, d.copy(mid).sub(from).normalize()); upper.scale.y = k;
    lower.position.copy(mid); lower.quaternion.setFromUnitVectors(DOWN, d.copy(to).sub(mid).normalize()); lower.scale.y = k;
  };
}

/** Blade along +y from the origin: a faceted core, a halo around it, and a faint second halo that shows through whatever covers it. */
function makeBlade() {
  const root = new Group(), rows = [[0, 0.07], [0.08, 0.112], [BLADE - 0.27, 0.1], [BLADE, 0]], sec = [[1, 0], [0.42, 1], [-0.42, 1], [-1, 0], [-0.42, -1], [0.42, -1]];
  const pos: number[] = [], col: number[] = [], white = srgb('#FFFFFF'), side = srgb('#45DDF7'), dark = srgb('#1FB4E4');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
    const k = (j + 1) % 6, P = (r: number, c: number) => [sec[c][0] * rows[r][1], rows[r][0], sec[c][1] * 0.036 * (rows[r][1] / 0.112)], tone = j === 1 || j === 4 ? white : j < 2 || j > 4 ? side : dark;
    for (const v of [P(i, j), P(i, k), P(i + 1, k), P(i, j), P(i + 1, k), P(i + 1, j)]) { pos.push(...v); col.push(tone.r, tone.g, tone.b); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  root.add(new Mesh(g, new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide })));
  const boost = { value: 1 }, time = { value: 0 };
  const halo = (depthFunc: typeof LessEqualDepth | typeof GreaterDepth, k: number) => new ShaderMaterial({
    transparent: true, depthWrite: false, depthFunc, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide, toneMapped: false,
    uniforms: { boost, time, k: { value: k }, tint: { value: srgb(COLORS.light) } },
    vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; uniform float boost, time, k; uniform vec3 tint;
      void main() {
        float L = ${BLADE.toFixed(2)}, w = .105 * clamp((L - q.y) / .27, 0., 1.), x = max(abs(q.x) - w, 0.), y = max(max(-q.y, q.y - L), 0.), d = length(vec2(x, y));
        float near = exp(-d * 26.), wide = exp(-d * 9.), edge = smoothstep(.5, .1, d) * smoothstep(-.5, .02, q.y);
        float run = .5 + .5 * sin(q.y * 7. - time * 9.), core = d > 0. ? 0. : exp(-q.x * q.x * 700.);
        vec3 c = mix(tint * vec3(.45, .85, 1.), tint, near) * (near * .5 + wide * .17 * (.9 + .2 * run)) * boost + core * vec3(.35, .3, .28) * boost;
        gl_FragColor = vec4(c * edge * k, near * .45 * edge * k);
        #include <colorspace_fragment>
      }`,
  });
  const quad = new PlaneGeometry(1.36, BLADE + 1.24).translate(0, BLADE / 2, 0.036), front = new Mesh(quad, halo(LessEqualDepth, 1)), through = new Mesh(quad, halo(GreaterDepth, 0.4));
  front.renderOrder = 5; through.renderOrder = 6; root.add(front, through);
  const light = new PointLight(COLORS.light, 1.6, 5, 1.8); light.position.set(0, BLADE * 0.42, 0.45); root.add(light);
  const N = 14, sparks = new InstancedMesh(new OctahedronGeometry(0.028).scale(0.7, 1.7, 0.7), new MeshBasicMaterial({ color: srgb('#D8FCFF'), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }), N), M = new Matrix4(), at = new Vector3(), one = new Quaternion(), size = new Vector3();
  sparks.frustumCulled = false; root.add(sparks);
  return {
    root,
    spark(on: boolean) { boost.value = on ? 1.5 : 1; light.intensity = on ? 2.4 : 1.6; sparks.visible = on; },
    update(t: number) {
      time.value = t; if (!sparks.visible) return;
      for (let i = 0; i < N; i++) {
        const k = (t * 0.42 + i / N) % 1, a = t * 5 + i * 2.4, r = 0.17 + 0.05 * Math.sin(i * 1.7 + t * 3);
        sparks.setMatrixAt(i, M.compose(at.set(Math.cos(a) * r, k * BLADE, Math.sin(a) * r), one, size.setScalar(0.35 + 0.9 * bump(k))));
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}

/** The red cape: a spine pinned across the shoulders that trails to the side in the wind, with a rippling strip of cloth on it. */
function makeCape() {
  const PINS = [[0.21, 1.03, 0.15], [0.02, 1.0, 0.27], [-0.2, 0.985, 0.235]], N = 11, W = 9, SEG = 0.12, HALF = [0.06, 0.085, 0.115, 0.15, 0.185, 0.215, 0.24, 0.255, 0.265, 0.265, 0.25];
  const x = Array.from({ length: N }, () => new Vector3()), old = x.map((v) => v.clone()), pin = PINS.map(() => new Vector3());
  const g = new BufferGeometry(), P = new Float32Array(N * W * 3), idx: number[] = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  g.setAttribute('position', new BufferAttribute(P, 3)); g.setIndex(idx);
  const mesh = new Mesh(g, new MeshStandardMaterial({ color: srgb(COLORS.cape).multiplyScalar(0.72), roughness: 0.78, side: DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const d = new Vector3(), w = new Vector3(), tan = new Vector3(), OUT = new Vector3(-0.1, 0.3, 1).normalize(); let ready = false;
  return {
    mesh,
    update(onChest: (x: number, y: number, z: number, out: Vector3) => Vector3, t: number, dt: number, push: number, heavy: number) {
      PINS.forEach((q, i) => onChest(q[0], q[1], q[2], pin[i]));
      if (!ready) { x.forEach((v, i) => { v.copy(i < 3 ? pin[i] : d.copy(pin[2]).add(w.set(-(i - 2) * SEG * 0.9, -(i - 2) * SEG * 0.4, 0.02 * i))); old[i].copy(v); }); ready = true; }
      const steps = Math.min(4, Math.ceil(dt / 0.012)), h = steps ? Math.min(dt, 0.05) / steps : 0;
      for (let s = 0; s < steps; s++) {
        const gust = 1 + 0.35 * Math.sin(t * 1.3) + 0.2 * Math.sin(t * 3.1);
        for (let i = 3; i < N; i++) {
          d.copy(x[i]).sub(old[i]).multiplyScalar(Math.exp(-4 * h)); old[i].copy(x[i]);
          x[i].add(d).add(w.set(-9.5 * gust, -5.6 * heavy + 2.2 * Math.sin(t * 4 - i * 0.8), 1.6 * gust - push * 14).multiplyScalar(h * h));
        }
        for (let it = 0; it < 4; it++) {
          pin.forEach((q, i) => x[i].copy(q));
          for (let i = 3; i < N; i++) { d.copy(x[i]).sub(x[i - 1]); const l = d.length() || 1e-3, e = (l - SEG) / l; if (i > 3) { x[i].addScaledVector(d, -e * 0.5); x[i - 1].addScaledVector(d, e * 0.5); } else x[i].addScaledVector(d, -e); }
        }
        for (let i = 3; i < N; i++) { x[i].y = Math.max(0.12, x[i].y); x[i].z = Math.max(pin[2].z - 0.06, x[i].z); }
      }
      pin.forEach((q, i) => x[i].copy(q));
      for (let i = 0; i < N; i++) {
        tan.copy(x[Math.min(N - 1, i + 1)]).sub(x[Math.max(0, i - 1)]).normalize(); w.crossVectors(tan, OUT).normalize();
        const f = i / (N - 1), free = clamp01((i - 2) / 5);
        for (let j = 0; j < W; j++) {
          const c = j / (W - 1) * 2 - 1, fold = (0.075 * Math.sin(f * 11 - t * 5 + c * 1.6) + 0.05 * Math.sin(c * 5.5 + f * 5 - t * 2)) * free + 0.02 * Math.cos(c * 4.5) * (1 - free);
          d.copy(x[i]).addScaledVector(w, c * HALF[i]).addScaledVector(OUT, fold).addScaledVector(tan, 0.07 * Math.abs(c) * free).toArray(P, (i * W + j) * 3);
        }
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    },
  };
}
