/**
 * The stolen sun, and the small lights on the dragon's own body. Each is one quad turned to the eye, one draw call.
 *   sun     a ball as the eye sees it: plasma that turns and flows, a glowing limb, then flames of the corona, then a long soft glare. It stands at its true size (`rad`), only the glare keeps a least width on the screen, so that far below he still sees where it falls.
 *           The quad lies in the plane of its middle and is tested for depth: what goes round the front of the ball (chains) is before it, what goes behind is covered.
 *   halos   joints of the wings, chest, throat, eyes
 */
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, Vector4, type IUniform } from 'three';
import { clamp, light, u } from '../../comun/fx/glsl.ts';
import { noise } from '../../solar/view/fx/fire.ts';

const SUN_V = 'uniform vec3 at; uniform float size; varying vec2 p; varying float px; void main() { vec4 m = viewMatrix * vec4(at, 1.); p = position.xy * size; m.xy += p; px = -m.z * .0016; gl_Position = projectionMatrix * m; }';
const SUN_F = `precision highp sampler3D; uniform sampler3D lumps; uniform float rad, size, time, power, dot1; varying vec2 p; varying float px;
  void main() {
    float r = length(p) / rad, soft = px / rad, a = atan(p.y, p.x); vec4 o = vec4(0.); float far = length(p) / size; if (far > 1.) discard;
    // corona: long flames that lean with the turning ball
    vec2 d = p / max(length(p), 1e-3); float n = texture(lumps, vec3(d * .42 + .5, time * .045 - r * .13)).r, m = texture(lumps, vec3(d * .95 + r * .12, time * .08 - r * .22)).g, out1 = max(0., r - 1.);
    float tongue = exp(-out1 * mix(7., 1.9, smoothstep(.38, .68, n * .7 + m * .3))), wide = exp(-out1 * 1.15);
    // glare: a cross of long soft rays, and between them many short ones
    vec2 g = p / size * mix(1., .8, dot1); float edge = smoothstep(1., .35, far), ray = exp(-abs(g.y) * 46.) * exp(-abs(g.x) * 3.4) + .55 * exp(-abs(g.x) * 52.) * exp(-abs(g.y) * 5.) + .30 * exp(-abs(g.x + g.y) * 40.) * exp(-far * 6.) + .30 * exp(-abs(g.x - g.y) * 40.) * exp(-far * 6.);
    add(o, DEEP, power * edge * (.75 * tongue + .42 * wide)); add(o, GOLD, power * edge * (.60 * tongue * tongue + .95 * ray)); add(o, CREAM, power * edge * (.55 * ray * ray + dot1 * (1.1 * ray + .9 * exp(-far * 9.) + .35 * exp(-far * 4.))));
    // a darker seam lets the ball stand out from an evening sky of the same colour
    over(o, vec3(.90, .30, .03), .55 * (1. - dot1 * .5) * smoothstep(1.12, 1.02, r));
    if (r < 1.) {
      float z = sqrt(max(0., 1. - r * r)); vec3 q = vec3(p / rad, z); float c = cos(time * .35), s = sin(time * .35); q.xz = mat2(c, -s, s, c) * q.xz;
      vec3 w = texture(lumps, q * .21 + vec3(0., time * .022, 0.)).rgr - .5; float big = texture(lumps, q * .34 + w * .55 + vec3(time * .03, 0., 0.)).r, fine = texture(lumps, q * .72 - w * .8 + vec3(0., -time * .05, .3)).g, vein = 1. - abs(big * 2. - 1.) * 2.6;
      float h = clamp(.24 + 1.15 * (big - .40) + .34 * max(0., vein) + .65 * (fine - .5) + .20 * z + .42 * dot1, 0., 1.);
      vec3 k = mix(vec3(.96, .38, .02), vec3(1., .62, .05), smoothstep(.10, .34, h)); k = mix(k, vec3(1., .81, .20), smoothstep(.36, .56, h)); k = mix(k, vec3(1., .97, .74), smoothstep(.66, .90, h)); k = mix(k, vec3(1., .50, .04), .85 * (1. - .7 * dot1) * smoothstep(.52, .08, z)); k += vec3(1., .75, .35) * .30 * smoothstep(.20, 0., z);
      over(o, k, smoothstep(1., 1. - 2.5 * soft - .01, r));
    }
    gl_FragColor = o;
  }`;
export class Orb {
  private readonly s = { lumps: noise() as IUniform, at: u(new Vector3()), rad: u(2.4), size: u(12), time: u(0), power: u(1), dot1: u(0) }; readonly mesh = new Mesh(new PlaneGeometry(2, 2), light(this.s, SUN_V, SUN_F));
  constructor() { this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; }
  /** away: to the eye; bright: 0 a ball of plasma one can look at .. 1 light that dazzles (far below, where it is only a point, and when it is free again). */
  set(at: Vector3, rad: number, away: number, power: number, bright: number, t: number, falls = 0) { const s = this.s; bright = Math.max(bright, clamp((away - 45) / 50) * (1 - 0.55 * falls)); s.dot1.value = bright; s.at.value.copy(at); s.rad.value = rad; s.size.value = Math.max(rad * (4.6 + 3.4 * bright), away * (0.16 + 0.10 * falls)); s.power.value = power; s.time.value = t % 900; }
}

export const LAMPS = 6;
const HALO_V = `attribute float nr; uniform vec4 at[${LAMPS}], how[${LAMPS}]; varying vec2 p; varying vec3 c; varying float rays; void main() { int i = int(nr + .5); p = position.xy; c = how[i].rgb; rays = i == 2 ? 1. : i > 3 ? 2. : 0.; if (at[i].w < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 m = viewMatrix * vec4(at[i].xyz, 1.); m.xy += p * at[i].w; m.xyz *= 1. - how[i].w / max(1., -m.z); gl_Position = projectionMatrix * m; }`;
const HALO_F = `uniform float time; varying vec2 p; varying vec3 c; varying float rays; void main() { float r = length(p); if (r > 1.) discard; vec4 o = vec4(0.); float edge = smoothstep(1., .4, r);
  if (rays > 1.5) { add(o, c, edge * (1.1 * exp(-r * 8.) + .8 * exp(-abs(p.y) * 26.) * exp(-abs(p.x) * 4.))); gl_FragColor = o; return; }
  float a = atan(p.y, p.x), n = pow(.5 + .5 * sin(a * 4. + 1.57), 14.) + .5 * pow(.5 + .5 * sin(a * 7. - time * .9), 8.); add(o, c, edge * (.55 * exp(-r * 5.) + .22 * exp(-r * 2.2) + rays * .5 * n * exp(-r * 3.4))); gl_FragColor = o; }`;
/** nr: 0, 1 joints of the wings, 2 chest (with rays), 3 throat, 4, 5 eyes. */
export class Lamps {
  private readonly s = { time: u(0), at: u(Array.from({ length: LAMPS }, () => new Vector4())), how: u(Array.from({ length: LAMPS }, () => new Vector4())) }; readonly mesh: Mesh;
  constructor() { const q = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('nr', new InstancedBufferAttribute(new Float32Array(LAMPS).map((_, i) => i), 1)); g.instanceCount = LAMPS; this.mesh = new Mesh(g, light(this.s, HALO_V, HALO_F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; }
  tick(t: number) { this.s.time.value = t % 900; }
  /** near: so far towards the eye, so that his plates do not cut it. */
  set(nr: number, at: Vector3, size: number, r: number, g: number, b: number, near: number) { this.s.at.value[nr].set(at.x, at.y, at.z, size); this.s.how.value[nr].set(r, g, b, near); }
}
