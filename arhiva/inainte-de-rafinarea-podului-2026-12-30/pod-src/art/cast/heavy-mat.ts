/**
 * What stone, dull bronze, rubble and iron look like on the road to the dragon: one material for the heavy things (blender/pod_cast.py -> pod/heavy.glb). Matte, no light of its own; the evening is worked out here: soft light from behind the camera,
 * the violet sky from above, the warm floor from below, and ONE discreet lighter edge on top of everything, so that its shape is read early.
 * Of an instance (Many): aFx = how deep in the haze (1 when it appears), heat (fire is near), flash, jolt of the stones; aTint a share of its own colour.
 */
import { Color, ShaderMaterial } from 'three';
import { loadModel } from '../../../comun/load.ts';
import { V, type P3 } from '../../../drum-nou/art/things-ink.ts';
import { Many } from '../../../drum-nou/art/things-solid.ts';
import { piece } from '../things-coat.ts';
import type { Frame, Kit } from './kit.ts';

const KINDS = ['stone', 'bronze', 'rubble', 'iron'], uTime = { value: 0 }, /** what far things come out of */ uAir = { value: new Color('#B98A98') };
let shared: ShaderMaterial | null = null;
const heavyMaterial = () => shared ??= new ShaderMaterial({
  toneMapped: false, uniforms: { uTime, uAir },
  vertexShader: `attribute vec3 aCol, aTint; attribute float aKind; attribute vec4 aCut, aFx; uniform float uTime; varying vec3 vP, vN, vC, vO; varying vec4 vFx; flat varying int vK;
    void main() { vec3 p = position; vK = int(aKind + .5); vFx = aFx; vC = aCol * aTint; vO = position;
      if (vK == 2) { float k = floor(fract(sin(dot(aCol, vec3(91.7, 47.3, 71.9))) * 437.5) * 5.) + 1.; p += aFx.w * vec3(.25 * sin(uTime * 23. + k * 4.), abs(sin(uTime * (15. + k) + k * 2.4)), .2 * sin(uTime * 19. + k * 7.)); }   // the stones in the wagon jump
      vec4 w = instanceMatrix * vec4(p, 1.); vP = w.xyz; mat3 m = mat3(instanceMatrix); vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uAir; varying vec3 vP, vN, vC, vO; varying vec4 vFx; flat varying int vK;
    float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP), c = vC; float d = distance(cameraPosition, vP), near = 1. - smoothstep(6., 17., d), far = smoothstep(9., 24., d), nv = max(0., dot(n, v)), gritty = vK == 0 || vK == 2 ? 1. : 0.;
      float a = n3(vO * 4.7), b = n3(vO * 21.);
      if (gritty > .5) { c *= .80 + .40 * a; c *= 1. - near * .30 * smoothstep(.60, .72, b); c = mix(c, c * vec3(1.10, .98, .84), smoothstep(.5, .75, n3(vO * 1.9 + 7.)) * .7); }
      else { c *= .78 + .44 * a; c = mix(c, vec3(.10, .13, .12), smoothstep(.62, .80, n3(vO * vec3(5., 2.2, 5.) + 3.)) * (vK == 1 ? .38 : 0.)); c *= 1. - near * .16 * smoothstep(.5, .7, b); }   // a breath of verdigris
      float up = n.y * .5 + .5, front = max(0., dot(n, vec3(.36, .52, -.775)));
      vec3 light = mix(vec3(.40, .25, .30), vec3(.72, .70, 1.02), up) * .80 + vec3(1.02, .86, .80) * front * .78, o = c * light;
      if (vK == 1) o += c * vec3(1., .82, .62) * pow(max(0., dot(reflect(-v, n), normalize(vec3(.2, .75, -.4)))), 5.) * .5;
      // the edge on top: the last of the daylight lies on what looks up; a thin line of the low sun behind it
      float crown = smoothstep(.45, .92, n.y); o += crown * (c * .30 + vec3(.085, .070, .085)) + pow(1. - nv, 4.) * vec3(1., .62, .38) * .22 * smoothstep(-.4, .4, n.y);
      o *= mix(.66, 1., smoothstep(.0, .55, vP.y));   // its foot in its own shade
      o += vec3(1., .42, .08) * vFx.y * max(0., n.z * .6 + .4) * .6;
      o = mix(o, uAir, clamp(vFx.x, 0., 1.) + (1. - clamp(vFx.x, 0., 1.)) * .12 * far); gl_FragColor = linearToOutputTexel(vec4(o, 1.)); }`,
});

/** One shape of the file for the kit: one draw call (two with its shadow). */
export async function heavyShape(kit: Kit, node: string, max: number, shadow = false) { const m = new Many(piece(await loadModel('pod/heavy'), node, KINDS), heavyMaterial(), max, shadow); m.mesh.receiveShadow = false; kit.many.push(m); kit.root.add(m.mesh); return m; }
const AT = V();
/** `jolt` of its stones; `haze` 1 = still hidden in the distance; fire that runs near it shines on it. */
export function dress(m: Many, i: number, at: P3, f: Frame, jolt = 0, haze = 0) {
  uTime.value = f.t % 600; let heat = 0; for (const q of f.v.things) if (q.kind === 'blaze' && q.z > at.z) heat = Math.max(heat, 1 - Math.min(1, (q.z - at.z) / 7)); m.sever(i, AT, 0); m.light(i, haze, heat, 0, jolt);
}
