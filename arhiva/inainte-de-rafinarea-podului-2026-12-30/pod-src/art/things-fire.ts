/**
 * The two fires of the road, both real volumes (src/solar/view/fx/fire.ts: the ray walks through a field of heat).
 *   Wave     the breath of the great dragon: a breaker of golden fire over the whole road that rolls towards the hero, its crest curls over at a bit more than his height; it parts around the ball of his shield, or runs low round his legs.
 *   Curtain  what the fat baby dragon spits: from both corners of his mouth a jet that fans out into a hanging curtain from rail to rail, vermilion, thin, with a clear gap where he sits; struck, it goes out from the middle to the sides.
 */
import { Vector3, type IUniform } from 'three';
import { Volume } from '../../solar/view/fx/fire.ts';
import { clamp } from '../../drum-nou/art/things-ink.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** Height of the breaker; from its foot to the last flames behind it; half the road. */
export const CREST = 2.25, LONG = 4.6, HALF = 3.35;
/** 0..1: pointed tongues side by side, each with its own height, that rise, sway and sink; they taper to nothing. */
const TONGUES = `
  float h1(float n) { return fract(sin(n * 91.345 + 3.1) * 47453.55); }
  float tongues(float x, float t, float q) {
    float o = 0.; for (int i = 0; i < 2; i++) {
      float X = x / (i == 0 ? 1.25 : .70) + q * 7. + float(i) * .37, c = floor(X), u = fract(X), r = h1(c + float(i) * 17.), a = .5 + .28 * sin(t * (2.5 + 2. * r) + r * 40.);
      o = max(o, (.35 + .65 * r) * (.72 + .28 * sin(t * (5. + 5. * r) + r * 23.)) * (i == 0 ? 1. : .72) * pow(u < a ? u / a : (1. - u) / (1. - a), 1.5)); }
    return o; }`;
const WAVE = `${TONGUES}
  uniform vec3 stone; uniform float time, front, size, held, after, lift, wide, tail, seed;
  void field(vec3 p, out float f, out float h) {
    h = 0.; float d = p.z - front, y = p.y - lift; if (d < -1. || d > ${(LONG + 0.4).toFixed(1)}) { f = -.4; return; }
    // lumps that travel along the crest; the line of the front is not straight
    float big = texture(lumps, vec3(p.x * .115 + seed, time * .20, d * .06)).r - .5, mid = texture(lumps, vec3(p.x * .30 - seed, y * .20 - time * .5, d * .22 + time * .35)).g - .5; d += big * 1.6;
    float k = clamp(d / ${LONG.toFixed(1)}, 0., 1.), side1 = smoothstep(.80, -1.1, abs(p.x) - wide), top = ${CREST.toFixed(2)} * mix(.10, 1., side1) * mix(1., .16, smoothstep(.16, 1., k)) * (.80 + .35 * big + 1.05 * tongues(p.x + .5 * d, time, seed)) * smoothstep(-.35, .55, d) * smoothstep(tail + .02, tail - .5, k) ;
    // seen from the side a breaker: the foot leads, the belly is hollow, the lip hangs over
    float face = .10 + .62 * sin(3.14159 * clamp(y / ${(CREST * 1.02).toFixed(2)}, 0., 1.)), gap = 9.;
    // the fire turns over in itself
    vec2 c = vec2(d - 1.05, y - 1.10); float r = length(c), turn = time * 5.5 - r * 1.5, cs = cos(turn), sn = sin(turn); vec2 z = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);
    vec3 n = vec3(texture(lumps, vec3(p.x * .30 + seed, z * .23)).rg, texture(lumps, vec3(p.x * .62, z * .50 + .3)).g); float torn = (n.x - .5) * 1.25 + (n.z - .5) * .75;
    f = min(min(d - face, (top - y) * .55), (wide + .45 + 1.1 * mid - abs(p.x)) * .8) + torn * smoothstep(0., .5, y + .35) ;
    f = min(f, (wide + .80 - abs(p.x)) * .9);
    // the ball of the shield: it breaks on it, piles up, and leaves a quiet pocket behind it; without a shield only a hole as wide as he is, and low flames before the lens
    vec3 e = p - stone; float open1 = size * (1. + held * .20 * max(0., -e.z)); gap = length(vec3(e.x, e.y * mix(.55, .9, held), max(e.z, 0.) + min(e.z, 0.) * .12)) - open1; f = min(f + held * .35 * exp(-max(gap, 0.) * 3.) * step(0., e.z), gap);
    float past = smoothstep(.2, -.8, e.z); f = min(f, mix(9., mix(.42, 1.5, held) + mid * .6 - y, past) + (1. - past) * 9.);
    f -= smoothstep(-1.1, -2.3, e.z) * 1.6 + after * 1.4;
    float skin1 = smoothstep(.75, .0, d - face), core = smoothstep(1.35, .1, r); // hot foot, dark hollow, bright lip, and the tongues cool towards their tips
    float tip = clamp(y / max(top, .3), 0., 1.), lip = smoothstep(.95, 1.35, y) * smoothstep(1.95, 1.5, y) * side1, hollow = smoothstep(.25, .55, y) * smoothstep(1.25, .85, y);
    h = clamp(.30 + .16 * skin1 + .10 * core + .75 * (n.y - .5) + .45 * (n.z - .5) + .26 * smoothstep(.45, .0, y) - .26 * hollow + .30 * lip * smoothstep(1., .7, tip) - .40 * smoothstep(.55, 1., tip) - .30 * smoothstep(.25, .9, k) - .20 * (1. - side1) + held * .35 * exp(-max(gap, 0.) * 4.), 0., .96); }`;
export class Wave {
  readonly u = { stone: v(new Vector3(0, -9, 0)), time: v(0), front: v(0), size: v(0.6), held: v(0), after: v(0), lift: v(0), wide: v(HALF), tail: v(1.2), seed: v(0) };
  readonly volume = new Volume(this.u, { steps: 34, thick: 5.2, smoke: 1.1, rim: 0.12, near: 0.12, far: 0.62, leap: 0.9, order: 4, field: WAVE, tint: 'gold' }); private readonly mid = new Vector3();
  /** `z` of its foot; the hero; held 0..1 the shield; after 0..1 it dies; lift, wide: while it still falls from his mouth. */
  set(z: number, hero: Vector3, held: number, after: number, lift: number, wide: number, t: number, seed: number) {
    const u = this.u; u.time.value = t % 600; u.front.value = z; u.stone.value.set(hero.x, hero.y + 0.85 + 0.15 * held, hero.z + 0.1 * held); u.held.value = held; u.size.value = 0.62 + 0.72 * held; u.after.value = after; u.lift.value = lift; u.wide.value = wide; u.seed.value = seed;
    const a = Math.max(z - 0.9, hero.z - 2.6), b = z + LONG + 0.4, top = lift + CREST * 1.75; this.volume.mesh.visible = b > a + 0.1 && after < 1; if (this.volume.mesh.visible) this.volume.box(this.mid.set(0, top / 2, (a + b) / 2), 0, 1, b - a, top, wide * 2 + 1.8);
  }
  off() { this.volume.mesh.visible = false; }
}

const HANG = `${TONGUES}
  uniform vec3 mouth, stone; uniform float time, reach, empty, size, corner, seed;
  void field(vec3 p, out float f, out float h) {
    h = 0.; float x = p.x - mouth.x, s = abs(x) - corner, z = p.z - mouth.z, y = p.y; if (s < -.02) { f = min(s, -.05); return; }
    float side = sign(x), open1 = smoothstep(.0, 1.9, s), run = s - time * 6.5;
    float slope = y - .35 * s; vec2 n = texture(lumps, vec3(run * .15 + side * .3 + seed, slope * .16 - time * .45, z * .4)).rg; float m = texture(lumps, vec3(run * .40, slope * .34 - time * 1.1 + side * .2, z * .7 + .4)).g;
    // the jet leaves the corner of his mouth level and thin, then fans out: down to the road, up over the hero's head
    float fall1 = smoothstep(3.9, 1.9, s), up = mix(.08, -.15 + .45 * fall1 + 1.45 * fall1 * tongues(x - side * time * .9, time, seed), open1), low = mix(.09, mouth.y + .55, smoothstep(.05, 1.5, s)), my = mouth.y + (up - low) * .5, half1 = (up + low) * .5, rough = mix(.05, 1.0, open1);
    float flat1 = half1 - abs(y - my) + rough * (1.15 * (n.r - .5) + .75 * (m - .5)), thick = mix(.09, .30, smoothstep(0., 1., s)) * (.75 + 1.1 * (n.g - .25)) - abs(z + .10 * sin(s * 3. - time * 7.));
    f = min(flat1 * .5, thick); f = min(f, (reach - s + 1.5 * (n.r - .5) + 1.0 * (m - .5) - .75 * max(0., y - .5)) * .7); f = min(f, (s - empty) * .8 + .55 * (n.r - .5) + (empty < .01 ? 1. : 0.));
    float gap = length(vec3(p.x - stone.x, (y - stone.y) * .55, p.z - stone.z)) - size; f = min(min(f, gap), (2.75 - y) * .8);
    float stream = smoothstep(.65, .1, abs(y - my) / max(half1, .05)); h = clamp(.20 + .62 * smoothstep(1.5, .0, s) + .24 * stream + 1.0 * (n.g - .5) + .55 * (m - .5) - .30 * smoothstep(.9, 2.1, y) - .12 * smoothstep(1.5, 3.4, s), 0., .92); }`;
export class Curtain {
  readonly u = { mouth: v(new Vector3()), stone: v(new Vector3(0, -9, 0)), time: v(0), reach: v(0), empty: v(0), size: v(0.1), corner: v(0.33), seed: v(0) };
  readonly volume = new Volume(this.u, { steps: 26, thick: 6.5, smoke: 1.0, rim: 0.10, near: 0.09, far: 0.62, leap: 0.7, order: 4, field: HANG }); private readonly mid = new Vector3();
  /** `corner` half his mouth; reach: how far it has come (units from the corner); empty: how far it has gone out again; hole: radius of what is torn open round the hero. */
  set(mouth: Vector3, corner: number, reach: number, empty: number, hero: Vector3, hole: number, t: number, seed: number) {
    const u = this.u; u.mouth.value.copy(mouth); u.corner.value = corner; u.reach.value = reach; u.empty.value = empty; u.stone.value.set(hero.x, hero.y + 0.9, hero.z); u.size.value = hole; u.time.value = t % 600; u.seed.value = seed;
    this.volume.mesh.visible = reach > 0.05 && empty < reach; if (this.volume.mesh.visible) this.volume.box(this.mid.set(0, 1.7, mouth.z), 0, 1, 1.1, 3.4, clamp(corner + reach + 0.6, 0.5, HALF + 1.0) * 2 + Math.abs(mouth.x));
  }
  off() { this.volume.mesh.visible = false; }
}
