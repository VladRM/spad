/** Everything solid except the floor: one geometry per piece, one material, light painted in the shader (front light, sun behind, sky above, warm bounce, burning things, air). */
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, Mesh, ShaderMaterial, type Material, type Matrix4, type Object3D } from 'three';
import type { Model } from '../../../comun/load.ts';
import { FIRES, SKY, type Uniforms } from './look.ts';

const KIND: Record<string, number> = { metal: 1, gloss: 2, glow: 3, molten: 4 };
/** A node of a model in one geometry around the node's own origin; `kind`: 0 stone, 1 bronze, 2 polished gold, 3 light. */
export function melt(m: Model, name: string) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], own = m.part(name); own.updateWorldMatrix(true, true);
  own.traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, { position: p, normal: n, color: c } = g.attributes;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.getX(i), c.getY(i), c.getZ(i), k); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', new BufferAttribute(new Float32Array(col), 4)); g.computeBoundingSphere(); return g;
}

export function stoneMaterial(s: Uniforms) {
  return new ShaderMaterial({
    uniforms: s.u, toneMapped: false, side: DoubleSide,
    vertexShader: `attribute vec4 tint; attribute float lit; varying vec3 vC, vN, vW; varying float vK, vLit;
      void main() { mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vC = tint.rgb; vK = tint.a; vLit = lit; vN = normalize(mat3(m) * normal); vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${FIRES} uniform vec3 uFront, uSunC, uUp, uDown, uFrontDir, uSunDir; uniform float uLamp, uT, uSunK; varying vec3 vC, vN, vW; varying float vK, vLit;
      float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 v = vW - cameraPosition, e = normalize(v), n = normalize(vN); if (dot(n, e) > 0. && !gl_FrontFacing) n = -n; vec3 c;
        if (vK > 3.5) { float q = n3(vec3(vW.x * .9, vW.y * .8 - uT * .5, vW.z * .9)) * .65 + n3(vec3(vW * 2.3 + uT * .6)) * .35; c = mix(vec3(.95, .17, .02), vec3(1., .62, .14), smoothstep(.28, .62, q)); c = mix(c, vec3(1., .88, .45), smoothstep(.58, .8, q)) * 1.05; } else if (vK > 2.5) c = vC * uLamp * (1.15 + .1 * sin(uT * 1.9 + vW.x + vW.z * .7));
        else {
          float metal = step(.5, vK), gold = step(1.5, vK), near = 1. - smoothstep(15., 50., length(v)); vec3 a = vC; a *= 1. + near * (n3(vW * 2.1) * .28 - .14);
          float up = n.y * .5 + .5, sun = max(0., dot(n, uSunDir)), front = max(0., dot(n, uFrontDir));
          vec3 light = mix(uDown * .38, uUp * .62, up) + uFront * .62 * front + uSunC * uSunK * sun; light += fires(vW, n) * (1. + .5 * metal);
          vec3 r = reflect(e, n); float f = 1. - max(0., -dot(e, n)); f = f * f * f; float k = mix(.05 + .30 * f, .34 + .3 * f, metal); k = mix(k, .55, gold);
          c = a * light * mix(1., .72, metal); vec3 mir = skyCol(r) + uSunC * 1.6 * pow(max(0., dot(r, uSunDir)), mix(18., 40., metal)) + uFront * .6 * pow(max(0., dot(r, uFrontDir)), 14.);
          c += mir * k * mix(vec3(.55), a * 1.7, metal);
          c += a * vec3(1., .66, .26) * vLit * (.3 + gold * (.12 + 1.1 * pow(max(0., dot(r, normalize(vec3(-.25, .55, .8)))), 3.)));
        }
        gl_FragColor = vec4(inAir(c, vW), 1.);
        #include <colorspace_fragment>
      }`,
  });
}
const plain = (g: BufferGeometry) => { if (!g.hasAttribute('lit')) g.setAttribute('lit', new BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; };
export const solid = (g: BufferGeometry, m: Material) => { const o = new Mesh(plain(g), m); o.castShadow = o.receiveShadow = false; return o; };
/** Many of the same; `lit` 0..1 for each can be changed. */
export function many(g: BufferGeometry, m: Material, at: readonly Matrix4[]) {
  g = g.clone(); const lit = new InstancedBufferAttribute(new Float32Array(at.length), 1); g.setAttribute('lit', lit); const o = new InstancedMesh(g, m, at.length); at.forEach((x, i) => o.setMatrixAt(i, x)); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; return { mesh: o, lit };
}
