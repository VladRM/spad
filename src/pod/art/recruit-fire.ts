/** The ball of fire between the lips of the second guard: one picture that faces the camera, a white heart, a golden body, tongues that lick upwards and trail behind its way. One draw call. */
import { Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

export class FireBall {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>; private readonly u = { uT: { value: 0 }, uSize: { value: 0 }, uHeat: { value: 1 }, /** 1 = turned round by the shield: light blue */ uMine: { value: 0 }, uWay: { value: new Vector3() } };
  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: NormalBlending, uniforms: this.u,
      vertexShader: 'uniform float uSize; uniform vec3 uWay; varying vec2 vP; varying vec2 vWay; void main() { vP = position.xy * 2.4; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); vWay = (viewMatrix * vec4(uWay, 0.)).xy; m.xyz += vec3(position.xy * 2.4 * uSize, uSize * .9); gl_Position = projectionMatrix * m; }',
      fragmentShader: /* glsl */ `
        varying vec2 vP, vWay; uniform float uT, uHeat, uMine;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main() {
          vec2 back = -vWay + vec2(0., .55); float r = length(vP), along = max(0., dot(vP, normalize(back))) * length(back); float w = n(vP * 2.6 - back * uT * 7.) * .5 + n(vP * 5.2 - back * uT * 11.) * .25;
          float d = r - .34 * along - (w - .36) * .75 * smoothstep(.3, 1.1, r); float body = smoothstep(1.02, .90, d), heart = smoothstep(.74, .52, d), white = smoothstep(.48, .22, d + .1 * w), glow = .55 * exp(-max(0., r - .7) * 2.3) * smoothstep(2.4, 1.6, r);
          vec3 c = mix(vec3(1., .43, .07), vec3(1., .74, .16), heart); c = mix(c, vec3(1., .97, .80), white); float a = max(body, glow * uHeat); c = mix(vec3(1., .60, .14), c, body); c = mix(c, mix(mix(vec3(.03, .42, .95), vec3(.16, .82, 1.), heart), vec3(.90, 1., 1.), white), uMine);
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    })); this.mesh.name = 'recruit_fire'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  /** radius in units, the way it flies in the world (longer = longer tail) */
  set(size: number, heat: number, way: Vector3 | null, dt: number, mine = 0) { this.u.uMine.value = mine; this.u.uT.value += dt; this.u.uSize.value = size; this.u.uHeat.value = heat; if (way) this.u.uWay.value.copy(way); else this.u.uWay.value.set(0, 0, 0); this.mesh.visible = size > 0.01; }
}
