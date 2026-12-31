/** Colours and strengths of the light on the platform, one Look for each phase and one for the morning, and the uniforms that everything there shares. The sky has two sides: the sun stands at azimuth 0, opposite it is cool and violet.
 * Colours are written as the screen shows them; the shaders work in linear light. After src/duel/view/places/look.ts, which knew only one direction. */
import { Color, Vector3, Vector4, type IUniform } from 'three';
import { srgb } from '../../comun/load.ts';

export interface Look {
  /** Above; then for the side of the sun and for the side opposite: middle of the sky, horizon, sea of clouds, clouds in the light and in shadow. */ top: Color; mid: Color; low: Color; sea: Color; cloud: Color; shade: Color; midB: Color; lowB: Color; seaB: Color; cloudB: Color; shadeB: Color;
  /** Round the sun. */ glow: Color;
  /** Light on stone: soft light from the front, from the sun, from above, from below. */ front: Color; sun: Color; up: Color; down: Color;
  /** Floor: slabs, metal lines, light in the channel. */ slab: Color; line: Color; vein: Color; veinK: number;
  /** Lights for hero and dragon: sun, fill from the camera, edge from behind, sky, reflections. */ sunK: number; fillK: number; rimK: number; skyK: number; envK: number;
  /** 1 / units */ haze: number; disc: number; lamp: number; stars: number; /** how strongly the floor mirrors */ wet: number; /** sun on stone and floor */ gleam: number; /** embers in the air */ embers: number; /** height of the sun, as y of its direction */ high: number;
}
type Plain = Record<keyof Look, string | number>;
const look = (o: Plain) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? srgb(v) : v])) as unknown as Look;

export const LOOKS: readonly Look[] = [
  // warm gold
  look({ top: '#5560B8', mid: '#C592C0', low: '#FFC083', sea: '#E2A79C', cloud: '#FFE0B8', shade: '#B07FAE', midB: '#7F84D2', lowB: '#DDA6CC', seaB: '#8F8CCB', cloudB: '#E6C2E4', shadeB: '#6F72B8', glow: '#FFAE50',
    front: '#F2CDB4', sun: '#FFB45C', up: '#9AA4E4', down: '#8A6480', slab: '#4A5684', line: '#B07C44', vein: '#6FE4F4', veinK: 0.75, sunK: 3.3, fillK: 1.9, rimK: 2.2, skyK: 0.9, envK: 0.6, haze: 0.0062, disc: 1, lamp: 0.95, stars: 0.25, wet: 0.9, gleam: 1.05, embers: 0.12, high: 0.10 }),
  // the sun touches the clouds: rose and copper, embers in the air
  look({ top: '#3C4096', mid: '#AE74A8', low: '#FFAC78', sea: '#C07A8E', cloud: '#FFB48C', shade: '#8A5490', midB: '#5C5CB0', lowB: '#B47CB8', seaB: '#6A66AE', cloudB: '#C49ACE', shadeB: '#53539C', glow: '#FF9248',
    front: '#E8B4A4', sun: '#FF9446', up: '#7C82CC', down: '#7A4C66', slab: '#414A78', line: '#B87840', vein: '#6FE4F4', veinK: 1.0, sunK: 3.2, fillK: 1.75, rimK: 2.5, skyK: 0.75, envK: 0.5, haze: 0.0064, disc: 1, lamp: 1.1, stars: 0.5, wet: 0.95, gleam: 1.0, embers: 0.5, high: 0.055 }),
  // dusk: only a band of light is left; channels glow, fire does the rest
  look({ top: '#1B2160', mid: '#54488E', low: '#D28A9A', sea: '#6A5490', cloud: '#B87C98', shade: '#443C7C', midB: '#30398A', lowB: '#6662AE', seaB: '#3F447F', cloudB: '#7C7CC0', shadeB: '#30356F', glow: '#F2A27C',
    front: '#B4A4C8', sun: '#F08A5C', up: '#5C68BC', down: '#4A3A5C', slab: '#38406C', line: '#C08444', vein: '#7CF0FF', veinK: 1.7, sunK: 2.1, fillK: 2.1, rimK: 2.8, skyK: 0.7, envK: 0.42, haze: 0.0062, disc: 0, lamp: 1.35, stars: 1, wet: 1.1, gleam: 0.55, embers: 0.8, high: 0.02 }),
];
/** The sun comes back. */
export const DAWN = look({ top: '#2A74D8', mid: '#7FC0F4', low: '#FFE8B4', sea: '#FFDDBE', cloud: '#FFF6E0', shade: '#C4B4E0', midB: '#6FB0F2', lowB: '#CFE0FA', seaB: '#C2CCF2', cloudB: '#FBF0F4', shadeB: '#9CB0E8', glow: '#FFDC88',
  front: '#FFEFD8', sun: '#FFD890', up: '#B4D2FA', down: '#B89484', slab: '#6A78A4', line: '#E0AC5C', vein: '#8FF4FF', veinK: 0.9, sunK: 3.6, fillK: 2.0, rimK: 1.6, skyK: 1.15, envK: 0.8, haze: 0.005, disc: 1.6, lamp: 0.8, stars: 0, wet: 0.95, gleam: 1.7, embers: 0.6, high: 0.27 });

const names = Object.keys(DAWN) as (keyof Look)[];
export const copyLook = (a: Look) => Object.fromEntries(names.map((n) => [n, typeof a[n] === 'number' ? a[n] : (a[n] as Color).clone()])) as unknown as Look;
/** o goes towards a by the share k. */
export function towards(o: Look, a: Look, k: number) { for (const n of names) { const x = a[n]; if (typeof x === 'number') (o as unknown as Record<string, number>)[n] += (x - (o[n] as number)) * k; else (o[n] as Color).lerp(x, k); } }

export const GLOWS = 5;
export type Uniforms = ReturnType<typeof uniforms>;
export function uniforms() {
  const now = copyLook(LOOKS[0]), v = <T,>(value: T): IUniform<T> => ({ value });
  return { now, u: {
    uT: v(0), uTop: v(now.top), uMid: v(now.mid), uLow: v(now.low), uSea: v(now.sea), uCloud: v(now.cloud), uShade: v(now.shade), uMidB: v(now.midB), uLowB: v(now.lowB), uSeaB: v(now.seaB), uCloudB: v(now.cloudB), uShadeB: v(now.shadeB), uGlowC: v(now.glow),
    uFront: v(now.front), uSunC: v(now.sun), uUp: v(now.up), uDown: v(now.down), uSlab: v(now.slab), uLine: v(now.line), uVein: v(now.vein), uVeinK: v(1), uHaze: v(0.006), uDisc: v(1), uLamp: v(1), uStars: v(0), uWet: v(1), uSunK: v(1), uEmbers: v(0),
    /** Towards the soft light of the front (turns with the camera); towards the sun as the light sees it; as the eye sees it. */ uFrontDir: v(new Vector3(0.4, 0.6, 0.6).normalize()), uSunDir: v(new Vector3(0.22, 0.6, 0.77).normalize()), uSunAt: v(new Vector3(0, 0.1, 1).normalize()),
    /** Burning things: x, y, z, reach; colour times strength. */ uFire: v(Array.from({ length: GLOWS }, () => new Vector4(0, -99, 0, 1))), uFireC: v(Array.from({ length: GLOWS }, () => new Color(0, 0, 0))),
    /** The morning runs outwards from the middle: how far, how bright. */ uEdge: v(0), uFlash: v(0), uDay: v(0),
    /** A blow on the floor sends light along the channels: its radius; strength. */ uPulse: v(99), uPulseK: v(0),
    /** Under the hero (x, height, z) and under the dragon: soft dark spots. */ uFeet: v(new Vector3()), uBody: v(new Vector3()),
  } as Record<string, IUniform> };
}

/** Colour of the sky towards d; what lies between the eye and a far thing. */
export const SKY = `
  uniform vec3 uTop, uMid, uLow, uSea, uMidB, uLowB, uSeaB, uGlowC, uSunAt; uniform float uHaze, uEdge, uFlash, uDay;
  float sunny(vec3 d) { return smoothstep(-.75, .95, dot(normalize(d.xz + 1e-5), normalize(uSunAt.xz))); }
  vec3 skyCol(vec3 d) {
    float e = d.y, w = sunny(d); vec3 c = mix(mix(uLowB, uLow, w), mix(uMidB, uMid, w), smoothstep(0., .24, e)); c = mix(c, uTop, smoothstep(.16, .70, e)); c = mix(c, mix(uSeaB, uSea, w), smoothstep(.03, -.16, e));
    float s = max(0., dot(d, uSunAt)), q = 1. - .5 * smoothstep(0., -.3, e); c = mix(c, uGlowC, q * (.40 * (1. - .7 * uDay) * pow(s, 9.) + .38 * pow(s, 60.))); return c + uGlowC * q * .20 * pow(s, 90.);
  }
  vec3 airCol(vec3 d) { return skyCol(normalize(vec3(d.x, clamp(d.y, -.05, .05) + .02, d.z))); }
  vec3 inAir(vec3 c, vec3 at) { vec3 v = at - cameraPosition; float d = length(v), k = 1. - exp(-max(0., d - 30.) * uHaze); k = max(k, .94 * smoothstep(-3., -14., at.y));
    float w = length(at) - uEdge; c += (c * 1.4 + uGlowC * .16) * uFlash * exp(-w * w * .012); return mix(c, airCol(v / d), k); }`;
export const FIRES = `uniform vec4 uFire[${GLOWS}]; uniform vec3 uFireC[${GLOWS}];
  vec3 fires(vec3 p, vec3 n) { vec3 o = vec3(0.); for (int i = 0; i < ${GLOWS}; i++) { vec3 q = uFire[i].xyz - p; float d = length(q) / uFire[i].w; o += uFireC[i] * (.35 + .65 * max(0., dot(n, normalize(q)))) / (1. + 3. * d * d) * smoothstep(3.2, 1., d); } return o; }`;
