/** Everything solid except the floor: one geometry per piece, one material, its light painted in the shader (sun, soft front light, sky, warm bounce, burning things, air). After src/duel/view/places/stone.ts. */
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedMesh, Mesh, ShaderMaterial, type Material, type Matrix4, type Object3D } from 'three';
import type { Model } from '../../comun/load.ts';
import { FIRES, SKY, type Uniforms } from './arena-look.ts';

const KIND: Record<string, number> = { metal: 1, gloss: 2, glow: 3, molten: 4 };
/** A node of a model in one geometry around the node's own origin; `tint.w`: 0 stone, 1 bronze, 2 polished gold, 3 light, 4 molten. */
export function melt(m: Model, name: string) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  m.part(name).traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, { position: p, normal: n, color: c } = g.attributes;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i), k); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', new BufferAttribute(new Float32Array(col), 4)); g.computeBoundingSphere(); return g;
}

export function stoneMaterial(s: Uniforms) {
  return new ShaderMaterial({
    uniforms: s.u, toneMapped: false, side: DoubleSide,
    vertexShader: `attribute vec4 tint; varying vec3 vC, vN, vW; varying float vK, vHot, vRest;
      void main() { mat4 m = modelMatrix; vHot = 0.; vRest = 1.;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vHot = instanceColor.r; vRest = .3;
        #endif
        vC = tint.rgb; vK = tint.a; vN = normalize(mat3(m) * normal); vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${FIRES} uniform vec3 uFront, uSunC, uUp, uDown, uFrontDir, uSunDir; uniform float uLamp, uT, uSunK; varying vec3 vC, vN, vW; varying float vK, vHot, vRest;
      float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 v = vW - cameraPosition, e = normalize(v), n = normalize(vN); if (dot(n, e) > 0. && !gl_FrontFacing) n = -n; vec3 c;
        if (vK > 3.5) { float q = n3(vec3(vW.x * .5, vW.y * .45 - uT * .4, vW.z * .5)) * .65 + n3(vec3(vW * 1.3 + uT * .6)) * .35; c = mix(vec3(.95, .22, .03), vec3(1., .62, .14), smoothstep(.28, .62, q)); c = mix(c, vec3(1., .88, .45), smoothstep(.58, .8, q)) * 1.05; }
        else if (vK > 2.5) c = mix(vec3(.26, .10, .035), vC, step(.5, max(vRest, vHot * 9.))) * uLamp * (1.15 + .1 * sin(uT * 1.9 + vW.x + vW.z * .7)) * (vRest + 2.6 * vHot) + vec3(1., .5, .12) * vHot;
        else {
          float metal = step(.5, vK), gold = step(1.5, vK), near = 1. - smoothstep(20., 55., length(v)); vec3 a = vC; if (near > 0.) a *= 1. + near * (n3(vW * 2.1) * .28 - .14);
          float up = n.y * .5 + .5, sun = max(0., dot(n, uSunDir)), low = max(0., dot(n, uSunAt)), front = max(0., dot(n, uFrontDir));
          vec3 light = mix(uDown * .42, uUp * .66, up) + uFront * .42 * front + uSunC * uSunK * (.72 * sun + .42 * low); light += fires(vW, n) * (1. + .5 * metal);
          vec2 sunAt2 = uSunAt.xz; vec3 r = reflect(e, n); float f = 1. - max(0., -dot(e, n)); f = f * f * f; float k = mix(.05 + .30 * f, .34 + .3 * f, metal); k = mix(k, .62, gold);
          c = a * light * mix(1., .72, metal) * mix(1., .72, gold); vec3 mir = skyCol(r) + uSunC * uSunK * 1.2 * pow(max(0., dot(r, uSunAt)), mix(18., 40., metal)) + uFront * .35 * pow(max(0., dot(r, uFrontDir)), 14.);
          c += mir * k * mix(vec3(.55), a * 1.5, metal); c += gold * a * uSunC * uSunK * .9 * pow(max(0., dot(r, normalize(vec3(sunAt2.x, .55, sunAt2.y)))), 5.); c += vec3(1., .30, .05) * vHot * vHot * .9;
        }
        gl_FragColor = vec4(inAir(c, vW), 1.);
        #include <colorspace_fragment>
      }`,
  });
}
const bare = <T extends Mesh>(o: T) => { o.castShadow = o.receiveShadow = false; return o; };
export const solid = (g: BufferGeometry, m: Material) => bare(new Mesh(g, m));
export function many(g: BufferGeometry, m: Material, at: readonly Matrix4[]) { const o = new InstancedMesh(g, m, at.length); at.forEach((x, i) => o.setMatrixAt(i, x)); o.frustumCulled = false; return bare(o); }
