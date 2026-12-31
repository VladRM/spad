/** The picture of the prototype: plain shapes, one gold sign of where the blow will pass, big words. Rules: none here, everything comes from GuardsView. */
import * as THREE from 'three';
import './garzi.css';
import { Effects, Sign, Trail, type SignShape } from './effects.ts';
import { blend, Cape, clamp, cutAngle, cutTime, Figure, GOLD, guardPose, heroPose, LIGHT, LOOK, mix, out3, sinceBlow, smooth, swing, swinging, untilBlow, type Pose } from './figures.ts';
import { BLOW } from './tuning.ts';
import { GuardSounds } from './sounds.ts';
import type { Answer, Blow, GuardsEvent, GuardsPicture, GuardsView, GuardView, Kind, Shot } from './types.ts';

const SIGN: Record<Blow, SignShape | null> = { low: 'floor', high: 'band', spin: 'band', thrust: 'lane', slam: 'lane', heavy: 'lane', quake: 'disc', arrow: null };
const ROUNDS = ['Lancierul', 'Ciocanul', 'Arcașul', 'Doi odată!'];
const HINTS: Record<Answer | 'strike' | 'special', string> = { jump: 'SARI!', duck: 'JOS!', side: 'PAS!', shield: 'SCUT!', strike: 'LOVEȘTE!', special: 'SABIA SUS!' };
const body = (d: string) => `<svg viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1b2145" stroke-width="22">${d}</g><g stroke="currentColor" stroke-width="11">${d}</g></svg>`;
const ICONS: Record<Answer | 'strike' | 'special', string> = {
  jump: body('<path d="M50 74V14M24 38L50 12L76 38M22 90H78"/>'), duck: body('<path d="M50 10V66M24 44L50 70L76 44M22 90H78"/>'), side: body('<path d="M12 50H88M34 26L10 50L34 74M66 26L90 50L66 74"/>'),
  shield: body('<path d="M50 10L84 22V50C84 70 68 84 50 92C32 84 16 70 16 50V22Z"/>'), strike: body('<path d="M84 14L40 60M28 48L52 72M36 64L18 82"/>'), special: body('<path d="M50 8V62M32 62H68M50 62V88"/><path d="M14 40V14M14 14L6 24M14 14L22 24M86 40V14M86 14L78 24M86 14L94 24"/>'),
};
const HEART = '<svg viewBox="0 0 100 92"><path d="M50 88C10 58 4 40 4 27C4 12 15 4 27 4C38 4 46 10 50 19C54 10 62 4 73 4C85 4 96 12 96 27C96 40 90 58 50 88Z" fill="currentColor" stroke="#1b2145" stroke-width="9"/></svg>';
const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt)), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const el = (cls: string, to: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = cls; to.append(e); return e; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WHITE = new THREE.Color('#fff'), GOLDEN = new THREE.Color(GOLD), CALM = new THREE.Color('#C9CEDA');

/** A figure with what belongs to it: the last pose (every new act starts from it), signs, trail. */
interface Actor { fig: Figure; shown: Pose | null; from: Pose | null; key: string; signs: Map<SignShape, Sign>; trail: Trail; stars: THREE.Group; ghost: { fill: number; age: number; shape: SignShape | null }; beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; d: number; /** seconds from the first sign to the touch */ total: number; glint: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }

export class GuardsStage implements GuardsPicture {
  private readonly gl: THREE.WebGLRenderer; private readonly scene = new THREE.Scene(); private readonly cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 140);
  private readonly fx = new Effects(); private readonly sounds = new GuardSounds();
  private readonly hero = new Figure('hero'); private readonly cape = new Cape(); private heroFrom: Pose | null = null; private heroShown: Pose | null = null; private heroKey = '';
  private readonly cut = new Trail(LIGHT); private readonly blade = new Trail(LIGHT); private bladeAge = 9; private readonly bladeAt = { p: V(), f: V() };
  private readonly glowLight = new THREE.PointLight(LIGHT, 1, 5); private readonly key: THREE.DirectionalLight;
  private actors = new Map<number, Actor>(); private shots = new Map<number, THREE.Group>();
  private readonly mark = new THREE.Group(); private readonly markRing: THREE.Mesh; private readonly markDot: THREE.Mesh;
  // the camera remembers where it was
  private yaw = 0; private readonly eye = V(); private far = 3; private wide = 0; private kick = 0; private fresh = true; private hurt = 0;
  private readonly hud: HTMLElement; private readonly hearts: HTMLElement; private readonly energy: HTMLElement; private readonly charge: HTMLElement; private readonly special: HTMLElement; private readonly hint: HTMLElement; private readonly shout: HTMLElement; private readonly red: HTMLElement;
  private bars = new Map<number, HTMLElement>(); private said: { rank: number; left: number; age: number } = { rank: 0, left: 0, age: 0 }; private hinted: string | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, root: HTMLElement) {
    const gl = this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene; s.background = new THREE.Color('#A9B6E2'); s.fog = new THREE.Fog('#A9B6E2', 16, 46);
    s.add(new THREE.HemisphereLight('#E4ECFF', '#6A6F9C', 1.5)); const key = this.key = new THREE.DirectionalLight('#FFF3DE', 2.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; const c = key.shadow.camera; c.left = c.bottom = -8; c.right = c.top = 8; c.far = 30; s.add(key, key.target);
    // the floor: rings and spokes, so that a step to the side is seen; stones all round
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5F6BA3', roughness: 0.95 })); floor.receiveShadow = true; s.add(floor);
    const lines = new THREE.MeshBasicMaterial({ color: '#525D92' }); for (const r of [2, 5, 8, 11, 14]) { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r + 0.05, 80).rotateX(-Math.PI / 2), lines); m.position.y = 0.01; s.add(m); }
    const spokes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 12).rotateX(-Math.PI / 2).translate(0, 0.01, 8), lines, 20), pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1, 1.5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#8390C6', roughness: 0.9 }), 26), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let i = 0; i < 20; i++) spokes.setMatrixAt(i, m.makeRotationY(i / 20 * Math.PI * 2)); for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 18 + (i * 7 % 5); pillars.setMatrixAt(i, m.compose(V(Math.sin(a) * r, 0, Math.cos(a) * r), q.setFromAxisAngle(up, a), V(1 + (i % 3) * 0.4, 3 + (i * 5 % 7), 1))); }
    s.add(spokes, pillars, this.hero.root, this.cape.mesh, this.cut.mesh, this.blade.mesh, this.fx.root, this.glowLight, this.mark);
    const mat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false });
    this.mark.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 32), mat('#FFFFFF', 0.9)), this.markDot = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), mat('#FFFFFF', 1)), this.markRing = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), mat(LIGHT, 0.95))); this.mark.children.forEach((o) => { o.renderOrder = 20; }); this.mark.visible = false;
    const h = this.hud = el('g-hud', root); this.red = el('g-hurt', h); this.hearts = el('g-hearts', h); this.energy = el('g-energy', h); this.charge = el('g-charge', h); for (let i = 0; i < 3; i++) el('', this.charge, 'i'); this.special = el('g-word', this.charge, 'b'); this.special.textContent = 'Special!'; this.special.hidden = true;
    this.hint = el('g-hint', h); el('', this.hint, 'span'); el('g-word', this.hint, 'b'); this.shout = el('g-shout g-word', h);
    this.resize();
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio, 2)); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  unlock() { this.sounds.unlock(); }
  reset() {
    this.fx.clear(); this.sounds.quiet(); this.cape.reset(); for (const id of [...this.actors.keys()]) this.drop(id); for (const o of this.shots.values()) this.scene.remove(o); this.shots.clear();
    this.fresh = true; this.kick = this.hurt = 0; this.bladeAge = 9; this.cut.hide(); this.blade.hide(); this.heroFrom = this.heroShown = null; this.heroKey = ''; this.said = { rank: 0, left: 0, age: 0 }; this.hinted = null; this.hint.classList.remove('on'); this.shout.style.opacity = '0'; this.mark.visible = false;
  }

  render(v: GuardsView, events: readonly GuardsEvent[], dt: number) {
    dt = Math.min(dt, 0.1); const live = v.state !== 'paused', step = live ? dt : 0;
    // effects run on through a hit-stop, slower, so that the frozen moment still burns
    const fast = step * Math.max(0.35, Math.min(1, v.pace));
    if (events.some((e) => e.type === 'retry')) this.reset();
    this.view(v, dt);
    for (const id of [...this.actors.keys()]) if (!v.guards.some((g) => g.id === id)) this.drop(id);
    for (const g of v.guards) this.guard(g, v, step);
    this.heroic(v, fast);
    for (const e of events) this.react(e, v);
    this.arrows(v, fast); this.chance(v); this.fx.update(fast, this.cam);
    if (this.bladeAge < 0.5) { this.bladeAge += fast; const k = this.bladeAge / 0.42, p = this.bladeAt; const across = V(p.f.x * 0.45 - p.f.z * 0.9, 0, p.f.z * 0.45 + p.f.x * 0.9).normalize(); this.blade.set(V().copy(p.p).addScaledVector(p.f, k * 6 - 0.6).addScaledVector(across, -2 - k), across, V(0, 1, 0), 1.35, 2.7, 0.9, 2.3 + k, clamp(1.8 - k * 1.8) * 1.3, 1); } else this.blade.hide();
    this.words(v, events, step); this.sounds.render(v, events);
    this.gl.render(this.scene, this.cam);
  }

  // ───────────────────────── camera
  private view(v: GuardsView, dt: number) {
    const h = v.hero, f = v.guards.find((g) => g.id === v.focus) ?? v.guards[0]; let tx = f?.x ?? h.x + Math.sin(h.yaw) * 3, tz = f?.z ?? h.z + Math.cos(h.yaw) * 3, wide = 0;
    const others = v.guards.filter((g) => g !== f && g.act !== 'beaten'); if (others.length) { tx = mix(tx, others[0].x, 0.32); tz = mix(tz, others[0].z, 0.32); wide = 1; }
    const yaw = Math.atan2(tx - h.x, tz - h.z), far = f ? Math.hypot(f.x - h.x, f.z - h.z) : 3, cut = this.fresh; this.fresh = false;
    if (cut) { this.yaw = yaw; this.far = far; this.wide = wide; this.eye.set(h.x, 0, h.z); }
    this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-dt * 5.5)); this.far = damp(this.far, far, 5, dt); this.wide = damp(this.wide, wide, 3, dt); const chase = 8 + 7 * Math.hypot(h.x - this.eye.x, h.z - this.eye.z); this.eye.x = damp(this.eye.x, h.x, chase, dt); this.eye.z = damp(this.eye.z, h.z, chase, dt);
    this.kick *= Math.exp(-dt * 11); const bow = smooth((this.far - 4.8) / 1.8), F = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), R = V(-F.z, 0, F.x);
    const back = mix(3.6, 7.4, bow) + this.wide * 1.0 - this.kick * 0.32, side = -1.35 * (1 - this.wide * 0.4) /* he stands on the right, his sword away from the guard */, up = mix(2.3, 2.7, bow) + this.wide * 0.35 + (v.hero.y || 0) * 0.3;
    this.cam.position.copy(this.eye).addScaledVector(F, -back).addScaledVector(R, side).setY(up);
    const ahead = mix(2.6, 5.5, bow); this.cam.lookAt(this.eye.x + F.x * ahead + R.x * side * 0.55, mix(1.55, 1.5, bow), this.eye.z + F.z * ahead + R.z * side * 0.55);
    const fov = mix(47, 26, bow) + this.wide * 3 - this.kick * 1.6; if (Math.abs(fov - this.cam.fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld();
    this.key.target.position.set((h.x + tx) / 2, 0, (h.z + tz) / 2); this.key.position.copy(this.key.target.position).addScaledVector(F, -5).addScaledVector(R, -5).setY(11);
  }

  // ───────────────────────── guards
  private actor(g: GuardView): Actor {
    let a = this.actors.get(g.id); if (a && a.fig.kind !== g.kind) { this.drop(g.id); a = undefined; }
    if (!a) {
      const fig = new Figure(g.kind), trail = new Trail(GOLD), stars = new THREE.Group(), white = new THREE.MeshBasicMaterial({ color: '#fff' }), beam = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.8, depthWrite: false }));
      for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), white), w = i / 4 * Math.PI * 2; s.position.set(Math.sin(w) * 0.42, 0, Math.cos(w) * 0.42); stars.add(s); }
      beam.visible = stars.visible = false; a = { fig, shown: null, from: null, key: '', signs: new Map(), trail, stars, ghost: { fill: 0, age: 9, shape: null }, beam, d: 3, total: 1, glint: new THREE.Mesh(this.fx.star, new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false })), ring: new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: GOLD })) };
      a.glint.renderOrder = 8; a.glint.visible = a.ring.visible = false; this.scene.add(fig.root, trail.mesh, stars, beam, a.glint, a.ring); this.actors.set(g.id, a);
    }
    return a;
  }
  private drop(id: number) { const a = this.actors.get(id); if (!a) return; this.scene.remove(a.fig.root, a.trail.mesh, a.stars, a.beam, a.glint, a.ring, ...[...a.signs.values()].map((s) => s.mesh)); this.actors.delete(id); a.fig.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
  private guard(g: GuardView, v: GuardsView, dt: number) {
    const a = this.actor(g), fig = a.fig, h = v.hero, d = Math.hypot(h.x - g.x, h.z - g.z); a.d = d;
    const gone = g.act === 'beaten' ? smooth((g.since - 1.1) / 0.5) : 0; fig.root.visible = gone < 1; fig.root.scale.setScalar(Math.max(0.01, 1 - gone));
    let p = guardPose(g, v.time); const key = `${g.act}${g.blow}${g.nth}`; if (key !== a.key) { a.from = a.shown; a.key = key; if (a.from) a.from = { ...a.from, turn: wrap(a.from.turn) }; }
    const soft = g.act === 'strike' ? 0 : g.act === 'hurt' || g.act === 'beaten' ? 0.05 : g.act === 'after' ? 0 : 0.14; if (a.from && g.since < soft) p = blend(a.from, p, smooth(g.since / soft)); a.shown = p;
    const by = g.hurt.by, since = g.hurt.since / 1000, hit = clamp(1 - since / 0.16);
    fig.root.position.set(g.x, 0, g.z); fig.root.rotation.y = g.yaw; if (by === 'burst' && hit > 0 && g.act !== 'beaten') { p = { ...p, squash: p.squash * (1 - 0.14 * hit), bend: p.bend - 0.35 * hit }; }
    if (fig.bolt) fig.bolt.visible = g.act === 'warn'; fig.pose(p, d); fig.plates.forEach((m, i) => { m.visible = i < g.plates; });
    fig.flash(hit > 0.35 ? 1 : hit * 1.6);
    if (fig.eye) { fig.eye.color.set(g.act === 'beaten' ? '#1a1a22' : LOOK[g.kind].eye); if (g.act === 'warn' && untilBlow(g) < 0.14) fig.eye.color.copy(WHITE); }
    const warn = g.act === 'warn', danger = warn || g.act === 'strike'; fig.glow.color.copy(danger ? GOLDEN : CALM); if (warn) { fig.glow.color.lerpColors(CALM, GOLDEN, smooth(g.since / 0.12)); if (untilBlow(g) < 0.1) fig.glow.color.copy(WHITE); }
    a.stars.visible = g.act === 'stunned'; if (a.stars.visible) { a.stars.position.copy(fig.crown).y += 0.25; a.stars.rotation.y = v.time * 5; }
    this.sign(a, g, v, dt); this.sweep(a, g);
    // a star on the point that looks at you, and the ring that runs out of the hammer
    const eye = g.act === 'warn' && (g.blow === 'thrust' || g.kind === 'bow'); a.glint.visible = eye; if (eye) { a.glint.position.copy(g.kind === 'bow' ? fig.nock : fig.tip); a.glint.quaternion.copy(this.cam.quaternion); a.glint.rotateZ(v.time * 2); a.glint.scale.setScalar((g.blow === 'heavy' ? 0.75 : g.blow === 'arrow' ? 0.36 : 0.62) * (0.35 + 0.65 * g.k)); a.glint.material.color.copy(untilBlow(g) < 0.1 ? WHITE : GOLDEN); }
    const out = g.blow === 'quake' && (g.act === 'strike' || (g.act === 'after' && g.since < 0.2)); a.ring.visible = out; if (out) { const k = (g.act === 'strike' ? Math.max(0, 1 - g.left / BLOW.quake.fly) : 1 + g.since / BLOW.quake.fly); a.ring.position.set(g.x, 0.1, g.z); a.ring.scale.set(Math.max(0.2, k * d), 2.2, Math.max(0.2, k * d)); }
  }
  private sign(a: Actor, g: GuardView, v: GuardsView, dt: number) {
    const shape = g.blow ? SIGN[g.blow] : null, coming = g.act === 'warn' || (g.act === 'strike' && g.left > 0); if (g.act === 'warn') a.total = Math.max(0.1, g.since + g.left);
    for (const [n, s] of a.signs) if ((n !== shape || !coming) && (a.ghost.shape !== n || a.ghost.age > 0.22)) s.set(0, 0, 0);
    if (coming && shape) {
      let s = a.signs.get(shape); if (!s) { s = new Sign(shape); a.signs.set(shape, s); this.scene.add(s.mesh); } const m = s.mesh, d = a.d, k = clamp(1 - g.left / a.total); m.position.set(g.x, 0.03, g.z); m.rotation.set(0, g.yaw, 0);
      if (shape === 'floor') m.scale.set(d * g.from, 1, d); if (shape === 'band') { m.scale.set(d * g.from, 0.34, d); m.position.y = g.blow === 'spin' ? 1.24 : 1.42; }
      if (shape === 'lane') { const w = g.blow === 'slam' ? 1.5 : g.blow === 'heavy' ? 1.2 : 0.8, z = g.blow === 'heavy' ? 0.8 : 0.5; m.scale.set(w, 1, d - z + 0.9); m.position.x += Math.sin(g.yaw) * z; m.position.z += Math.cos(g.yaw) * z; } if (shape === 'disc') m.scale.setScalar(d + 0.4);
      s.set(k, g.act === 'warn' ? smooth(g.since / 0.14) : 1, g.left < 0.1 ? 1 : 0); a.ghost = { fill: 1, age: 0, shape };
    } else if (a.ghost.shape && a.ghost.age < 0.22) { a.ghost.age += dt; a.signs.get(a.ghost.shape)?.set(1, g.act === 'strike' || g.act === 'after' ? clamp(1 - a.ghost.age / 0.2) : 0, 1); }
    // the arrow: a line to the chest that fills up, and a mark that closes on it
    const line = g.blow === 'arrow' && g.act === 'warn'; a.beam.visible = line; if (line) { const to = V(v.hero.x, Math.max(0.5, 1.12 + v.hero.y), v.hero.z), from = a.fig.nock, full = from.distanceTo(to); a.beam.position.copy(from); a.beam.lookAt(to); const hot = untilBlow(g) < 0.08, w = hot ? 0.13 : 0.045 + 0.05 * g.k; a.beam.scale.set(w, w, full * clamp(0.12 + g.k * 0.88)); a.beam.material.color.copy(hot ? WHITE : GOLDEN); }
  }
  /** What the weapon leaves behind in the air. */
  private sweep(a: Actor, g: GuardView) {
    const t = a.trail, B = g.blow, fig = a.fig; if (!B || SIGN[B] === null || B === 'heavy' || B === 'quake' || !(swinging(g) || (sinceBlow(g) >= 0 && sinceBlow(g) < 0.3))) { t.hide(); return; }
    const F = V(Math.sin(g.yaw), 0, Math.cos(g.yaw)), W = B === 'slam' ? V(0, -1, 0) : V(-g.from * F.z, 0, g.from * F.x), mid = V(g.x, B === 'slam' ? 1.5 : fig.tip.y, g.z), to = V().subVectors(fig.tip, mid), fade = clamp((0.3 - sinceBlow(g)) / 0.15);
    if (B === 'thrust') { t.set(V().copy(mid).setY(mid.y - 0.12), F, V(0, 1, 0), 0.09, 0.09, 0.6, Math.hypot(to.x, to.z) + 0.3, fade); return; }
    const from = -Math.PI / 2, head = B === 'spin' ? from - (a.shown?.turn ?? 0) * g.from : Math.atan2(to.dot(W), to.dot(F)), r = Math.hypot(to.dot(F), to.dot(W)); t.set(mid, F, W, head, clamp(head - from, 0, B === 'spin' ? 4 : 2.6), r * 0.45, r + 0.12, fade);
  }

  // ───────────────────────── hero
  private heroic(v: GuardsView, dt: number) {
    const h = v.hero, fig = this.hero;
    let p = heroPose(h, v.time, v.sword); const key = `${h.act}${h.shield}`; if (key !== this.heroKey) { this.heroFrom = this.heroShown; this.heroKey = key; if (this.heroFrom) this.heroFrom.turn = wrap(this.heroFrom.turn); }
    const soft = h.act === 'slash' || h.act === 'special' ? 0.03 : 0.09; if (this.heroFrom && h.since < soft) p = blend(this.heroFrom, p, smooth(h.since / soft)); this.heroShown = p;
    fig.root.position.set(h.x, h.y, h.z); fig.root.rotation.y = h.yaw; if (fig.shield) { fig.shield.visible = h.shield && h.act !== 'slash'; } fig.pose(p, 3);
    const blink = h.safe && Math.sin(v.now / 38) > 0.2; fig.flash(blink ? 0.7 : 0); fig.glow.color.set(LIGHT); const hot = h.act === 'raise' || h.act === 'special' || v.charge >= 3; if (hot) fig.glow.color.lerp(WHITE, 0.45 + 0.45 * Math.sin(v.now / 60));
    const big = h.act === 'raise' ? 1 + 0.9 * out3(h.since / 0.3) : h.act === 'special' ? 1.9 : 1; fig.weapon.scale.set(h.act === 'raise' || h.act === 'special' ? 1.5 : 1, big, 1.3);
    this.glowLight.position.copy(fig.tip); this.glowLight.intensity = hot ? 5 : 1; this.cape.update(fig.torso, 0.42, v.time, dt);
    // the cut: exact arc in its own plane
    const s = h.since; if ((h.act === 'slash' || h.act === 'special') && s < 0.42) {
      const sp = h.act === 'special', w = sp ? { way: [0, -1, 0] as const, mid: [0, 1.1, 0.2] as const } : swing(h.riposte, h.degrees), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h.yaw), out = (x: readonly number[]) => V(x[0], x[1], x[2]).applyQuaternion(q);
      const mid = out([w.mid[0], w.mid[1] + p.lift, w.mid[2] + p.ahead]).add(fig.root.position), T = cutTime(h), end = sp ? 0.24 : T.end, a = sp ? clamp((s - 0.09) / 0.15) * 3 - 1.7 : cutAngle(s, T.mid), long = sp ? 2.6 : h.riposte === 'flank' ? 2.4 : h.riposte === 'smash' ? 2.3 : 2.05;
      this.cut.set(mid, out([0, 0, 1]), out(w.way), a, Math.min(a + 1.9, 3), 0.55, long, clamp(1 - (s - end) / 0.16) * 1.2);
    } else this.cut.hide();
  }

  // ───────────────────────── arrows and the mark
  private arrows(v: GuardsView, dt: number) {
    for (const [id, o] of this.shots) if (!v.shots.some((s) => s.id === id)) { this.scene.remove(o); this.shots.delete(id); }
    for (const s of v.shots) {
      let o = this.shots.get(s.id); if (!o) { o = this.arrow(s); this.shots.set(s.id, o); this.scene.add(o); } o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.yaw, 0); o.children[0].rotation.z += dt * 18; const m = (o.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial; m.color.set(s.mine ? LIGHT : GOLD); ((o.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(s.mine ? LIGHT : GOLD);
      if (Math.random() < dt * 60) this.fx.burst(o.position, 1, s.mine ? LIGHT : GOLD, null, 0.7, s.heavy ? 0.08 : 0.045, 0.3, 0);
    }
  }
  private arrow(s: Shot) {
    const g = new THREE.Group(), k = s.heavy ? 2.3 : 1, m = new THREE.MeshBasicMaterial({ color: GOLD }), head = new THREE.Mesh(new THREE.ConeGeometry(0.13 * k, 0.5 * k, 4).rotateX(Math.PI / 2), m), tail = new THREE.Mesh(new THREE.ConeGeometry(0.08 * k, 1.7, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.95), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.6, depthWrite: false })); g.add(head, tail); return g;
  }
  private chance(v: GuardsView) {
    const c = v.state === 'play' ? v.chance : null, a = this.actors.get(v.focus); this.mark.visible = !!c && !!a; if (!c || !a) return;
    const at = c.what === 'smash' ? a.fig.crown : c.what === 'legs' ? a.fig.knees : a.fig.chest; this.mark.position.copy(at); this.mark.quaternion.copy(this.cam.quaternion); const far = this.cam.position.distanceTo(at) / 7 * (this.cam.fov / 45);
    this.mark.scale.setScalar(far * 1.0); this.markRing.scale.setScalar(0.25 + 0.75 * clamp(c.k)); this.markDot.scale.setScalar(1 + 0.4 * Math.sin(v.now / 45));
  }

  // ───────────────────────── what happens
  private react(e: GuardsEvent, v: GuardsView) {
    const h = v.hero, hp = V(h.x, 0, h.z), fx = this.fx, of = (id: number) => { const g = v.guards.find((x) => x.id === id), a = this.actors.get(id); return g && a ? { g, a } : null; };
    switch (e.type) {
      case 'strike': { const o = of(e.id); if (!o) break; const { g, a } = o, F = V(Math.sin(g.yaw), 0, Math.cos(g.yaw));
        if (e.blow === 'slam') { const p = V(g.x, 0.1, g.z).addScaledVector(F, a.d - 0.35); fx.floorRing(p.x, p.z, '#FFFFFF', 0.4, 2.2, 0.35, 0.8); fx.burst(p, 26, ['#C9D0EE', '#8C97CC', GOLD], V(0, 0.8, 0), 6, 0.09, 0.6); this.kick = 0.5; }
        if (e.blow === 'quake') { fx.floorRing(g.x, g.z, '#FFFFFF', 0.3, a.d + 2.6, 0.45, 0.8); fx.burst(V(g.x, 0.1, g.z).addScaledVector(F, 0.8), 30, ['#C9D0EE', '#8C97CC'], V(0, 0.8, 0), 7, 0.09, 0.6); this.kick = 0.5; }
        if (e.blow === 'arrow' || e.blow === 'heavy') { fx.hitStar(a.fig.nock, GOLD, e.blow === 'heavy' ? 0.9 : 0.45); } break; }
      case 'evade': { const p = V(h.x, 1.05 + h.y, h.z); fx.ringAt(p, LIGHT, 0.4, e.perfect ? 1.25 : 0.9, 0.26, 0.7); if (e.perfect) fx.burst(p, 12, [LIGHT, '#FFFFFF'], null, 5, 0.04, 0.35, 2); if (e.answer === 'shield') { fx.hitStar(this.hero.shield!.getWorldPosition(V()), '#FFFFFF', 0.7); fx.burst(p, 16, [GOLD, '#FFFFFF'], null, 6, 0.045, 0.35); this.kick = 0.4; } break; }
      case 'land': fx.floorRing(h.x, h.z, '#C9D0EE', 0.3, 0.9, 0.22, 0.5); break;
      case 'dash': fx.burst(hp.setY(0.12), 7, '#C9D0EE', null, 2.4, 0.06, 0.3, 1); break;
      case 'hit': { const o = of(e.id); if (!o) break; const { a } = o, big = e.by === 'special' ? 2 : 1, F = V(Math.sin(h.yaw), 0.15, Math.cos(h.yaw)), R = V(-F.z, 0, F.x);
        const p = (e.by === 'smash' ? a.fig.crown : e.by === 'legs' ? a.fig.knees : a.fig.chest).clone(), deg = e.by === 'smash' || e.by === 'special' ? -90 : e.by === 'legs' ? 0 : h.degrees; p.addScaledVector(F, -0.35);
        const colors = e.by === 'friend' ? [GOLD, '#FFFFFF'] : [LIGHT, '#FFFFFF', LOOK[a.fig.kind as Kind].armour], out = e.by === 'smash' ? V(0, 0.4, 0) : e.by === 'legs' ? V(0, 0.7, 0).addScaledVector(F, 0.3) : e.by === 'flank' ? R.multiplyScalar(Math.cos(h.degrees * Math.PI / 180) < 0 ? -0.8 : 0.8) : F.clone().multiplyScalar(0.9);
        fx.hitStar(p, e.by === 'friend' ? GOLD : LIGHT, (0.75 + e.power * 0.5) * big); fx.slit(p, deg, 1.7 * big, '#FFFFFF'); fx.burst(p, Math.round((22 + 22 * e.power) * big), colors, out, 8 * (big > 1 ? 1.4 : 1), 0.055, 0.5);
        if (e.by === 'smash') { fx.floorRing(o.g.x, o.g.z, LIGHT, 0.5, 2.6, 0.35); fx.burst(V(o.g.x, 0.1, o.g.z), 14, '#C9D0EE', V(0, 0.3, 0), 5, 0.08, 0.45); } if (e.by === 'legs') fx.floorRing(o.g.x, o.g.z, '#FFFFFF', 0.3, 1.7, 0.25, 0.6);
        if (e.by === 'return') { fx.ringAt(p, LIGHT, 0.3, 1.9, 0.32); fx.ringAt(p, '#FFFFFF', 0.2, 1.2, 0.25); } if (big > 1) { fx.floorRing(o.g.x, o.g.z, LIGHT, 0.6, 6, 0.6); fx.floorRing(o.g.x, o.g.z, '#FFFFFF', 0.4, 4, 0.45); }
        this.kick = big > 1 ? 1.6 : 0.55 + 0.5 * e.power; break; }
      case 'plate': { const o = of(e.id); if (o) { const m = o.a.fig.plates[e.left]; if (m) { m.updateWorldMatrix(true, false); fx.scrap(m, V(Math.sin(h.yaw), 0, Math.cos(h.yaw))); } } break; }
      case 'clang': { const o = of(e.id); if (o) { const p = o.a.fig.chest.clone().lerp(V(h.x, 1.2, h.z), 0.25); fx.hitStar(p, '#E9EDF8', 0.4); fx.burst(p, 10, '#E9EDF8', V(Math.sin(h.yaw), 0, Math.cos(h.yaw)).multiplyScalar(-0.5), 5, 0.035, 0.3); } break; }
      case 'special': this.bladeAge = -0.08; this.bladeAt.f.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); this.bladeAt.p.set(h.x, 0.9, h.z); this.kick = 0.8; break;
      case 'ready': fx.ringAt(V(h.x, 1, h.z), LIGHT, 0.3, 2, 0.45); fx.burst(V(h.x, 1, h.z), 18, LIGHT, V(0, 0.8, 0), 4, 0.05, 0.6, 1); break;
      case 'hurt': this.hurt = 1; this.kick = -0.7; fx.hitStar(V(h.x, 1, h.z), '#FF5A6E', 0.8); fx.burst(V(h.x, 1, h.z), 16, ['#FF5A6E', '#FFFFFF'], null, 5, 0.05, 0.4); break;
      case 'beaten': { const o = of(e.id); if (o) { const p = o.a.fig.chest; fx.burst(p, 46, [LIGHT, '#FFFFFF', LOOK[o.g.kind].armour], V(0, 0.6, 0), 8, 0.08, 0.9); fx.ringAt(p, '#FFFFFF', 0.4, 3.2, 0.5); this.kick = 1.2; } break; }
      case 'won': for (let i = 0; i < 4; i++) fx.burst(V(h.x + (i - 1.5) * 1.1, 0.3, h.z), 26, [LIGHT, '#FFFFFF', '#FF8AE2', '#B8FF5A'], V(0, 1.6, 0), 6, 0.06, 1.6, 5); break;
    }
  }

  // ───────────────────────── words
  /** One word at a time over the fight; a more important one takes the place. */
  private tell(text: string, rank: number, seconds: number, cls = '') { if (this.said.left > 0 && rank < this.said.rank) return; this.said = { rank, left: seconds, age: 0 }; this.shout.textContent = text; this.shout.className = `g-shout g-word ${cls}`; }
  private words(v: GuardsView, events: readonly GuardsEvent[], dt: number) {
    const h = v.hero;
    for (const e of events) {
      if (e.type === 'round') this.tell(ROUNDS[e.index], 4, 1.6); if (e.type === 'say') this.tell(e.text.ro, 3, e.ms / 1000, 'say'); if (e.type === 'evade' && e.perfect) this.tell('Perfect!', 2, 0.7, 'light');
      if (e.type === 'hit' && e.chain > 1 && e.by !== 'burst') this.tell(`x${e.chain}`, 2, 0.9, 'light'); if (e.type === 'retry') this.tell(ROUNDS[v.round], 4, 1.4);
    }
    const s = this.said; s.age += dt; s.left -= dt; this.shout.style.opacity = s.left > 0 ? String(clamp(s.left / 0.15)) : '0'; this.shout.style.setProperty('--z', String(1 + 0.45 * Math.exp(-s.age * 16)));
    if (this.hearts.childElementCount !== h.maxHearts) { this.hearts.replaceChildren(); for (let i = 0; i < h.maxHearts; i++) el('', this.hearts, 'i').innerHTML = HEART; } [...this.hearts.children].forEach((c, i) => c.classList.toggle('gone', i >= h.hearts));
    for (const [id, b] of this.bars) if (!v.guards.some((g) => g.id === id)) { b.remove(); this.bars.delete(id); } this.energy.classList.toggle('two', v.guards.length > 1);
    for (const g of v.guards) { let b = this.bars.get(g.id); if (!b) { b = el('g-bar', this.energy); el('', b, 'i'); el('', b, 'i'); b.style.setProperty('--c', LOOK[g.kind].eye); this.bars.set(g.id, b); } const k = `scaleX(${clamp(g.hp).toFixed(3)})`; for (const i of b.children) (i as HTMLElement).style.transform = k; b.classList.toggle('focus', g.id === v.focus); b.classList.toggle('dead', g.act === 'beaten'); }
    // the hint and its picture
    const now = v.state === 'play' ? v.hint : null; if (now !== this.hinted) { this.hinted = now; if (now) { this.hint.children[0].innerHTML = ICONS[now]; this.hint.children[1].textContent = HINTS[now]; this.hint.classList.toggle('mine', now === 'strike' || now === 'special'); this.hint.classList.toggle('long', HINTS[now].length > 6); } this.hint.classList.toggle('on', !!now); }
    // three lights beside the hero
    const w = this.canvas.clientWidth || innerWidth, H = this.canvas.clientHeight || innerHeight, at = V(this.eye.x, 0.55, this.eye.z).project(this.cam), full = v.charge >= 3; this.charge.style.transform = `translate(${((at.x * 0.5 + 0.5) * w + H * 0.23).toFixed(1)}px, ${((0.5 - at.y * 0.5) * H).toFixed(1)}px) translate(-50%, -100%)`;
    [...this.charge.querySelectorAll('i')].forEach((c, i) => c.classList.toggle('on', i < v.charge)); this.charge.classList.toggle('full', full); this.special.hidden = !(full && !now && s.left <= 0); this.charge.style.opacity = v.state === 'won' || v.state === 'lost' ? '0' : '1';
    this.hurt *= Math.exp(-dt * 4); this.red.style.opacity = this.hurt.toFixed(2);
  }
}
