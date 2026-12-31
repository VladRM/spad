/** What the effects of the fight share: a pool of flat pictures drawn at once, the colours of the shadow, sizes seen from the eye. Raw screen colours, as in src/comun/fx/glsl.ts. */
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry, type BufferGeometry } from 'three';
import { EYE_Z, FAR } from '../art/plate.ts';

/** How large a thing at depth z must be to look 1 wide on the plate. */
export const scaled = (z: number) => (EYE_Z - z) / FAR;
export const TINT = { ember: new Color(1, 0.46, 0.1), hot: new Color(1, 0.78, 0.4), violet: new Color(0.5, 0.2, 0.92), smoke: new Color(0.2, 0.09, 0.38), night: new Color(0.07, 0.025, 0.15) } as const;
/** `ns`: soft noise without seams, also when the clock is far along (n2 of glsl.ts tears there on some cards). `lifted`: nearer to the eye by l without looking any different, so that what lies right behind does not cut into it. */
export const SHADOW = `
  const vec3 EMBER = vec3(1., .42, .07), HOT = vec3(1., .80, .42), VIOLET = vec3(.50, .19, .95), PLUM = vec3(.25, .08, .52), INK = vec3(.045, .012, .11);
  vec4 lifted(vec4 m, float l) { m.xyz *= 1. - l / max(l + 1., -m.z); return m; }
  float h2_(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ns(vec2 p) { vec2 i = floor(p), f = p - i, j = mod(i + 1., 256.); i = mod(i, 256.); f = f * f * (3. - 2. * f); return mix(mix(h2_(i), h2_(vec2(j.x, i.y)), f.x), mix(h2_(vec2(i.x, j.y)), h2_(j), f.x), f.y); }
  float ridge(vec2 p) { return 1. - abs(2. * ns(p) - 1.); }`;
/** Many of one shape, with numbers of their own for each. */
export function many(shape: BufferGeometry, n: number, sizes: Record<string, number>) {
  const g = new InstancedBufferGeometry(); g.index = shape.index; for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]); g.instanceCount = 0; const of: Record<string, InstancedBufferAttribute> = {};
  for (const k in sizes) { const a = new InstancedBufferAttribute(new Float32Array(n * sizes[k]), sizes[k]); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); of[k] = a; }
  return { g, of, send(count: number) { g.instanceCount = count; if (count) for (const k in of) of[k].needsUpdate = true; } };
}
export const quad = () => new PlaneGeometry(2, 2);
