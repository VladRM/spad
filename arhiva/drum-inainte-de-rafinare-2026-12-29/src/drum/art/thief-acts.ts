/**
 * How the little thief acts: every act writes, for a moment `n` of its own clock, where everything wants to be; springs in thief.ts bring it there (eyes first, then head, then body).
 * Body space, units at size 1: x right in the picture when he looks at us, y up, z towards us; origin in the middle of his belly. Hand 0 is the free one (right), hand 1 holds the lantern.
 */
import { FACE, type FacePart } from './thief-face.ts';

const BODY = [
  /** place, moved from where the rules want him */ 'x', 'y', 'z', /** turned to the right of the picture, bent towards us, rolled clockwise */ 'yaw', 'pitch', 'roll', /** 1; more = tall and thin; pressed flat from aside */ 'sq', 'flat',
  /** head on the body */ 'hx', 'hy', 'hr', 'up', /** cap on the head */ 'capY', 'capZ', 'capP', 'capR',
  /** lantern: place, tilt, size */ 'lx', 'ly', 'lz', 'lp', 'lr', 'lt', 'ls',
  /** hands: place, on the lantern 0..1, bent, turned, fingers and thumb closed */ 'ax', 'ay', 'az', 'ag', 'ab', 'at', 'a0', 'a1', 'a2', 'a3', 'bx', 'by', 'bz', 'bg', 'bb', 'bt', 'b0', 'b1', 'b2', 'b3', /** where hands hold the lantern */ 'gx', 'gy', 'gz',
  /** legs forward, apart */ 'k0', 'k1', 'apart', /** tongue 0..1 */ 'out', /** blades hang */ 'droop', /** what he throws, size in his hand */ 'prop',
] as const;
export type Key = (typeof BODY)[number] | FacePart;
export type Pose = Record<Key, number>;
export const KEYS: readonly Key[] = [...BODY, ...FACE];
export type Act = 'hello' | 'look' | 'rummage' | 'throw' | 'laugh' | 'nyah' | 'fist' | 'gulp' | 'count' | 'check' | 'post' | 'tired' | 'crawl' | 'spin' | 'tumble' | 'down';
/** Length in seconds; `soft` = may be cut short for looking for the next thing to throw. */
export const ACTS: Record<Act, { len: number; soft?: true }> = { hello: { len: 9 }, look: { len: 2.6, soft: true }, rummage: { len: 1.1, soft: true }, throw: { len: 0.95 }, laugh: { len: 1.45 }, nyah: { len: 0.85 }, fist: { len: 0.85 }, gulp: { len: 0.95 }, count: { len: 2.05 }, check: { len: 2.1 }, post: { len: 2.15 }, tired: { len: 99 }, crawl: { len: 99 }, spin: { len: 0.62 }, tumble: { len: 0.66 }, down: { len: 99 } };
/** Moments of an act that the picture needs too. */
export const WHEN = { /** the thing leaves his hand, and is where the rules have it */ away: 0.47, there: 0.8, /** he meets the lamp post, comes off it */ bonk: 0.78, off: 1.4, /** the last hit: his hands slip, the light breaks out, he touches the ground, sits, tips his hat */ slip: 0.95, burst: 1.15, land: 1.5, sit: 1.72, hat: 1.95 } as const;

export const REST: Pose = {
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, sq: 1, flat: 0, hx: 0, hy: 0, hr: 0, up: 0, capY: 0, capZ: 0, capP: 0, capR: 0, lx: -0.52, ly: -0.06, lz: 0.47, lp: 0.05, lr: 0.16, lt: 0.25, ls: 1,
  ax: 0.8, ay: -0.02, az: 0.28, ag: 0, ab: 0, at: 0, a0: 0.35, a1: 0.4, a2: 0.45, a3: 0.2, bx: -0.8, by: 0, bz: 0.3, bg: 1, bb: 0, bt: 0, b0: 0.75, b1: 0.75, b2: 0.75, b3: 0.5, gx: 0.13, gy: -0.3, gz: 0.2, k0: 0, k1: 0, apart: 0.1, out: 0, droop: 0, prop: 0,
  open: 1, lid: 1.2, tilt: 0, low: 0, lookX: 0, lookY: 0, pupil: 1, wink: 0, joy: 0, squeeze: 0, star: 0, spiral: 0, mouth: 0.34, gape: 0, smile: 0.9, teeth: 0, tongue: 1, mouthX: 0, mouthY: -0.62, cheek: 0.4, brow: 0, browY: 0.62, browTilt: 0, odd: 0,
};
type Look = Partial<Pose>;
/** His faces. */
export const LOOKS = {
  sly: { lid: 0.42, tilt: 0.42, mouth: 0.46, smile: 1.1, mouthX: 0.12, brow: 1, browY: 0.5, browTilt: 0.42, odd: 0.05 },
  glee: { joy: 1, open: 0, mouth: 0.5, gape: 0.4, smile: 1, teeth: 0.09, mouthY: -0.5, cheek: 1 },
  grin: { lid: 0.75, low: 0.18, mouth: 0.54, gape: 0.24, smile: 1.1, teeth: 0.13, mouthY: -0.55, cheek: 0.8, brow: 1, browY: 0.68, browTilt: 0.12 },
  wow: { open: 1.12, pupil: 0.62, mouth: 0.17, gape: 0.24, smile: 0, mouthY: -0.66, cheek: 0, brow: 1, browY: 0.76, browTilt: -0.2 },
  cross: { lid: 0.34, tilt: 0.66, low: 0.1, mouth: 0.42, gape: 0.2, smile: -0.9, teeth: 0.12, mouthY: -0.62, cheek: 0.2, brow: 1, browY: 0.42, browTilt: 0.66 },
  woe: { lid: 0.62, tilt: -0.42, pupil: 1.12, mouth: 0.24, smile: -1.1, mouthY: -0.68, brow: 1, browY: 0.62, browTilt: -0.5, cheek: 0.2 },
  spent: { lid: 0.14, tilt: -0.22, low: 0.12, pupil: 1.05, mouth: 0.42, gape: 0.34, smile: 0.35, mouthY: -0.56, cheek: 1, brow: 1, browY: 0.36, browTilt: -0.42, out: 1 },
  ouch: { squeeze: 1, open: 0, mouth: 0.44, gape: 0.34, smile: -0.5, teeth: 0.12, mouthY: -0.6, cheek: 0.6 },
  dizzy: { spiral: 1, open: 0, mouth: 0.26, gape: 0.22, smile: -0.3, mouthY: -0.62, mouthX: 0.06, out: 0.5 },
  stars: { star: 1, open: 0, mouth: 0.3, gape: 0.18, smile: 0.5, mouthY: -0.62, out: 0.7 },
} satisfies Record<string, Look>;

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x), soft = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); }, out = (k: number) => 1 - (1 - clamp(k)) ** 3;
export interface Scene { /** all the time that passed */ t: number; /** picture side where the player's hero is, seen from him: -1..1 */ hero: number; hp: number; /** what he throws */ kind: string; /** share of the chance that is left, 1..0 */ left: number; near: boolean; /** degrees of the cut */ cut: number; /** side of the lamp post in the picture; it stands ready */ post: number; keys: boolean }
const put = (p: Pose, o: Look) => { for (const k in o) p[k as Key] = o[k as Key]!; };
/** Both hands on the lantern. */
const hold = (p: Pose, x: number, y: number, z: number, wide = 0.2, low = -0.27) => { p.lx = x; p.ly = y; p.lz = z; p.lr = 0; p.lt = 0; p.ag = p.bg = 1; p.gx = wide; p.gy = low; p.gz = 0.08; p.a0 = p.a1 = p.a2 = 0.7; };
const hand = (p: Pose, x: number, y: number, z: number, curl = 0.35, bend = 0) => { p.ax = x; p.ay = y; p.az = z; p.ag = 0; p.a0 = p.a1 = p.a2 = curl; p.a3 = curl * 0.6; p.ab = bend; };
const ha = (p: Pose, t: number, k = 1) => { const b = Math.abs(Math.sin(t * 13)); p.y += b * 0.16 * k; p.sq += (0.1 - 0.17 * (1 - b)) * k; p.pitch -= 0.16 * k; p.hx -= (0.16 + 0.1 * b) * k; p.gape += 0.14 * b * k; p.k0 += 0.5 * Math.sin(t * 13) * k; p.k1 -= 0.5 * Math.sin(t * 13) * k; };

/** Writes the act into `p` (which holds REST). */
export function play(act: Act, n: number, p: Pose, s: Scene) {
  const t = s.t;
  // alive in every pose: he floats, breathes, his feet swing
  p.y = Math.sin(t * 3.1) * 0.09; p.roll = Math.sin(t * 1.9) * 0.05; p.sq = 1 + Math.sin(t * 6.2) * 0.012; p.k0 = Math.sin(t * 3.1 - 0.9) * 0.16 - 0.1; p.k1 = Math.sin(t * 3.1 - 1.7) * 0.16 - 0.1; p.lookX = s.hero * 0.45; p.lookY = -0.35; p.lr += Math.sin(t * 3.1 - 1) * 0.05;
  switch (act) {
    case 'hello': {
      // down from above, the loot held up for us to see, a tongue and a wink
      if (n < 0.34) { p.y += 0.5 * (1 - n / 0.34); p.sq = 1.16; p.pitch = -0.15; put(p, LOOKS.glee); hand(p, 0.85, 0.6, 0.2, 0.1); }
      else { put(p, n < 0.8 ? LOOKS.grin : LOOKS.sly); p.wink = n > 0.5 && n < 0.8 ? 1 : 0; p.out = n > 0.44 && n < 0.86 ? 0.8 : 0; p.lx = -0.62; p.ly = 0.28; p.lz = 0.42; p.lr = 0.3 + 0.2 * Math.sin(n * 15); p.yaw = 0.3; p.hr = -0.2; hand(p, 0.62, -0.28, 0.42, 0.9); p.apart = 0.3; }
      break;
    }
    case 'look': {
      // flies on with his back half turned, looks where he goes, back again, and giggles
      p.yaw = 0.42; p.hy = -0.3; p.pitch = -0.1; put(p, LOOKS.sly);
      if (n < 0.5) { const k = soft(n / 0.12); p.lookX = -0.9 * k; p.hy = n > 0.1 ? 0.5 : -0.3; if (n > 0.16) { p.yaw = 1.9; p.hy = 0.7; } }
      else if (n < 0.68) { p.lookX = 0.6; p.hy = -0.5; p.yaw = 0.7; put(p, LOOKS.wow); }
      else if (n > 0.95 && n < 1.75) { put(p, LOOKS.glee); hand(p, 0.40, 0.56, 0.72, 0.5); ha(p, n - 0.95, 0.55); p.hr = 0.14; }
      else if (n >= 1.75) { p.lookX = -0.9; p.lookY = -0.7; p.hy = -0.35; p.hx = 0.2; p.hr = -0.22; p.lid = 0.7; p.tilt = 0; p.browTilt = 0; p.smile = 1; hand(p, -0.2, 0.28 + 0.06 * Math.sin(n * 14), 0.72, 0.3); }
      break;
    }
    case 'rummage':
      // the hand looks for something behind his back; he plays the innocent
      put(p, LOOKS.sly); p.yaw = -0.4; p.hy = 0.3; p.roll += 0.1; p.lookX = Math.sin(n * 7) * 0.7; p.lookY = 0.6; p.lid = 0.8; p.tilt = 0; p.browTilt = -0.15; p.browY = 0.68; p.mouth = 0.12; p.gape = 0.08; p.smile = 0; p.mouthX = 0.2; hand(p, 0.62 + 0.09 * Math.sin(n * 23), -0.22 + 0.08 * Math.sin(n * 17), -0.42, 0.7);
      break;
    case 'throw': {
      const big = s.kind === 'centipede' || s.kind === 'ladder' || s.kind === 'moth';
      if (n < 0.2) { // there it is!
        put(p, LOOKS.glee); p.joy = 0; p.open = 1.1; p.pupil = 0.8; p.lookX = 0.85; p.lookY = 0.8; p.hy = 0.25; p.hx = -0.15; p.sq = 1.12; p.y += 0.2; hand(p, 0.84, 0.92, 0.3, 0.75); p.prop = 1.25; p.yaw = 0.05; p.ab = -0.3;
      } else if (n < WHEN.away - 0.07) { // wound up like a spring, his eyes on us
        put(p, LOOKS.cross); p.smile = 0.8; p.lookX = s.hero * 0.5; p.lookY = -0.45; p.yaw = 0.7; p.hy = -0.6; p.roll = 0.36; p.pitch = -0.28; p.sq = 0.84; p.y -= 0.12; hand(p, 1.14, 0.98, -0.12, 0.8); p.prop = 1.4; p.k0 = -0.9; p.k1 = 0.7; p.lx = -0.6; p.ly = -0.42; p.lz = 0.02; p.lr = 0.5;
      } else if (n < 0.7) { // away with it, and he goes along
        put(p, LOOKS.cross); p.smile = 0.6; p.gape = 0.4; p.yaw = -0.75; p.hy = 0.6; p.pitch = 0.5; p.hx = -0.35; p.roll = -0.42; p.sq = 1.2; p.z = 0.2; hand(p, 0.12, -0.1, 0.98, 0.05); p.k0 = 1.0; p.k1 = -0.9; p.prop = 1.35; p.lookY = -0.7;
      } else { put(p, LOOKS.grin); p.yaw = -0.25; p.hy = 0.15; p.pitch = 0.16; p.lookY = -0.75; hand(p, 0.5, 0.2, 0.7, 0.1); if (big) p.lid = 0.55; }
      break;
    }
    case 'laugh':
      // points at us and cannot stop
      put(p, LOOKS.glee); p.yaw = -0.15; ha(p, n, 1.25); if (n < 0.85) { hand(p, 0.42, 0.18, 0.86, 0.95, -0.2); p.a0 = 0; } else { hand(p, 0.42, -0.12 + 0.1 * Math.sin(n * 26), 0.52, 0.4); p.pitch += 0.4; p.hr = 0.25 * Math.sin(n * 9); } p.roll += 0.22 * Math.sin(n * 6.5);
      break;
    case 'nyah': {
      // thumb on the ear, fingers wiggle, tongue out
      const w = Math.sin(n * 30); put(p, LOOKS.grin); p.gape = 0.3; p.out = 0.95; p.wink = n > 0.3 ? 1 : 0; hand(p, 0.86, 0.98, 0.1, 0.1); p.a0 = 0.25 + 0.4 * w; p.a1 = 0.25 + 0.4 * Math.sin(n * 30 - 1); p.a2 = 0.25 + 0.4 * Math.sin(n * 30 - 2); p.at = 1.2; p.hr = 0.24 * Math.sin(n * 11); p.pitch = 0.22; p.roll += 0.1 * Math.sin(n * 11); p.lookY = -0.4;
      break;
    }
    case 'fist':
      put(p, LOOKS.cross); p.gape = 0.2 + 0.18 * Math.abs(Math.sin(n * 19)); p.yaw = -0.25; p.pitch = 0.26; hand(p, 0.78, 0.55 + 0.2 * Math.sin(n * 27), 0.55, 1); p.a3 = 1; p.y += 0.06 * Math.abs(Math.sin(n * 13)); p.k0 = 0.4; p.k1 = -0.3; p.lx = -0.58; p.lz = 0.34;
      break;
    case 'gulp':
      // his plates are gone: he looks down at himself, covers his belly, and smiles as if nothing were
      if (n < 0.42) { put(p, LOOKS.wow); p.lookY = -1; p.hx = 0.42; hand(p, 0.55, -0.3, 0.6, 0.1); } else { put(p, LOOKS.grin); p.tilt = -0.3; p.lid = 0.85; p.browTilt = -0.45; p.pupil = 0.7; p.smile = 0.9; p.low = 0.2; hand(p, 0.22, -0.08, 0.58, 0.3); p.roll -= 0.1; p.apart = -0.1; p.hr = 0.12; }
      break;
    case 'count': {
      // one, two, three … and? no more fingers. Never mind: mine!
      const up = n < 0.25 ? 0 : n < 0.5 ? 1 : n < 0.75 ? 2 : 3; p.yaw = -0.2;
      if (n < 1.35) {
        const beat = clamp(1 - ((n - 0.25) % 0.25) / 0.14) * (n > 0.25 && n < 1 ? 1 : 0); put(p, LOOKS.grin); p.gape = 0.1 + 0.16 * beat; p.teeth = 0.05; p.lookX = 0.62; p.lookY = -0.05; p.hy = 0.22; p.hx = 0.1 + 0.12 * beat; hand(p, 0.62, 0.42 + 0.1 * beat, 0.62, 1); p.a3 = 1; if (up > 0) p.a0 = -0.05; if (up > 1) p.a1 = -0.05; if (up > 2) p.a2 = -0.05;
        if (n > 1) { put(p, LOOKS.wow); p.pupil = 0.8; p.odd = 0.14; p.mouth = 0.14; p.gape = 0.05; p.mouthX = 0.2; p.lookX = 0.62; p.lookY = -0.05; p.hr = 0.3; }
      } else { put(p, LOOKS.glee); p.gape = 0.16; hold(p, -0.12 + 0.05 * Math.sin(n * 13), 0.22, 0.62, 0.17); p.hr = -0.3 + 0.14 * Math.sin(n * 13); p.hx = 0.2; p.roll += 0.14 * Math.sin(n * 13); p.apart = -0.05; p.k0 = p.k1 = 0.7; }
      break;
    }
    case 'check':
      // is it still whole? one eye to the glass, a wipe with the glove, a sigh; then he remembers us
      if (n < 0.95) { put(p, LOOKS.wow); hold(p, -0.16, 0.08, 0.78, 0.2, -0.3); p.lt = Math.sin(n * 9) * 0.9; p.lookX = -0.1 + Math.sin(n * 13) * 0.35; p.lookY = -0.9; p.hx = 0.42; p.pupil = 1.25; p.gape = 0.12; if (n > 0.5) { hand(p, 0.1 + 0.1 * Math.sin(n * 30), 0.14, 1.04, 0.2); p.tilt = -0.2; } }
      else if (n < 1.25) { put(p, LOOKS.glee); hold(p, -0.12, 0.12, 0.6, 0.16); p.gape = 0.1; p.sq = 0.9; p.y -= 0.1; p.hr = -0.25; }
      else { play('fist', n - 1.25, p, s); p.hx = -0.1; }
      break;
    case 'post': {
      const q = s.post;
      if (n < WHEN.bonk) { // mocks us and does not look where he flies
        put(p, LOOKS.glee); if (n > WHEN.bonk - 0.13) { put(p, LOOKS.wow); p.lookX = q; p.hy = q * 0.5; } else { ha(p, n, 0.5); hand(p, 0.5, 0.2, 0.8, 0.95); p.a0 = 0; } p.roll = q * 0.3; p.yaw = -q * 0.35;
      } else if (n < WHEN.off) { // flat against it, slides down
        const k = n - WHEN.bonk; put(p, k < 0.12 ? LOOKS.ouch : LOOKS.stars); p.flat = 0.42 * Math.exp(-k * 3.5) + 0.1; p.roll = q * 0.15; p.hr = -q * 0.3; p.yaw = 0; p.y -= k * 0.55; hand(p, 0.9, 0.35 - k, 0.2, 0); p.bg = 1; p.apart = 0.7; p.k0 = p.k1 = 0; p.capR = q * 0.5; p.capY = 0.05; p.droop = 0.6;
      } else { // shakes it off
        const k = clamp((n - WHEN.off) / 0.55); put(p, k < 0.65 ? LOOKS.dizzy : LOOKS.cross); if (k >= 0.65) { p.lid = 0.6; p.smile = -1; p.gape = 0; } p.hy = Math.sin(n * 27) * 0.7 * (1 - k); p.hr = Math.cos(n * 27) * 0.2 * (1 - k); p.capR = p.hy * 0.5; p.droop = 0.3 * (1 - k); hand(p, 0.42, 1.05, 0.3, 0.3); }
      break;
    }
    case 'tired': {
      const pant = Math.sin(t * 10.5), lazy = Math.sin(t * 2.3);
      if (n < 0.55) { // the motor coughs: he beats his arms like wings, the lantern between his feet
        const f = Math.sin(n * 34); put(p, n < 0.2 ? LOOKS.wow : LOOKS.woe); p.gape = 0.3; p.mouth = 0.3; p.y -= 0.35 * soft(n / 0.4) + f * 0.12; p.sq = 1 + f * 0.1; p.lx = 0; p.ly = -1.0; p.lz = 0.3; p.lr = f * 0.12; p.lt = 0; p.bg = 0; p.ax = 1.02; p.bx = -1.02; p.ay = p.by = 0.15 + f * 0.55; p.az = p.bz = 0.1; p.a0 = p.a1 = p.a2 = p.b0 = p.b1 = p.b2 = 0; p.lookY = -0.6; p.roll += Math.sin(n * 21) * 0.2; p.apart = -0.08; p.droop = 0.4;
      } else { // here, take it, only let me breathe
        const wake = !s.near ? 0 : soft((0.24 - s.left) / 0.1), wink = Math.sin(t * 5.2); put(p, LOOKS.spent); hold(p, 0.03 * lazy, -0.32 + 0.035 * pant, 0.8, 0.2, -0.28); p.ls = 1.12 + 0.05 * wink; p.lr = 0.10 * lazy; p.lp = -0.08; p.sq = 1 + pant * 0.055; p.y = 0.05 * lazy; p.roll = 0.13 * lazy; p.pitch = 0.2; p.hx = 0.1 - 0.12 * pant; p.hr = 0.3 * lazy; p.gape = 0.34 + 0.09 * pant; p.lookX = s.hero * 0.3; p.lookY = -0.55; p.lid = 0.16 + 0.07 * pant; p.k0 = 0.35 + 0.2 * Math.sin(t * 2.3 - 1); p.k1 = 0.35 + 0.2 * Math.sin(t * 2.3 - 2); p.droop = 0.55;
        if (wake > 0.5) { put(p, LOOKS.wow); p.out = 0; p.hx = -0.2; p.sq = 1.08; p.lz = 0.62; }
      }
      break;
    }
    case 'crawl': {
      // the motor is dead: on foot, on two very short legs
      const w = t * 17, pant = Math.sin(t * 10.5); put(p, LOOKS.spent); hold(p, 0.05 * Math.sin(w), -0.2 + 0.05 * Math.abs(Math.sin(w)), 0.8, 0.2, -0.28); p.ls = 1.12 + 0.05 * Math.sin(t * 5.2); p.lp = -0.08; p.y = 0.09 * Math.abs(Math.sin(w)); p.roll = 0.13 * Math.sin(w); p.pitch = 0.1; p.hx = 0.05 - 0.1 * pant; p.hr = -0.16 * Math.sin(w - 0.6); p.k0 = 1.0 * Math.sin(w); p.k1 = -1.0 * Math.sin(w); p.apart = 0.12; p.gape = 0.36 + 0.09 * pant; p.droop = 1; p.sq = 1 + 0.05 * Math.sin(w * 2);
      break;
    }
    case 'spin': {
      // first blow: like a top, arms flung out, the cap stays in the air and drops back
      const k = clamp(n / 0.5); put(p, n < 0.09 ? LOOKS.ouch : LOOKS.dizzy); p.yaw = out(k) * Math.PI * 4 * (s.cut > -90 ? 1 : -1); p.roll = 0.3 * Math.sin(n * 24) * (1 - k); p.sq = n < 0.07 ? 0.66 : 1.1; p.x = 0.5 * Math.cos(s.cut * Math.PI / 180) * Math.sin(k * Math.PI); p.y += 0.3 * Math.sin(k * Math.PI); hand(p, 1.05, 0.25, 0, 0); p.lx = -0.85; p.ly = 0.1; p.lz = 0.25; p.lr = 0.9; p.capY = 0.62 * Math.sin(clamp(n / 0.42) * Math.PI); p.capR = 0.4 * Math.sin(n * 18); p.apart = 0.9; p.k0 = p.k1 = 0;
      break;
    }
    case 'tumble': {
      // second blow: flat as a pancake, head over heels, the cap over his eyes
      const k = clamp((n - 0.06) / 0.46); put(p, LOOKS.stars); p.pitch = -out(k) * Math.PI * 2; p.sq = n < 0.07 ? 0.5 : 1.16 - 0.16 * k; p.y += 0.55 * Math.sin(k * Math.PI); p.x = -0.4 * Math.cos(s.cut * Math.PI / 180) * Math.sin(k * Math.PI); hand(p, 0.7, 0.5, 0.5, 0); p.lz = 0.6; p.lr = 0.5; p.k0 = 1.2; p.k1 = 1; p.apart = 0.5; if (n > 0.22) { p.capY = -0.26; p.capZ = 0.12; p.capP = 0.62; }
      break;
    }
    case 'down': {
      const W = WHEN;
      if (n < 0.1) { put(p, LOOKS.ouch); p.sq = 0.62; hold(p, 0, 0.2, 0.8, 0.08, -0.4); }
      else if (n < W.slip) { // the lantern goes up and he with it
        const w = n * 19, hang = soft((n - 0.1) / 0.3), slip = n > 0.68; put(p, n < 0.45 ? LOOKS.wow : LOOKS.woe); p.gape = 0.26 + 0.1 * Math.sin(n * 30); p.lookX = 0; p.lookY = n < 0.45 ? 1 : -0.8; hold(p, 0.04 * Math.sin(w), 0.2 + 1.36 * hang, 0.66, 0.06, -0.38); p.ls = 1.1 + 0.25 * hang; p.sq = 1 + 0.2 * hang; p.hx = n < 0.45 ? -0.4 : 0.15; p.roll = 0.2 * Math.sin(n * 8); p.pitch = -0.2; p.k0 = Math.sin(w) * 1.1; p.k1 = -Math.sin(w) * 1.1; p.apart = 0.25; p.droop = 0.8; if (slip) { p.ag = 0; hand(p, 0.85, 0.5 + 0.4 * Math.sin(w * 1.4), 0.4, 0); p.roll -= 0.3; }
      } else if (n < W.land) { // stands in the air for a moment, looks at us, and falls
        const k = n - W.slip, f = Math.sin(n * 40); put(p, LOOKS.wow); p.pupil = 0.5; p.lookY = -0.2; p.ag = p.bg = 0; p.sq = k < 0.14 ? 0.94 : 1.28; if (k < 0.14) { hand(p, 0.7, 0.35, 0.5, 0.1); p.bx = -0.7; p.by = 0.35; p.bz = 0.5; } else { p.gape = 0.42; p.mouth = 0.3; hand(p, 0.8, 0.95 + 0.2 * f, 0.1, 0); p.bx = -0.8; p.by = 0.95 - 0.2 * f; p.bz = 0.1; p.k0 = f; p.k1 = -f; } p.b0 = p.b1 = p.b2 = 0; p.capY = k < 0.14 ? 0 : 0.35; p.droop = 1;
      } else { // sits in the road, sees stars, shrugs, lifts his hat and waves
        const k = n - W.land, hat = n > W.hat && (n < W.hat + 1.2 || n % 2.6 < 0.9); p.y = 0; p.roll = 0; p.ag = p.bg = 0; p.k0 = 1.42; p.k1 = 1.36; p.apart = 0.42; p.droop = 0.75; p.b0 = p.b1 = p.b2 = 0.3; p.bx = -0.66; p.by = -0.32; p.bz = 0.3; hand(p, 0.66, -0.32, 0.3, 0.3);
        if (n < W.sit) { put(p, LOOKS.stars); p.sq = 1 - 0.42 * Math.exp(-k * 9) * Math.cos(k * 28); p.capR = 0.35; p.capY = 0.02; p.hr = 0.3 * Math.sin(n * 11); }
        else if (n < W.hat) { put(p, LOOKS.woe); p.smile = 0.2; p.lid = 0.7; p.pitch = 0; p.up = 0; hand(p, 0.82, 0.08, 0.45, 0.05, -0.7); p.bx = -0.82; p.by = 0.08; p.bz = 0.45; p.bb = -0.7; p.hr = 0.22; p.lookX = s.hero; }
        else { put(p, LOOKS.grin); p.lookX = s.hero; p.lookY = 0.05; p.hr = -0.16; p.wink = n > W.hat + 0.45 && n < W.hat + 0.8 ? 1 : 0; const w = Math.sin(n * 15); p.bx = -0.92; p.by = 0.72 + 0.03 * w; p.bz = 0.35; p.bb = 0; p.bt = 0; p.b0 = p.b1 = p.b2 = 0.02; p.b3 = 0; p.roll = 0.05 * w; if (hat) { p.capY = 0.46; p.capR = 0.5; p.capP = -0.1; p.ax = 0.62; p.ay = 1.62; p.az = 0.1; p.a0 = p.a1 = p.a2 = 0.8; p.hx = 0.24; p.pitch = 0.1; p.y -= 0.0; } }
      }
      break;
    }
  }
}
