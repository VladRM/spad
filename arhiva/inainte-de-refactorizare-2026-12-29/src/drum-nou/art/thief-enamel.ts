/**
 * What the living thieves are painted with (thief-kin.ts): one material for all of them, light and all worked out here, so that they look the same in every street. Enamel with a hard window of light in it, a cold edge from the
 * storm behind, and from below the light in their hands (its true place, given for each one). No tone mapping, no haze: seen from afar they are as clear as near.
 * For each one (Many): sever(i, place of its light, size / 4) (never cut here); light(i, sway x, sway y, flash, longer) - eyes: (pupil, dizzy + 1, flash, 0); mouths, laid on the ball of the head: (wider, higher, flash, up - 2); color: only for bare enamel ('paint').
 */
import { BufferAttribute, BufferGeometry, DoubleSide, NoBlending, ShaderMaterial, type Material, type Mesh, type Object3D } from 'three';
import type { Model } from '../../joc/art/load.ts';

/** Materials of blender/cast_hoti.py; the place in the list is the number in the shader. */
const KINDS = ['paint', 'joint', 'metal', 'own', 'lamp', 'cloth', 'feeler', 'scarf', 'wing', 'eye', 'trunk', 'silk', 'dew', 'fur', 'gloss'];
/** One geometry of all the pieces of a node. */
export function piece(model: Model, name: string): BufferGeometry {
  const at: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [], index: number[] = [];
  model.part(name).traverse((o: Object3D) => {
    const m = o as Mesh; if (!m.isMesh) return; const g = m.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), i = g.index!, base = at.length / 3, k = KINDS.indexOf((m.material as Material).name); if (k < 0) throw new Error(`cast-hoti: ${name} has the unknown material ${(m.material as Material).name}`);
    for (let v = 0; v < p.count; v++) { at.push(p.getX(v), p.getY(v), p.getZ(v)); nor.push(n.getX(v), n.getY(v), n.getZ(v)); col.push(c.getX(v), c.getY(v), c.getZ(v)); kind.push(k); } for (let v = 0; v < i.count; v++) index.push(base + i.getX(v));
  });
  const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(at, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('aCol', f(col, 3)); g.setAttribute('aKind', f(kind, 1)); g.setIndex(index); return g;
}

export const enamel = () => new ShaderMaterial({
  // solid, but drawn after the mist of the town (with renderOrder in thief-kin.ts), so that no veil ever lies on a thief
  side: DoubleSide, transparent: true, blending: NoBlending, depthWrite: true, uniforms: { uTime: { value: 0 } },
  vertexShader: `attribute vec3 aCol, aTint; attribute float aKind; attribute vec4 aCut, aFx; uniform float uTime;
    varying vec3 vP, vN, vC, vO; varying vec4 vHeart; varying vec2 vLamp; flat varying int vK; flat varying vec4 vFx; flat varying vec3 vL;
    void main() {
      int k = int(aKind + .5); vec3 p = position; vK = k; vFx = aFx; vL = aCut.xyz; vLamp = vec2(max(0., aCut.w - 1.) * 4., 0.); vC = k == 0 ? aCol * aTint : aCol; vO = position;
      // feelers, trunk and scarf come after the head; a bone is drawn out to its length, its ends keep their shape
      if (k == 6 || k == 14) { float w = max(0., (k == 14 ? aCol.x : p.y) - .42); p.xy += aFx.xy * w * w / (w + .35) * 1.1; if (k == 14) { vC = vec3(.90, .42, .09); vK = 2; } } else if (k == 10) { float w = clamp(-.28 - p.y, 0., .6); p.xy += aFx.xy * w * w * .8; }
      else if (k == 7) { float w = max(0., length(p - vec3(0., -.42, .05)) - .24); p.xy += aFx.xy * w * .8; p.y += w * .22 * sin(uTime * 13. - w * 9.); p.z += w * .2 * sin(uTime * 10. - w * 7. + 1.); }
      else if (aFx.w < -1.) { float off = length(p) / .5; p.xy *= aFx.xy; p.y += aFx.w + 2.; p = vec3(p.xy, -sqrt(max(.01, .25 - dot(p.xy, p.xy)))) * (off + .012); }
      else if (k <= 2 && p.y > .5) p.y += aFx.w;
      vec4 w = instanceMatrix * vec4(p, 1.); vP = w.xyz; mat3 m = mat3(instanceMatrix); vN = m * ((k == 9 ? position : normal) / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])));
      vHeart = vec4((viewMatrix * instanceMatrix[3].xyzw).xyz, length(m[0])); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vP, vN, vC, vO; varying vec4 vHeart; varying vec2 vLamp; flat varying int vK; flat varying vec4 vFx; flat varying vec3 vL; uniform float uTime;
    const vec3 KEY = vec3(.46, .74, -.49), COLD = vec3(.45, .84, 1.);
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.) n = -n; float nv = dot(n, v), far = smoothstep(9., 20., distance(cameraPosition, vP)); vec3 c = vC, o;
      if (vK == 4) {   // glass, a bright heart, a wire in it
        vec2 q = ((viewMatrix * vec4(vP, 1.)).xy - vHeart.xy) / (vHeart.w * .21); float r = length(q), px = fwidth(q.x) + .02;
        o = mix(vec3(.50, .88, 1.), vec3(.16, .62, 1.), smoothstep(.35, .92, r)); o = mix(o, vec3(1.), mix(.72, 1., far) * exp(-r * r * mix(4.5, 2.4, far))); o = mix(o, vec3(.78, .98, 1.), smoothstep(.86, .98, r) * .85);
        float y = q.y + .06 - .17 * cos(q.x * 21.) * step(abs(q.x), .38), w = abs(y) / (1. + .6 * abs(sin(q.x * 21.)) * 3.), wire = (1. - smoothstep(.035, .06 + px, w)) * step(abs(q.x), .40), post = (1. - smoothstep(.03, .05 + px, abs(abs(q.x) - .38))) * step(q.y, 0.) * step(-.75, q.y);
        o = mix(o, vec3(.10, .56, .95), (1. - far) * .85 * exp(-w * w * 40.) * step(abs(q.x), .46) * (1. - wire)); o = mix(o, vec3(1.), wire); o = mix(o, vec3(.12, .46, .82), post * (1. - far) * .7);
        o = mix(o, vec3(1.), smoothstep(.16, .10, length((q - vec2(-.42, .48)) * vec2(1., 1.5))) * .9);
      } else {
        vec3 to = vL - vP; float size = vLamp.x, d2 = size > 0. ? dot(to, to) / (size * size) : 9., lamp = size > 0. ? 1. / (1. + 9. * d2) : 0., ln = max(0., dot(n, normalize(to + 1e-4)) * .75 + .25); lamp *= ln * ln * 1.5;
        float key = clamp(dot(n, KEY) * .62 + .38, 0., 1.), up = n.y * .5 + .5, fres = pow(1. - nv, 3.); vec3 r = reflect(-v, n);
        if (vK == 9) {   // the eye: a pupil that turns with it, or a spiral
          vec3 e = normalize(vO); float a = acos(clamp(-e.z, -1., 1.)), px = fwidth(a) + .01; o = vec3(1.) * (.90 + .10 * smoothstep(-.6, .5, n.y)); o *= 1. - .14 * smoothstep(.75, 1.3, a);
          if (vFx.y > .5) { float an = atan(e.y, e.x) / 6.28318, s = abs(fract(a / .40 + an * sign(vL.x + 1e-3) - vFx.y * 2.6) - .5) * 2.; o = mix(o, vec3(.10, .02, .07), smoothstep(.56 - px * 3., .56 + px * 3., s) * (1. - smoothstep(1.15, 1.2, a))); }
          else { float R = vFx.x; o = mix(o, vec3(.50, .10, .12), (1. - far) * (1. - smoothstep(R * 1.18 - px, R * 1.18 + px, a))); o = mix(o, vec3(.05, .01, .03), 1. - smoothstep(R - px, R + px, a)); }
          vec3 s = (viewMatrix * vec4(n, 0.)).xyz; o = mix(o, vec3(1.), smoothstep(.965, .980, dot(s, normalize(vec3(-.20, .24, .95)))));
          o += COLD * lamp * .25 * vec3(.2, .6, 1.); }
        else if (vK == 3) o = c * (.84 + .16 * up) + COLD * lamp * .22;
        else if (vK == 11) o = mix(vec3(.38, .35, .62), vec3(.90, .92, 1.), pow(clamp(n.y * .5 + .5, 0., 1.), 1.5)) * vTintLike(vFx);
        else if (vK == 12) { o = mix(vec3(.45, .52, .86), vec3(.86, .96, 1.), smoothstep(-.2, .8, -n.y) * .7 + fres); o = mix(o, vec3(1.), smoothstep(.80, .9, dot(n, normalize(vec3(.4, .6, -.7))))); }
        else {
          bool soft = vK == 5 || vK == 7 || vK == 13; float gloss = soft ? .0 : vK == 1 ? .25 : vK == 8 ? .35 : 1.;
          vec3 light = mix(vec3(.34, .20, .40), vec3(.58, .54, .74), up) * .62 + vec3(1.06, .96, .88) * key * .92; o = c * light; if (soft || vK == 8) o = mix(o, c * (.62 + .45 * up), .55);
          if (vK == 2) { float m = smoothstep(-.25, .75, r.y); o = c * mix(.42, 1.25, m) + vec3(1., .9, .65) * smoothstep(.80, .95, dot(r, KEY)) * .7; }
          o = mix(o, c * 1.06, far * .45);
          vec3 h = normalize(KEY + v); float spec = pow(max(0., dot(n, h)), 28.) * .22 + smoothstep(.935, .965, dot(r, KEY)) * .55; o += vec3(1., .93, .90) * spec * gloss * (vK == 2 ? 0. : 1.) * (1. - .5 * far);
          o += vec3(.58, .60, 1.) * fres * (.16 + .36 * smoothstep(-.3, .6, n.y)) * (soft ? .5 : 1.) * (1. - .6 * far); o += vec3(1., .36, .24) * pow(1. - nv, 2.) * far * .20;
          o += COLD * lamp * (c * 1.1 + .05) * .72; }
      }
      if (vK != 9 && vK != 4) { o *= vFx.z < 0. ? mix(vec3(1.), vec3(.74, .62, .72), -vFx.z) : vec3(1. + vFx.z); if (vFx.z <= 0.) { float e = 1. - abs(dot(normalize(vN), normalize(cameraPosition - vP))); o = mix(o, vec3(.62, .82, 1.), smoothstep(.70, .90, e) * far * (vK == 0 || vK == 1 || vK == 6 || vK == 7 ? .42 - .30 * vFx.z : .15)); } }   // one behind another: darker, all with a thin cool rim
      if (vK == 9 && vFx.z < 0.) o *= 1. + .1 * vFx.z;   // struck: his own colour burns brighter, never white
      gl_FragColor = linearToOutputTexel(vec4(o, 1.)); }`.replace('vTintLike(vFx)', '(.62 + .5 * vFx.x)'),
});
