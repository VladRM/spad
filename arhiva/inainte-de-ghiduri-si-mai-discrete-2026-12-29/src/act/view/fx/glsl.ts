/** Shared by all effects: small maths, colours written as the screen shows them, and one way of drawing light.
 *  Light is premultiplied: a dark soft edge under it keeps gold and blue readable on a bright sky and on a wet floor. */
import { AdditiveBlending, Color, CustomBlending, DoubleSide, LessEqualDepth, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type IUniform } from 'three';

export const RAD = Math.PI / 180, TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
export const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
/** Angle brought into -PI..PI. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
export const rnd = (a = 1, b?: number) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);

const c = (hex: string) => { const x = new Color(); x.setStyle(hex); x.convertLinearToSRGB(); return x; };
/** Raw screen values (not linear): only for the shaders of this folder. */
export const HUE = { gold: c('#FFC02C'), deep: c('#FF7A12'), cream: c('#FFF2BD'), ice: c('#8FF4FF'), blue: c('#2FA8FF'), white: c('#FFFFFF'), dust: c('#A9A6BE'), smoke: c('#4A4658'), glass: c('#FFE08A'), grey: c('#C9CCDA') } as const;

export const GLSL = `
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float vn(float x) { float i = floor(x); return mix(hash(i), hash(i + 1.), fract(x)); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57.;
    return mix(mix(hash(a), hash(a + 1.), f.x), mix(hash(a + 57.), hash(a + 58.), f.x), f.y); }
  void over(inout vec4 d, vec3 c, float a) { a = clamp(a, 0., 1.); d = vec4(c * a + d.rgb * (1. - a), a + d.a * (1. - a)); }
  void add(inout vec4 d, vec3 c, float a) { d.rgb += c * max(a, 0.); d.a = max(d.a, a * .35); }
  float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
  const float TAU = 6.2831853;
  const vec3 GOLD = vec3(1., .753, .173), DEEP = vec3(1., .44, .06), CREAM = vec3(1., .96, .78), SHADE = vec3(.20, .07, .03), NIGHT = vec3(.03, .08, .22), ICE = vec3(.561, .957, 1.), BLUE = vec3(.12, .62, 1.);
`;
export type U = Record<string, IUniform>;
export const u = <T,>(value: T): IUniform<T> => ({ value });
/** depth: false = always seen. pull > 0 lifts decals off the floor. */
export const light = (uniforms: U, vertexShader: string, fragment: string, o: { depth?: boolean; pull?: number; only?: 'add' } = {}) => {
  const m = new ShaderMaterial({ uniforms, vertexShader: GLSL + vertexShader, fragmentShader: GLSL + fragment, transparent: true, depthWrite: false, depthTest: o.depth !== false, depthFunc: LessEqualDepth, side: DoubleSide, toneMapped: false });
  if (o.only === 'add') m.blending = AdditiveBlending; else { m.blending = CustomBlending; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; }
  m.forceSinglePass = true; if (o.pull) { m.polygonOffset = true; m.polygonOffsetFactor = -o.pull; m.polygonOffsetUnits = -o.pull * 4; }
  return m;
};
