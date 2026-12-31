/** Light and colour of the bridge: the platform's own Looks (src/solar/art/arena-look.ts), one for each stretch and one for the open gate, so that the road ends in exactly the light in which the fight begins. */
// first of all: the modules of level 4 know each other in a circle that only opens from here
import '../../drum-nou/view/grade.ts';
import { Vector2, Vector3, Vector4, type IUniform } from 'three';
import { srgb } from '../../comun/load.ts';
import { noiseTexture, SHARP, LONG, strip } from '../../drum-nou/art/town-paint.ts';
import { copyLook, LOOKS, towards, uniforms, type Look } from '../../solar/art/arena-look.ts';
import { FEET, ORBS } from '../../drum-nou/art/town-wet.ts';

const mix = (from: Look, to: Look | null, k: number, more: Partial<Record<keyof Look, string | number>>) => { const o = copyLook(from); if (to) towards(o, to, k); for (const [n, v] of Object.entries(more)) (o as unknown as Record<string, unknown>)[n] = typeof v === 'string' ? srgb(v) : v; return o; };
/** 0 gold over the clouds; 1 rose between the towers; 2 the red storm; 3 the gate stands open. */
export const STRETCH: readonly Look[] = [
  mix(LOOKS[0], null, 0, { mid: '#BE86BC', top: '#4C56AE', haze: 0.0058, slab: '#3E4874', embers: 0.1, high: 0.085, wet: 0.95 }),
  mix(LOOKS[0], LOOKS[1], 0.5, { haze: 0.0074, slab: '#3C4470', embers: 0.22, high: 0.08 }),
  mix(LOOKS[1], null, 0, { top: '#3A2F7C', mid: '#A8527E', low: '#FF8650', sea: '#A85A70', cloud: '#FF9C70', shade: '#6E3A74', lowB: '#A8649C', midB: '#54469A', glow: '#FF7430', haze: 0.0060, slab: '#383F6A', embers: 1, high: 0.05 }),
  mix(LOOKS[0], LOOKS[1], 0.25, { haze: 0.0060, slab: '#3C4672', embers: 0.5 }),
];
/** What moves on the floor: written by view/grade.ts before every picture. */
const many = (n: number) => Array.from({ length: n }, () => new Vector4());
export const feel = {
  /** lights: xyz, w = strength; x, z, radius, how dark 0..1 */ uOrb: { value: many(ORBS) }, uFeet: { value: many(FEET) }, /** the blade */ uHilt: { value: new Vector3() }, uTip: { value: new Vector3() }, uBladeK: { value: 0 },
} satisfies Record<string, IUniform>;

export type TownUniforms = ReturnType<typeof townUniforms>;
export function townUniforms() {
  const s = uniforms(), v = <T,>(value: T): IUniform<T> => ({ value }); towards(s.now, STRETCH[0], 1); s.u.uFlash.value = 0;
  const own = {
    uHero: v(new Vector3()), /** along the road, r / g = lamps at x < 0 / x > 0: sharp, for the mirror; soft, and in b / a how far the light in the channel has woken up */ uLamps: v(strip(SHARP, true)), uGlow: v(strip(LONG, false)), uGrain: v(noiseTexture()),
    /** the mini-arena in sight: z, there 0..1, victory 0..1, fight 0..1 */ uArena: v(new Vector4(-999, 0, 0, 0)), /** z of the gate, how far it is open */ uGate: v(new Vector2(9999, 0)), /** waves of light in the channels: z, strength */ uWaves: v(Array.from({ length: 4 }, () => new Vector2(0, 0))),
    /** 1 = towers stand beside the road (the floor mirrors them) */ uCity: v(0), /** exposure of the stage, for the floor */ uDim: v(1),
  };
  Object.assign(s.u, own); return { now: s.now, u: s.u as typeof s.u & typeof own };
}
/** Light of the player's side, linear: what a lit lamp and the channels send out. */
export const ICE = 'vec3(.27, .90, 1.)';
/** Needs uGlow: r, g = light of the lamps, b, a = woken. */
export const GLOW = `uniform sampler2D uGlow, uLamps, uGrain; uniform vec2 uWaves[4]; vec4 glowAt(float z) { vec4 g = texture2D(uGlow, vec2(z / ${LONG}., .5)); return vec4(g.rg * 2., g.ba); }
  float waveAt(float z) { float w = 0.; for (int i = 0; i < 4; i++) { float d = (z - uWaves[i].x) * .42; w += uWaves[i].y * exp(-d * d); } return w; }`;
