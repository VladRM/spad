/**
 * What he throws at the player, and what comes of it: the dark fire and the ball of light (foes-fire), smoke that is sucked in, called, turned, driven out (foes-smoke), bats, splinters and their trails (foes-bats), the dome of the shield (foes-dome),
 * short bursts (foes-burst), lights that stay: throat, eyes, dizzy stars, the mark (foes-glow). Here is only what happens when and where; all places come from the rules (plate) and from what the Dragon has written into Air.
 * Light blue is the player's, ember and dark violet are the danger; nothing is drawn larger because it is far away.
 */
import { Group, Vector3, type Color } from 'three';
import { clamp, damp, ease, HUE, lerp, rnd } from '../../comun/fx/glsl.ts';
import { srgb } from '../../comun/load.ts';
import type { Lights } from '../art/light.ts';
import { at, clashZ, EYE, FAR, HERO_Z, PLATE, seen } from '../art/plate.ts';
import { PATCHES, type EclipseEvent, type EclipseView } from '../types.ts';
import { Bats, facing, Splinters, Trails } from './foes-bats.ts';
import { Bursts, KIND } from './foes-burst.ts';
import { Dome } from './foes-dome.ts';
import { Ball, Torrent, Wave } from './foes-fire.ts';
import { GLOW, Glows } from './foes-glow.ts';
import { scaled, TINT } from './foes-lib.ts';
import { SMOKE, Smoke } from './foes-smoke.ts';
import type { Air, Part } from './part.ts';

const BATS = 28, SHARDS = 18, P = new Vector3(), Q = new Vector3(), W = new Vector3(), V = new Vector3(), COOL = srgb('#BFF6FF'), WARM = srgb('#FFD0A0'), STONE = srgb('#C9A98A'), SHRED = srgb('#8A7CC0'), O = { x: 0, y: 0 }, SUN = { x: 0, y: 0 };
/** Somebody that flies: where it was, how fast it is, so that it can look where it goes. */
interface Flyer { id: number; seen: number; p: Vector3; v: Vector3; bank: number; beat: number; gone: boolean }
/** Where the sun is seen now, on the plate. */
function sunAt(l: Lights) { const d = l.u.uSun.value; SUN.x = -d.x / d.z * FAR; SUN.y = EYE - d.y / d.z * FAR; }
const flyers = (n: number): Flyer[] => Array.from({ length: n }, () => ({ id: -1, seen: -1, p: new Vector3(), v: new Vector3(), bank: 0, beat: 0, gone: false }));

export class Foes implements Part {
  readonly root = new Group(); private readonly time = { value: 0 }; private readonly fire = new Torrent(); private readonly ball = new Ball(); private readonly wave = new Wave(); private readonly smoke = new Smoke(); private readonly glows = new Glows(this.time); private readonly bursts = new Bursts(this.time); private readonly dome = new Dome(); private readonly bats: Bats; private readonly splinters: Splinters; private readonly trails = new Trails(this.time, BATS + SHARDS);
  private readonly swarm = flyers(BATS); private readonly rain = flyers(SHARDS); private tick = 0;
  /** the ball: place in the frame, and what is left of the last clash */ private readonly b = new Vector3(); private fireK = 0; private reach = 0; private ballK = 0; private jolt = 0; private strong = 0; private knock = -1; private mine = 1; private weak = 0; private win = -1; private burst = false; private big = 0; private at = 0.5; private rate = 0; private rate2 = 0; private open = 0;
  private maw = 0; private smokeK = 0; private smokeMode = 0; private leave = -1; private mark = 0; private markT = 0; private markKind = ''; private readonly markP = new Vector3(); private stars = 0;
  /** the last blow: 0..1 the ball flies up into the sun, seconds of glitter after it */ private last = false; private glitter = 0;
  /** the darkness that runs over him: where it is now, where it goes, seconds it still burns; when he lands: 1 = he is in the air */ private readonly fuse = new Vector3(); private readonly fuseTo = new Vector3(); private fuseT = 0; private flying = 0; private show = false;
  constructor(private readonly l: Lights) { this.root.name = 'foes'; this.bats = new Bats(l, BATS); this.splinters = new Splinters(l, SHARDS); this.root.add(this.fire.mesh, this.ball.mesh, this.wave.mesh, this.smoke.mesh, this.glows.mesh, this.bursts.mesh, this.dome.mesh, this.bats.mesh, this.splinters.mesh, this.trails.mesh); }

  /** Streaks from a place, mostly to one side of the picture. */
  private spray(a: Air, p: Vector3, n: number, speed: number, c: Color, x = 0, y = 0, size = 0.07, life = 0.5, fall = 5) { for (let i = 0; i < n; i++) { const w = rnd(Math.PI * 2), k = speed * rnd(0.3, 1.1); a.sparks.one(p.x, p.y, p.z, (Math.cos(w) + x) * k, (Math.sin(w) + y) * k, rnd(-0.2, 0.5) * k, life * rnd(0.5, 1.2), c, size * rnd(0.6, 1.4), 0.028, 0, fall); } }
  private flakes(a: Air, p: Vector3, n: number, speed: number, c: Color, size = 0.12, life = 0.8, fall = 7) { for (let i = 0; i < n; i++) { const w = rnd(Math.PI * 2), k = speed * rnd(0.3, 1.1); a.sparks.one(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.3, 0.3), p.z, Math.cos(w) * k, Math.sin(w) * k + 1.5, rnd(-0.2, 0.6) * k, life * rnd(0.6, 1.2), c, size * rnd(0.6, 1.4), 0, 2, fall); } }
  private puffs(a: Air, p: Vector3, n: number, spread: number, size: number, life: number, x = 0, y = 0, wait = 0) { for (let i = 0; i < n; i++) a.sparks.one(p.x + rnd(-spread, spread), p.y + rnd(-spread, spread), p.z + rnd(-0.5, 0.5), x + rnd(-1.2, 1.2), y + rnd(-1.2, 1.2), 0, life * rnd(0.7, 1.2), i % 3 ? TINT.smoke : TINT.night, size * rnd(0.6, 1.3), 0, 1, 0, rnd(wait)); }

  onEvent(e: EclipseEvent, v: EclipseView, a: Air) {
    const B = this.bursts, h = a.hero.chest; this.time.value = a.t;
    switch (e.type) {
      case 'retry': this.reset(); break;
      case 'clash': this.win = -1; this.burst = false; this.reach = 0; this.fireK = 1; this.big = e.big ? 1 : 0; this.jolt = 1; this.spray(a, a.dragon.mouth, 16, 9, HUE.deep); break;
      case 'push': { const s = e.strong ? 1 : 0; this.jolt = 0.7 + 0.5 * s; this.strong = s; this.knock = 1; const r = scaled(this.b.z); B.put(KIND.ring, this.b, (3.2 + 2 * s) * r, HUE.ice, 0.32 + 0.1 * s, rnd(6)); if (s) { B.put(KIND.ring, this.b, 6.5 * r, HUE.white, 0.42, rnd(6), 0.05); B.put(KIND.star, this.b, 5.2 * r, HUE.ice, 0.26, rnd(6)); this.flakes(a, this.b, 10, 11, HUE.ice, 0.13); }
        V.subVectors(a.dragon.mouth, this.b); const l = Math.hypot(V.x, V.y) || 1; this.spray(a, this.b, 12 + 16 * s, 11 + 4 * s, HUE.ice, V.x / l * 1.3, V.y / l * 1.3, 0.08, 0.45); break; }
      case 'step': {
        // a ring of the eclipse breaks: a blow at the ball, light that runs up to the sun and round, gold that rains from there; each greater than the one before
        const s = clamp(e.step, 1, 3), q = 0.75 + 0.3 * s, b = this.b, r = scaled(b.z); sunAt(this.l); seen(O, b); this.wave.shine(O.x, O.y, SUN.x, SUN.y, q, 0.9 + 0.12 * s); this.jolt = 1.2; this.strong = 1; this.knock = 1; a.flash = Math.max(a.flash, 0.28 + 0.1 * s); a.shake(0.7 + 0.1 * s);
        B.put(KIND.star, b, (6 + 1.6 * s) * r, HUE.cream, 0.45, rnd(6)); for (let i = 0; i <= s; i++) B.put(KIND.ring, b, (5 + 3 * i) * r, i % 2 ? HUE.gold : HUE.ice, 0.5 + 0.12 * i, rnd(6), 0.06 * i); this.spray(a, b, 30 + 12 * s, 14 + 3 * s, HUE.ice, 0, 0.3, 0.10, 0.7); this.spray(a, b, 18 + 8 * s, 13, HUE.gold, 0, 0.2, 0.10, 0.8); this.shower(a, 34 + 22 * s, 0.25, 0.5); break; }
      case 'pass': {
        const s = e.side === 'left' ? 1 : -1; this.wave.wind(s); for (let i = 0; i < 46; i++) { at(P, -s * 17, rnd(-8, 8), rnd(PLATE + 2, HERO_Z + 5)); a.sparks.one(P.x, P.y, P.z, s * rnd(45, 85), rnd(-3, 3), 0, rnd(0.45, 0.8), i % 4 ? HUE.grey : HUE.ice, rnd(0.03, 0.06), 0.03, 0, 0, rnd(0.5)); }
        for (let i = 0; i < 26; i++) { at(P, -s * rnd(12, 18), rnd(-8, 7), rnd(PLATE, HERO_Z)); a.sparks.one(P.x, P.y, P.z, s * rnd(28, 60), rnd(-6, 6), 0, rnd(0.7, 1.3), i % 3 ? SHRED : TINT.smoke, rnd(0.7, 1.7), 0, 1, 0, rnd(0.45)); if (i < 14) a.sparks.one(P.x, P.y, P.z, s * rnd(30, 60), rnd(-4, 8), 0, rnd(0.6, 1.2), HUE.deep, rnd(0.05, 0.09), 0.02, 0, 2, rnd(0.4)); } break; }
      case 'leap': {
        P.copy(a.dragon.chest); this.puffs(a, P, 26, 2.6, 2, 1.1, 0, -1, 0.2); this.flakes(a, P.setY(P.y - 2.5), 18, 8, STONE, 0.16, 1.2, 12); for (let i = 0; i < 22; i++) { const w = rnd(Math.PI * 2), k = rnd(10, 20); a.sparks.one(P.x + Math.cos(w) * 2, P.y, P.z + 1, Math.cos(w) * k, Math.sin(w) * k * 0.4 - 2, 0, rnd(0.6, 1.1), i % 2 ? STONE : TINT.smoke, rnd(0.6, 1.2), 0, 1, 0, rnd(0.12)); }
        this.flying = e.to === 'top' ? 1 : 0; break; }
      case 'dimmed': { const i = PATCHES.indexOf(e.patch); a.dragon.patch(i, P); if (v.scene?.what === 'dark' || this.fuseT > 0) { if (this.fuseT <= 0) this.fuse.copy(P); this.fuseTo.copy(P); this.fuseT = 0.75; this.flakes(a, P, 7, 8, HUE.deep, 0.11, 0.9, 3); this.spray(a, P, 12, 11, HUE.deep, 0, 0.3, 0.07, 0.6); this.flakes(a, P, 6, 7, TINT.smoke, 0.24, 0.9, 2); } this.puffs(a, P, 7, 1.4, 1.7, 1.1, 0, 0.8, 0.15); break; }
      case 'clashWon': this.last = v.act === 3 && (a.stage.sun > 0.5 || !!v.clash?.big); this.win = 0; this.burst = false; this.fireK = 1; this.reach = 1; this.knock = -1; break;
      case 'clashLost': this.wave.roll(this.ball.un.at.value.x / scaled(this.b.z), clamp(v.hero.y + 2, -8, 8)); this.spray(a, this.b, 26, 14, HUE.deep); B.put(KIND.crack, this.b, 3.4 * scaled(this.b.z), TINT.ember, 0.45, rnd(6)); this.fireK = 0.8; this.ballK = 0; break;
      case 'swarm': { const x = e.from === 'left' ? -15 : e.from === 'right' ? 15 : 0, y = e.from === 'above' ? 8.4 : 0; for (let i = 0; i < 5; i++) { at(P, x + (e.from === 'above' ? rnd(-7, 7) : 0), y + (e.from === 'above' ? 0 : rnd(-4, 5)), PLATE + 2); this.puffs(a, P, 3, 0.6, 1.5, 1, -Math.sign(x) * 2.5, e.from === 'above' ? -2 : 0, 0.5); } break; }
      case 'warn': if (e.what === 'swarm') { if (e.from) { const above = e.from === 'above', x = e.from === 'left' ? -14.2 : 14.2; for (let i = 0; i < 3; i++) { at(P, above ? -6 + 6 * i : x, above ? 7.6 : -2.5 + 3 * i, PLATE + 2); B.put(KIND.gulp, P, 1.9, TINT.violet, 0.55, 0, 0.12 * i); this.puffs(a, P, 3, 0.5, 1.2, 0.9, above ? 0 : -Math.sign(x) * 3, above ? -2 : 0, 0.4); this.spray(a, P, 4, 6, TINT.violet, above ? 0 : -Math.sign(x), above ? -1 : 0, 0.06, 0.6); } } B.put(KIND.gulp, a.dragon.head, 3.2, TINT.violet, 0.5); B.put(KIND.ring, a.dragon.head, 5, TINT.violet, 0.5, 0, 0.45); } else if (e.what === 'rain') B.put(KIND.gulp, P.copy(a.dragon.head).setY(a.dragon.head.y + 1.6), 3, TINT.ember, 0.6); else B.put(KIND.gulp, a.dragon.mouth, 3.6, TINT.ember, 0.6); break;
      case 'shade': { for (const f of this.swarm) if (f.id === e.id) { f.gone = true; B.put(KIND.dust, f.p, 1.5, HUE.ice, 0.4, rnd(6)); this.spray(a, f.p, 7, 5, HUE.ice, 0, 0.2, 0.05, 0.5, 2); for (let i = 0; i < 6; i++) a.sparks.one(f.p.x, f.p.y, f.p.z, f.v.x * 0.4 + rnd(-2, 2), f.v.y * 0.4 + rnd(-1, 2.5), f.v.z * 0.4, rnd(0.6, 1.1), HUE.ice, rnd(0.05, 0.11), 0, 3, 1); this.flakes(a, f.p, 4, 4, TINT.smoke, 0.13, 0.7); } break; }
      case 'bitten': P.copy(h); P.z -= 2; B.put(KIND.crack, P, 2.1, TINT.ember, 0.4, rnd(6)); this.puffs(a, P, 5, 0.3, 0.6, 0.6); break;
      case 'blocked': { let near: Flyer | null = null; for (const f of this.rain) if (f.id >= 0 && (!near || f.p.distanceToSquared(h) < near.p.distanceToSquared(h))) near = f; P.copy(near ? near.p : h); P.z = h.z - 1.2; this.dome.hit(P); P.sub(h).setLength(1.6).add(h); B.put(KIND.star, P, 1.1, HUE.ice, 0.2, rnd(6)); this.flakes(a, P, 5, 6, TINT.smoke, 0.12, 0.5); this.spray(a, P, 6, 7, HUE.ice, 0, 0.4, 0.05, 0.35); this.spray(a, P, 3, 6, HUE.deep, 0, 0.4, 0.05, 0.35); break; }
      case 'hurt': P.copy(h); P.z -= 2; B.put(KIND.crack, P, 3.1, TINT.ember, 0.45, rnd(6)); B.put(KIND.ring, P, 2.4, TINT.violet, 0.4, rnd(6), 0.04); this.puffs(a, P, 9, 0.5, 0.9, 0.7); this.spray(a, P, 14, 9, TINT.violet); this.spray(a, P, 6, 8, HUE.deep); break;
      case 'eyes': for (const p of [a.dragon.eyeR, a.dragon.eyeL]) B.put(KIND.star, p, 3.4, HUE.ice, 0.34, rnd(6)); B.put(KIND.ring, a.dragon.head, 5, HUE.ice, 0.5, 0); B.put(KIND.ring, a.dragon.head, 7.5, HUE.white, 0.6, 1, 0.08); this.spray(a, a.dragon.head, 34, 12, HUE.ice, 0, 0.1, 0.08, 0.7); a.flash = Math.max(a.flash, 0.35); break;
      case 'mood': if (e.mood === 'startled') { this.stars = 1; if (v.gloom < 0.3) for (let i = 0; i < 3; i++) B.put(KIND.ring, a.dragon.head, 2.6 + i * 1.2, i % 2 ? HUE.gold : HUE.ice, 0.5, i * 2, 0.10 * i); } break;
      case 'sunrise': this.leave = 0; B.put(KIND.ring, a.dragon.chest, 8, HUE.gold, 0.8, 0, 0.5); B.put(KIND.star, a.dragon.chest, 5, HUE.glass, 0.5, 1, 0.5); break;
    }
  }

  update(v: EclipseView, a: Air, dt: number) {
    const t = a.t, D = a.dragon; this.time.value = t; this.tick++; this.glows.begin(); this.trails.begin();
    this.clash(v, a, dt); this.shades(v, a, dt); this.shards(v, a, dt);
    // ── smoke: sucked in, called, turned above his head, driven out at the end
    const mood = v.dragon.mood, warn = v.hint === 'shield' && mood === 'swarm' ? SMOKE.crown : mood === 'swarm' ? SMOKE.call : mood === 'inhale' ? SMOKE.in : -1, S = this.smoke.un, want = warn < 0 ? 0 : warn === SMOKE.in ? ease(v.dragon.k * 3) : warn === SMOKE.call ? 0.9 : v.shards.length ? 0.6 : 1;
    if (this.leave >= 0) { this.leave += dt / 2.6; this.smokeMode = SMOKE.leave; this.smokeK = 1; if (this.leave >= 1) this.leave = -1; } else { if (warn >= 0 && (this.smokeK < 0.05 || this.smokeMode === SMOKE.leave)) this.smokeMode = warn; this.smokeK = damp(this.smokeK, warn === this.smokeMode ? want : 0, 14, dt); }
    // the front of the darkness runs from piece to piece like a fuse and leaves smoke and torn embers behind
    if (this.fuseT > 0) { this.fuseT -= dt; this.fuse.lerp(this.fuseTo, 1 - Math.exp(-9 * dt)); this.smokeMode = SMOKE.fuse; this.smokeK = clamp(this.fuseT * 4); if (dt > 0) for (let i = 0; i < 3; i++) { const w = rnd(Math.PI * 2), F = this.fuse; if (i < 2) a.sparks.one(F.x + Math.cos(w) * 1.6, F.y + Math.sin(w) * 1.6, F.z + 1.5, Math.cos(w) * 4, Math.sin(w) * 4 + 2, 0, rnd(0.5, 1), HUE.deep, rnd(0.05, 0.10), 0.02, 0, -2); else a.sparks.one(F.x + rnd(-1.2, 1.2), F.y + rnd(-1.2, 1.2), F.z + 1, rnd(-1, 1), rnd(0, 2), 0, rnd(0.7, 1.2), TINT.night, rnd(1, 1.8), 0, 1, 0); } if (this.fuseT <= 0) this.smokeK = 0; }
    // he comes down on the roof: dust to both sides
    if (this.flying && a.stage.top > 0.93) { this.flying = 0; for (const n of ['legL', 'legR'] as const) { a.dragon.patch(PATCHES.indexOf(n), P); for (let i = 0; i < 16; i++) { const s = rnd() < 0.5 ? -1 : 1; a.sparks.one(P.x, P.y - 0.4, P.z + 0.6, s * rnd(4, 20), rnd(0, 3), rnd(0, 4), rnd(0.7, 1.3), i % 3 ? STONE : TINT.smoke, rnd(0.5, 1.1), 0, 1, 0); } this.flakes(a, P, 10, 9, STONE, 0.15, 1, 14); } a.shake(0.6); }
    // after the last blow gold falls for a long while
    if (this.glitter > 0) { this.glitter -= dt; this.rate2 += dt * 46 * clamp(this.glitter / 2); while (this.rate2 > 1) { this.rate2 -= 1; at(P, rnd(-16, 16), rnd(1, 11), rnd(2, HERO_Z + 2)); a.sparks.one(P.x, P.y, P.z, rnd(-0.6, 0.6), rnd(-1.8, -0.4), 0, rnd(2, 3.6), Math.random() < 0.65 ? HUE.gold : Math.random() < 0.5 ? HUE.cream : HUE.ice, rnd(0.07, 0.17), 0, Math.random() < 0.4 ? 2 : 3, 0.3); } }
    S.time.value = t % 600; S.mode.value = this.smokeMode; S.k.value = this.smokeK; S.go.value = Math.max(0, this.leave); S.at.value.copy(this.smokeMode === SMOKE.fuse ? this.fuse : this.smokeMode === SMOKE.in ? D.mouth : this.smokeMode === SMOKE.leave ? D.chest : D.head); this.smoke.mesh.visible = this.smokeK > 0.02;
    if (this.leave > 0.25) { this.rate += dt * 26; while (this.rate > 1) { this.rate -= 1; a.sparks.one(D.chest.x + rnd(-4, 4), D.chest.y + rnd(0, 6), D.chest.z + rnd(1, 4), rnd(-1, 1), rnd(0.4, 2), 0, rnd(0.9, 1.8), HUE.gold, rnd(0.08, 0.18), 0, 3, -0.4); } }
    if (v.scene?.what === 'sunrise' || v.state === 'won') if (Math.random() < dt * 22) { at(P, rnd(-16, 16), rnd(-9, 8), rnd(PLATE, HERO_Z + 3)); a.sparks.one(P.x, P.y, P.z, rnd(-0.5, 0.5), rnd(0.3, 1.1), 0, rnd(1.6, 3), Math.random() < 0.3 ? HUE.cream : HUE.gold, rnd(0.06, 0.13), 0, 3, -0.2); }
    // ── his throat, his eyes in the dark, stars round a dizzy head
    const inhale = mood === 'inhale' ? 0.15 + 0.85 * v.dragon.k : 0, throat = Math.max(inhale, v.clash ? 0.75 : 0); this.maw = damp(this.maw, throat, throat > this.maw ? 16 : 9, dt); this.open = damp(this.open, v.clash ? 1 : 0, 9, dt); /* while he breathes, his face stays free */ this.glows.put(GLOW.maw, D.mouth, (1.2 + 1.5 * this.maw) * (1 - 0.6 * this.open), this.maw * (1 - 0.35 * this.open), 0.8); this.l.u.uMaw.value.set(D.mouth.x, D.mouth.y, D.mouth.z + 0.6, this.maw * (0.85 + 0.15 * Math.sin(t * 23)));
    const dark = clamp((v.gloom - 0.3) / 0.4) * clamp(D.eyes); this.glows.put(GLOW.eye, D.eyeR, 1.5, dark, 0.8); this.glows.put(GLOW.eye, D.eyeL, 1.5, dark, 0.8);
    this.stars = damp(this.stars, mood === 'startled' ? 1 : 0, mood === 'startled' ? 9 : 5, dt); P.copy(D.head); P.y += 1.1; this.glows.put(GLOW.stars, P, 2.1, this.stars, 3);
    // ── what the light is wanted for, only while it is new
    const m = v.aim, asks = m && (m.kind === 'mirror' || m.kind === 'eyes' || m.kind === 'breath') ? m : null; if (asks) { if (asks.kind !== this.markKind) { this.markKind = asks.kind; this.markT = 0; } at(this.markP, asks.x, asks.y, PLATE + 4); this.markT += dt; } else if (this.markT > 0.5) this.markKind = '';
    const met = asks && (asks.kind === 'breath' ? v.beam.hits === 'breath' : asks.kind === 'mirror' ? v.beam.hits === 'mirror' || v.beam.path.length > 2 : v.dragon.mood === 'startled'), need = asks && !met && this.markT < 4 ? 1 : 0; this.mark = damp(this.mark, need, need ? 7 : 12, dt); this.glows.put(GLOW.mark, this.markP, 1.25 * scaled(this.markP.z), this.mark, 0);
    this.dome.update(t, a.hero.chest, v.hero.shield, dt); this.wave.update(t, dt); if (this.show) this.all(a); this.trails.end(); this.glows.end(); this.bursts.flush();
  }

  /** Light against dark fire. */
  private clash(v: EclipseView, a: Air, dt: number) {
    const c = v.clash, F = this.fire.un, O = this.ball.un, t = a.t, mouth = a.dragon.mouth; this.jolt = Math.max(0, this.jolt - dt * 3.6); if (this.knock >= 0) { this.knock -= dt * 4.2; if (this.knock < -0.2) this.knock = -1; }
    if (c) { this.at = c.at; at(this.b, c.x, c.y, clashZ(c.at, mouth.z)); this.reach = Math.min(1, this.reach + dt / 0.13); this.ballK = damp(this.ballK, this.reach >= 1 ? 1 : 0, 30, dt); this.fireK = damp(this.fireK, 1, 20, dt); this.weak = damp(this.weak, c.weak ?? 0, 28, dt); this.mine = damp(this.mine, v.beam.hits === 'breath' ? 1 : 0.35, 14, dt); this.big = c.big ? 1 : 0; }
    else if (this.win >= 0) {
      const last = this.last; this.win += dt / (last ? 0.62 : 0.24); const k = clamp(this.win); if (!this.burst) { if (last) { sunAt(this.l); at(Q, SUN.x, SUN.y, a.dragon.chest.z + 3); P.lerpVectors(this.b, Q, k * k * (3 - 2 * k)); } else P.lerpVectors(this.b, mouth, k * k); O.at.value.copy(P); if (last && dt > 0) { this.spray(a, P, 3, 6, HUE.ice, 0, -0.6, 0.10, 0.7); this.spray(a, P, 2, 6, HUE.gold, 0, -0.6, 0.10, 0.8); } }
      if (last && k >= 1 && !this.burst) this.finale(a);
      if (k >= 1 && !this.burst) { this.burst = true; const B = this.bursts; P.copy(mouth); P.z += 0.6; B.put(KIND.star, P, 7.5, HUE.cream, 0.5, rnd(6)); B.put(KIND.star, P, 5, HUE.ice, 0.4, rnd(6), 0.05); B.put(KIND.ring, P, 6, HUE.ice, 0.5, rnd(6)); B.put(KIND.ring, P, 9.5, HUE.gold, 0.7, rnd(6), 0.07); B.put(KIND.ring, P, 13, HUE.ice, 0.85, rnd(6), 0.16); this.spray(a, P, 60, 17, HUE.ice, 0, 0.1, 0.10, 0.8); this.spray(a, P, 40, 14, HUE.gold, 0, 0.1, 0.10, 0.9); this.flakes(a, P, 34, 13, HUE.gold, 0.2, 1.3); this.flakes(a, P, 26, 12, HUE.ice, 0.18, 1.2); a.flash = Math.max(a.flash, 0.55); a.shake(0.8); }
      if (this.burst) { this.ballK = damp(this.ballK, 0, 14, dt); this.fireK = damp(this.fireK, 0, 16, dt); if (this.ballK < 0.02) { this.win = -1; this.last = false; } } this.weak = 0;
    } else { this.ballK = damp(this.ballK, 0, 16, dt); this.fireK = damp(this.fireK, 0, 11, dt); }
    const on = this.fireK > 0.02 && (!!c || this.win >= 0 || this.reach > 0); this.fire.mesh.visible = on; if (!on) this.reach = 0; const s = scaled(this.b.z), near = 1 - this.at, big = this.big, T = t % 600;
    if (on) { F.time.value = T; F.from.value.copy(mouth); F.to.value.copy(this.b); F.wide.value.set((0.42 + 0.08 * big) * scaled(mouth.z), (1.55 + 0.35 * near + 0.6 * big) * s); F.k.value = this.fireK; F.reach.value = this.reach; F.weak.value = this.weak; F.knock.value = this.knock; F.win.value = this.win < 0 ? -1 : clamp(this.win * (this.last ? 2.2 : 1)) * 1.4; F.rage.value = near; }
    this.ball.mesh.visible = this.ballK > 0.02; const L = this.l.u.uBall.value;
    if (this.ball.mesh.visible) { if (this.win < 0) O.at.value.copy(this.b); O.time.value = T; O.size.value = (0.82 + 0.16 * near + 0.24 * big) * s * (1 + 0.16 * this.jolt * (1 + this.strong) * Math.cos(this.jolt * 9)) * lerp(0.4, 1, this.ballK); O.k.value = this.ballK; O.push.value = this.jolt; O.weak.value = this.weak; O.mine.value = this.mine; O.big.value = big; V.subVectors(mouth, a.hero.tip); const l = Math.hypot(V.x, V.y) || 1; O.way.value.set(V.x / l, V.y / l);
      const p = O.at.value; L.set(p.x, p.y, p.z + 1.5, this.ballK * (0.42 + 0.14 * big + 0.3 * this.jolt + 0.05 * Math.sin(t * 37))); this.l.u.uBallC.value.lerpColors(WARM, COOL, clamp(0.45 + 0.35 * this.weak + 0.3 * this.jolt));
      // sparks to both sides of the line on which the two push
      if (c && dt > 0) { this.rate += dt * (55 + 20 * big); const x = O.way.value.y, y = -O.way.value.x; while (this.rate > 1) { this.rate -= 1; const side = Math.random() < 0.5 ? -1 : 1, k = rnd(5, 14), w = rnd(-0.55, 0.55), q = Math.random(); a.sparks.one(p.x, p.y, p.z + 0.5, (x * side + O.way.value.x * w) * k, (y * side + O.way.value.y * w) * k, rnd(-1, 4), rnd(0.3, 0.75), q < 0.42 ? HUE.ice : q < 0.75 ? HUE.deep : q < 0.9 ? HUE.gold : TINT.violet, rnd(0.05, 0.11), 0.03, 0, 6); if (q > 0.86) a.sparks.one(p.x, p.y, p.z, x * side * k * 0.5, y * side * k * 0.5 + 2, rnd(0, 3), rnd(0.6, 1.1), q > 0.93 ? HUE.gold : HUE.ice, rnd(0.10, 0.2), 0, 2, 7); } }
    } else L.w = 0;
  }

  /** Golden pieces fall from the sun. */
  private shower(a: Air, n: number, wait: number, over: number) { sunAt(this.l); for (let i = 0; i < n; i++) { const w = rnd(Math.PI * 2), k = rnd(2, 13); at(P, SUN.x + Math.cos(w) * 2.6, SUN.y + Math.sin(w) * 2.6, rnd(0, 12)); a.sparks.one(P.x, P.y, P.z, Math.cos(w) * k, Math.sin(w) * k * 0.7 + 1, rnd(0, 6), rnd(1.1, 2.2), i % 4 ? HUE.gold : HUE.cream, rnd(0.10, 0.26), 0, i % 3 ? 2 : 3, rnd(4, 8), wait + rnd(over)); } }
  /** The last blow of the fight: the sun is free. The greatest light of the game, but the white is over at once; then it glitters for long. */
  private finale(a: Air) {
    const B = this.bursts; this.burst = true; sunAt(this.l); at(P, SUN.x, SUN.y, a.dragon.chest.z + 3); V.copy(P); this.wave.shine(SUN.x, SUN.y - 0.2, SUN.x, SUN.y, 1.25, 1.9); a.flash = 0.8; a.shake(1); this.glitter = 6;
    B.put(KIND.star, V, 17, HUE.cream, 0.6, rnd(6)); B.put(KIND.star, V, 12, HUE.gold, 1, rnd(6), 0.1); B.put(KIND.star, V, 9, HUE.ice, 0.7, rnd(6), 0.22); for (let i = 0; i < 6; i++) B.put(KIND.ring, V, 8 + 3.4 * i, i % 2 ? HUE.gold : HUE.ice, 0.8 + 0.12 * i, rnd(6), 0.11 * i);
    this.spray(a, V, 110, 30, HUE.gold, 0, 0, 0.13, 1.1, 3); this.spray(a, V, 80, 26, HUE.ice, 0, 0, 0.12, 1, 3); this.flakes(a, V, 80, 20, HUE.gold, 0.26, 2, 5); this.flakes(a, V, 40, 17, HUE.cream, 0.22, 2, 5); this.shower(a, 90, 0.3, 1.2);
  }

  private find(all: Flyer[], id: number, p: Vector3, dt: number, beat: number): Flyer | null {
    let f: Flyer | null = null; for (const q of all) if (q.id === id) { f = q; break; } if (!f) { for (const q of all) if (q.id < 0) { f = q; break; } if (!f) return null; f.id = id; f.p.copy(p); f.v.set(0, 0, 0); f.bank = 0; f.beat = beat; f.gone = false; }
    f.seen = this.tick; if (dt > 0) { V.subVectors(p, f.p).divideScalar(dt); const fresh = f.v.lengthSq() < 1e-6; f.v.lerp(V, fresh ? 1 : 1 - Math.exp(-14 * dt)); } f.p.copy(p); return f;
  }
  private forget(all: Flyer[]) { for (const q of all) if (q.id >= 0 && q.seen !== this.tick) q.id = -1; }

  private shades(v: EclipseView, a: Air, dt: number) {
    this.bats.begin();
    for (const s of v.shades) {
      const hunts = s.goal === 'hero', z = lerp(PLATE, HERO_Z, clamp(s.near)); at(P, s.x, s.y, z); const f = this.find(this.swarm, s.id, P, dt, s.id * 1.7); if (!f) continue;
      if (s.state === 'gone') { if (!f.gone) { f.gone = true; if (s.left > 0) { this.puffs(a, f.p, 5, 0.3, 0.8, 0.6); if (!hunts) { P.copy(f.p); P.z += 2; this.bursts.put(KIND.crack, P, 1.2, TINT.ember, 0.35, rnd(6)); } } } continue; }
      const burnt = clamp(1 - s.left), shy = burnt * 0.10; f.beat += dt * (13 + (s.id % 5) + 14 * burnt); f.bank = damp(f.bank, clamp(-f.v.x * 0.07, -0.75, 0.75), 9, dt); Q.copy(P); Q.x += Math.sin(a.t * 61 + s.id) * shy; Q.y += Math.sin(a.t * 53 + s.id * 2) * shy + 0.06 * Math.sin(f.beat);
      this.bats.put(Q, s.size * 1.45, facing(f.v, f.bank, 1.5 * Math.max(3, f.v.length())  / Math.max(1, f.v.length())), f.beat, burnt, s.id % 17, hunts); W.copy(f.v).multiplyScalar(hunts ? 0.26 : 0.18); this.trails.put(Q, W, hunts ? 0.30 : 0.34, 1.25, hunts ? 1 : 0, (1 - 0.6 * burnt) * clamp(f.v.length() / 3), s.id % 17);
    }
    this.forget(this.swarm); this.bats.end();
  }
  private shards(v: EclipseView, a: Air, dt: number) {
    this.splinters.begin(); for (const s of v.shards) { at(P, s.x, s.y, lerp(PLATE + 1.5, HERO_Z, clamp(s.near))); const f = this.find(this.rain, s.id, P, dt, 0); if (!f) continue; W.copy(f.v); if (W.lengthSq() < 1e-4) W.set(0, -1, 1); this.splinters.put(P, 1.15, facing(W, a.t * 6 + s.id, 0)); W.multiplyScalar(0.17); this.trails.put(P, W, 0.42, 1.1, 1, 1, s.id % 17); }
    this.forget(this.rain); this.splinters.end();
  }

  /** One of everything, before a picture that nobody sees. */
  private all(a: Air) {
    for (const m of [this.fire.mesh, this.ball.mesh, this.wave.mesh, this.smoke.mesh, this.dome.mesh]) m.visible = true; P.set(0, 0, 12); W.set(0, 1, 0); this.bats.begin(); this.bats.put(P, 1, facing(W, 0, 1), a.t, 0.5, 1, true); this.bats.end(); this.splinters.begin(); this.splinters.put(P, 1, facing(W, 0, 0)); this.splinters.end(); this.trails.put(P, W, 0.3, 1, 1, 1, 1); this.glows.put(GLOW.maw, P, 1, 1); this.bursts.put(KIND.ring, P, 1, HUE.ice, 0.5);
  }
  warm(on: boolean) { this.show = on; if (!on) this.reset(); }
  reset() {
    for (const q of [...this.swarm, ...this.rain]) q.id = -1; this.fireK = this.reach = this.ballK = this.jolt = this.strong = this.weak = this.maw = this.smokeK = this.mark = this.markT = this.stars = this.rate = this.big = 0; this.knock = this.win = this.leave = -1; this.last = false; this.glitter = this.fuseT = this.flying = this.rate2 = this.open = 0; this.burst = false; this.mine = 1; this.at = 0.5; this.markKind = '';
    this.fire.mesh.visible = this.ball.mesh.visible = this.smoke.mesh.visible = false; this.wave.clear(); this.dome.clear(); this.glows.clear(); this.bursts.clear(); this.bats.begin(); this.bats.end(); this.splinters.begin(); this.splinters.end(); this.trails.begin(); this.trails.end(); this.l.u.uBall.value.w = this.l.u.uMaw.value.w = 0;
  }
}
export const makeFoes = (l: Lights): Part => new Foes(l);
