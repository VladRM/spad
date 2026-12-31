/** Light and colour of the bridge: the platform's own Looks (src/solar/art/arena-look.ts), one for each stretch and one for the open gate, so that the road ends in exactly the light in which the fight begins. */
// first of all: the modules of level 4 know each other in a circle that only opens from here
import '../../drum-nou/view/grade.ts';
import { Vector2, Vector3, Vector4, type IUniform } from 'three';
import { srgb } from '../../comun/load.ts';
import { noiseTexture, SHARP, LONG, strip } from '../../drum-nou/art/town-paint.ts';
import { copyLook, LOOKS, towards, uniforms, type Look } from '../../solar/art/arena-look.ts';
import { FEET, ORBS } from '../../drum-nou/art/town-wet.ts';

const mix = (from: Look, to: Look | null, k: number, more: Partial<Record<keyof Look, string | number>>) => { const o = copyLook(from); if (to) towards(o, to, k); for (const [n, v] of Object.entries(more)) (o as unknown as Record<string, unknown>)[n] = typeof v === 'string' ? srgb(v) : v; return o; };
/** 0 golden evening, violet clouds; 1 the city: warm stone and amber, cool shadows, a rosy sky; 2 deep dusk: crimson and gold low, blue-violet high, first stars; 3 the gate stands open. */
export const STRETCH: readonly Look[] = [
  mix(LOOKS[0], null, 0, { top: '#4650AE', mid: '#C084BE', low: '#FFB26C', sea: '#C793AE', cloud: '#FFD2A6', shade: '#8268B0', cloudB: '#E2B4D8', shadeB: '#6A66B4', midB: '#7F78CC', lowB: '#D79CC6', haze: 0.0056, slab: '#3C4058', line: '#C08440', embers: 0.1, high: 0.085, wet: 1.0 }),
  mix(LOOKS[0], LOOKS[1], 0.5, { top: '#4A449E', mid: '#BC6FA6', low: '#FFA458', sea: '#B0799A', cloud: '#FFBE92', shade: '#76559E', cloudB: '#D8A0CC', shadeB: '#5E58A6', glow: '#FF9C42', front: '#F2CBA8', up: '#7F86D0', down: '#8A5A58', haze: 0.0070, slab: '#3C3E54', line: '#C08440', embers: 0.22, high: 0.08, lamp: 1.1 }),
  mix(LOOKS[1], null, 0, { top: '#141E66', mid: '#6C3482', low: '#FF7038', sea: '#6A4280', cloud: '#B4789E', shade: '#403672', cloudB: '#8272B0', shadeB: '#363576', lowB: '#8E5A9C', midB: '#3E378E', glow: '#FF7E34', up: '#6A74CC', haze: 0.0056, slab: '#343A56', line: '#B87C40', stars: 1, embers: 1, high: 0.05 }),
  mix(LOOKS[0], LOOKS[1], 0.25, { haze: 0.0060, slab: '#3F4058', embers: 0.5 }),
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
    /** where the bridge is broken (town-gap.ts): edge and far side of the hole in part 0, of the last one */ uGaps: v(new Vector4(9e5, 9e5, 9e5, 9e5)),
    /** 1 = towers stand beside the road (the floor mirrors them) */ uCity: v(0), /** 1 = the great bridge: the panels turn light blue where the light has come by */ uStorm: v(0), /** exposure of the stage, for the floor */ uDim: v(1),
  };
  Object.assign(s.u, own); return { now: s.now, u: s.u as typeof s.u & typeof own };
}
/** Light of the player's side, linear: what a lit lamp and the channels send out. */
export const ICE = 'vec3(.27, .90, 1.)';
/** Needs uGlow: r, g = light of the lamps, b, a = woken. */
export const GLOW = `uniform sampler2D uGlow, uLamps, uGrain; uniform vec2 uWaves[4]; vec4 glowAt(float z) { vec4 g = texture2D(uGlow, vec2(z / ${LONG}., .5)); return vec4(g.rg * 2., g.ba); }
  float waveAt(float z) { float w = 0.; for (int i = 0; i < 4; i++) { float d = (z - uWaves[i].x) * .42; w += uWaves[i].y * exp(-d * d); } return w; }`;
