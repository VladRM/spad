/**
 * How the little thief acts: every act writes, for a moment `n` of its own clock, where everything wants to be; springs in thief.ts bring it there (eyes first, then head, then body).
 * Body space, units at size 1: x right in the picture when he looks at us, y up, z towards us; origin in the middle of his belly. Hand 0 is the free one (right), hand 1 holds the lantern.
 */
import { LAST } from '../tuning.ts';
import { FACE, type FacePart } from './thief-face.ts';

const BODY = [
  /** place, moved from where the rules want him */ 'x', 'y', 'z', /** turned to the right of the picture, bent towards us, rolled clockwise */ 'yaw', 'pitch', 'roll', /** 1; more = tall and thin; pressed flat from aside */ 'sq', 'flat',
  /** head on the body */ 'hx', 'hy', 'hr', 'up', /** cap on the head, the last: turned like a top */ 'capY', 'capZ', 'capP', 'capR', 'capT',
  /** lantern: place, tilt, size */ 'lx', 'ly', 'lz', 'lp', 'lr', 'lt', 'ls',
  /** hands: place, on the lantern 0..1, bent, turned, fingers and thumb closed */ 'ax', 'ay', 'az', 'ag', 'ab', 'at', 'a0', 'a1', 'a2', 'a3', 'bx', 'by', 'bz', 'bg', 'bb', 'bt', 'b0', 'b1', 'b2', 'b3', /** where hands hold the lantern */ 'gx', 'gy', 'gz',
  /** legs forward, apart */ 'k0', 'k1', 'apart', /** tongue 0..1 */ 'out', /** blades hang */ 'droop',
] as const;
export type Key = (typeof BODY)[number] | FacePart;
export type Pose = Record<Key, number>;
export const KEYS: readonly Key[] = [...BODY, ...FACE];
export type Act = 'hello' | 'look' | 'heave' | 'throw' | 'whistle' | 'laugh' | 'nyah' | 'fist' | 'count' | 'check' | 'gloat' | 'tired' | 'crawl' | 'spin' | 'tumble' | 'down';
/** Length in seconds; `soft` = may be cut short for looking for the next thing to throw. */
export const ACTS: Record<Act, { len: number; soft?: true }> = { hello: { len: 1.1 }, look: { len: 3, soft: true }, heave: { len: 99 }, throw: { len: 0.95 }, whistle: { len: 0.95 }, laugh: { len: 1.3 }, nyah: { len: 0.95 }, fist: { len: 0.42 }, count: { len: 0.8 }, check: { len: 0.9 }, gloat: { len: 99, soft: true }, tired: { len: 99 }, crawl: { len: 99 }, spin: { len: 0.72 }, tumble: { len: 0.76 }, down: { len: 99 } };
/** Moments of an act that the picture needs too. */
export const WHEN = { /** so long his hands stay on the thing he throws; until then he is at its side */ away: 0.1, stays: 0.42, /** the last hit: the lantern slips out of his hands at once, he grabs after it in vain, then tumbles over the roofs and lands sitting on the balustrade far ahead; its light breaks out when he is gone */ flies: 0.32, lands: 1.5, burst: LAST.free, end: 4.6 } as const;

export const REST: Pose = {
  x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, sq: 1, flat: 0, hx: 0, hy: 0, hr: 0, up: 0, capY: 0, capZ: 0, capP: 0, capR: 0, capT: 0, lx: -0.52, ly: -0.06, lz: 0.47, lp: 0.05, lr: 0.16, lt: 0.25, ls: 1,
  ax: 0.8, ay: -0.02, az: 0.28, ag: 0, ab: 0, at: 0, a0: 0.35, a1: 0.4, a2: 0.45, a3: 0.2, bx: -0.8, by: 0, bz: 0.3, bg: 1, bb: 0, bt: 0, b0: 0.75, b1: 0.75, b2: 0.75, b3: 0.5, gx: 0.13, gy: -0.3, gz: 0.2, k0: 0, k1: 0, apart: 0.1, out: 0, droop: 0,
  open: 1, lid: 1.2, tilt: 0, low: 0, lookX: 0, lookY: 0, pupil: 1, wink: 0, joy: 0, squeeze: 0, star: 0, spiral: 0, mouth: 0.34, gape: 0, smile: 0.9, teeth: 0, tongue: 1, mouthX: 0, mouthY: -0.62, cheek: 0.4, brow: 0, browY: 0.62, browTilt: 0, odd: 0,
};
type Look = Partial<Pose>;
/** His faces. */
export const LOOKS = {
  sly: { lid: 0.62, tilt: 0.36, mouth: 0.46, smile: 1.1, mouthX: 0.12, brow: 1, browY: 0.5, browTilt: 0.42, odd: 0.05 },
  glee: { joy: 1, open: 0, mouth: 0.5, gape: 0.4, smile: 1, teeth: 0.09, mouthY: -0.5, cheek: 1 },
  grin: { lid: 0.75, low: 0.18, mouth: 0.54, gape: 0.24, smile: 1.1, teeth: 0.13, mouthY: -0.55, cheek: 0.8, brow: 1, browY: 0.68, browTilt: 0.12 },
  wow: { open: 1.12, pupil: 0.62, mouth: 0.17, gape: 0.24, smile: 0, mouthY: -0.66, cheek: 0, brow: 1, browY: 0.76, browTilt: -0.2 },
  cross: { lid: 0.34, tilt: 0.66, low: 0.1, mouth: 0.42, gape: 0.2, smile: -0.9, teeth: 0.12, mouthY: -0.62, cheek: 0.2, brow: 1, browY: 0.42, browTilt: 0.66 },
  woe: { lid: 0.62, tilt: -0.42, pupil: 1.12, mouth: 0.24, smile: -1.1, mouthY: -0.68, brow: 1, browY: 0.62, browTilt: -0.5, cheek: 0.2 },
  spent: { lid: 0.14, tilt: -0.22, low: 0.12, pupil: 1.05, mouth: 0.42, gape: 0.34, smile: 0.35, mouthY: -0.56, cheek: 1, brow: 1, browY: 0.36, browTilt: -0.42, out: 1 },
  /** near and to be struck: no friend. Lids and brows slanted, a crooked grin full of teeth */
  villain: { open: 1.1, lid: 0.42, tilt: 0.62, low: 0.12, pupil: 0.82, mouth: 0.72, gape: 0.27, smile: 0.85, teeth: 0.27, tongue: 0, mouthX: 0.12, mouthY: -0.5, cheek: 0.25, brow: 1, browY: 0.47, browTilt: 0.62, odd: 0.1 },
  ouch: { squeeze: 1, open: 0, mouth: 0.44, gape: 0.34, smile: -0.5, teeth: 0.12, mouthY: -0.6, cheek: 0.6 },
  dizzy: { spiral: 1, open: 0, mouth: 0.26, gape: 0.22, smile: -0.3, mouthY: -0.62, mouthX: 0.06, out: 0.5 },
  stars: { star: 1, open: 0, mouth: 0.3, gape: 0.18, smile: 0.5, mouthY: -0.62, out: 0.7 },
} satisfies Record<string, Look>;

const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x), soft = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); }, out = (k: number) => 1 - (1 - clamp(k)) ** 3;
export interface Scene { /** all the time that passed */ t: number; /** picture side where the player's hero is, seen from him: -1..1 */ hero: number; hp: number; /** what he throws */ kind: string; /** share of the chance that is left, 1..0 */ left: number; near: boolean; /** degrees of the cut */ cut: number; /** he sees the sword: 0..1 */ alarm: number }
const put = (p: Pose, o: Look) => { for (const k in o) p[k as Key] = o[k as Key]!; };
/** Both hands on the lantern. */
const hold = (p: Pose, x: number, y: number, z: number, wide = 0.2, low = -0.27) => { p.lx = x; p.ly = y; p.lz = z; p.lr = 0; p.lt = 0; p.ag = p.bg = 1; p.gx = wide; p.gy = low; p.gz = 0.08; p.a0 = p.a1 = p.a2 = 0.7; };
const hand = (p: Pose, x: number, y: number, z: number, curl = 0.35, bend = 0) => { p.ax = x; p.ay = y; p.az = z; p.ag = 0; p.a0 = p.a1 = p.a2 = curl; p.a3 = curl * 0.6; p.ab = bend; };
const ha = (p: Pose, t: number, k = 1) => { const b = Math.abs(Math.sin(t * 13)); p.y += b * 0.16 * k; p.sq += (0.1 - 0.17 * (1 - b)) * k; p.pitch -= 0.16 * k; p.hx -= (0.16 + 0.1 * b) * k; p.gape += 0.14 * b * k; p.k0 += 0.5 * Math.sin(t * 13) * k; p.k1 -= 0.5 * Math.sin(t * 13) * k; };

/** The stolen light held tight; every second or so a quick mocking look down at it. */
const clutch = (p: Pose, t: number, hero: number) => { const u = t % 1.25, down = u < 0.32; put(p, LOOKS.villain); hold(p, 0, -0.10, 0.66, 0.24, -0.12); p.lr = 0.04 * Math.sin(t * 2.3); p.lp = -0.04; p.hx = down ? 0.2 : 0.04; p.hr = 0.12; p.lookX = down ? 0 : hero * 0.4; p.lookY = down ? -1 : -0.25; p.k0 = 0.3 + 0.15 * Math.sin(t * 2.3 - 1); p.k1 = 0.3 + 0.15 * Math.sin(t * 2.3 - 2); };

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
      // flies on with his back to us, the loot on his shoulders; a glance over the shoulder; round again, and he giggles
      put(p, LOOKS.sly);
      if (n < 0.75) { p.yaw = 2.5; p.hy = 0.1; p.pitch = 0.42; p.lookX = -0.5; hand(p, 0.75, 0.3, 0.5, 0.9); p.k0 = -0.7 + 0.4 * Math.sin(n * 21); p.k1 = -0.7 - 0.4 * Math.sin(n * 21); }
      else if (n < 1.55) { p.yaw = 1.95; p.hy = -1.15; p.hr = -0.14; p.pitch = 0.12; p.lookX = -0.55; p.lookY = -0.2; if (n > 1.05 && n < 1.3) p.wink = 1; p.k0 = -0.4; p.k1 = -0.2; hand(p, 0.8, 0.1, 0.35, 0.8); }
      else if (n < 2.5) { p.yaw = 0.2; put(p, LOOKS.glee); hand(p, 0.40, 0.56, 0.72, 0.5); ha(p, n - 1.55, 0.55); p.hr = 0.14; }
      else { p.yaw = 0.3; p.lookX = s.hero * 0.5; p.lookY = -0.6; p.pitch = 0.1; }
      break;
    }
    case 'heave': {
      // an idea! Then he bends down for something heavy, tugs, shakes; the rules put it into his hands
      const k = soft((n - 0.2) / 0.22), tug = Math.sin(n * 46) * k; p.bg = 0;
      if (n < 0.2) { put(p, LOOKS.grin); p.browY = 0.78; p.pupil = 0.8; p.sq = 1.1; p.y += 0.12; hand(p, 0.42, 0.1, 0.62, 0.6); p.bx = -0.42; p.by = 0.1; p.bz = 0.62; p.lookX = 0.3; p.lookY = -0.3; }
      else { put(p, LOOKS.cross); p.squeeze = Math.sin(n * 15) > 0.2 ? 1 : 0; p.open = p.squeeze ? 0 : 1; p.cheek = 1; p.smile = -0.3; p.gape = 0.16; p.teeth = 0.2; p.mouth = 0.4; hand(p, 0.5 + 0.02 * tug, -0.7 + 0.04 * tug, 0.42, 0.9); p.bx = -0.5 + 0.02 * tug; p.by = -0.7 - 0.04 * tug; p.bz = 0.42; p.b0 = p.b1 = p.b2 = 0.9; p.sq = 0.84 + 0.05 * tug; p.pitch = 0.36; p.hx = -0.3; p.y -= 0.18; p.roll += 0.05 * tug; p.k0 = 0.5; p.k1 = -0.5; p.apart = 0.4; p.lookY = -0.4; }
      break;
    }
    case 'throw': {
      const both = (x: number, y: number, z: number, c: number) => { hand(p, x, y, z, c); p.bg = 0; p.bx = -x; p.by = y; p.bz = z; p.b0 = p.b1 = p.b2 = c; }; put(p, LOOKS.cross); p.smile = 0.7; p.gape = 0.42; p.mouth = 0.56; p.teeth = 0.12; p.lookX = s.hero * 0.5; p.lookY = -0.6;
      if (n < WHEN.stays) switch (s.kind) {
        case 'cart': // a kick with both boots, he flies back from it
          if (n < 0.07) { both(0.75, 0.2, -0.2, 0.9); p.k0 = p.k1 = 0.3; p.pitch = 0.2; p.sq = 0.8; } else { both(0.95, 0.35, -0.35, 0.2); p.k0 = p.k1 = 1.95; p.apart = 0.12; p.pitch = -0.62; p.hx = 0.5; p.sq = 1.14; p.y += 0.25; p.z = -0.35; } break;
        case 'log': // swung round from the hip with both arms
          if (n < WHEN.away) { both(0.5, -0.35, 0.72, 0.8); p.yaw = 0.95; p.hy = -0.8; p.roll = 0.2; p.sq = 0.9; } else { both(0.4, 0.12, 0.95, 0.1); p.ax = 0.1; p.bx = -0.85; p.yaw = -1.05; p.hy = 0.95; p.roll = -0.4; p.pitch = 0.3; p.sq = 1.14; p.k0 = 0.9; p.k1 = -0.8; } break;
        case 'beam': // pulls a rope high above him with his whole weight
          if (n < 0.24) { both(0.1, 1.42, 0.3, 1); p.sq = 1.24; p.hx = -0.5; p.lookY = 0.9; p.y += 0.35; } else { both(0.16, -0.05, 0.62, 1); p.by += 0.2; p.sq = 0.78; p.y -= 0.55; p.pitch = 0.3; p.hx = -0.55; p.lookY = 0.8; p.k0 = 1.2; p.k1 = 1.1; p.apart = 0.3; } break;
        default: // the boulder: high over his head, and down with it
          if (n < WHEN.away) { both(0.62, 0.95, 0.35, 0.3); p.pitch = -0.4; p.sq = 1.22; p.k0 = p.k1 = -0.7; } else { both(0.42, -0.2, 0.98, 0.05); p.pitch = 0.72; p.hx = -0.55; p.sq = 1.16; p.z = 0.3; p.k0 = -1.2; p.k1 = -0.9; p.apart = 0.3; }
      } else if (n < 0.66) { both(0.42, 0.16 + 0.12 * Math.sin(n * 40), 0.66, 0.15); put(p, LOOKS.grin); p.lookY = -0.8; p.hx = 0.1; } // that is done: he dusts his hands
      else { both(0.62, -0.12, 0.3, 0.9); put(p, LOOKS.sly); p.lookY = -0.85; p.hx = 0.18; p.sq = 1.04; p.pitch = 0.1; } // fists on his hips, he watches it roll
      break;
    }
    case 'whistle':
      // two fingers in his mouth, cheeks full; then the arm: get him!
      put(p, LOOKS.sly);
      if (n < 0.42) { const k = Math.sin(n * 50) * 0.02; hand(p, 0.2, 0.43 + k, 0.64, 0.95, -0.1); p.a0 = p.a1 = 0; p.lid = 0.8; p.mouth = 0.15; p.gape = 0.13; p.smile = 0; p.cheek = 1; p.hx = -0.12; p.pitch = -0.12; p.sq = 1.1 + k * 2; p.lookX = 0.2; p.lookY = 0.2; p.k0 = p.k1 = -0.4; }
      else { put(p, LOOKS.cross); p.smile = 0.8; p.gape = 0.36; hand(p, 0.34, 0.12, 1.02, 0.95); p.a0 = 0; p.pitch = 0.4; p.yaw = -0.3; p.hx = -0.25; p.sq = 1.08; p.k0 = -0.9; p.k1 = -0.5; p.lookY = -0.5; }
      break;
    case 'laugh':
      // points at us and cannot stop
      put(p, LOOKS.glee); p.yaw = -0.15; ha(p, n, 1.25); if (n < 0.85) { hand(p, 0.42, 0.18, 0.86, 0.95, -0.2); p.a0 = 0; } else { hand(p, 0.42, -0.12 + 0.1 * Math.sin(n * 26), 0.52, 0.4); p.pitch += 0.4; p.hr = 0.25 * Math.sin(n * 9); } p.roll += 0.22 * Math.sin(n * 6.5);
      break;
    case 'nyah': {
      // both hands at his ears, all fingers wiggle, tongue out as far as it goes, the lantern squeezed between his boots
      const w = Math.sin(n * 24), rock = Math.sin(n * 15.7); put(p, LOOKS.grin); p.joy = 1; p.open = 0; p.gape = 0.42; p.mouth = 0.5; p.out = 1.7; p.lx = 0; p.ly = -1.0; p.lz = 0.35; p.lr = 0.12 * rock; p.lt = 0; p.bg = 0;
      p.ax = 1.02; p.bx = -1.02; p.ay = p.by = 0.86; p.az = p.bz = 0.25; p.at = p.bt = 1.1; p.a0 = p.b0 = 0.1 + 0.4 * w; p.a1 = p.b1 = 0.1 + 0.4 * Math.sin(n * 24 - 1.2); p.a2 = p.b2 = 0.1 + 0.4 * Math.sin(n * 24 - 2.4); p.a3 = p.b3 = 0; p.hr = 0.3 * rock; p.roll += 0.2 * rock; p.pitch = 0.24; p.hx = -0.12; p.sq = 1.06; p.apart = 0.1; p.lookY = -0.4;
      break;
    }
    case 'fist':
      put(p, LOOKS.cross); p.gape = 0.2 + 0.18 * Math.abs(Math.sin(n * 19)); p.yaw = -0.25; p.pitch = 0.26; hand(p, 0.78, 0.55 + 0.2 * Math.sin(n * 27), 0.55, 1); p.a3 = 1; p.y += 0.06 * Math.abs(Math.sin(n * 13)); p.k0 = 0.4; p.k1 = -0.3; p.lx = -0.58; p.lz = 0.34;
      break;
    case 'count': {
      // one, two, three street lights, all mine! A hop for each finger, then arms up
      const beat = n < 0.6 ? 1 - (n % 0.2) / 0.2 : 0, up = Math.floor(n / 0.2) + 1; p.yaw = -0.15; p.lx = -0.66; p.ly = -0.3;
      if (n < 0.6) { put(p, LOOKS.grin); p.gape = 0.12 + 0.3 * beat; p.lookX = 0.7; p.lookY = 0.35; p.hx = -0.1 + 0.2 * beat; p.hy = 0.25; p.hr = 0.12 * (up % 2 ? 1 : -1); p.y += 0.26 * beat; p.sq = 0.95 + 0.17 * beat; p.k0 = p.k1 = -0.5 + beat; hand(p, 0.92, 0.72 + 0.28 * beat, 0.42, 1); p.a3 = 1; p.a0 = -0.1; if (up > 1) p.a1 = -0.1; if (up > 2) p.a2 = -0.1; }
      else { put(p, LOOKS.glee); p.gape = 0.5; p.mouth = 0.55; p.y += 0.3; p.sq = 1.16; p.hx = -0.2; hand(p, 0.95, 1.12, 0.2, 0); p.lx = -0.85; p.ly = 0.85; p.lz = 0.35; p.lr = 0.3; p.apart = 0.7; }
      break;
    }
    case 'check':
      // is it still whole? one huge eye to the glass; oh yes: he hugs it with arms and legs
      if (n < 0.42) { put(p, LOOKS.wow); hold(p, 0, 0, 0.95, 0.24, -0.24); p.ls = 1.15; p.lt = Math.sin(n * 15) * 1.2; p.lookX = Math.sin(n * 15) * 0.4; p.lookY = -0.7; p.hx = 0.42; p.pitch = 0.2; p.pupil = 1.4; p.open = 1.25; p.sq = 1.1; p.apart = 0.4; }
      else { const u = n - 0.42; put(p, LOOKS.glee); hold(p, 0.04 * Math.sin(u * 22), -0.12, 0.66, 0.2, -0.2); p.ls = 1.1; p.sq = 0.86; p.hx = 0.12; p.hr = -0.42; p.roll += 0.32 * Math.sin(u * 16.5); p.k0 = p.k1 = 1.2; p.apart = -0.06; p.gape = 0.2; }
      break;
    case 'gloat': // something is about to reach us: mine! The loot tight against his chest, a sly look from it to us
      clutch(p, t, s.hero); p.pitch = 0.12;
      break;
    case 'tired': {
      // out of breath, but nobody gets it: both arms round the lantern; whoever sees him wants it back
      const pant = Math.sin(t * 10.5), lazy = Math.sin(t * 2.3); {
        const wake = s.alarm; clutch(p, t, s.hero); p.ls = 1.16; p.ly += 0.03 * pant; p.sq = 1 + pant * 0.04; p.y = 0.05 * lazy; p.roll = 0.07 * lazy; p.pitch = 0.16; p.hx -= 0.05 * pant; p.droop = 0.55; p.capR = 0.05 * pant;
        if (wake > 0.5) { put(p, LOOKS.wow); p.open = 1.2; p.gape = 0.4; p.mouth = 0.22; p.out = 0; p.hx = -0.22; p.pitch = -0.14; p.sq = 1.14; p.odd = 0; p.mouthX = 0; p.teeth = 0; p.lid = 1.2; p.tilt = p.low = 0; p.lx = 0.04 * Math.sin(t * 60); p.lz = 0.60; p.lookX = 0.75; p.lookY = 0.1; p.k0 = 0.8 * Math.sin(t * 38); p.k1 = -p.k0; p.capY = 0.14; p.droop = 0; }
      }
      break;
    }
    case 'crawl': {
      // the motor is dead: on foot, on two very short legs
      const w = t * 17, pant = Math.sin(t * 10.5); put(p, LOOKS.villain); hold(p, 0.05 * Math.sin(w), -0.2 + 0.05 * Math.abs(Math.sin(w)), 0.8, 0.2, -0.28); p.ls = 1.12 + 0.05 * Math.sin(t * 5.2); p.lp = -0.08; p.y = 0.09 * Math.abs(Math.sin(w)); p.roll = 0.13 * Math.sin(w); p.pitch = 0.1; p.hx = 0.05 - 0.1 * pant; p.hr = -0.16 * Math.sin(w - 0.6); p.k0 = 1.0 * Math.sin(w); p.k1 = -1.0 * Math.sin(w); p.apart = 0.12; p.droop = 1; p.sq = 1 + 0.05 * Math.sin(w * 2); if (s.alarm > 0.5) { put(p, LOOKS.wow); p.hx = -0.22; p.pitch = -0.14; }
      break;
    }
    case 'spin': {
      // first blow: only the helmet: it whirls on his head like a top, jumps off it and drops back askew; he does not know where he is
      const k = clamp(n / 0.62), hop = Math.sin(clamp((n - 0.05) / 0.5) * Math.PI); put(p, n < 0.08 ? LOOKS.ouch : LOOKS.dizzy); p.capT = out(k) * Math.PI * 8; p.capY = 0.42 * hop; p.capR = 0.3 * Math.sin(n * 22) * (1 - k) + 0.26 * k; p.sq = n < 0.07 ? 0.66 : 1.06 + 0.1 * hop; p.yaw = 0.5 * Math.sin(n * 15) * (1 - k); p.roll = -0.55 * hop; p.pitch = -0.3 * hop; p.hr = 0.35 * Math.sin(n * 19); hand(p, 1.05, 0.35 + 0.2 * Math.sin(n * 26), 0.1, 0); p.lx = -0.8; p.ly = 0; p.lz = 0.25; p.lr = 0.8 * hop; p.apart = 0.8; p.k0 = Math.sin(n * 24); p.k1 = -p.k0;
      break;
    }
    case 'tumble': {
      // second blow: out of his plates and out of his scarf, head over heels; there he hangs in his striped pyjamas, the cap over his eyes
      const k = clamp((n - 0.05) / 0.5); put(p, n < 0.45 ? LOOKS.stars : LOOKS.wow); { const o = clamp((n - 0.2) / 0.32); p.pitch = -o * o * (3 - 2 * o) * Math.PI * 2; } /* first his face, then once over */ p.sq = n < 0.07 ? 0.5 : 1.18 - 0.18 * k; p.y += 0.65 * Math.sin(k * Math.PI); p.lz = 0.5; p.lr = 0.5; p.k0 = 1.2; p.k1 = 1; p.apart = 0.6; if (n < 0.45) hand(p, 0.95, 0.6, 0.3, 0); else { hand(p, 0.24, -0.16, 0.6, 0.2); p.apart = -0.12; p.hx = 0.35; p.lookY = -1; p.lookX = 0; } if (n > 0.2) { p.capY = -0.05; p.capZ = 0.06; p.capP = 0.25; }
      break;
    }
    case 'down': {
      // the last blow: the lantern slips up out of his hands, he grabs after it, in vain; head over heels over the roofs; he lands sitting on the balustrade, shakes his head, and waves
      const f = Math.sin(n * 40), k = clamp((n - WHEN.flies) / (WHEN.lands - WHEN.flies)), c = n - WHEN.lands; p.ag = p.bg = 0; p.b0 = p.b1 = p.b2 = 0; p.droop = 1; p.gape = 0.4;
      if (n < 0.08) { put(p, LOOKS.ouch); p.sq = 0.6; }
      else if (n < WHEN.flies) { const g = Math.sin(n * 34); put(p, LOOKS.wow); p.lookX = 0.5; p.lookY = 1; p.hx = -0.45; p.hy = 0.2; p.pitch = -0.15; p.roll = 0.2 + 0.08 * g; p.sq = 1.2; hand(p, 0.5, 1.25 + 0.14 * g, 0.4, 0.2 + 0.2 * g); p.bx = -0.05; p.by = 1.3 - 0.14 * g; p.bz = 0.45; p.k0 = g; p.k1 = -g; p.apart = 0.3; }
      else if (c < 0) { put(p, k < 0.25 ? LOOKS.wow : LOOKS.stars); p.sq = 1.14; p.pitch = -k * Math.PI * 6; p.roll = Math.sin(k * Math.PI) * 0.8; hand(p, 1.05, 0.55 + 0.25 * f, 0.1, 0); p.bx = -1.05; p.by = 0.55 - 0.25 * f; p.bz = 0.1; p.k0 = f; p.k1 = -f; p.apart = 0.5; p.capY = 0.3 * clamp(k / 0.25); }
      else { // sitting: legs over the edge
        const w = Math.sin(c * 13); p.y = 0; p.roll = 0; p.k0 = 1.35 + 0.16 * Math.sin(c * 7); p.k1 = 1.35 - 0.16 * Math.sin(c * 7); p.apart = 0.22; p.bx = -0.62; p.by = -0.3; p.bz = 0.3; p.capR = 0.3; p.lookX = 0; p.lookY = 0;
        if (c < 0.1) { put(p, LOOKS.ouch); p.sq = 0.62; hand(p, 0.8, 0.1, 0.2, 0); } else if (c < 0.36) { put(p, LOOKS.dizzy); p.sq = 1.1; p.hy = Math.sin(c * 40) * 0.6; hand(p, 0.7, -0.2, 0.3, 0.2); }
        else { put(p, LOOKS.grin); p.browTilt = -0.35; p.browY = 0.76; p.hr = 0.16 * w; p.roll = 0.06 * w; p.sq = 1.03 + 0.03 * Math.abs(w); hand(p, 0.86 + 0.24 * w, 1.0, 0.3, 0); p.at = 0; p.ab = 0.2; }
      }
      break;
    }
  }
}
