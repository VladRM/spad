/**
 * The swings of the hero on the run. The rules know no winding up: a thief is struck the moment the player strikes. So the blade is already in the last part of its arc in the first picture,
 * crosses the thief (as the eye behind the hero sees him) HIT seconds later, when he is squashed and flashes too, bites there through the hit-stop, and what makes it strong comes after: a long follow-through, a hold, the way back.
 * Every swing is a great circle for the blade: through the point where the thief is, in the direction of the player's stroke. Five kinds, each with a body of its own; which one follows from the stroke and from where the sword ended last,
 * so that a streak becomes one long movement: across, back, down, up from below, all the way round.
 * Axes and poses as in hero.ts: a right-handed hero looking along -z.
 */
import { Vector3 } from 'three';
import { bump, clamp01, ease, lerp } from '../../joc/art/load.ts';
import { lim } from '../../garzi/art/hero-parts.ts';
import { add, I, some, type Key, type Pose } from './hero-pose.ts';

export type Kind = 'fore' | 'back' | 'rise' | 'chop' | 'spin';
const RAD = Math.PI / 180, TAU = Math.PI * 2;
/** Seconds: the blade is at the thief (a hit, a swing at nothing); it bites; it sweeps; it is held; it is over. */
const HIT = 0.0333, AIR = 0.075, BITE = 0.03, SWEEP = 0.13, SPIN = 0.27, HOLD = 0.04, /** low on the left, when another thief is close */ WAIT = 0.12, /** the way back from the left, low in front of his feet: never over a thief who waits */ HOME = 0.24;
/** Degrees before the thief in the first picture (hit, air); how far beyond him it goes. */
const FROM = [54, 125], FAR: Record<Kind, number> = { fore: 122, back: 112, rise: 126, chop: 114, spin: 62 };
/** Where the hand comes from, from the foot of the chest. */
const MID = new Vector3(0.12, 0.3, -0.14), ARM = 0.44;
/** Legs under a spin: a pirouette over the ground. */
const TWIRL = some({ ax: 0.12, ay: 0.02, az: 0.04, ap: -0.5, aw: -0.2, bx: -0.14, by: 0.3, bz: 0.12, bp: -1.1, bw: 0.3 });

export function makeSwings() {
  const C = new Vector3(), T = new Vector3(), D = new Vector3(), H = new Vector3(), S = new Vector3(), V = new Vector3();
  let ux = 1, uy = 0, hit = false, land = AIR, last: Kind = 'spin', lastSide = 0, rest = 9, turns = 0, more = 0, from = 54, row = 0, big = false, stay = HOLD, home = 0;
  const swings = {
    on: false, kind: 'fore' as Kind, /** its own clock, seconds */ at: 0,
    /** He turns round himself now: the feet follow. */ get twirl() { return swings.on && swings.kind === 'spin' && swings.at > land && swings.at < land + BITE + SPIN; },
    /** 1 for an instant, when the blade is in the light. */ get hot() { return swings.on && swings.at >= land ? Math.exp(-(swings.at - land) * 9) : 0; },
    get reach() { return swings.on ? 0.1 + (big ? 0.42 : 0.16) * bump((swings.at - land + 0.05) / 0.2) : 0; },
    /** Where the sword is carried after the swing, degrees on the screen. */ after: 46,
    /** `eye`: the camera, `thief`: whom he strikes or null, `foot`: the foot of the chest; all on the hero. `free`: no sword in the hand of the player that says how: he may do it his way. `next`: something else is close behind: no turning round, nothing left hanging in front of it. `heavy`: the big thief (his third hit: 3). `wide`: two at once. */
    /** 0..1: someone alive is within reach: the way back ends low and outside. */ lower: 0,
    begin(degrees: number, eye: Vector3, thief: Vector3 | null, foot: Vector3, free: boolean, left: number, next: boolean, heavy: number, wide: boolean, blade: Vector3) {
      ux = Math.cos(degrees * RAD) * left; uy = Math.sin(degrees * RAD); hit = !!thief; land = hit ? HIT : AIR; const flow = rest < 1.3; let sx = Math.abs(ux) > 0.2 ? Math.sign(ux) : -lastSide || 1; if (!flow) lastSide = row = 0; row++; big = heavy > 0;
      let kind: Kind = uy < -0.8 ? 'chop' : uy > 0.5 ? 'rise' : ux < 0 ? 'fore' : 'back';
      const onLeft = swings.on && home > 0 && swings.at < land + BITE + SWEEP + stay + HOME * 0.45;                                              // where the sword is now: it starts from there, it does not jump to the other side
      const lowered = free && !heavy && !onLeft && blade.x > 0.3 && blade.y < -0.1; if (lowered && kind === 'chop') kind = 'fore';                                   // he had lowered it for someone on this side: up from there and across
      if (free && heavy) { kind = heavy > 2 ? 'chop' : 'fore'; sx = -1; }                                                                       // across, across and up, and the last one with all his weight
      else if (free) {                                                                                                                          // across, back, down, up: no two alike one after the other; and round, when nobody is left
        if (kind === 'chop' && wide) kind = 'fore'; else if (kind === 'chop') turns++; else if (last === 'chop' && turns % 2 && !wide) kind = 'rise';
        if (flow && kind !== 'chop' && kind !== 'rise' && lastSide === sx) sx = -sx; if (flow && !next && thief && row > 2 && last !== 'spin') { kind = 'spin'; if (!onLeft) sx = -1; } else if (kind !== 'chop') { if (!onLeft && sx > 0) sx = -1; if (kind !== 'rise') kind = sx < 0 ? 'fore' : 'back'; } if (kind === 'rise') { sx = onLeft ? 1 : -1; if (sx < 0 && next) kind = 'fore'; }
      } else if (flow && !next && !heavy && kind !== 'rise' && lastSide === sx && Math.abs(uy) < 0.5) kind = 'spin';
      if (free) { if (heavy && kind === 'fore') { ux = -0.97; uy = heavy > 1 ? 0.24 : -0.24; } else if (kind === 'rise') { ux = sx * 0.66; uy = 0.75; } else if (kind === 'spin') { ux = sx * 0.995; uy = -0.1; } else if (kind === 'chop') { ux = heavy ? -0.76 : thief && thief.x < -0.6 ? 0.55 : -0.55; uy = heavy ? -0.65 : -0.835; } else { ux = sx * 0.94; uy = lowered && sx < 0 ? 0.34 : -0.34; } }
      // the point of the blade that has to lie over the thief: on the line from the eye to him, as far as the outer half of the blade reaches
      S.copy(foot).add(MID); const R = ARM + 0.19 + 1.12; if (thief) V.copy(thief); else V.set(0.25 * -ux, foot.y + 0.75 + 0.1 * uy, -2.6);
      D.copy(V).sub(eye); const long = D.length(); D.divideScalar(long); H.copy(eye).sub(S); const b = H.dot(D), q = b * b - H.lengthSq() + R * R, s = Math.min(long, q > 0 ? -b + Math.sqrt(q) : -b); C.copy(eye).addScaledVector(D, s).sub(S).normalize(); if (C.z > -0.2) { C.z = -0.2; C.normalize(); }
      T.set(ux, uy, 0).addScaledVector(C, -(ux * C.x + uy * C.y)); if (T.lengthSq() < 0.12) T.addScaledVector(V.set(0, 0, -1).addScaledVector(C, C.z), 0.6); T.normalize(); more = kind === 'chop' || kind === 'rise' ? 0 : Math.asin(lim(-C.x * Math.sign(ux), 0.7)) / RAD;
      // it starts from where the blade is, as far as that is on its way: no jump in the first picture
      from = hit ? Math.max(34, Math.min(76, Math.atan2(-blade.dot(T), blade.dot(C)) / RAD)) : FROM[1];
      swings.on = true; swings.kind = last = kind; swings.at = 0; lastSide = kind === 'chop' ? 0 : sx; rest = 0; swings.after = ux < 0 ? 12 : kind === 'rise' ? 42 : 18; home = ux < 0 ? HOME : 0; stay = big ? 0.02 : kind === 'rise' || kind === 'spin' ? 0 : next && ux < 0 ? WAIT : HOLD;
    },
    stop() { swings.on = false; }, reset() { swings.on = false; rest = 9; last = 'spin'; lastSide = turns = row = 0; },
    /** `step`: seconds of the game; `dt`: real ones, they count while the blade finds the thief and bites, or it would stand still beside him in the hit-stop. */
    run(step: number, dt: number) { rest += step; if (!swings.on) return; swings.at += swings.at < land + BITE || big ? Math.max(step, dt) : step; if (swings.at > land + (big ? 0.02 : BITE) + (swings.kind === 'spin' ? SPIN : big ? 0.1 : SWEEP) + stay + home) swings.on = false; },
    /** Written over the pose of the run. `legs`: his feet are free. */
    pose(p: Pose, legs: boolean) {
      const x = swings.at, kind = swings.kind, a = x - land, turning = kind === 'spin', far = big ? 100 : FAR[kind] + (more > 0 ? more : more * 0.4), bite = big ? 0.02 : BITE, sweep = big ? 0.1 : SWEEP, u = clamp01((a - bite) / (turning ? SPIN : sweep)), out = 1 - (1 - u) ** 2.3, late = clamp01((a - bite - sweep) / Math.max(HOLD, stay)), way = home ? clamp01((a - bite - (turning ? SPIN : sweep) - stay) / home) : 0;
      const f = a < 0 ? -from * (1 - (x / land) ** (hit ? 1 : 1.7)) : a < bite ? 11 * a / bite : lerp(11, far, turning ? ease(u * 1.3) : out) + 5 * late, g = f * 0.74, w = Math.sin(lim(f * 0.75, 90) * RAD) * (1 - 0.85 * ease(way)), near = Math.max(0, Math.cos(f * RAD)), after = Math.max(0, w) * (1 - ease(way)), tx = T.x, ty = T.y, set = (k: Key, y: number, m = 1) => { p[I[k]] += (y - p[I[k]]) * m; };
      D.copy(C).multiplyScalar(Math.cos(f * RAD)).addScaledVector(T, Math.sin(f * RAD)); H.copy(C).multiplyScalar(Math.cos(g * RAD)).addScaledVector(T, Math.sin(g * RAD)); if (turning) { const k = ease(u / 0.35); D.y += (-0.06 - D.y) * k; D.normalize(); H.y += (-0.25 - H.y) * k; H.normalize(); } else if (!big && u > 0) { const k = ease(u * 1.2); if (D.y < -0.16) D.y += (-0.16 - D.y) * k; if (D.z > 0) D.z *= 1 - k; D.normalize(); if (H.y < -0.35) H.y += (-0.35 - H.y) * k; }      // the end stays in the picture
      if (way > 0) {
        const from = Math.atan2(D.x, -D.z), k = ease(way), az = lerp(from > 0.6 ? from - TAU : from, 1.35 + 0.35 * swings.lower, k), el = lerp(Math.asin(lim(D.y, 1)), -0.2 + 0.14 * way * way - (0.16 + 0.22 * way * way) * swings.lower, ease(way * 3)), c = Math.cos(el); D.set(Math.sin(az) * c, Math.sin(el), -Math.cos(az) * c); H.lerp(V.set(0.86, -0.32, -0.38), k);
      } const arm = ARM + 0.1 * near;      // round him it is a low, flat ring
      p[I.dx] = D.x; p[I.dy] = D.y; p[I.dz] = D.z; p[I.rx] = MID.x + H.x * arm; p[I.ry] = MID.y + H.y * arm; p[I.rz] = MID.z + H.z * arm - 0.1 * near; p[I.px] = 0.9; p[I.py] = -0.4 - ty * w * 0.5; p[I.pz] = 0.45; p[I.live] = 0;
      // the body: hips first, then the chest, thrown into the stroke; he lunges at the thief and looks at him
      set('hw', -tx * w * 0.42 - C.x * 0.2 * near, 0.8); set('cw', -tx * w * 0.95 - C.x * 0.3 * near, 0.9); set('cr', -tx * w * 0.26 - p[I.hr] * 0.5, 0.8); p[I.cp] += ty * w * 0.4 - 0.16 * near; p[I.hp] += ty * w * 0.1 - 0.13 * near; p[I.hz] -= 0.12 * near; p[I.hx] += C.x * 0.08 * near;
      set('nw', -C.x * 0.4 * near - tx * after * 0.28, 0.9); set('nr', -tx * w * 0.12, 0.7); p[I.np] += 0.08 * near; p[I.tilt] -= (tx * w * 0.1 + C.x * 0.06 * near); set('tall', 0.7 * near - 0.45 * bump(late), 0.8);
      // the free arm goes the other way
      set('lx', -0.54 - 0.1 * near); set('ly', 0.18 - 0.26 * w * ty + 0.08 * near); set('lz', 0.06 + 0.3 * w * tx + 0.12 * near); set('qx', -1); set('qy', -0.25); set('qz', 0.5);
      switch (kind) {
        case 'fore': p[I.hr] += 0.1 * after; p[I.hy] -= 0.05 * after; break;
        case 'back': set('lx', -0.68, after); set('ly', 0.34, after); set('lz', 0.16, after); p[I.cp] += 0.12 * after; break;                                // the chest opens, both arms wide
        case 'rise': p[I.hy] += -0.1 * near + 0.1 * after; p[I.cp] += 0.2 * after; p[I.np] += 0.14 * after; p[I.tall] += 0.8 * after; if (legs) p[I.up] += 0.12 * bump(u * 0.8 + 0.1); set('ly', -0.12, after); set('lz', 0.3, after); break;      // up on his toes
        case 'chop': { const both = 1 - 0.65 * ease(late); set('two', both); p[I.rx] += (0.03 - p[I.rx]) * 0.55 * (1 - near); const deep = big ? 0.25 : 1; p[I.hy] -= 0.13 * after * deep; p[I.cp] -= 0.24 * after * deep; p[I.hp] -= 0.1 * after * deep; p[I.np] += 0.12 * after; p[I.tall] += 0.5 * near - 0.8 * after * deep; break; }      // both hands, all his weight
        case 'spin': { const k = u < 1 ? ease(u) * 0.55 + (1 - (1 - u) ** 2) * 0.45 : 1; p[I.spin] = k < 1 ? -Math.sign(ux) * TAU * k : 0; p[I.hy] -= 0.1 * bump(u); if (legs) { p[I.up] += 0.17 * bump(u); add(p, TWIRL, bump(u) ** 0.5); } p[I.tilt] += 0.12 * Math.sign(ux) * bump(u); set('lx', -0.66, bump(u)); set('ly', 0.3, bump(u)); break; }
      }
    },
  };
  return swings;
}
