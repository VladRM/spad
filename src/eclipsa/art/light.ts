/**
 * The light of the eclipse, known to every shader: one set of uniforms (Lights.u), written by the stage before every picture.
 *   day      1 the evening before the eclipse and the sunrise at the end .. 0 the night of the black sun          gloom    0..1 the darkness of act 2: everything but eyes and beam sinks to a silhouette
 *   lit      0..1 how much of the dragon has his colours: the windows of tower and city light up with it
 *   beam     the player's light: up to 3 pieces between 4 points of the frame (plate.ts), strength; `uEnd` where it ends and how strongly it burns there
 *   ball     the light between beam and dark fire; `maw` the glow in his throat
 * LIGHTS (GLSL): beamOn(p, n) light of the player at p; emberOn(p, n) warm light; both linear, to be multiplied with the colour of the thing.
 */
import { Color, Vector2, Vector3, Vector4, type IUniform } from 'three';
import { srgb } from '../../comun/load.ts';

export const u = <T,>(value: T): IUniform<T> => ({ value });
export const ICE = srgb('#8FF4FF'), BLUE = srgb('#2FA8FF');
export class Lights {
  readonly u = {
    uT: u(0), uDay: u(0), uDawn: u(0), uGloom: u(0), uLit: u(0), uOrbit: u(0), uHeight: u(0), uFlash: u(0), /** the camera looks up 0..1; broken rings of the eclipse 0..3 (staging.ts) */ uRise: u(0), uStep: u(0), /** city and clouds slide so far on the plate when the camera seems to pan, climb or look up */ uShift: u(new Vector2()),
    uBeamP: u(Array.from({ length: 4 }, () => new Vector3(0, -99, 0))), uBeamK: u([0, 0, 0]), uEnd: u(new Vector4(0, -99, 0, 0)), uBall: u(new Vector4(0, -99, 0, 0)), uBallC: u(new Color(1, 1, 1)), uMaw: u(new Vector4(0, -99, 0, 0)),
    /** colours of the air now: high, middle, horizon, clouds in the light and in the shade; the light from the sun or its corona, from around */ uTop: u(new Color()), uMid: u(new Color()), uLow: u(new Color()), uCloudL: u(new Color()), uCloudD: u(new Color()), uSunC: u(new Color()), uSkyC: u(new Color()), /** where the sun stands (direction in the frame) */ uSun: u(new Vector3(0.1, 0.32, -1).normalize()),
  };
  /** The air between night, evening and morning. */
  mix(day: number, dawn: number, gloom: number) {
    const u = this.u, dark = 1 - 0.74 * gloom, step = u.uStep.value as number; for (const [n, night, evening, morning] of AIR) { const c = u[n].value as Color; c.copy(night).lerp(dawn > 0.5 ? morning : evening, day); c.multiplyScalar(n === 'uSkyC' ? 1 - 0.86 * gloom : n === 'uSunC' ? 1 - 0.8 * gloom : dark); /* every broken ring lets more of the sun through */ if (step > 0.001 && day < 1) c.multiplyScalar(1 + (1 - day) * step * (n === 'uSunC' ? 0.42 : n === 'uSkyC' ? 0.2 : n === 'uCloudL' ? 0.13 : 0.05)); }
    u.uDay.value = day; u.uDawn.value = dawn; u.uGloom.value = gloom;
  }
}
type Air = 'uTop' | 'uMid' | 'uLow' | 'uCloudL' | 'uCloudD' | 'uSunC' | 'uSkyC';
const AIR: readonly (readonly [Air, Color, Color, Color])[] = ([
  ['uTop', '#0F0A38', '#4A449E', '#4A8AE0'], ['uMid', '#2C1766', '#BC6FA6', '#F2C6A6'], ['uLow', '#7A3E9A', '#FFA458', '#FFD07A'], ['uCloudL', '#C27CC4', '#FFC79A', '#FFEFC4'], ['uCloudD', '#38216E', '#7E5AA2', '#D79AA8'], ['uSunC', '#FF9A4A', '#FFB45C', '#FFD890'], ['uSkyC', '#7A62C8', '#B49AD0', '#CFE0FA'],
] as const).map(([n, a, b, c]) => [n, srgb(a), srgb(b), srgb(c)] as const);

export const LIGHTS = `
  uniform float uT, uDay, uDawn, uGloom, uLit, uFlash, uRise, uStep, uBeamK[3]; uniform vec2 uShift; uniform vec3 uBeamP[4], uBallC, uTop, uMid, uLow, uCloudL, uCloudD, uSunC, uSkyC, uSun; uniform vec4 uEnd, uBall, uMaw;
  const vec3 ICE_ = vec3(.275, .905, 1.);
  vec3 beamOn(vec3 p, vec3 n) {
    float s = 0.; for (int i = 0; i < 3; i++) { if (uBeamK[i] <= 0.) continue; vec3 a = uBeamP[i], d = uBeamP[i + 1] - a, q = p - a; float k = clamp(dot(q, d) / max(dot(d, d), 1e-4), 0., 1.); vec3 w = d * k - q; float l = dot(w, w); s += uBeamK[i] * (.35 + .65 * max(0., dot(n, w * inversesqrt(l + 1e-3)))) * .42 / (1. + l * .55); }
    vec3 e = uEnd.xyz - p; float l = dot(e, e); s += uEnd.w * (.4 + .6 * max(0., dot(n, e * inversesqrt(l + 1e-3)))) * 2.6 / (1. + l * .42);
    vec3 c = ICE_ * s; e = uBall.xyz - p; l = dot(e, e); c += uBallC * uBall.w * (.35 + .65 * max(0., dot(n, e * inversesqrt(l + 1e-3)))) * 3.2 / (1. + l * .10); return c; }
  vec3 emberOn(vec3 p, vec3 n) { vec3 e = uMaw.xyz - p; float l = dot(e, e); return vec3(1., .30, .06) * uMaw.w * (.35 + .65 * max(0., dot(n, e * inversesqrt(l + 1e-3)))) * 3. / (1. + l * .35); }`;
export const NOISE = `
  float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
  float fbm(vec2 p) { return vn(p) * .5 + vn(p * 2.1 + 7.) * .27 + vn(p * 4.3 + 3.) * .15 + vn(p * 8.7) * .08; }`;
