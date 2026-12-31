/** The great sun: a boiling ball in its cradle, its hair of light; when it is sent home it climbs into the sky and the morning begins. */
import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { Uniforms } from './look.ts';

/** Where it hangs (blender/duel_crown.py), how big it is, where it goes. */
export const CRADLE = new Vector3(-14.4, 0.5, -27.8), GREAT_R = 2.7, LIFTED = new Vector3(-10.5, 10.5, -27), HOME = new Vector3(6, 44, -170);
export class GreatSun {
  readonly root = new Group(); readonly at = CRADLE.clone(); private readonly hot = { value: 0 }; private readonly rays: Mesh; private readonly ball: Mesh;
  constructor(s: Uniforms) {
    this.ball = new Mesh(new SphereGeometry(1, 40, 28), new ShaderMaterial({ uniforms: { ...s.u, uHot: this.hot }, toneMapped: false, vertexShader: 'varying vec3 vO, vN, vE; void main() { vO = position; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vE = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uT, uHot; varying vec3 vO, vN, vE; float h(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } float n(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main() { vec3 p = vO * 3.2 + vec3(0., -uT * .16, uT * .1); float a = n(p + 1.6 * n(p * 1.4 + uT * .15)), b = n(p * 3.1 - uT * .3), k = a * .7 + b * .3, face = max(0., -dot(normalize(vN), normalize(vE))); vec3 c = mix(vec3(1., .36, .05), vec3(1., .72, .20), smoothstep(.3, .55, k)); c = mix(c, vec3(1., .95, .66), smoothstep(.55, .9, k + .26 * face + .2 * uHot)); c = mix(vec3(1., .52, .12), c, smoothstep(0., .35, face)); c = mix(c, vec3(1., .97, .84), .92 * uHot * smoothstep(0., .35, face)); gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }` }));
    this.rays = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { ...s.u, uHot: this.hot }, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, vertexShader: 'varying vec2 vP; void main() { vP = position.xy * 5.; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); float k = length(modelMatrix[0].xyz); m.xy += vP * k; gl_Position = projectionMatrix * m; }',
      fragmentShader: `uniform float uT, uHot; varying vec2 vP; void main() { float r = length(vP), a = atan(vP.y, vP.x); if (r > 5.) discard; float x = max(0., r - .96), ray = .5 + .5 * sin(a * 9. + 1.4 * sin(a * 4. - uT * .25) + uT * .12), fine = .5 + .5 * sin(a * 23. - uT * .4 + 2. * sin(a * 7.)); float k = .5 * exp(-x * 2.8) + (.17 + .12 * uHot) * exp(-x * .95) * (.45 + .75 * ray * ray + .25 * fine); k *= smoothstep(5., 2.6, r) * (1. - .45 * uHot); gl_FragColor = vec4(mix(mix(vec3(1., .40, .06), vec3(1., .62, .20), uHot), mix(vec3(1., .70, .26), vec3(1., .84, .46), uHot), exp(-x * 1.3)) * k, 1.);
        #include <colorspace_fragment>
      }` })); this.rays.renderOrder = 5; this.ball.frustumCulled = this.rays.frustumCulled = false; this.root.add(this.ball, this.rays);
  }
  set(at: Vector3, r: number, hot: number) { this.at.copy(at); this.root.position.copy(at); this.root.scale.setScalar(r); this.hot.value = hot; }
}
