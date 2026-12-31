/** Head first through a floor (chapter 2, `crash`): slabs of the broken stone fly up past him and the eye, warm on the side of the sun, tumbling, always round him and never before him. Short; the floor itself is broken by the shaft. One draw call. */
import { BoxGeometry, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Vector3 } from 'three';
import { GLSL, u } from '../../comun/fx/glsl.ts';

const N = 22, LIFE = 0.85;
export class Stones {
  readonly mesh: Mesh; private readonly un = { at: u([0, 0, 0]), age: u(0) }; private x = 0; private y = 0; private age = 99;
  constructor() {
    const b = new BoxGeometry(1, 0.8, 0.42).toNonIndexed(), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (k: number) => { const q = Math.sin(x * 31 + y * 57 + z * 93 + k) * 4375.5; return q - Math.floor(q) - 0.5; }; p.setXYZ(i, x + 0.34 * n(1), y + 0.34 * n(2), z + 0.16 * n(3)); } b.computeVertexNormals();
    const g = new InstancedBufferGeometry(), s = new Float32Array(N * 4); g.setAttribute('position', p); g.setAttribute('normal', b.attributes.normal); for (let i = 0; i < s.length; i++) { const x = Math.sin(i * 45.17 + 3.3) * 9137.13; s[i] = x - Math.floor(x); } g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.instanceCount = N;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...this.un, stone: u(new Color('#8A6FA0')), dark: u(new Color('#2E2148')), warm: u(new Color('#FFB04A')) }, vertexShader: `${GLSL}
      attribute vec4 seed; uniform vec3 at; uniform float age; varying vec3 n; varying float s;
      void main() { float a = -.35 + 3.84 * seed.x, go = 6. + 9. * seed.y, size = (.26 + .75 * seed.z * seed.z) * smoothstep(0., .06, age) * smoothstep(${LIFE}, ${LIFE - 0.2}, age); vec3 ax = normalize(vec3(seed.y - .5, seed.z - .5, seed.w - .5) + .01); float w = age * (5. + 9. * seed.w) + seed.x * 9., c = cos(w), d = sin(w); s = seed.z;
        vec3 p = position * size * 1.6; p = p * c + cross(ax, p) * d + ax * dot(ax, p) * (1. - c); n = normal * c + cross(ax, normal) * d + ax * dot(ax, normal) * (1. - c); float r = 1.6 + 1.8 * seed.w + go * age;
        vec3 o = at + vec3(cos(a) * r * 1.2, sin(a) * r, 2.5 + 3. * seed.y - (6. + 14. * seed.w) * age); vec4 m = viewMatrix * vec4(o, 1.); p *= smoothstep(.8, 3.5, -m.z); gl_Position = projectionMatrix * viewMatrix * vec4(o + p, 1.); }`, fragmentShader: `
      uniform vec3 stone, dark, warm; varying vec3 n; varying float s; void main() { vec3 m = normalize(n); float up = m.y * .5 + .5; vec3 c = mix(dark, stone * (.8 + .4 * s), smoothstep(.15, .85, up)); c += warm * .55 * smoothstep(.25, .95, m.z) + vec3(.30, .16, .34) * smoothstep(.3, 1., -m.z) * .5; gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  fly(p: Vector3) { this.x = p.x; this.y = p.y; this.age = 0; }
  update(z: number, dt: number) { this.mesh.visible = this.age < LIFE; if (!this.mesh.visible) return; const a = this.un.at.value; a[0] = this.x; a[1] = this.y; a[2] = z; this.un.age.value = this.age; this.age += dt; }
  clear() { this.age = 99; this.mesh.visible = false; }
}
