/**
 * The things on the road (docs/DRUM.md): what the player gets out of the way of, and the light he sets free. Places and states come from RoadView.things;
 * what is left of a thing (halves, wires, scorch marks, comets) lives on here by itself. Colours: light blue = free light, gold = danger, pale violet = captive light.
 */
import * as THREE from 'three';
import { Bits, Brush, clamp, Comets, GOLD, hash, Ink, LIGHT, mix, PALE, rnd, smooth, V, VIOLET, WHITE, type P3 } from './things-ink.ts';
import { Net, POST } from './things-net.ts';
import { glass, join, Many, part, solid } from './things-solid.ts';
import { Thief } from './things-thief.ts';
import { LANE, ROAD, type RoadEvent, type RoadView, type Thing } from './types.ts';

const GLOBE = 0.52, HEAD = 1.5, Z = V(0, 0, 1), Y = V(0, 1, 0), X = V(1, 0, 0), WAIT = 0.09;
/** What is remembered of a thing while it is on the road. */
interface Own { thing: Thing; t: number; seen: number; struck: boolean; done: boolean; spin: number; side: 1 | -1; net: Net | null; /** cut: seconds until it bursts */ wait: number; degrees: number; nth: number; /** cut, but no event told so: for so long */ mute: number }
interface Half { p: P3; v: P3; q: THREE.Quaternion; axis: P3; spin: number; n: P3; age: number }
interface Flash { p: P3; age: number; life: number; size: number; color: string }
interface Strike { x: number; z: number; age: number; seed: number; tops: number[] }
interface Scar { x: number; z: number; size: number; age: number; seed: number }
interface Ball { p: P3; v: P3; age: number }
interface Ring { p: P3; age: number; life: number; from: number; to: number; color: string; flat: boolean; width: number }
const A = V(), B = V(), C = V(), D = V(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();

export class Things {
  readonly root = new THREE.Group();
  private readonly under = new Brush(160, 1); private readonly over = new Brush(3600, 6); private readonly front = new Brush(160, 8, true); private readonly bits = new Bits(); private readonly comets = new Comets();
  private readonly glass: Many; private readonly cage: Many; private readonly posts: Many; private readonly stands: Many; private readonly wings: Many;
  private readonly cables: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; mid: Float32Array }[] = []; private readonly thief = new Thief(); private thiefId = -1; private robbed: Thing | null = null;
  private readonly lamps = [new THREE.PointLight(PALE, 0, 16, 1.4), new THREE.PointLight(LIGHT, 0, 16, 1.4)] as const;
  private own = new Map<number, Own>(); private halves: Half[] = []; private flashes: Flash[] = []; private strikes: Strike[] = []; private scars: Scar[] = []; private balls: Ball[] = []; private rings: Ring[] = []; private nets: Net[] = []; private chains: { a: P3; b: P3; age: number }[] = [];
  private lastOf = new Map<number, { p: P3; t: number }>(); private clock = 0; private readonly hero = V(); private speed = 0; private readonly sword = V(); private shielded = 9;

  constructor() {
    const skin = solid(true), ring = (turn: [number, number, number], r = GLOBE * 1.05, w = 0.024) => part(new THREE.TorusGeometry(r, w, 5, 30), '#A8744C', [0, 0, 0], turn), cyl = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
    this.glass = new Many(part(new THREE.SphereGeometry(GLOBE, 26, 18), WHITE), glass(), 24, 5);
    this.cage = new Many(join([ring([0, 0, 0]), ring([0, Math.PI / 3, 0]), ring([0, -Math.PI / 3, 0]), ring([Math.PI / 2, 0, 0]), part(cyl(0.1, 0.17, 0.09, 12), '#A8744C', [0, GLOBE * 1.05, 0]), part(cyl(0.14, 0.06, 0.08, 12), '#A8744C', [0, -GLOBE * 1.05, 0]), part(new THREE.TorusGeometry(0.075, 0.02, 5, 12), '#A8744C', [0, GLOBE * 1.05 + 0.11, 0])]), skin, 24);
    const cup = (y: number) => part(cyl(0.13, 0.17, 0.12, 10), '#8D84C4', [0, y, 0]); this.posts = new Many(join([part(cyl(0.08, 0.13, POST.high, 8), '#4B4577', [0, POST.high / 2, 0]), part(cyl(0.3, 0.36, 0.16, 8), '#5A5388', [0, 0.08, 0]), part(new THREE.SphereGeometry(0.17, 12, 8), '#8D84C4', [0, POST.high + 0.08, 0]), ...[0.45, 0.94, 1.42, 1.86, 2.36, 2.8].map(cup)]), solid(true), 8);
    // the mill lies beside the road: a crooked stump, on it one long wing of slats that still turns
    this.stands = new Many(join([part(cyl(0.16, 0.4, HEAD - 0.1, 8), '#5A5388', [0, HEAD / 2 - 0.05, 0]), part(cyl(0.26, 0.26, 0.2, 12), '#7F76B8', [0, HEAD - 0.04, 0]), part(new THREE.BoxGeometry(1.5, 0.3, 0.9), '#494374', [0.3, 0.12, 0.3], [0.1, 0.5, 0.12]), part(new THREE.BoxGeometry(0.16, 1.5, 0.16), '#494374', [0.55, 0.5, -0.3], [0.6, 0, 0.8])]), solid(true), 4);
    const long = 7.4, slats = Array.from({ length: 11 }, (_, i) => part(new THREE.BoxGeometry(0.07, 0.05, 0.86), '#B9B2DE', [1.1 + i * 0.62, 0, 0.42])); this.wings = new Many(join([part(new THREE.BoxGeometry(long, 0.13, 0.15), '#D6D0EE', [long / 2, 0, 0]), part(new THREE.BoxGeometry(long - 0.8, 0.06, 0.07), '#B9B2DE', [long / 2 + 0.35, 0, 0.84]), part(new THREE.BoxGeometry(long - 1.4, 0.02, 0.62), '#6C5FA8', [long / 2 + 0.4, 0, 0.42]), ...slats, part(new THREE.BoxGeometry(1.1, 0.16, 0.3), '#7F76B8', [-0.5, 0, 0])]), solid(true), 4);
    for (let i = 0; i < 2; i++) this.cables.push(this.tube());
    for (const m of [this.glass, this.cage, this.posts, this.stands, this.wings]) this.root.add(m.mesh); this.root.add(this.under.mesh, this.over.mesh, this.front.mesh, this.thief.root, ...this.lamps);
  }
  /** A thick cable: a pipe whose middle line is written anew. */
  private tube() {
    const N = 34, K = 7, g = new THREE.BufferGeometry(), index: number[] = [], color = new Float32Array(N * K * 3), a = new THREE.Color('#2C2456'), b = new THREE.Color('#9A83FF');
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const c = i % 4 === 0 ? b : a; color.set([c.r, c.g, c.b], (i * K + k) * 3); if (i < N - 1) { const x = i * K + k, y = i * K + (k + 1) % K; index.push(x, y, x + K, y, y + K, x + K); } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * K * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * K * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.setIndex(index);
    const m = solid(); m.side = THREE.DoubleSide; const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; this.root.add(mesh); return { mesh, mid: new Float32Array(N * 3) };
  }

  reset() {
    this.own.clear(); this.halves = []; this.flashes = []; this.strikes = []; this.scars = []; this.balls = []; this.rings = []; this.nets = []; this.chains = []; this.lastOf.clear(); this.bits.clear(); this.comets.clear(); this.thief.hide(); this.thiefId = -1; this.shielded = 9;
    for (const l of this.lamps) l.intensity = 0; for (const c of this.cables) c.mesh.visible = false; for (const m of [this.glass, this.cage, this.posts, this.stands, this.wings]) { m.begin(); m.end(); } for (const b of [this.under, this.over, this.front]) b.mesh.visible = false;
  }

  update(v: RoadView, events: readonly RoadEvent[], dt: number, camera: THREE.Camera) {
    dt = clamp(dt, 0, 0.1); this.clock += dt; camera.updateMatrixWorld(); this.under.begin(camera); this.over.begin(camera); this.front.begin(camera); const many = [this.glass, this.cage, this.posts, this.stands, this.wings]; for (const m of many) m.begin(); for (const c of this.cables) c.mesh.visible = false;
    const h = v.hero; this.hero.set(h.x, h.y, h.z); this.speed = h.speed; this.sword.set(h.x - 0.45, h.y + 1.25, h.z + 0.5); this.shielded = h.shield ? 0 : this.shielded + dt;
    for (const t of v.things) { let o = this.own.get(t.id); if (!o || o.thing.kind !== t.kind) this.own.set(t.id, o = { thing: t, t: 0, seen: 0, struck: t.left < -0.3, done: false, spin: rnd(0, 6), side: t.id * 7 % 3 === 1 ? -1 : 1, net: null, wait: -1, degrees: t.degrees, nth: 1, mute: 0 }); o.thing = t; o.t += dt; o.seen = this.clock; }
    for (const e of events) this.react(e, v);
    const seen = new Set<number>(); let cable = 0;
    for (const t of v.things) {
      seen.add(t.id); const o = this.own.get(t.id)!;
      if (t.kind === 'bolt') this.bolt(t, o); else if (t.kind === 'cable') this.cable(t, o, dt, cable++); else if (t.kind === 'blade') this.blade(t, o, dt); else if (t.kind === 'spark') this.spark(t, o, dt); else if (t.kind === 'globe') this.globe(t, o, v, dt); else if (t.kind === 'web') this.web(t, o, v, dt); else this.rob(t, o, v, dt);
    }
    for (const [id, o] of this.own) if (!seen.has(id)) { if (o.wait >= 0 && !o.done) this.shatter(o, v); this.own.delete(id); }
    if (this.thiefId >= 0 && !seen.has(this.thiefId)) { const t = this.robbed; if (t?.mood === 'down' && !this.thief.gone && !v.things.some((x) => x.kind === 'thief')) { this.thief.update(t, this.hero, this.speed, v.lamps, this.over, this.bits, dt); this.release(v); } else { this.thief.hide(); this.thiefId = -1; } }
    this.remains(v, dt); this.comets.draw(this.over, this.bits, dt, this.clock); this.bits.draw(this.over, dt);
    this.under.end(); this.over.end(); this.front.end(); for (const m of many) m.end();
  }

  private react(e: RoadEvent, v: RoadView) {
    if (e.type === 'retry') { this.reset(); return; }
    if (e.type === 'strike') { const o = this.own.get(e.id); if (o) this.strike(o); }
    if (e.type === 'cut') { const o = this.own.get(e.id); if (o && o.wait < 0 && !o.done) this.sever(o, e.degrees, e.nth); }
    void v;
  }
  /** The sword has met it. One after another of a group, whether the rules tell it at once or in turn. */
  private sever(o: Own, degrees: number, nth: number) {
    const first = nth <= 1 ? null : this.lastOf.get(o.thing.group); o.degrees = degrees; o.nth = nth; o.wait = first ? Math.max(0, first.t + (nth - 1) * WAIT - this.clock) : 0; if (nth <= 1) this.lastOf.set(o.thing.group, { p: V(o.thing.x, o.thing.y, o.thing.z), t: this.clock });
    if (this.lastOf.size > 8) this.lastOf.delete(this.lastOf.keys().next().value!);
  }
  private flash(p: P3, color: string, size: number, life: number) { this.flashes.push({ p: p.clone(), age: 0, life, size, color }); if (this.flashes.length > 12) this.flashes.shift(); }
  private ringAt(p: P3, color: string, from: number, to: number, life: number, flat = false, width = 0.07) { this.rings.push({ p: p.clone(), age: 0, life, from, to, color, flat, width }); if (this.rings.length > 16) this.rings.shift(); }
  private lit(i: 0 | 1, p: P3, power: number) { const l = this.lamps[i]; l.position.copy(p); l.intensity = Math.max(l.intensity, power); }

  // ───────────────────────── lightning on a strip of the road
  private bolt(t: Thing, o: Own) {
    const k = clamp(t.k), long = 8, z = t.z + 0.6, late = clamp(1 + t.left / 0.3), show = smooth(o.t / 0.25) * (t.left < 0 ? late : 1); if (t.left <= 0 && !o.struck) this.strike(o);
    for (const place of t.places) {
      const x = -place * LANE, wide = LANE * 0.94; if (show < 0.01) continue; const hot = k > 0.8 ? 0.5 + 0.5 * Math.sin(this.clock * 38) : 0;
      this.under.floor(Ink.mark, x, z, wide, long, GOLD, show, k, long / wide, 0.55);
      // low walls of gold: seen from far, where the ground is only a line
      for (const s of [1, -1]) { const up = 0.36 + 0.12 * hot + Math.max(0, t.left) * 0.22; A.set(x + s * wide / 2, up, z); this.over.quad(Ink.curtain, A, B.set(0, 0, -long / 2), C.set(0, up, 0), GOLD, show * (0.4 + 0.25 * k + 0.2 * hot), k); }
      const tall = 0.45 + Math.max(0, t.left) * 0.4; A.set(x, tall, z + long / 2); this.over.quad(Ink.curtain, A, B.set(wide / 2, 0, 0), C.set(0, tall, 0), GOLD, show * 0.6, 1);
      if (o.struck) continue; if (Math.random() < (0.25 + k) * 0.55) { A.set(x + rnd(-wide, wide) / 2, 0.1, z + rnd(-long, long) / 2); this.bits.one('spark', A, B.set(0, rnd(1.5, 3 + 3 * k), 0), GOLD, 0.045, 0.6, -2, 0.5); }
      // up there it is already looking for its way down
      const s = Math.floor(this.clock * (9 + 9 * k)); if (hash(s, place) > 0.35 - k * 0.9) { const deep = mix(9.5, 4.2, k * k) + hash(s, 2) * 0.6; this.over.bolt(A.set(x + hash(s, 5) * 1.6, 13, z + 1.5), B.set(x + hash(s, 6) * 0.5, deep, z), 16, 0.035, 0.05 + 0.04 * k, s, PALE, VIOLET, 0.45 + 0.4 * k); }
    }
  }
  private strike(o: Own) {
    if (o.struck) return; o.struck = true; const t = o.thing; if (t.kind !== 'bolt') return;
    for (const place of t.places) {
      const x = -place * LANE; this.strikes.push({ x, z: t.z + 0.6, age: 0, seed: rnd(0, 99), tops: [rnd(-2.5, 2.5), rnd(-2, 2), rnd(-2, 2)] }); A.set(x, 0.3, t.z + 1.2);
      this.bits.burst('spark', A, 24, [WHITE, PALE, VIOLET], 8, B.set(0, 4, this.speed * 0.7), 0.09, 0.6); this.flash(B.set(x, 1.3, t.z + 1.6), PALE, 1.1, 0.16); this.glare.push({ x, z: t.z + 1.2, age: 0 }); this.ringAt(A.set(x, 0.09, t.z + 1), PALE, 0.4, 3.4, 0.42, true, 0.09); this.lit(0, A.set(x, 1.6, t.z + 1), 24);
      for (const d of [-1.6, 0.9, 3.4]) this.scars.push({ x: x + rnd(-0.15, 0.15), z: t.z + d, size: rnd(0.75, 1), age: 0, seed: rnd(0, 40) }); while (this.scars.length > 14) this.scars.shift();
    }
  }

  // ───────────────────────── a live cable that sweeps the ground
  private cable(t: Thing, o: Own, dt: number, nth: number) {
    const c = this.cables[nth]; if (!c) return; const N = c.mid.length / 3, K = 7, m = c.mid, s = o.side, k = clamp(t.k), late = clamp(1 + t.left / 0.5), show = smooth(o.t / 0.25) * (t.left < 0 ? late : 1), a = clamp(t.left * 0.55, -0.9, 0.95), wide = ROAD + 0.4; if (t.left <= 0 && !o.struck) { o.struck = true; this.bits.burst('spark', A.set(0, 0.2, t.z), 18, [WHITE, PALE], 5, B.set(0, 1, this.speed * 0.6), 0.07, 0.5); }
    this.under.quad(Ink.mark, A.set(0, 0.075, t.z), B.set(-s * wide / 2, 0, 0), C.set(0, 0, 0.85), GOLD, show, k, wide / 1.7, 0.55); this.over.quad(Ink.curtain, A.set(0, 0.26, t.z), B.set(-s * wide / 2, 0, 0), C.set(0, 0.26, 0), GOLD, show * 0.8, k);
    // from the top of a leaning post down to the ground, then over the road; its loose end lashes
    const px = s * POST.x, reach = ROAD + 0.9; this.posts.put(A.set(px, 0, t.z), QA.setFromAxisAngle(Z, -s * 0.12), 0.62);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), d = u * reach, f = u * u, w = this.clock * 13 - u * 11, bend = a * (0.75 + 0.5 * u) + Math.sin(w * 0.6) * 0.05 * u; m[i * 3] = px - s * Math.cos(bend) * d; m[i * 3 + 2] = t.z + Math.sin(bend) * d + Math.sin(w) * (0.12 + 0.34 * f) * smooth(u, 0, 0.2);
      m[i * 3 + 1] = mix(1.75, 0.24, smooth(u, 0, 0.2)) + Math.abs(Math.sin(w * 0.8 + 1)) * 0.2 * smooth(u, 0.15, 0.4) + smooth(u, 0.88, 1) * (0.32 + 0.3 * Math.sin(this.clock * 17));
    }
    const p = c.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, n = c.mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) { const x = Math.max(0, i - 1) * 3, y = Math.min(N - 1, i + 1) * 3; A.set(m[y] - m[x], m[y + 1] - m[x + 1], m[y + 2] - m[x + 2]).normalize(); B.crossVectors(A, Y).normalize(); C.crossVectors(B, A); const r = 0.095 + (i % 4 === 0 ? 0.03 : 0); for (let q = 0; q < K; q++) { const g = q / K * Math.PI * 2, cs = Math.cos(g), sn = Math.sin(g), nx = B.x * cs + C.x * sn, ny = B.y * cs + C.y * sn, nz = B.z * cs + C.z * sn, j = i * K + q; n.setXYZ(j, nx, ny, nz); p.setXYZ(j, m[i * 3] + nx * r, m[i * 3 + 1] + ny * r, m[i * 3 + 2] + nz * r); } }
    p.needsUpdate = n.needsUpdate = true; c.mesh.visible = true; c.mesh.material.uniforms.low.value = 0.8;
    // current: a halo along it, lightning that crawls over it, a hissing end
    this.over.line(m, N, 0.3, 0.42, VIOLET, 0.55 * show, 0, 1); const z = Math.floor(this.clock * 16);
    for (let i = 0; i < 4; i++) { const at = Math.floor((hash(z, i) * 0.5 + 0.5) * (N - 9)) + 2, to = at + 5; A.set(m[at * 3], m[at * 3 + 1] + 0.1, m[at * 3 + 2]); B.set(m[to * 3], m[to * 3 + 1] + 0.1, m[to * 3 + 2]); this.over.bolt(A, B, 6, 0.24, 0.04, z + i * 3, PALE, VIOLET, 1); }
    const e = (N - 1) * 3; A.set(m[e], m[e + 1], m[e + 2]); this.over.spot(Ink.glow, A, 0.75, PALE, 0.95, 1); this.over.spot(Ink.glint, A, 0.9, WHITE, 1, 0, 0, 0, this.clock * 5); if (dt > 0 && Math.random() < dt * 45) this.bits.one('spark', A, B.set(rnd(-3, 3), rnd(0, 4), rnd(-2, 3)), Math.random() < 0.5 ? WHITE : PALE, 0.06, 0.5);
  }

  // ───────────────────────── the wing of a fallen mill, at the height of the head
  private blade(t: Thing, o: Own, dt: number) {
    const s = o.side, k = clamp(t.k), late = clamp(1 + t.left / 0.35), show = smooth(o.t / 0.25) * (t.left < 0 ? late : 1), x = s * (ROAD / 2 + 0.8), a = t.left * 1.55 + Math.max(0, t.left - 1.2) * 0.4, wide = ROAD + 0.3; if (t.left <= 0 && !o.struck) o.struck = true;
    // on it goes, over the road, always the same way
    this.stands.put(A.set(x, 0, t.z), QA.setFromAxisAngle(Y, t.id * 1.3), 1); QA.setFromAxisAngle(Y, s > 0 ? Math.PI + a : -a); this.wings.put(A.set(x, HEAD - 0.12, t.z), QA.multiply(QB.setFromAxisAngle(X, -0.95)), 1);
    this.over.quad(Ink.mark, A.set(0, HEAD, t.z), B.set(-s * wide / 2, 0, 0), C.set(0, 0.2, 0), GOLD, show * 0.95, k, wide / 0.4, 0.3);
    for (const q of [1, -1]) { A.set(q * wide / 2, HEAD / 2, t.z); LINE.set([A.x, 0.05, A.z, A.x, HEAD - 0.2, A.z]); this.over.line(LINE, 2, 0.035, 0.035, GOLD, show * 0.7, 0.3, 0.4); }
    const dx = s > 0 ? -Math.cos(a) : Math.cos(a), dz = Math.sin(a); // where it points
    for (let i = 0; i < 9; i++) { const g = i / 8 * 0.5, r = 7.2, u = a + g; LINE[i * 3] = x - s * Math.cos(u) * r; LINE[i * 3 + 1] = HEAD; LINE[i * 3 + 2] = t.z + Math.sin(u) * r; } this.over.line(LINE, 9, 0.16, 0.01, WHITE, 0.5, 0.4, 0.4, 0, 0);
    A.set(x + dx * 7.3, HEAD, t.z + dz * 7.3); this.over.spot(Ink.glow, A, 0.4, PALE, 0.7, 1); if (dt > 0 && Math.random() < dt * 14) this.bits.one('spark', A, B.set(rnd(-1, 1), rnd(-1, 1), 1), PALE, 0.045, 0.4);
  }

  // ───────────────────────── a ball of lightning
  private crackle(p: P3, size: number, power: number, color = PALE, glow = VIOLET) {
    const z = Math.floor(this.clock * 20); this.over.spot(Ink.glow, p, size * 3.6, glow, 0.7 * power); this.over.spot(Ink.glow, p, size * 1.7, color, power, 1); this.over.spot(Ink.glow, p, size, WHITE, power, 1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + hash(z, i) * 0.8, r = size * (1.7 + 0.8 * hash(z, i + 9)); B.copy(p).addScaledVector(this.over.right, Math.cos(a) * r).addScaledVector(this.over.up, Math.sin(a) * r); this.over.bolt(C.copy(p), D.copy(B), 5, 0.22, 0.045, z + i * 5, color, glow, power); }
  }
  private spark(t: Thing, o: Own, dt: number) {
    A.set(t.x, t.y, t.z); if (o.done) return;
    if ((t.state === 'passed' && this.shielded < 0.25) || t.state === 'hit') {
      o.done = true; const p = A.clone(); p.z = Math.max(p.z, this.hero.z + 0.7); if (t.state === 'hit') { this.bits.burst('spark', p, 26, [WHITE, PALE, VIOLET], 6, B.set(0, 1, this.speed * 0.8), 0.08, 0.5); this.flash(p, PALE, 1.9, 0.25); return; }
      this.balls.push({ p, v: V((Math.random() < 0.5 ? -1 : 1) * rnd(3.5, 5), rnd(6, 7.5), this.speed + rnd(5, 8)), age: 0 }); this.bits.burst('spark', p, 22, [WHITE, LIGHT, PALE], 6, B.set(0, 2, this.speed), 0.08, 0.5); this.flash(p, LIGHT, 1.8, 0.2); this.ringAt(p, LIGHT, 0.3, 1.1, 0.24); return;
    }
    const k = clamp(t.k), fade = t.left < 0 ? clamp(1 + t.left / 0.35) : 1; for (let i = 0; i < 7; i++) { LINE[i * 3] = A.x + hash(Math.floor(this.clock * 22), i) * 0.05 * i; LINE[i * 3 + 1] = A.y + hash(Math.floor(this.clock * 22), i + 20) * 0.05 * i; LINE[i * 3 + 2] = A.z + i * 0.42; } this.over.line(LINE, 7, 0.34, 0.03, VIOLET, 0.8 * fade, 0.4, 1, 0, 0);
    A.set(t.x, t.y, t.z); this.crackle(D.copy(A), 0.3, fade); A.set(t.x, t.y, t.z);
    if (t.left > -0.05) { const r = mix(1.5, 0.62, k), w = smooth(o.t / 0.2); this.over.spot(Ink.ring, A, r, GOLD, w, 0.085, 0, 0.8); this.over.spot(Ink.ring, A, r * 1.32, GOLD, w * 0.85, 0.07, 4, 0.8, this.clock * 1.4 + k * 3); }
    if (dt > 0 && Math.random() < dt * 25) this.bits.one('spark', A, B.set(rnd(-2, 2), rnd(-1, 3), 3), PALE, 0.05, 0.4);
  }

  // ───────────────────────── a globe with lightning in it
  /** Light blue ring round what the sword reaches now. */
  private now(p: P3, size: number, since: number) { const pop = 1 + 0.6 * Math.exp(-since * 14), beat = 1 + 0.035 * Math.sin(this.clock * 15); this.front.spot(Ink.ring, p, size * pop * beat, LIGHT, 1, 0.045); }
  private globe(t: Thing, o: Own, v: RoadView, dt: number) {
    if (o.done) return; if (t.state === 'cut' && o.wait < 0 && (o.mute += dt) > 0.4) this.sever(o, t.degrees, 1);
    if (o.wait >= 0) { o.wait -= dt; if (o.wait <= 0) { this.shatter(o, v); return; } }
    if (t.state === 'hit' && !o.done) { o.done = true; this.bits.burst('shard', A.set(t.x, t.y, t.z), 14, [PALE, WHITE], 3, B.set(0, 1, this.speed * 0.6), 0.12, 0.8); return; }
    const near = t.state === 'near' ? 1 : 0, bob = Math.sin(this.clock * 2.3 + o.spin) * 0.07, p = A.set(t.x, t.y + bob, t.z).clone(), size = smooth(o.t / 0.25) * (1 + near * 0.04 * Math.sin(this.clock * 45)), fade = t.state === 'passed' ? clamp(1 - t.since * 3) : 1; if (size * fade < 0.02) return;
    QA.setFromAxisAngle(Y, o.spin + this.clock * 0.7).multiply(QB.setFromAxisAngle(Z, 0.16 * Math.sin(this.clock * 1.7 + o.spin))); this.glass.put(p, QA, size * fade, 1 + near * 0.6); this.cage.put(p, QA, size * fade, 0.12 + near * 0.25);
    const z = Math.floor(this.clock * (13 + near * 9) + o.spin * 10), g = (0.75 + 0.25 * hash(z, 7) + near * 0.35) * fade; this.over.spot(Ink.glow, p, GLOBE * (2.3 + near * 0.7), VIOLET, 0.5 * g); this.over.spot(Ink.glow, p, GLOBE * 0.85, PALE, 0.8 * g, 1);
    for (let i = 0; i < 4; i++) { const a = hash(z, i) * 3.14 + i * 1.57, r = GLOBE * 0.86; B.copy(p).addScaledVector(this.over.right, Math.cos(a) * r).addScaledVector(this.over.up, Math.sin(a) * r); C.copy(p).addScaledVector(this.over.right, hash(z, i + 4) * 0.1).addScaledVector(this.over.up, hash(z, i + 8) * 0.1); this.over.bolt(C.clone(), B.clone(), 6, 0.26, 0.05 + near * 0.015, z + i * 11, near ? WHITE : PALE, VIOLET, g); }
    if (near) this.now(p, GLOBE * 1.75, t.since);
  }
  private shatter(o: Own, v: RoadView) {
    if (o.done) return; o.done = true; const t = o.thing; if (t.kind !== 'globe') return; const p = V(t.x, t.y, t.z), a = o.degrees * Math.PI / 180, n = V(Math.sin(a), Math.cos(a), 0), drift = this.speed * 0.78;
    const last = this.lastOf.get(t.group); if (last && o.nth > 1) { this.chains.push({ a: last.p.clone(), b: p.clone(), age: 0 }); if (this.chains.length > 10) this.chains.shift(); } this.lastOf.set(t.group, { p: p.clone(), t: last?.t ?? this.clock });
    QA.setFromAxisAngle(Y, o.spin + this.clock * 0.7); const inv = QA.clone().invert();
    for (const s of [1, -1]) { const w = n.clone().multiplyScalar(s); this.halves.push({ p: p.clone().addScaledVector(w, 0.05), v: V(w.x * 2.6, w.y * 2.2 + 1.7, drift + rnd(-0.4, 0.6)), q: QA.clone(), axis: V(-w.y, w.x, rnd(-0.3, 0.3)).normalize(), spin: s * rnd(2, 4), n: w.clone().applyQuaternion(inv), age: 0 }); } while (this.halves.length > 16) this.halves.shift();
    this.bits.burst('shard', p, 15, [PALE, WHITE, '#C6E9FF'], 4.6, B.set(0, 1.6, drift), 0.13, 0.95, 10, 0.8); this.bits.burst('spark', p, 14, [WHITE, LIGHT], 7, B.set(0, 0.5, drift), 0.07, 0.45);
    this.flash(p, LIGHT, 1.25, 0.2); this.ringAt(p, LIGHT, 0.4, 1.35, 0.26, false, 0.05); this.lit(1, p, 15); this.slit(p, o.degrees, 1.5, drift);
    this.free(p, v, 0.26, o.nth);
  }
  private glare: { x: number; z: number; age: number }[] = [];
  private slits: { p: P3; d: number; long: number; age: number; drift: number }[] = [];
  private slit(p: P3, degrees: number, long: number, drift: number) { this.slits.push({ p: p.clone(), d: degrees * Math.PI / 180, long, age: 0, drift }); if (this.slits.length > 8) this.slits.shift(); }
  /** Light goes home: to the nearest lamp that is still ahead, and a little of it into the sword. */
  private free(p: P3, v: RoadView, size: number, nth: number, toLamp = 1) {
    let best: P3 | null = null, d = 1e9; for (const l of v.lamps) { const q = l.z - this.hero.z; if (q < 5) continue; const w = Math.abs(q - 9 - nth * 2.5) + (Math.sign(-l.side) === Math.sign(p.x) || !p.x ? 0 : 3); if (w < d) { d = w; best = V(-l.side * (ROAD / 2 + 0.6), 3.1, l.z); } }
    const goal = best ?? V(p.x >= 0 ? 4 : -4, 3.1, p.z + 9), side = Math.sign(goal.x) || 1;
    for (let i = 0; i < toLamp; i++) this.comets.send(toLamp > 1 ? A.set(p.x + (i * 2 - 1) * 1.1, p.y + rnd(-0.3, 0.5), p.z) : p, B.set(p.x + side * rnd(0.2, 1), p.y + rnd(1.6, 2.6), p.z + this.speed * 0.4 + 1), () => goal, rnd(0.6, 0.78), size, (at) => { this.flash(at, LIGHT, 1.5, 0.3); this.bits.burst('spark', at, 8, [LIGHT, WHITE], 3, null, 0.05, 0.5); });
    this.comets.send(p, B.set(p.x - 1.2, p.y + 1.1, p.z + this.speed * 0.45), () => this.sword, 0.5, size * 0.62, (at) => { this.flash(at, LIGHT, 0.8, 0.18); }, 0.06);
  }

  // ───────────────────────── the net
  private web(t: Thing, o: Own, v: RoadView, dt: number) {
    const net = o.net ??= new Net(t.z, t.id % 50); for (const s of [1, -1]) this.posts.put(A.set(s * POST.x, 0, t.z), QA.identity(), 1);
    if (net.broken) return;
    if (t.state === 'cut' || o.wait >= 0) {
      const x = clamp(this.hero.x, -1.7, 1.7), p = V(x, 1.35, t.z); net.cut(t.state === 'cut' && o.wait < 0 ? t.degrees : o.degrees, x, 1.35, this.bits, this.speed); this.nets.push(net); this.flash(p, LIGHT, 1, 0.16); this.lit(1, p, 26); this.ringAt(p, LIGHT, 0.6, 2.4, 0.28, false, 0.045); this.free(p, v, 0.3, 1, 2); return;
    }
    if (t.state === 'hit') { net.tear(this.hero.x, this.bits, this.speed); this.nets.push(net); this.flash(A.set(this.hero.x, 1.1, t.z), PALE, 0.9, 0.18); return; }
    const near = t.state === 'near' ? 1 : 0; net.whole(this.over, this.bits, this.clock, near, dt); if (near) this.now(A.set(clamp(this.hero.x, -1.7, 1.7), 1.35, t.z - 0.05), 1.15, t.since);
  }

  // ───────────────────────── the thief
  private rob(t: Thing, o: Own, v: RoadView, dt: number) {
    const f = this.thief; if (this.thiefId !== t.id) { if (this.thiefId >= 0 && v.things.some((x) => x.id === this.thiefId)) return; this.thiefId = t.id; f.start(t); } this.robbed = t; const mood = t.mood;
    if ((mood === 'hurt' || mood === 'down') && !o.struck) { o.struck = true; A.set(t.x, t.y, t.z - 0.2); this.flash(A, LIGHT, 1.9, 0.22); this.ringAt(A, LIGHT, 0.4, 2, 0.3); this.slit(A, o.wait >= 0 ? o.degrees : t.degrees, 1.9, this.speed); this.bits.burst('star', A, 9, [WHITE, '#E59BD3', LIGHT], 4.5, B.set(0, 2, this.speed), 0.16, 0.9, 6); this.bits.burst('spark', A, 14, [WHITE, LIGHT], 7, B.set(0, 0, this.speed), 0.07, 0.4); this.lit(1, A, 24); if (mood === 'hurt') this.free(f.light.clone(), v, 0.18, 1); }
    if (mood !== 'hurt' && mood !== 'down') { o.struck = false; o.wait = -1; }
    f.update(t, this.hero, this.speed, v.lamps, this.over, this.bits, dt); /* the ring 'strike now' on him is the mark of stage.ts: it sits on the lantern */ this.release(v);
  }
  /** The lantern opens. */
  private release(v: RoadView) {
    const f = this.thief; if (f.burst) {
      const p = f.burst; this.flash(p, LIGHT, 5.5, 0.8); this.flash(p, LIGHT, 2.6, 0.4); for (const [r, life] of [[2.6, 0.45], [5, 0.8]] as const) this.ringAt(p, LIGHT, 0.4, r, life, false, 0.03); this.ringAt(A.set(p.x, 0.1, p.z), LIGHT, 0.5, 9, 0.9, true, 0.06);
      this.bits.burst('spark', p, 70, [WHITE, LIGHT], 13, B.set(0, 2, this.speed * 0.6), 0.1, 1, 5); this.bits.burst('mote', p, 40, [LIGHT, WHITE], 6, B.set(0, 1.5, this.speed * 0.8), 0.22, 1.6, -0.6); this.lit(1, p, 120); for (let i = 0; i < 9; i++) this.free(p, v, 0.28, i, 1);
    }
  }

  // ───────────────────────── what goes on by itself
  private remains(v: RoadView, dt: number) {
    const o = this.over; void v;
    this.glare = this.glare.filter((g) => { g.age += dt; const k = g.age / 0.4; if (k >= 1) return false; this.under.floor(Ink.glow, g.x, g.z, 9 + 4 * k, 10 + 4 * k, VIOLET, 0.38 * (1 - k) ** 1.5, 0.3); LINE.set([g.x, 0.05, g.z, g.x, 3.2, g.z]); o.line(LINE, 2, 1.1 * (1 - k), 0.3, VIOLET, 0.25 * (1 - k), 0, 1, 0, 0); return true; });
    this.scars = this.scars.filter((s) => { s.age += dt; const a = clamp((3 - s.age) / 0.8); this.under.floor(Ink.scorch, s.x, s.z, 2.1 * s.size, 2.3 * s.size, VIOLET, a * 0.9, s.seed, clamp(1.6 - s.age * 0.9), 1, 0.07); return s.age < 3; });
    this.strikes = this.strikes.filter((s) => {
      s.age += dt; s.z += this.speed * 0.85 * dt; if (s.age > 0.42) return false; const beat = s.age < 0.12 ? 0 : s.age < 0.24 ? 1 : 2, a = 0.85 * (1 - s.age / 0.42), seed = s.seed + beat * 5;
      for (let i = 0; i < 3; i++) { const main = i === 0; A.set(s.x + s.tops[i], 13, s.z + 2 + i); B.set(s.x + (i - 1) * 0.25 * (main ? 0 : 1), 0.05, s.z + [0.6, 1.9, 3.4][i]); const L = o.bolt(A.clone(), B.clone(), 24, 0.03, main ? 0.15 : 0.08, seed + i * 3, WHITE, VIOLET, a * (main ? 1 : 0.85)); for (const j of main ? [7, 12, 17] : [10]) { C.set(L[j * 3], L[j * 3 + 1], L[j * 3 + 2]); o.bolt(C.clone(), D.set(C.x + hash(seed, j) * 2.6, C.y - 2, C.z + hash(seed, j + 1)).clone(), 6, 0.14, 0.06, seed + j, PALE, VIOLET, a * 0.8); } }
      return true;
    });
    this.chains = this.chains.filter((c) => { c.age += dt; if (c.age > 0.26) return false; const a = 1 - c.age / 0.26, z = Math.floor(this.clock * 40); for (let i = 0; i < 2; i++) o.bolt(c.a, c.b, 9, 0.12, 0.1, z + i * 7, WHITE, LIGHT, a); return true; });
    for (const s of this.slits) { s.age += dt; const k = s.age / 0.2; if (k >= 1) continue; s.p.z += s.drift * dt; const x = -Math.cos(s.d) * s.long, y = Math.sin(s.d) * s.long; for (let i = 0; i < 7; i++) { const u = i / 3 - 1; LINE[i * 3] = s.p.x + x * u; LINE[i * 3 + 1] = s.p.y + y * u; LINE[i * 3 + 2] = s.p.z - 0.55; } this.front.line(LINE, 4, 0.01, 0.2 * (1 - k), LIGHT, 1, 1, 0.8); this.front.line(LINE.subarray(9), 4, 0.2 * (1 - k), 0.01, LIGHT, 1, 1, 0.8); } this.slits = this.slits.filter((s) => s.age < 0.2);
    this.halves = this.halves.filter((h) => { h.age += dt; h.v.y -= 11 * dt; h.p.addScaledVector(h.v, dt); if (h.p.y < 0.2 && h.v.y < 0) { h.p.y = 0.2; h.v.y *= -0.35; h.v.x *= 0.7; h.v.z *= 0.6; h.spin *= 0.6; } h.q.premultiply(QA.setFromAxisAngle(h.axis, h.spin * dt)); const s = h.age > 1 ? 1 - (h.age - 1) / 0.35 : 1; if (s <= 0) return false; this.glass.put(h.p, h.q, s, 1.8, h.n); this.cage.put(h.p, h.q, s, 0.3 * (1 - h.age), h.n); if (h.age < 0.5) o.spot(Ink.glow, h.p, 0.7, LIGHT, 0.4 * (1 - h.age * 2)); return true; });
    this.balls = this.balls.filter((b) => { b.age += dt; b.v.y -= 13 * dt; b.p.addScaledVector(b.v, dt); this.crackle(C.copy(b.p).clone(), 0.26, clamp(1.4 - b.age), PALE, LIGHT); if (dt > 0) this.bits.one('spark', b.p, B.set(rnd(-1, 1), rnd(-1, 1), 3), PALE, 0.07, 0.35); if (b.p.y < 0.15 || b.age > 1.4) { this.flash(b.p, PALE, 1.6, 0.25); this.bits.burst('spark', b.p, 18, [WHITE, PALE], 5, B.set(0, 3, 2), 0.07, 0.5); return false; } return true; });
    this.nets = this.nets.filter((n) => n.parts(o, this.bits, dt, this.hero));
    this.rings = this.rings.filter((r) => { r.age += dt; const k = r.age / r.life; if (k >= 1) return false; const s = mix(r.from, r.to, 1 - (1 - k) ** 3), a = 1 - k * k; if (r.flat) this.under.floor(Ink.ring, r.p.x, r.p.z, s * 2, s * 2, r.color, a, r.width * (1 - k * 0.5)); else this.front.spot(Ink.ring, r.p, s, r.color, a * 0.8, r.width * (1 - k * 0.6)); return true; });
    this.flashes = this.flashes.filter((f) => { f.age += dt; const k = f.age / f.life; if (k >= 1) return false; o.spot(Ink.glow, f.p, f.size * (0.75 + 0.5 * k), f.color, 0.6 * (1 - k) ** 1.4, 0.7); if (k < 0.45) o.spot(Ink.glint, f.p, f.size * 1.1, WHITE, 0.6 * (1 - k / 0.45)); return true; });
    for (const l of this.lamps) l.intensity = l.intensity < 0.05 ? 0 : l.intensity * Math.exp(-dt * 9);
  }
}
const LINE = new Float32Array(3 * 40);
