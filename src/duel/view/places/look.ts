/** What the light of each place looks like, and the uniforms shared by everything in it. Colours are written as the screen shows them; the shaders work in linear light. */
import { Color, Vector3, Vector4, type IUniform } from 'three';
import { srgb } from '../../../comun/load.ts';

export interface Look {
  /** Sky from above to the horizon, the far sea of clouds below it, the glow round the sun. */ top: Color; mid: Color; low: Color; sea: Color; glow: Color;
  /** Clouds, lit and in shadow. */ cloud: Color; shade: Color;
  /** Light on stone: from the front, from the sun, from above, from below. */ front: Color; sun: Color; up: Color; down: Color;
  /** Floor: stone, metal lines, light in the channel. */ slab: Color; line: Color; vein: Color;
  /** Light for hero and dragon: strength of front light, sun, sky, reflections. */ frontK: number; sunK: number; skyK: number; envK: number;
  /** How far one sees: 1 / units. */ haze: number; /** the disc in the sky, 0 = none */ disc: number; /** lamps and windows */ lamp: number; /** how much of the painted clouds is seen */ paint: number; /** how strongly the floor mirrors */ wet: number; /** the sun on stone and floor */ gleam: number;
}
type Plain = Record<keyof Look, string | number>;
const look = (o: Plain) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? srgb(v) : v])) as unknown as Look;

export const LOOKS: readonly Look[] = [
  // the furnaces: late evening, embers against blue stone
  look({ top: '#3F3F8C', mid: '#9A68AA', low: '#FFA562', sea: '#9A72A6', glow: '#FF9434', cloud: '#FFC09A', shade: '#8268A4', front: '#F0B98A', sun: '#FFA04A', up: '#7F84CC', down: '#6E4450', slab: '#4C5A88', line: '#C98A48', vein: '#74E4F2',
    frontK: 2.3, sunK: 3.4, skyK: 0.75, envK: 0.55, haze: 0.0085, disc: 1, lamp: 1.1, paint: 0.8, wet: 1, gleam: 1.1 }),
  // the bridge: the widest sky, light and airy
  look({ top: '#5C6CBE', mid: '#B79AD2', low: '#FFD09A', sea: '#CDA8C6', glow: '#FFB45E', cloud: '#FFE0C4', shade: '#A48CC4', front: '#FFD9AE', sun: '#FFB866', up: '#A9B4EA', down: '#9C7690', slab: '#60729C', line: '#D09A58', vein: '#7DEBF8',
    frontK: 2.5, sunK: 3.4, skyK: 0.95, envK: 0.6, haze: 0.0075, disc: 1, lamp: 0.9, paint: 0.9, wet: 0.95, gleam: 1.2 }),
  // the crown: the sun has been taken from the sky, only a band of light is left; its gold comes from the cradle
  look({ top: '#1F2560', mid: '#554A94', low: '#DB7F86', sea: '#5C4E8C', glow: '#E8855A', cloud: '#C488A4', shade: '#4C4480', front: '#D9B0A8', sun: '#FFB24E', up: '#6A72C0', down: '#6A4458', slab: '#434A78', line: '#E0A048', vein: '#6FDDF0',
    frontK: 2.2, sunK: 3.6, skyK: 0.7, envK: 0.55, haze: 0.0075, disc: 0, lamp: 1.15, paint: 0.8, wet: 1.05, gleam: 1.15 }),
];
/** The great sun is home. */
export const DAWN = look({ top: '#0F62D0', mid: '#5CB8F6', low: '#FFE9B8', sea: '#FBD9BE', glow: '#FFE08E', cloud: '#FFF4DC', shade: '#A8B8F0', front: '#FFEFD2', sun: '#FFD88C', up: '#B4D2FA', down: '#B89484', slab: '#7A86A8', line: '#EDB55C', vein: '#8FF4FF',
  frontK: 2.7, sunK: 3.6, skyK: 1.15, envK: 0.8, haze: 0.0055, disc: 1.5, lamp: 0.8, paint: 1, wet: 0.95, gleam: 2.1 });

export const mixLook = (o: Look, a: Look, b: Look, k: number) => { for (const n in o) { const q = n as 'top' & keyof Look, x = a[q]; if ((x as Color).isColor) (o[q] as Color).lerpColors(x, b[q], k); else (o as unknown as Record<string, number>)[n] = (x as unknown as number) * (1 - k) + (b[q] as unknown as number) * k; } return o; };
export const copyLook = (a: Look) => mixLook(Object.fromEntries(Object.entries(a).map(([k, v]) => [k, (v as Color).isColor ? (v as Color).clone() : v])) as unknown as Look, a, a, 0);

export const GLOWS = 4, OWN = 2;
export type Uniforms = ReturnType<typeof uniforms>;
export function uniforms() {
  const now = copyLook(LOOKS[0]), v = <T,>(value: T): IUniform<T> => ({ value });
  return {
    now, u: {
      uT: v(0), uTop: v(now.top), uMid: v(now.mid), uLow: v(now.low), uSea: v(now.sea), uGlowC: v(now.glow), uCloud: v(now.cloud), uShade: v(now.shade), uFront: v(now.front), uSunC: v(now.sun), uUp: v(now.up), uDown: v(now.down), uSlab: v(now.slab), uLine: v(now.line), uVein: v(now.vein),
      uHaze: v(0.008), uDisc: v(1), uLamp: v(1), uPaint: v(1), uWet: v(1),
      /** Towards the light of the front; towards the sun as the light sees it; towards the sun as the eye sees it. */ uFrontDir: v(new Vector3(0.6, 0.6, 0.5)), uSunDir: v(new Vector3(0.6, 0.5, -0.6)), uSunAt: v(new Vector3(0.3, 0.1, -1)),
      /** Burning things: x, y, z, radius; colour times strength. The last ones belong to the place itself. */ uFire: v(Array.from({ length: GLOWS + OWN }, () => new Vector4(0, -99, 0, 1))), uFireC: v(Array.from({ length: GLOWS + OWN }, () => new Color(0, 0, 0))),
      /** The morning runs outwards from the crown: how far it has come, how bright its edge is. */ uFrom: v(new Vector3()), uEdge: v(0), uFlash: v(0),
      /** How far the sky has turned (radians). */ uTurn: v(0), /** morning 0..1; strength of the sun on stone and floor */ uDay: v(0), uSunK: v(1),
    } as Record<string, IUniform>,
  };
}

/** Colour of the sky towards d; `air`: what lies between the eye and a far thing. */
export const SKY = `
  uniform vec3 uTop, uMid, uLow, uSea, uGlowC, uSunAt; uniform float uHaze, uEdge, uFlash, uDay; uniform vec3 uFrom;
  vec3 skyCol(vec3 d) {
    float e = d.y; vec3 c = mix(uLow, uMid, smoothstep(0., .20, e)); c = mix(c, uTop, smoothstep(.12, .62, e)); c = mix(c, uSea, smoothstep(.01, -.10, e));
    float s = max(0., dot(d, uSunAt)); float w = 1. - .6 * smoothstep(0., -.3, e); c = mix(c, uGlowC, w * (.42 * (1. - uDay) * pow(s, 7.) + .4 * pow(s, 40. + 30. * uDay))); return c + uGlowC * w * .22 * pow(s, 60.);
  }
  vec3 airCol(vec3 d) { return skyCol(normalize(vec3(d.x, clamp(d.y, -.05, .05) + .02, d.z))); }
  /** Far things and what is deep below the floor go into the air. */
  vec3 inAir(vec3 c, vec3 at) { vec3 v = at - cameraPosition; float d = length(v), k = 1. - exp(-max(0., d - 9.) * uHaze); k = max(k, .92 * smoothstep(-3., -13., at.y)); 
    float w = distance(at, uFrom) - uEdge; c += (c * 1.4 + uGlowC * .16) * uFlash * exp(-w * w * .012); return mix(c, airCol(v / d), k); }`;
export const FIRES = `uniform vec4 uFire[${GLOWS + OWN}]; uniform vec3 uFireC[${GLOWS + OWN}];
  vec3 fires(vec3 p, vec3 n) { vec3 o = vec3(0.); for (int i = 0; i < ${GLOWS + OWN}; i++) { vec3 q = uFire[i].xyz - p; float d = length(q) / uFire[i].w; o += uFireC[i] * (.35 + .65 * max(0., dot(n, normalize(q)))) / (1. + 3. * d * d) * smoothstep(3.2, 1., d); } return o; }`;
