/**
 * Where the canal lies. The rules know only metres of canal; here it gets its bends, slopes and steps, once for the graphics card (`GLSL`, `bent()`) and once for the figures (`y`, `x`).
 * Everything near the hero stays where the rules have it; the further away, the more it follows the bend. `level` = the steps the water falls down, seen from the hero, with the eye following softly.
 */
import { Vector2, Vector4, type Material, type MeshStandardMaterial } from 'three';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { EDGE } from '../tuning.ts';
import { WIDE, type SlideView } from '../types.ts';

const STEPS = 4, FAR = -400;
const U = { bend: { value: new Vector2() }, steps: { value: Array.from({ length: STEPS }, () => new Vector2(FAR, 0)) }, base: { value: 0 }, uRun: { value: 0 }, uEnd: { value: -1e4 }, uT: { value: 0 }, uSwap: { value: 0 }, mist: { value: new Vector4(0.62, 0.8, 0.92, 1) } };
export const GLSL = `
  uniform vec2 bend, steps[${STEPS}]; uniform float base, uRun, uEnd, uT, uSwap; uniform vec4 mist;
  // the canal gives way to the basin grain by grain: true where the basin already is
  float grain(vec2 p) { vec2 i = floor(mod(p, 4.)), h = floor(i / 2.), l = mod(i, 2.); return (4. * mod(2. * l.x + 3. * l.y, 4.) + mod(2. * h.x + 3. * h.y, 4.) + .5) / 16.; }
  bool gone(vec2 p) { return uSwap > grain(p); }
  float level(float z) { float y = 0.; for (int i = 0; i < ${STEPS}; i++) y -= steps[i].y * smoothstep(0., ${EDGE.long.toFixed(2)}, steps[i].x - z); return y - base; }
  float steep(float z) { float k = 0.; for (int i = 0; i < ${STEPS}; i++) { float q = (steps[i].x - z) / ${EDGE.long.toFixed(2)}; k = max(k, step(.01, steps[i].y) * smoothstep(-.12, .1, q) * smoothstep(1.35, .9, q)); } return k; }
  vec3 bent(vec3 p) { float a = -p.z, q = a * abs(a); p.x += bend.x * q; p.y += bend.y * q + level(p.z); return p; }
`;
export class Way {
  readonly u = U; /** which way the canal has turned since the beginning, radians: sky and city turn against it */ heading = 0; /** -1..1 how much he leans into the bend */ lean = 0; private first = true; private y0 = 0; private was = 0;
  reset() { this.first = true; this.was = 0; }
  update(v: SlideView, t: number, dt: number) {
    const r = v.run, flat = v.end < Infinity ? clamp((v.end - r + 6) / 30) : 1, A = 0.0052, k1 = 0.021, k2 = 0.047;      // long bends with a smaller one in them; before the basin all is straight
    const bx = A * (Math.sin(r * k1) + 0.7 * Math.sin(r * k2 + 1)) * flat, by = (-0.0042 - 0.0026 * Math.sin(r * 0.033 + 0.6)) * flat; U.bend.value.set(this.first ? bx : damp(U.bend.value.x, bx, 5, dt), this.first ? by : damp(U.bend.value.y, by, 5, dt));
    this.heading = A * 2 * (-Math.cos(r * k1) / k1 - 0.7 * Math.cos(r * k2 + 1) / k2); this.lean = U.bend.value.x / A * Math.min(1, v.speed / 12);
    // steps: what lies far behind him is forgotten, together with its height
    let n = 0; for (const s of U.steps.value) s.set(FAR, 0); const list = v.edges, from = Math.max(0, list.length - STEPS); for (let i = from; i < list.length; i++) { const z = r - list[i].at; if (z > 30) continue; U.steps.value[n++].set(z, list[i].deep); }
    const passed = this.sum(v), goal = -passed; if (passed < this.was - 0.01) this.y0 += this.was - passed; this.was = passed;
    this.y0 = this.first ? goal : damp(this.y0, goal, 4.2, dt); U.base.value = this.y0; U.uRun.value = r; U.uEnd.value = v.end < Infinity ? r - v.end : -1e4; U.uSwap.value = v.end === Infinity ? 0 : this.first ? 1 : Math.min(1, U.uSwap.value + dt / 0.9); U.uT.value = t % 900; this.first = false;
  }
  private sum(v: SlideView) { let y = 0; for (const e of v.edges) { const z = v.run - e.at; if (z >= 0 && z <= 30) y += e.deep; } return y; }
  /** Height of the water at z for a figure: a step is a hard edge, because the rules make him fly from there. */
  y(z: number, soft = false) { let y = 0; for (const s of U.steps.value) { const q = s.x - z; if (soft) { const k = clamp(q / EDGE.long); y -= s.y * k * k * (3 - 2 * k); } else if (q >= 0) y -= s.y; } return y - U.base.value - U.bend.value.y * z * Math.abs(z); }
  x(z: number) { return U.bend.value.x * -z * Math.abs(z); }
}
/** Lets a common material follow the canal. */
export function bend<M extends Material>(base: M, key: string, more?: (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, unknown> }) => void): M {
  const m = base.clone() as M, old = (base as unknown as MeshStandardMaterial).onBeforeCompile; m.onBeforeCompile = (s, r) => { old.call(base, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = GLSL + 'varying vec3 vAt; varying vec2 vRoot;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = vec4(transformed, 1.);\nvRoot = vec2(0.);\n#ifdef USE_INSTANCING\nmvPosition = instanceMatrix * mvPosition; vRoot = instanceMatrix[3].xz;\n#endif\nmvPosition = modelMatrix * mvPosition; mvPosition.xyz = bent(mvPosition.xyz); vAt = mvPosition.xyz; mvPosition = viewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;'); s.fragmentShader = `${GLSL}varying vec3 vAt; varying vec2 vRoot;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', key.endsWith('pool') ? 'if (!gone(gl_FragCoord.xy)) discard;\n#include <clipping_planes_fragment>' : `if (vRoot.y < uEnd + (abs(vRoot.x) > 16. ? -4. : abs(vRoot.x) > ${(WIDE + 0.5).toFixed(1)} || abs(vRoot.x) < 1. ? 3. : 2.4) && gone(gl_FragCoord.xy)) discard;\n#include <clipping_planes_fragment>`); more?.(s); };
  m.customProgramCacheKey = () => `tobogan-${key}`; return m;
}
