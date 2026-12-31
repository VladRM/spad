/**
 * The shaft: the inside of the great clock tower through which he falls head first after the sun, and then rises again (docs/ZBOR.md, "Turnul Soarelui"; targets docs/concept/zbor/4..6.jpg).
 *
 * THE DOOR, for whoever puts it into the stage
 *   const shaft = makeShaft(world.s);           // after makeWorld (it needs the pictures the dome has loaded); a Part like the others: root, update(v, air, dt), onEvent(e, v, air), reset(), warm(on)
 *   scene.add(shaft.root); dimmed(shaft.root);  // every paint has the usual `#include <colorspace_fragment>`, toneMapped false
 *   shaft.shown      true from the beginning of chapter 2 until the end of it: hide everything with a horizon (world.down = shaft.shown); while it is shown nothing of pit.ts is needed. It closes the whole picture: wall, sky behind the holes, light at the end
 *   shaft.force      set it true to have it drawn before chapter 2 (a scene in which he goes in at the top)
 *   shaft.rising     true in the stretch 'rise': the shaft then stands the other way up (+z is UP), the open evening sky is at its end
 *   shaft.top        z of the rim in the rise (NaN before). Set when the shaft turns over (air.way.turn > .5): RISE_S seconds of way from there, so that he passes the rim while air.way.out opens; write to it if the rules know better. `shaft.out` 0..1: how far he is out of it, in the open sky
 *   it reads from the view: chapter, stretch, flyer (x, y, z, speed), sun (x, y, z, state), blocks, bottom, dragon (place of the burst), gulp.from; from `air`: camera, t, shake(), flash. It writes nothing but flash and shake
 *
 * WHERE THINGS ARE   axis of the shaft x = 0, y = AXIS (LIFT + .5); clear air inside radius CLEAR = 12.6 (nothing of the wall comes nearer), the stone itself at R = 16. Along z he falls to +z; "up" for windows, banners and falling water is -z (in the rise +z).
 * THE CAMERA         keeps looking along +z all the time, also in the rise: then the same +z is simply up, and what lies ahead is sky. The shaft turns over in one picture, when air.way.turn passes .5 in the stretch 'rise': the crown of water (view/fx-hoop.ts) must cover the picture then. Stay within CLEAR - .6 of the axis; far plane at least 330.
 *                    As view/camera.ts has it: 5.3 behind him and 2.55 above, 70 to 85 degrees. The crown of water and the ribbons of the rise are not here but in view/fx-hoop.ts and view/fx-ribbon.ts.
 * COST               at most 11 draw calls and about 155 thousand triangles; no shadow. Call warm(true) before the shaders are compiled and warm(false) after it, then nothing is made late.
 * THE CLOCKWORK      there the wall steps back (uCalm: night blue, lamps low) so that the arms and wheels in the way are read from 2.5 seconds away: black bodies, one broad pale rim, never thinner than a dot of the picture; a bow of light behind every tip shows which way it turns (Block.spin).
 * THE SKY            shaft-sky.webp is the evening of chapter 0 (90 x 79 degrees), for the arches, the torn wall and the end of the rise: there it tips down to its horizon while he leaves the rim.
 * LIGHT ON FIGURES   the sun is ahead of him (+z), so his outline burns warm from there: `shaft.warmth` 0..1 is how strong its light is where he flies.
 */
import { Group, Matrix4, Mesh, Quaternion, Vector3, Vector4 } from 'three';
import { clamp, damp, ease, lerp } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import type { TownUniforms } from '../../pod/art/town-look.ts';
import type { Block, FlightEvent, FlightView } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';
import { makeFloors } from './shaft-floor.ts';
import { Glints, makeFalls, makeLake, makeSky } from './shaft-glow.ts';
import { AXIS, BAYS, H, Many, R } from './shaft-kit.ts';
import { HOLES, lights, solid } from './shaft-paint.ts';
import { LAMP, MOUTHS, ring, STOREYS, type Storey } from './shaft-rings.ts';
import { Works } from './shaft-works.ts';

export { AXIS } from './shaft-kit.ts';
/** Clear air round the axis; seconds of the rise. */ export const CLEAR = 12.6, /** ... of it, from the moment the world stands the other way up until he is over the rim */ RISE_S = 4.1;
/** Rings are seen so far ahead; nearer than FINE they are drawn in full. From SMOOTH above the lake the wall is smooth. When a stretch begins, the wall changes from far away down to CHANGE ahead of him. */
const AHEAD = 236, FINE = 62, SMOOTH = 230, CHANGE = 58, BEHIND = 9;
const STEP = 2 * Math.PI / BAYS, hash = (n: number) => { const x = Math.sin(n * 91.345 + 47.853) * 47453.5453; return x - Math.floor(x); }, turnOf = (n: number) => Math.floor(hash(n) * BAYS);
/** Air: the middle, the side, thickness, light from above, from below. */
const look = (a: string, b: string, thick: number, up: string, low: string) => ({ a: srgb(a), b: srgb(b), thick, up: srgb(up), low: srgb(low) });
const LOOKS = { floors: look('#FFC060', '#8E3C58', 0.0085, '#9584CC', '#FF9A4A'), fight: look('#FFB050', '#7E3466', 0.0085, '#8A80D0', '#FF8E46'), clock: look('#F08A34', '#1B1746', 0.0135, '#5A68C8', '#C06A48'), dive: look('#FFD070', '#7C3A66', 0.0080, '#8890DC', '#FFAA55'), rise: look('#E8607A', '#6A2E92', 0.0058, '#A884DC', '#8E66E0') } as const;
interface Floor { id: number; melt: number; hot: number; broken: number; seen: number }
const M = new Matrix4(), ID = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(), Z = new Vector3(0, 0, 1);

export class Shaft implements Part {
  readonly root = new Group(); shown = false; force = false; rising = false; top = NaN; out = 0; warmth = 0;
  private readonly l; private readonly fine = new Map<Storey, Many>(); private readonly far = new Map<Storey, Many>(); private readonly torn = new Map<Storey, Many>(); private readonly rings: Many[] = []; private readonly floors: Many; private readonly works: Works; private readonly falls: Many; private readonly glints: Glints; private readonly sky: Mesh; private readonly lake: Mesh;
  /** storey of each ring, by its number modulo 64 */ private readonly storey = new Int8Array(64); private readonly number = new Int32Array(64).fill(-99999); private laid = ''; private wave = NaN; private readonly state = new Map<number, Floor>(); private tick = 0; private riseZ = NaN; private riseT = 0; private readonly wound = { z: -9999, a: 0, t: 0, on: false }; private eye = 0; private was = NaN; private forced = 0; private fresh = true;
  constructor(s: TownUniforms) {
    this.root.name = 'shaft'; const l = this.l = lights(s), plain = solid(l, { calm: true }), open = solid(l, { calm: true, wound: true });
    for (const n of STOREYS) { const near = ring(n, true).done(), a = new Many(near, plain, 9, -1), b = new Many(ring(n, false).done(), plain, 24, 0), c = new Many(near, open, 4, -1); this.fine.set(n, a); this.far.set(n, b); this.torn.set(n, c); this.rings.push(a, b, c); }
    this.floors = makeFloors(l, 12); this.floors.mesh.renderOrder = -1.5; this.works = new Works(l); this.falls = makeFalls(l, 26); this.glints = new Glints(l, 190); this.sky = makeSky(l); this.lake = makeLake(l);
    for (const x of [...this.rings, this.floors, ...this.works.all, this.falls]) this.root.add(x.mesh); this.root.add(this.sky, this.lake, this.glints.mesh); this.root.visible = false;
  }
  /** What the wall should be at ring n, seen from where he is now. */
  private plan(n: number, v: FlightView): Storey { const z = n * H; if (this.rising) return n === Math.floor(this.top / H) - 1 ? 'crown' : ((n % 5) + 5) % 5 < 3 ? 'hall' : 'library'; const s = v.stretch ?? 'floors', end = v.bottom ?? Infinity; if (s === 'dive' || s === 'clock' && z > end - SMOOTH) return 'smooth'; return s === 'fight' ? 'library' : s === 'clock' ? 'clock' : 'hall'; }
  private lay(v: FlightView) {
    const from = this.eye - BEHIND, low = Math.floor(from / H), high = Math.floor((this.eye + AHEAD) / H), up = this.rising, end = up ? this.top : v.bottom ?? Infinity, w = this.wound; for (const x of this.rings) x.begin(); this.falls.begin();
    for (let n = low; n <= high; n++) {
      const k = n & 63, z = n * H; if (z >= end - (up ? H * 0.5 : 0)) break; if (up && z + H < this.riseZ - 3) continue;
      if (this.number[k] !== n) { this.number[k] = n; this.storey[k] = STOREYS.indexOf(this.plan(n, v)); } else if (!Number.isNaN(this.wave) && z >= this.wave) this.storey[k] = STOREYS.indexOf(this.plan(n, v));
      const s = STOREYS[this.storey[k]], turn = turnOf(n), near = z < this.eye + FINE, hurt = w.on && Math.abs(z + H / 2 - w.z) < H / 2 + 14; M.compose(P.set(0, AXIS, up ? z : z + H), Q.setFromAxisAngle(Z, turn * STEP), S.set(1, 1, up ? -1 : 1)); (hurt ? this.torn : near ? this.fine : this.far).get(s)!.add(M, hash(n + 0.3), hash(n + 0.7));
      for (const [bay, h, wide] of MOUTHS[s]) { const a = (bay + 0.5 + turn) * STEP; if (hurt && Math.cos(a - w.a) > 0.7) continue; this.falls.add(ID, a, up ? z + h - 0.3 : z + H - h + 0.3, wide, 34 + 16 * hash(n * 3 + bay), hash(n + bay * 0.1), up ? -1 : 1); }
    }
    for (const x of this.rings) x.end(); this.falls.end();
  }
  onEvent(e: FlightEvent, v: FlightView, a: Air) {
    if (e.type === 'retry') { this.anew(); return; }
    if (e.type === 'melt') { const f = this.floor(e.id); if (f.melt < 0.01) f.melt = 0.01; a.shake(0.3); }
    else if (e.type === 'crash') { this.floor(e.id).broken = 0.001; a.shake(1); const f = v.flyer; for (let i = 0; i < 26; i++) { const q = -0.35 + 3.84 * Math.random() /* up and to the sides, never through the lower middle */, r = 2.5 + 2.5 * Math.random(); this.works.throw(f.x + Math.cos(q) * r, f.y + LIFT + Math.sin(q) * r, f.z + 2 + 3 * Math.random(), Math.cos(q) * (4 + 9 * Math.random()), Math.sin(q) * (4 + 9 * Math.random()), f.speed * (0.8 + 0.9 * Math.random()), 0.25 + 0.5 * Math.random(), 0.9 + 0.6 * Math.random()); } }
    else if (e.type === 'burst') this.tear(e.from, v, a);
    else if (e.type === 'splash') { a.flash = 1; a.shake(1); }
    else if (e.type === 'stretch' && e.name !== 'rise') this.wave = this.eye + AHEAD + H;
  }
  private floor(id: number) { let f = this.state.get(id); if (!f) { f = { id, melt: 0, hot: 0, broken: 0, seen: this.tick }; this.state.set(id, f); } return f; }
  /** The wall breaks open and its stones fly in. */
  private tear(from: 'left' | 'right' | 'below', v: FlightView, a: Air) {
    const w = this.wound; w.z = Math.max(v.sun.z + 8, v.flyer.z + 30); w.a = from === 'left' ? 0.08 : from === 'right' ? Math.PI - 0.08 : -Math.PI / 2; w.t = 0; w.on = true; this.laid = ''; a.shake(1);
    const co = Math.cos(w.a), si = Math.sin(w.a), ta = -si, tb = co; for (let i = 0; i < 74; i++) { const u = (Math.random() * 2 - 1) * 5.5, h = (Math.random() * 2 - 1) * 6, q = 8 + 22 * Math.random(), side = u * (0.6 + Math.random()); this.works.throw(co * (R - 0.5) + ta * u, AXIS + si * (R - 0.5) + tb * u, w.z + h, -co * q + ta * side, -si * q + tb * side, v.flyer.speed * (0.25 + 0.75 * Math.random()) + h * 1.2, 0.25 + 1.0 * Math.random() ** 2, 1.4 + 1.6 * Math.random()); }
  }
  update(v: FlightView, a: Air, dt: number) {
    const f = v.flyer, l = this.l, up = v.stretch === 'rise' && v.chapter === 2 && (a.way?.turn ?? 1) > 0.5; this.shown = this.force || v.chapter === 2; const seen = this.root.visible = this.shown || this.forced > 0; if (!seen) return; this.tick++; const z = f.z; this.eye = Math.min(a.camera.position.z, z);
    // he may begin again somewhere else (a loss): the wall is planned anew for that place
    if (!Number.isNaN(this.was) && Math.abs(z - this.was) > 30) this.anew(); this.was = z;
    if (up && !this.rising) { this.rising = true; this.riseZ = z; this.riseT = 0; if (Number.isNaN(this.top)) this.top = Math.round((z + RISE_S * Math.max(f.speed, 20)) / H) * H; this.number.fill(-99999); this.wave = NaN; this.wound.on = false; this.works.clear(); } else if (!up && this.rising) { this.rising = false; this.riseZ = this.top = NaN; this.number.fill(-99999); }
    // ───── the wall
    if (!Number.isNaN(this.wave)) { this.wave -= dt * 260; if (this.wave < z + CHANGE) this.wave = NaN; } const key = `${Math.floor((this.eye - BEHIND) / H)} ${Math.floor((this.eye + FINE) / H)} ${Math.ceil(this.wave / H)} ${this.rising} ${this.wound.on} ${v.bottom ?? 0} ${this.top}`; if (key !== this.laid) { this.laid = key; this.lay(v); }
    // ───── light
    const L = LOOKS[v.stretch ?? 'floors'], k = this.fresh ? 1 : 1 - Math.exp(-dt * (up ? 9 : 1.6)); this.fresh = false; l.uAirIn.value.lerp(L.a, k); l.uAirOut.value.lerp(L.b, k); l.uThick.value = lerp(l.uThick.value, L.thick, k); l.uUpC.value.lerp(L.up, k); l.uLowC.value.lerp(L.low, k); l.uTime.value = a.t; l.uRise.value = up ? 1 : 0; l.uCalm.value = lerp(l.uCalm.value, v.stretch === 'clock' ? 1 : 0, k); l.uHush.value = damp(l.uHush.value, v.gulp || v.dragon.act === 'gulp' ? 1 : 0, 7, dt); l.uFast.value = damp(l.uFast.value, clamp((f.speed - 12) / 24, 0, 1.6), 6, dt);
    const sun = v.sun, held = sun.state === 'bitten' ? 0.45 : 1; l.uSunP.value.set(sun.x, sun.y + LIFT, sun.z, damp(l.uSunP.value.w, held, 5, dt)); this.warmth = clamp(1.2 / (1 + ((sun.z - z) / 34) ** 2));
    this.riseT += dt; if (up) { this.riseT = Math.min(this.riseT, 60); l.uWake.value = this.riseZ + 12 + 46 * this.riseT + 9 * this.riseT * this.riseT; this.out = clamp((z - this.top) / 24); } else { l.uWake.value = -1e6; this.out = 0; } l.uTip.value = up ? ease((z - this.top + 16) / 48) : 0;
    // ───── what stands and turns in the way
    this.works.begin(); this.floors.begin(); this.glints.begin(); let holes = 0; for (const b of v.blocks) { if (b.z < this.eye - 6 || b.z > z + AHEAD) continue; if (b.kind === 'floor') { if (this.drawFloor(b, v, dt) && holes < HOLES) l.uHole.value[holes++].set(b.x, b.y + LIFT, b.z + 1.5, 1); } else this.drawWork(b, a); } while (holes < HOLES) l.uHole.value[holes++].w = 0;
    if (up) for (let n = Math.ceil((this.eye - 4) / (H * 4)); n * H * 4 < Math.min(this.top - 6, z + 200); n++) { const at = n * H * 4; if (at < this.riseZ + 14) continue; this.floors.add(M.makeTranslation(0, AXIS, at), 0, 0, CLEAR - 0.4, hash(n), 0, 1, 0, 1); }
    this.floors.end(); if (this.tick % 240 === 0) for (const x of this.state.values()) if (x.seen < this.tick - 200) this.state.delete(x.id);
    this.wheels(z, a.t); this.tornWall(dt); this.works.end(dt); this.lamps(z);
    // ───── the lake
    const bottom = up ? this.riseZ - 5 : v.bottom ?? Infinity; this.lake.visible = this.forced > 0 || bottom < z + AHEAD + 20; if (this.lake.visible) this.lake.position.set(0, AXIS, Number.isFinite(bottom) ? bottom : 0);
    this.glints.end();
  }
  private drawFloor(b: Block, v: FlightView, dt: number) {
    const s = this.floor(b.id); s.seen = this.tick; const away = b.z - v.sun.z, falls = v.sun.state === 'falling'; if (s.melt < 0.01 && (away < -1 || !falls && b.z < v.flyer.z + 30)) s.melt = 1; if (s.melt >= 0.01 && s.melt < 1) s.melt = Math.min(1, s.melt + dt / 0.42); s.hot = s.melt > 0 ? 1 : ease(1 - (away - 2) / 46);
    if (b.broken !== undefined || s.broken > 0) s.broken = Math.min(1, Math.max(s.broken + dt / 1.1, b.broken !== undefined ? 0.001 : 0)); if (s.broken >= 1) return false; this.floors.add(M.makeTranslation(0, AXIS, b.z - b.hz), b.x, b.y + LIFT - AXIS, b.hx, b.seed, s.hot, s.melt, s.broken, 0);
    if (s.melt > 0.4 && s.broken === 0) this.glints.add(b.x, b.y + LIFT, b.z + 2.2, b.hx * 0.97, 0, 0.42 * s.melt * clamp((b.z - v.flyer.z) / 14), 2); return s.melt > 0.2;
  }
  private drawWork(b: Block, a: Air) {
    if (b.kind === 'gear' && Math.abs(b.x) > 11) return; /* the two wheels at the wall that catch the dragon's tail: he brings his own */ const y = b.y + LIFT; if (b.broken !== undefined) { const s = this.floor(b.id); s.seen = this.tick; if (s.broken === 0) { s.broken = 1; for (let i = 0; i < 12; i++) this.works.throw(b.x + (Math.random() - 0.5) * 2 * b.hx, y + (Math.random() - 0.5) * 2 * b.hy, b.z, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, 20 + 25 * Math.random(), 0.3 + 0.4 * Math.random(), 1); } return; }
    const turn = b.turn ?? 0, spin = b.spin ?? 0; if (b.kind === 'arm') { this.works.arm(b.x, y, b.z, b.hx, b.hy, b.hz, turn, b.seed); if (spin) for (const e of [0, 180]) this.works.trail(b.x, y, b.z, b.hx, turn + e, spin, 1.5, 0.8); } else if (b.kind === 'gear') { this.works.gear(b.x, y, b.z, b.hx, b.hz, turn, b.seed); if (spin) for (const e of [0, 120, 240]) this.works.trail(b.x, y, b.z, b.hx + 0.55, turn + e, spin, 0.4, 0.6); } else if (b.kind === 'rubble') this.works.rock(b.x, y, b.z, b.hx, b.hy, b.hz, a.t * (0.7 + b.seed), b.seed);
    // 'tail' belongs to the dragon (another part)
  }
  /** Wheels half sunk in the wall of the clockwork; they hurt nobody, they stand outside CLEAR. */
  private wheels(z: number, t: number) { if (this.rising) return; for (let n = Math.floor((this.eye - BEHIND) / H); n * H < z + 170; n++) { const k = n & 63; if (this.number[k] !== n || STOREYS[this.storey[k]] !== 'clock') continue; for (let i = 0; i < 3; i++) { const h = hash(n * 7 + i), r = 3.0 + 2.2 * h, q = (hash(n) + i / 3) * 6.283 + 0.4, d = CLEAR + 0.3 + r; this.works.gear(Math.cos(q) * d, AXIS + Math.sin(q) * d, n * H + 2 + 8 * hash(n * 3 + i * 5), r, 0.42, (i % 2 ? 1 : -1) * t * 150 / r + h * 90, h, false); } } }
  private tornWall(dt: number) {
    const w = this.wound, u = this.l.uWound.value as Vector4; if (!w.on) { u.set(0, -9999, 1, 1); return; } w.t += dt; if (w.z < this.eye - 14) { w.on = false; return; } const k = 1 - Math.exp(-w.t * 9), wide = 7.4 * k, high = 8.2 * k; u.set(w.a, w.z, Math.max(0.01, wide), Math.max(0.01, high));
    for (let i = 0; i < 30; i++) { const q = i / 30 * 6.283, j = 0.94 + 0.24 * hash(i + 0.5), a = w.a + Math.cos(q) * wide * j / R, s = k * (0.55 + 0.85 * hash(i * 1.7)), r = R + 0.4 - 1.1 * hash(i * 2.3); this.works.rock(Math.cos(a) * r, AXIS + Math.sin(a) * r, w.z + Math.sin(q) * high * j, s, s * 0.9, s * 1.1, i * 1.3, hash(i)); }
    this.glints.add(Math.cos(w.a) * (R - 0.5), AXIS + Math.sin(w.a) * (R - 0.5), w.z, 5.4 * k, 0, 0.42 * k, 3, w.a);
  }
  private lamps(z: number) {
    const up = this.rising, fast = this.l.uFast.value, wake = this.l.uWake.value; for (let n = Math.floor((this.eye - 2) / H); n * H < z + (up ? 150 : 84); n++) { const k = n & 63; if (this.number[k] !== n) continue; const s = STOREYS[this.storey[k]], base = n * H, turn = turnOf(n); if (s === 'smooth') { for (let i = 0; i < BAYS; i += 2) { const a = (i + 0.5 + turn) * STEP; this.glints.add(Math.cos(a) * (R - 0.6), AXIS + Math.sin(a) * (R - 0.6), base + 1.5, 0.75, 8.5 + 9 * Math.max(0, fast - 0.6), 0.55, 0); } continue; } if (s === 'clock' || s === 'crown') continue; const lz = up ? base + LAMP.h : base + H - LAMP.h, lit = up ? ease((wake - lz) / 8) : 1; if (lz > z + (up ? 150 : 84) || lit < 0.02) continue; const flare = up ? Math.exp(-(((wake - lz - 6) / 9) ** 2)) : 0, r = R - LAMP.d - (s === 'library' ? 0.35 : 0);
      for (let i = 0; i < BAYS; i += LAMP.every) { const a = (i + turn) * STEP, blue = !up || i % 4 === 0; this.glints.add(Math.cos(a) * r, AXIS + Math.sin(a) * r, lz, up ? 1.9 + 2 * flare : 1.35, (up ? 2.5 : 1.2) * fast + 0.01, (up ? 0.9 + flare : 0.62 * (1 - 0.6 * this.l.uHush.value)) * lit, blue ? 1 : 0); } }
  }
  warm(on: boolean) { this.forced = on ? 1 : 0; for (const x of [...this.rings, this.floors, ...this.works.all, this.falls]) x.force(on); this.laid = ''; if (on) this.root.visible = true; }
  private anew() { this.number.fill(-99999); this.laid = ''; this.wave = NaN; this.state.clear(); this.works.clear(); this.wound.on = false; this.fresh = true; }
  reset() { this.anew(); this.shown = this.rising = false; this.top = this.riseZ = this.was = NaN; this.out = 0; }
}
export const makeShaft = (s: TownUniforms) => new Shaft(s);
