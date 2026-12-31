/**
 * What dark stone, dark bronze, light gold and iron look like on the road to the dragon: one material for the heavy things (blender/pod_cast.py -> pod/heavy.glb). No light of their own: metal mirrors the evening (a warm band at the horizon, violet above, the dark road below), stone takes it softly. They must stand out from a golden road between golden rails: bodies dark (only the fallen spire is light: it lies on the dark slabs), a pale lit rim, warm gold only where it makes the outline; no haze but in the first instant.
 * Of an instance (Many): aFx = how deep in the haze (1 when it appears), heat (fire is near), flash (the sword has struck it); aTint a colour of its own, only for the plates of the planets.
 */
import { Color, ShaderMaterial } from 'three';
import { loadModel } from '../../../comun/load.ts';
import { V, type P3 } from '../../../drum-nou/art/things-ink.ts';
import { Many } from '../../../drum-nou/art/things-solid.ts';
import { piece } from '../things-coat.ts';
import type { Frame, Kit } from './kit.ts';

const KINDS = ['stone', 'bronze', 'gold', 'iron', 'ball', 'glow'], uTime = { value: 0 }, /** what far things come out of */ uAir = { value: new Color('#CF9A62') }, AIR = ['#CF9A62', '#C98E70', '#8E4650'].map((c) => new Color(c));
let shared: ShaderMaterial | null = null;
/** `thin`: melts away right before the lens (whole at 4 units, gone at 2.4): only for what passes over the camera. */
const make = (thin: boolean) => new ShaderMaterial({
  toneMapped: false, transparent: thin, uniforms: { uTime, uAir },
  vertexShader: `attribute vec3 aCol, aTint; attribute float aKind; attribute vec4 aCut, aFx; varying vec3 vP, vN, vC, vO; varying vec4 vFx; flat varying int vK;
    void main() { vec3 p = position; vK = int(aKind + .5); vFx = aFx; vC = vK == 4 ? aCol * aTint : aCol; vO = position;
      vec4 w = instanceMatrix * vec4(p, 1.); vP = w.xyz; mat3 m = mat3(instanceMatrix); vN = m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]))); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uAir; varying vec3 vP, vN, vC, vO; varying vec4 vFx; flat varying int vK;
    float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP), c = vC; float d = distance(cameraPosition, vP), near = 1. - smoothstep(6., 17., d), nv = max(0., dot(n, v)), gritty = vK == 0 ? 1. : 0.;
      float a = n3(vO * 3.1), b = n3(vO * 13.), fine = 1. - smoothstep(5., 13., d);
      if (gritty > .5) {   // cut stone: large soft tones, a few cracks with a light lower lip, chips
        c *= .84 + .32 * a; float w = n3(vO * 2.3 + 11.) + .16 * n3(vO * 9.), g = smoothstep(.35, .6, n3(vO * 1.3 + 3.)); c *= 1. - g * .50 * fine * smoothstep(.016, .004, abs(w - .58)); c *= 1. + g * .22 * fine * smoothstep(.012, .0, abs(w - .605)); c *= 1. - fine * .22 * smoothstep(.70, .76, b); }
      else { c *= .88 + .24 * a; c = mix(c, vec3(.16, .055, .03), smoothstep(.62, .84, n3(vO * vec3(5., 2.2, 5.) + 3.)) * (vK == 3 ? .45 : vK == 1 ? .30 : .12)); c *= 1. + fine * .22 * (n3(vO.zxy * vec3(40., 5., 40.)) - .5); }   // brown stains, fine scratches
      float up = n.y * .5 + .5, front = max(0., dot(n, vec3(.36, .52, -.775)));
      vec3 light = mix(vec3(.36, .27, .38), vec3(.70, .76, 1.04), up) * .82 + vec3(.96, .92, .92) * front * .84, o = c * light;
      if (gritty < .5) {   // metal: the evening in it
        vec3 q = reflect(-v, n); float h = q.y + .10 * (a - .5); vec3 e = mix(vec3(.10, .06, .12), vec3(1.75, 1.05, .50), smoothstep(-.30, .06, h)); e = mix(e, vec3(.62, .46, .82), smoothstep(.16, .62, h)); if (vK == 2 || vK == 4) e = mix(e, vec3(dot(e, vec3(.4, .4, .2))) * vec3(1.10, 1., .84), .14); e += vec3(1.7, 1.45, 1.05) * smoothstep(.90, .975, dot(q, normalize(vec3(.30, .62, -.72))));
        o = o * (vK == 3 ? .8 : .56) + c * e * (vK == 2 || vK == 4 ? .82 : vK == 3 ? .35 : .62); }
      if (vK == 5) o = c * (.80 + .22 * a + .16 * up) + vec3(1., .86, .55) * smoothstep(.80, .97, dot(reflect(-v, n), normalize(vec3(.30, .62, -.72)))) * .35;   // the polished face of the dish, the lit edge of the arm: warm, always bright
      if (vK == 4) o = mix(o, c * (.62 + .55 * up), .6);   // the planets keep their colour
      // the edge on top: the last of the daylight lies on what looks up; a thin line of the low sun behind it
      float crown = smoothstep(.45, .92, n.y); if (gritty > .5) o += smoothstep(.35, .8, c.r) * smoothstep(.3, .85, n.y) * vec3(.42, .27, .10);   // the low sun lies warm on pale stone
      o += crown * (c * .30 + vec3(.085, .070, .085)) + smoothstep(.62, .90, 1. - nv) * vec3(1., .84, .66) * .50 * smoothstep(-.75, .2, n.y);
      o *= mix(.66, 1., smoothstep(.0, .55, vP.y));   // its foot in its own shade
      o += vec3(1., .42, .08) * vFx.y * max(0., n.z * .6 + .4) * .6 + c * vec3(1.6, 1.3, .8) * vFx.z;
      o = mix(o, uAir, clamp(vFx.x, 0., 1.)); gl_FragColor = linearToOutputTexel(vec4(o, ${thin ? 'smoothstep(2.4, 4.0, d)' : '1.'})); ${thin ? 'if (gl_FragColor.a < .01) discard;' : ''} }`,
});
const heavyMaterial = () => shared ??= make(false);

/** One shape of the file for the kit: one draw call (two with its shadow). */
export async function heavyShape(kit: Kit, node: string, max: number, shadow = false, thin = false) { const m = new Many(piece(await loadModel('pod/heavy'), node, KINDS), thin ? make(true) : heavyMaterial(), max, shadow); m.mesh.receiveShadow = false; kit.many.push(m); kit.root.add(m.mesh); return m; }
const AT = V();
/** `flash` 0..1 the sword has struck it; `haze` 1 = still hidden in the distance; fire that runs near it shines on it. */
export function dress(m: Many, i: number, at: P3, f: Frame, flash = 0, haze = 0) {
  uTime.value = f.t % 600; uAir.value.copy(AIR[f.v.part] ?? AIR[0]); let heat = 0; for (const q of f.v.things) if (q.kind === 'blaze' && q.z > at.z) heat = Math.max(heat, 1 - Math.min(1, (q.z - at.z) / 7)); m.sever(i, AT, 0); m.light(i, haze, heat, flash, 0);
}
