/**
 * What the baby dragons are painted with (things-kin.ts): one material for all of them, light and all worked out here, so that they look the same on every bridge. Lacquered plates with a hard window of light, the low sun behind them on every edge,
 * wing skin that lets it through, and from below the cold white light in their arms (its true place, given for each one). No tone mapping, no haze: seen from afar they are as clear as near. Sibling of src/drum-nou/art/thief-enamel.ts.
 * For each one (Many): sever(i, place of its light, size / 4) (never cut here); light(i, sway x, sway y, flash, longer) - eyes: (pupil, dizzy + 1, flash, 0); color: only what was left white in the model ('tint', 'tail').
 */
import { BufferAttribute, BufferGeometry, DoubleSide, NoBlending, ShaderMaterial, type Material, type Mesh, type Object3D } from 'three';
import type { Model } from '../../comun/load.ts';

/** Materials of blender/pod_cast.py; the place in the list is the number in the shader. */
const KINDS = ['paint', 'joint', 'metal', 'own', 'sun', 'eye', 'skin', 'tail', 'tailgold', 'tint'];
/** One geometry of all the pieces of a node; aCol = colour, aKind = what it is made of. */
export function piece(model: Model, name: string, kinds: readonly string[] = KINDS): BufferGeometry {
  const at: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [], index: number[] = [];
  model.part(name).traverse((o: Object3D) => {
    const m = o as Mesh; if (!m.isMesh) return; const g = m.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), i = g.index!, base = at.length / 3, k = kinds.indexOf((m.material as Material).name); if (k < 0) throw new Error(`pod cast: ${name} has the unknown material ${(m.material as Material).name}`);
    for (let v = 0; v < p.count; v++) { at.push(p.getX(v), p.getY(v), p.getZ(v)); nor.push(n.getX(v), n.getY(v), n.getZ(v)); col.push(c.getX(v), c.getY(v), c.getZ(v)); kind.push(k); } for (let v = 0; v < i.count; v++) index.push(base + i.getX(v));
  });
  const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(at, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('aCol', f(col, 3)); g.setAttribute('aKind', f(kind, 1)); g.setIndex(index); return g;
}

export const coat = () => new ShaderMaterial({
  // solid, but drawn after the mist of the town (with renderOrder in things-kin.ts), so that no veil ever lies on one of them
  side: DoubleSide, transparent: true, blending: NoBlending, depthWrite: true, toneMapped: false, uniforms: { uTime: { value: 0 } },
  vertexShader: `attribute vec3 aCol, aTint; attribute float aKind; attribute vec4 aCut, aFx; uniform float uTime;
    varying vec3 vP, vN, vC, vO; varying vec4 vHeart; varying float vSize; flat varying int vK; flat varying vec4 vFx; flat varying vec3 vL;
    void main() {
      int k = int(aKind + .5); vec3 p = position; vK = k; vFx = aFx; vL = aCut.xyz; vSize = max(0., aCut.w - 1.) * 4.; vC = k == 9 || k == 7 && aCol.r > .2 ? aCol * aTint : aCol; vO = position;
      // the tail swings after him, more the farther out; the trunk a little below the chin; a bone is drawn out to its length, its ends keep their shape
      if (k == 7 || k == 8) { float w = p.z * p.z; p.xy += aFx.xy * w * .55; p.y += w * .10 * sin(uTime * 9. - p.z * 5.); }
      else if (k != 5) { if (k <= 2 && aFx.w == 0.) { float w = clamp(-.45 - p.y, 0., .7); p.xy += aFx.xy * w * w * .45; } if (p.y > .5) p.y += aFx.w; }
      vec4 w = instanceMatrix * vec4(p, 1.); vP = w.xyz; mat3 m = mat3(instanceMatrix); vN = m * ((k == 5 ? position : normal) / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
      vHeart = vec4((viewMatrix * instanceMatrix[3].xyzw).xyz, length(m[0])); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vP, vN, vC, vO; varying vec4 vHeart; varying float vSize; flat varying int vK; flat varying vec4 vFx; flat varying vec3 vL; uniform float uTime;
    const vec3 KEY = vec3(.44, .72, -.54), COLD = vec3(.80, .78, 1.), SUN = vec3(1., .58, .28);
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.) n = -n; float nv = dot(n, v), far = smoothstep(9., 22., distance(cameraPosition, vP)); vec3 c = vC, o;
      if (vK == 4) {   // a piece of the sun, but cold: white, its rim pale violet, its facets just seen, its light wanders
        vec2 q = ((viewMatrix * vec4(vP, 1.)).xy - vHeart.xy) / vHeart.w; float r = length(q), g = .5 + .5 * sin(dot(n, vec3(5., 7., 3.)) * 2. + uTime * 3.);
        o = mix(vec3(1.), vec3(.82, .74, 1.), smoothstep(.45, 1., r) * (1. - .35 * far)); o *= 1. - (1. - far) * .13 * g * smoothstep(.1, .6, r); o = mix(o, vec3(1.), .5 * smoothstep(.93, .99, r)); }
      else {
        vec3 to = vL - vP; float d2 = vSize > 0. ? dot(to, to) / (vSize * vSize) : 9., lamp = vSize > 0. ? 1. / (1. + 8. * d2) : 0., ln = max(0., dot(n, normalize(to + 1e-4)) * .7 + .3); lamp *= ln * ln * 1.6;
        float key = clamp(dot(n, KEY) * .62 + .38, 0., 1.), up = n.y * .5 + .5, edge = 1. - nv, fres = edge * edge * edge; vec3 r = reflect(-v, n);
        if (vK == 5) {   // the eye: a pupil that turns with it, or a spiral
          vec3 e = normalize(vO); float a = acos(clamp(-e.z, -1., 1.)), px = fwidth(a) + .01; o = vec3(1.) * (.90 + .10 * smoothstep(-.6, .5, n.y)); o *= 1. - .16 * smoothstep(.75, 1.3, a);
          if (vFx.y > .5) { float an = atan(e.y, e.x) / 6.28318, s = abs(fract(a / .40 + an * sign(vFx.w) - vFx.y * 2.6) - .5) * 2.; o = mix(o, vec3(.10, .02, .07), smoothstep(.56 - px * 3., .56 + px * 3., s) * (1. - smoothstep(1.15, 1.2, a))); }
          else { float R = vFx.x; o = mix(o, mix(vec3(.95, .52, .06), vec3(1., .78, .20), smoothstep(-.3, .3, -e.y)), (1. - far * .5) * (1. - smoothstep(R * 1.30 - px, R * 1.30 + px, a))); o = mix(o, vec3(.05, .01, .03), 1. - smoothstep(R - px, R + px, a)); }
          vec3 s = (viewMatrix * vec4(n, 0.)).xyz; o = mix(o, vec3(1.), smoothstep(.960, .976, dot(s, normalize(vec3(-.20, .26, .95))))); o = mix(o, vec3(1.), .8 * smoothstep(.985, .992, dot(s, normalize(vec3(.22, -.16, .95))))); }
        else if (vK == 3) o = c * (.86 + .14 * up) + COLD * lamp * .15;
        else if (vK == 6) { o = c * (.80 + .34 * key) * mix(1.18, .92, smoothstep(.0, .9, length(vO.xy) - .2)); o += c * SUN * .22 + vec3(1., .9, .7) * smoothstep(.95, .985, dot(r, KEY)) * .25; }
        else {
          bool gold = vK == 2 || vK == 8; vec3 light = mix(vec3(.46, .26, .40), vec3(.66, .58, .74), up) * .66 + vec3(1.08, .97, .88) * key * .92; o = c * light;
          if (gold) { float m = smoothstep(-.3, .75, r.y); o = c * mix(.52, 1.22, m) + vec3(1., .92, .68) * smoothstep(.82, .95, dot(r, KEY)) * .6; }
          o = mix(o, c * 1.10, far * .45);
          float shine = vK == 1 ? .2 : 1.; if (!gold) o += vec3(1., .93, .90) * (pow(max(0., dot(n, normalize(KEY + v))), 26.) * .16 + smoothstep(.945, .97, dot(r, KEY)) * .42) * shine * (1. - .6 * far);
          // the low sun behind him, on every edge; pale violet from the sky above
          o += SUN * fres * (.55 + .35 * n.x) * smoothstep(-.7, .3, n.y) * .8 + vec3(.55, .52, 1.) * fres * smoothstep(0., .9, n.y) * .25;
          o += COLD * lamp * (c * 1.05 + .06) * .85; }
      }
      if (vK != 5 && vK != 4) { o *= vFx.z < 0. ? mix(vec3(1.), vec3(.74, .62, .72), -vFx.z) : vec3(1. + vFx.z); if (vFx.z <= 0. && vK != 6) o = mix(o, vec3(1., .80, .62), smoothstep(.68, .90, 1. - nv) * far * .35); }   // one behind another: darker, all with a thin warm rim
      gl_FragColor = linearToOutputTexel(vec4(o, 1.)); }`,
});
