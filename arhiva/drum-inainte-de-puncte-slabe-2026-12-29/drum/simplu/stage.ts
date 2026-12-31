/** The picture of the road to the guards: town and light (world.ts), hero, recruits, camera, words. What comes along the road is drawn by things.ts. Rules: none here, everything comes from RoadView. */
import * as THREE from 'three';
import '../drum.css';
import { Effects, Trail } from '../../garzi/effects.ts';
import { blend, Cape, clamp, cutAngle, cutTime, Figure, LIGHT, LOOK, mix, out3, smooth, swing, type Pose } from '../../garzi/figures.ts';
import { fakeEvents, fakeRoad } from './fake.ts';
import { Hud, L, PARTS } from './hud.ts';
import { Recruits } from './recruits.ts';
import { roadPose } from './run.ts';
import { RoadSounds } from './sounds.ts';
import { Things } from './things.ts';
import type { RoadEvent, RoadPicture, RoadView, Text } from './types.ts';
import { World } from './world.ts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WHITE = new THREE.Color('#fff');
const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt)), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const h0 = (v: RoadView) => v.hero.z;
/** Light on its way from what was cut to a lamp. */
interface Mote { from: THREE.Vector3; to: THREE.Vector3; age: number; life: number; bow: number; lamp: number }
const MOTES = 40, TAIL = 5;

export class RoadStage implements RoadPicture {
  private readonly gl: THREE.WebGLRenderer; private readonly scene = new THREE.Scene(); private readonly cam = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 260);
  private readonly fx = new Effects(); private readonly sounds = new RoadSounds(); private readonly world: World; private readonly things = new Things(); private readonly recruits: Recruits; private readonly hud: Hud;
  private readonly hero = new Figure('hero'); private readonly cape = new Cape(8, 0.14); private from: Pose | null = null; private shown: Pose | null = null; private key = ''; private phase = 0; private running = 0; private readonly blob: THREE.Mesh;
  private readonly cut = new Trail(LIGHT); private readonly wave = new Trail(LIGHT); private waveAge = 9; private readonly waveAt = { p: V(), f: V() }; private readonly shine = new THREE.PointLight(LIGHT, 1, 9);
  private readonly mark = new THREE.Group(); private readonly markRing: THREE.Mesh; private motes: Mote[] = []; private readonly sparks: THREE.InstancedMesh; private readonly last = V(0, 1.4, 0); private thiefLeft = 1;
  // the camera remembers where it was
  private ex = 0; private ez = 0; private yaw = 0; private far = 3; private arena = 0; private kick = 0; private shake = 0; private fov = 56; private lift = 0; private round = 0; private fresh = true;

  constructor(private readonly canvas: HTMLCanvasElement, root: HTMLElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); const s = this.scene;
    const blobs = new THREE.MeshBasicMaterial({ color: '#10143A', transparent: true, opacity: 0.45, depthWrite: false }); this.world = new World(s); this.recruits = new Recruits(this.fx, blobs); this.blob = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), blobs);
    this.sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: '#CFFBFF', fog: false }), MOTES * TAIL); this.sparks.frustumCulled = false; this.sparks.count = 0;
    s.add(this.hero.root, this.cape.mesh, this.cut.mesh, this.wave.mesh, this.fx.root, this.shine, this.mark, this.blob, this.recruits.root, this.things.root, this.sparks);
    const mat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false });
    this.mark.add(new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72), mat('#1B2145', 0.45)), this.markRing = new THREE.Mesh(new THREE.RingGeometry(0.89, 1.01, 72, 1, Math.PI / 2), mat(LIGHT, 1))); this.mark.children.forEach((o) => { o.renderOrder = 20; }); this.mark.visible = false;
    this.hud = new Hud(root); this.resize(); this.warm();
  }
  /** Everything is drawn once before the game begins, so that nothing has to be made ready in the middle of it. */
  private warm() {
    for (let t = 0; t < 20; t += 0.5) { const v = fakeRoad(t); this.world.update(v, 0.02, this.cam); this.view(v, 0.02); this.things.update(v, t ? fakeEvents(fakeRoad(t - 0.5), v) : [], 0.02, this.cam); this.gl.render(this.scene, this.cam); }
    const v = fakeRoad(0, { fight: true }), g = v.recruits[0]; (v as { recruits: unknown }).recruits = [g, { ...g, id: 2, kind: 'bow', blow: 'arrow', x: 1.5 }, { ...g, id: 3, kind: 'hammer', blow: 'slam', armour: true, x: -1.5 }]; v.hero.act = 'raise'; v.hero.shield = true; this.mark.visible = true;
    this.heroic(v, 0.02, 0.02); this.view(v, 0.02); this.recruits.update(v, 0.02, this.cam); this.world.open = 1; this.world.update({ ...v, end: v.hero.z + 12 }, 0.02, this.cam); this.world.update({ ...v, end: v.hero.z + 12 }, 0.02, this.cam); this.world.update({ ...v, end: v.hero.z + 12 }, 0.02, this.cam); this.fx.hitStar(V(0, 1, v.hero.z + 2), LIGHT, 1); this.fx.floorRing(0, v.hero.z, LIGHT, 1, 2, 1); this.fx.slit(V(0, 1, v.hero.z + 2), 0, 1); this.fx.update(0.01, this.cam); this.cut.set(V(0, 1, v.hero.z), V(0, 0, 1), V(0, 1, 0), 1, 1, 0.5, 2, 1); this.gl.render(this.scene, this.cam); this.reset();
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio, 2)); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  unlock() { this.sounds.unlock(); }
  /** Off = the menu: the town as it was, every light on. */
  words(on: boolean) { this.hud.show(on); this.world.bright = !on; }
  get cost() { return { calls: this.gl.info.render.calls, triangles: this.gl.info.render.triangles }; }
  reset() { this.world.reset(); this.again(); }
  private again() { this.fx.clear(); this.sounds.quiet(); this.things.reset(); this.recruits.reset(); this.cape.reset(); this.hud.reset(); this.motes = []; this.from = this.shown = null; this.key = ''; this.fresh = true; this.kick = this.shake = this.lift = this.round = 0; this.waveAge = 9; this.cut.hide(); this.wave.hide(); this.mark.visible = false; }

  render(v: RoadView, events: readonly RoadEvent[], dt: number) {
    dt = Math.min(dt, 0.1); const step = v.state === 'paused' ? 0 : dt, fast = step * Math.max(0.35, Math.min(1, v.pace)), bent = step * Math.min(1, v.pace);
    if (events.some((e) => e.type === 'retry')) this.again();
    if (v.at === 'gate') this.world.open = Math.min(1, this.world.open + step * 0.62);
    this.heroic(v, fast, bent); this.view(v, dt); this.world.update(v, fast, this.cam); for (const p of this.world.taken) this.steal(p, h0(v)); this.recruits.update(v, fast, this.cam);
    this.things.update(v, events, fast, this.cam);
    for (const e of events) this.react(e, v);
    this.fly(fast); this.chance(v); this.fx.update(fast, this.cam);
    if (this.waveAge < 0.5) { this.waveAge += fast; const k = this.waveAge / 0.42, p = this.waveAt, side = V(p.f.x * 0.45 - p.f.z * 0.9, 0, p.f.z * 0.45 + p.f.x * 0.9).normalize(); this.wave.set(V().copy(p.p).addScaledVector(p.f, k * 9 - 0.6).addScaledVector(side, -2 - k), side, V(0, 1, 0), 1.35, 2.7, 1.2, 3.6 + k * 2, clamp(1.8 - k * 1.8) * 1.3, 1); } else this.wave.hide();
    this.hud.render(v, step, this.speaker(v)); this.sounds.render(v, events, step);
    this.gl.render(this.scene, this.cam);
  }

  // ───────────────────────── camera
  private view(v: RoadView, dt: number) {
    const h = v.hero, f = v.recruits.find((g) => g.id === v.focus && g.act !== 'beaten') ?? null, cut = this.fresh, fight = v.at === 'fight' ? 1 : v.at === 'cheer' ? 0.55 : 0; this.fresh = false;
    const yaw = f ? Math.atan2(f.x - h.x, f.z - h.z) : 0, far = f ? Math.hypot(f.x - h.x, f.z - h.z) : 3.5; if (cut) { this.ex = h.x; this.ez = h.z; this.arena = fight; this.yaw = yaw; this.far = far; }
    this.ex = damp(this.ex, h.x, 6.5, dt); this.ez = Math.abs(h.z - this.ez) > 6 ? h.z : damp(this.ez, h.z, h.speed > 1 ? 60 : 12, dt); this.arena += clamp(fight - this.arena, -dt * 1.5, dt * 1.7); this.yaw += wrap(yaw * 0.6 - this.yaw) * (1 - Math.exp(-dt * 5)); this.far = damp(this.far, clamp(far, 2.6, 6), 3.5, dt); this.lift = damp(this.lift, h.y, 9, dt);
    this.kick *= Math.exp(-dt * 11); this.shake *= Math.exp(-dt * 9); const a = smooth(this.arena), up = this.lift * 0.3, sway = Math.sin(this.phase) * 0.03 * this.running;
    // on the road: he stands right of the middle, the way goes to the middle of the picture
    const eye = V(this.ex * 0.66 + 0.95 + sway, 2.75 + up + Math.abs(Math.sin(this.phase)) * 0.045 * this.running, this.ez - 4.5 + this.kick * 0.4), at = V(this.ex * 0.6 + 0.62, 1.2 + up * 0.6, this.ez + 8);
    // against a recruit: over his shoulder, as with the guards
    const F = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), R = V(-F.z, 0, F.x), long = smooth((this.far - 3.4) / 2), me = V(this.ex, 0, this.ez), eye2 = me.clone().addScaledVector(F, -mix(4, 4.4, long) + this.kick * 0.32).addScaledVector(R, -1.85).setY(2.55 + up), at2 = me.clone().addScaledVector(F, mix(2.6, 4, long)).addScaledVector(R, -1.0).setY(1.2);
    eye.lerp(eye2, a); at.lerp(at2, a); let fov = mix(56 + 5 * this.running * clamp(h.speed / 8), 47, a) - this.kick * 1.8;
    if (v.at === 'gate') { const k = smooth(this.world.open); eye.y += 0.35 * k; eye.z -= 2.2 * k; at.y += 1.1 * k; }
    // the end: he stands in the light of the gate, and the camera goes round him to show the whole way
    if (v.state === 'won' && v.part === 2) { this.round = Math.min(1, this.round + dt / 2); const k = smooth(this.round), w = k * Math.PI * 0.93, r = mix(4.6, 5.2, k), on = Math.min(1, k * 4); eye.lerp(V(this.ex - Math.sin(w) * r, mix(3.4, 3.1, k), this.ez - Math.cos(w) * r), on); at.lerp(V(this.ex, mix(2.9, 2, k), this.ez + 6 * Math.cos(w)), on); fov = mix(fov, 62, k); }
    if (this.shake > 0.01) { eye.x += (Math.random() - 0.5) * this.shake * 0.25; eye.y += (Math.random() - 0.5) * this.shake * 0.25; }
    this.cam.position.copy(eye); this.cam.lookAt(at); this.fov = fov; if (Math.abs(fov - this.cam.fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); } this.cam.updateMatrixWorld();
  }

  // ───────────────────────── hero
  private heroic(v: RoadView, dt: number, bent: number) {
    const h = v.hero, fig = this.hero; this.running = damp(this.running, h.speed > 1.2 ? 1 : 0, 9, dt); this.phase += h.speed * bent * 2 * Math.PI / 3.1;
    let p = roadPose(h, this.phase, v.state === 'won' ? 0 : this.running, v.time, v.sword); const key = `${h.act}${h.shield}`; if (key !== this.key) { this.from = this.shown; this.key = key; if (this.from) this.from.turn = wrap(this.from.turn); }
    const soft = h.act === 'slash' || h.act === 'special' ? 0.03 : 0.09; if (this.from && h.since < soft) p = blend(this.from, p, smooth(h.since / soft)); this.shown = p;
    // the light he has gathered makes the sword longer and brighter; for the special it is huge
    const full = v.light >= 0.995, raise = h.act === 'raise', special = h.act === 'special'; fig.glow.color.set(LIGHT); if (full || raise || special) fig.glow.color.lerp(WHITE, 0.45 + 0.45 * Math.sin(v.now / 60));
    const big = raise ? 1.2 + 2.6 * out3(h.since / 0.45) : special ? mix(3.8, 1.3, smooth((h.since - 0.3) / 0.16)) : 1 + 0.28 * v.light, thick = raise ? 1.3 + 1.6 * out3(h.since / 0.45) : special ? mix(2.4, 1.5, smooth((h.since - 0.3) / 0.16)) : 1.25 + 0.5 * v.light; fig.weapon.scale.set(thick, big, thick);
    fig.root.position.set(h.x, h.y, h.z); fig.root.rotation.y = h.yaw; if (fig.shield) fig.shield.visible = h.shield && h.act !== 'slash'; fig.pose(p, 3); fig.flash(h.safe && !raise && !special && Math.sin(v.now / 38) > 0.2 ? 0.7 : 0);
    this.blob.position.set(h.x, 0.1, h.z); this.blob.scale.setScalar(0.46 * (1 - clamp(h.y * 0.35, 0, 0.6)));
    this.shine.position.copy(raise || special ? fig.crown : fig.tip); this.shine.intensity = raise || special ? 40 : 3 + 5 * v.light; this.cape.update(fig.torso, 0.42, v.time, bent);
    if (raise && Math.random() < dt * 40) { const a = Math.random() * 6.3; this.fx.burst(V(h.x + Math.sin(a) * 1.4, 0.2, h.z + Math.cos(a) * 1.4), 1, LIGHT, V(-Math.sin(a), 1.6, -Math.cos(a)), 3, 0.05, 0.6, 0); }
    if (h.act === 'duck' && h.speed > 2 && Math.random() < dt * 50) this.fx.burst(V(h.x + (Math.random() - 0.5) * 0.6, 0.08, h.z - 0.3), 1, ['#FFFFFF', LIGHT], V(0, 0.5, -1), 3.4, 0.04, 0.3, 6);
    // the cut: exact arc in its own plane
    const s = h.since; if ((h.act === 'slash' || special) && s < 0.42) {
      const w = special ? { way: [0, -1, 0] as const, mid: [0, 1.1, 0.2] as const } : swing(h.riposte, h.degrees), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h.yaw), out = (x: readonly number[]) => V(x[0], x[1], x[2]).applyQuaternion(q);
      const mid = out([w.mid[0], w.mid[1] + p.lift, w.mid[2] + p.ahead]).add(fig.root.position), T = cutTime(h), end = special ? 0.24 : T.end, a = special ? clamp((s - 0.09) / 0.15) * 3 - 1.7 : cutAngle(s, T.mid), long = special ? 4.6 : v.at === 'run' ? 2.7 : 2.2; this.cut.set(mid, out([0, 0, 1]), out(w.way), a, Math.min(a + 1.9, 3), 0.55, long, clamp(1 - (s - end) / 0.16) * 1.3);
    } else this.cut.hide();
  }

  // ───────────────────────── light on its way
  private send(from: THREE.Vector3, lamp: number) { const to = this.world.bulb(lamp); if (!to || this.motes.length >= MOTES) return; const d = from.distanceTo(to); this.motes.push({ from: from.clone(), to, age: 0, life: clamp(d / 60, 0.16, 0.45), bow: 0.8 + d * 0.05, lamp }); }
  /** The light of a lamp is carried off, far ahead. */
  private steal(from: THREE.Vector3, z: number) { if (this.motes.length < MOTES) this.motes.push({ from, to: V(0, 7, z + 95), age: 0, life: 1.1, bow: 2, lamp: -1 }); }
  private fly(dt: number) {
    const m = new THREE.Matrix4(), p = V(); let n = 0;
    this.motes = this.motes.filter((o) => { o.age += dt; for (let i = 0; i < TAIL; i++) { const k = clamp((o.age - i * 0.022) / o.life); if (o.age - i * 0.022 < 0) continue; p.lerpVectors(o.from, o.to, k * k * (3 - 2 * k)); p.y += Math.sin(k * Math.PI) * o.bow; const s = 0.13 * (1 - i / TAIL); m.makeScale(s, s, s).setPosition(p); this.sparks.setMatrixAt(n++, m); } if (o.age < o.life) return true; if (o.lamp < 0) return false; this.world.flare(o.lamp); this.fx.ringAt(o.to, LIGHT, 0.2, 0.9, 0.25, 0.7); return false; });
    this.sparks.count = n; this.sparks.instanceMatrix.needsUpdate = true;
  }

  // ───────────────────────── the mark on an open recruit, and on the tired thief
  private chance(v: RoadView) {
    const c = v.state === 'play' ? v.chance : null, a = this.recruits.actors.get(v.focus), thief = v.state === 'play' ? v.things.find((t) => t.kind === 'thief' && t.state === 'near') : undefined; let at: THREE.Vector3 | null = null, k = 0, wide = 1.02;
    if (c && a && !a.gone) { at = a.fig.chest.clone().lerp(a.fig.knees, 0.3); k = c.k; wide = 1.02; } else if (thief) { this.thiefLeft = Math.max(this.thiefLeft, thief.left, 0.1); at = V(thief.x, thief.y, thief.z); k = thief.left / this.thiefLeft; } if (!thief) this.thiefLeft = 0.1;
    this.mark.visible = !!at; if (!at) return; this.mark.position.copy(at); this.mark.quaternion.copy(this.cam.quaternion); this.mark.scale.setScalar(wide * (1 + 0.035 * Math.sin(v.now / 70))); this.markRing.geometry.setDrawRange(0, Math.ceil(72 * clamp(k)) * 6);
  }
  /** Who is talking: the thief if he is there, else the recruit, else nobody. */
  private speaker(v: RoadView) { if (!this.hud.talking) return null; const thief = v.things.find((t) => t.kind === 'thief'), a = this.recruits.actors.get(v.focus), at = thief ? V(thief.x, thief.y + 0.9, thief.z) : a ? a.fig.crown.clone().setY(a.fig.crown.y + 0.3) : null; if (!at) return null; at.project(this.cam); return { x: (at.x * 0.5 + 0.5) * innerWidth, y: (0.5 - at.y * 0.5) * innerHeight }; }

  // ───────────────────────── what happens
  private react(e: RoadEvent, v: RoadView) {
    const h = v.hero, fx = this.fx, F = V(Math.sin(h.yaw), 0, Math.cos(h.yaw)), of = (id: number) => { const g = v.recruits.find((x) => x.id === id), a = this.recruits.actors.get(id); return g && a ? { g, a } : null; }, tell = (t: Text, rank: number, s: number, cls = '') => this.hud.tell(t, rank, s, cls);
    switch (e.type) {
      case 'part': if (v.at === 'run') tell(PARTS[e.index], 4, 1.2); if (e.index === 0 && v.at === 'run' && v.stats.seconds < 1) this.world.dusk(); break;
      case 'dash': fx.burst(V(h.x, 0.12, h.z), 8, '#C9D0EE', V(0, 0.2, -0.8), 2.6, 0.06, 0.3, 1); break;
      case 'jump': fx.burst(V(h.x, 0.12, h.z), 8, '#C9D0EE', V(0, 0.2, -0.6), 2.6, 0.06, 0.3, 1); break;
      case 'land': fx.floorRing(h.x, h.z, '#C9D0EE', 0.3, 1.1, 0.24, 0.6); this.shake = 0.35; break;
      case 'evade': { const p = V(h.x, 1.05 + h.y, h.z); fx.ringAt(p, LIGHT, 0.4, e.perfect ? 1.4 : 0.9, 0.26, 0.7); if (e.perfect) { fx.burst(p, 14, [LIGHT, '#FFFFFF'], null, 5, 0.045, 0.4, 2); tell(L('Perfect!', 'Perfect!'), 2, 0.7, 'light'); } if (e.ask === 'shield') { const at = this.hero.shield!.getWorldPosition(V()); fx.hitStar(at, '#FFFFFF', 0.8); fx.ringAt(at, LIGHT, 0.4, 1.6, 0.3); this.kick = 0.5; } break; }
      case 'stumble': this.kick = -0.6; this.shake = 0.8; fx.burst(V(h.x, 0.9, h.z), 14, ['#FFFFFF', '#C9D0EE'], V(0, 0.8, 0), 4.5, 0.055, 0.5); break;
      case 'missed': this.kick = -0.25; break;
      case 'cut': { const t = v.things.find((x) => x.id === e.id); if (t) this.last.set(t.x, t.y, t.z); this.hud.gain(); const big = e.kind !== 'globe'; this.kick = Math.max(this.kick, big ? 1.3 : 0.45 + 0.12 * e.nth); this.shake = Math.max(this.shake, big ? 0.7 : 0.2); this.hud.flash(big ? 0.34 : e.nth === e.of ? 0.24 : 0.1); break; }
      case 'lamp': this.send(Math.abs(this.last.z - h.z) < 14 ? this.last : V(h.x, 1.4, h.z + 2), e.index); break;
      case 'enter': { const o = of(e.id); if (o) fx.floorRing(o.g.x, o.g.z, '#FFFFFF', 0.3, 1.2, 0.3, 0.6); break; }
      case 'swing': { const o = of(e.id); if (o && o.g.blow === 'slam') { const p = V(o.g.x, 0.15, o.g.z).lerp(V(h.x, 0.15, h.z), 0.72); fx.floorRing(p.x, p.z, '#FFFFFF', 0.4, 2.4, 0.35, 0.8); fx.burst(p, 26, ['#C9D0EE', '#8C97CC'], V(0, 0.8, 0), 6, 0.09, 0.6); this.kick = 0.5; this.shake = 0.8; } break; }
      case 'hit': { this.world.cheer(); const o = of(e.id); if (!o) break; const p = o.a.fig.chest.clone().addScaledVector(F, -0.35), big = e.special ? 2 : 1, side = V(-F.z, 0, F.x).multiplyScalar(Math.cos(h.degrees * Math.PI / 180)); fx.hitStar(p, LIGHT, big > 1 ? 1.5 : 0.55 + 0.15 * e.nth); fx.slit(p, e.special ? -90 : h.degrees, 1.9 * big, '#FFFFFF'); fx.burst(p, 34 * big, [LIGHT, '#FFFFFF', LOOK[o.g.kind].armour], side.add(V(0, 0.4, 0)).addScaledVector(F, 0.5), 8 * (big > 1 ? 1.4 : 1), 0.06, 0.5);
        this.kick = big > 1 ? 2 : 0.8 + 0.2 * e.nth; this.shake = big > 1 ? 1.6 : 0.4; if (big > 1) { this.hud.flash(0.75); this.recruits.crack(e.id, F); fx.floorRing(o.g.x, o.g.z, LIGHT, 0.6, 8, 0.6); fx.floorRing(o.g.x, o.g.z, '#FFFFFF', 0.4, 5, 0.45); } break; }
      case 'clang': { const o = of(e.id); if (o) { o.a.clang = 0; const p = o.a.fig.chest.clone().lerp(V(h.x, 1.2, h.z), 0.3); fx.hitStar(p, '#E9EDF8', 0.5); fx.burst(p, 14, '#E9EDF8', F.clone().multiplyScalar(-0.5), 5, 0.04, 0.35); this.kick = -0.3; } break; }
      case 'beaten': { const o = of(e.id); if (!o) break; const p = o.a.fig.chest; fx.burst(p, 40, [LIGHT, '#FFFFFF', LOOK[o.g.kind].armour], V(0, 0.6, 0), 8, 0.08, 0.9); fx.ringAt(p, '#FFFFFF', 0.4, 1.8, 0.4, 0.7); this.kick = Math.max(this.kick, 1.3); if (!o.g.armour) o.a.fig.plates.forEach((m, i) => { if (i) { m.updateWorldMatrix(true, false); fx.scrap(m, F); m.visible = false; } }); break; }
      case 'ready': fx.ringAt(V(h.x, 1, h.z), LIGHT, 0.3, 2.4, 0.5); fx.burst(V(h.x, 1, h.z), 22, LIGHT, V(0, 0.8, 0), 4, 0.05, 0.6, 1); break;
      case 'special': this.waveAge = -0.08; this.waveAt.f.copy(F); this.waveAt.p.set(h.x, 0.9, h.z); this.kick = 1; this.hud.flash(0.3); break;
      case 'hurt': this.hud.wound(); this.kick = -0.7; this.shake = 0.8; fx.hitStar(V(h.x, 1, h.z), '#FF5A6E', 0.8); fx.burst(V(h.x, 1, h.z), 16, ['#FF5A6E', '#FFFFFF'], null, 5, 0.05, 0.4); break;
      case 'say': this.hud.speak(e.text, e.ms); break;
      case 'won': this.hud.flash(0.4); for (let i = 0; i < 5; i++) fx.burst(V(h.x + (i - 2) * 1.1, 0.3, h.z), 26, [LIGHT, '#FFFFFF', '#FF8AE2', '#B8FF5A'], V(0, 1.6, 0), 6, 0.06, 1.6, 5); break;
    }
  }
}
