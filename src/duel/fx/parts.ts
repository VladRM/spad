/** Small pieces of the fire: a way of drawing light, soft halos, embers that run along the jet. */
import { CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type IUniform } from 'three';
import { JET, WAY, type Jet } from './jet.ts';
import { HEAT } from './march.ts';

/** Premultiplied, linear colours out through show() of HEAT. */
export const over = (uniforms: Record<string, IUniform>, vertexShader: string, fragmentShader: string, depthTest = true) => {
  const m = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); m.forceSinglePass = true; return m;
};
/** Round soft lights that face the camera: written anew for every picture, one draw call. */
export class Halos {
  readonly mesh: Mesh; private readonly a: InstancedBufferAttribute; private readonly b: InstancedBufferAttribute; private n = 0; private readonly g = new InstancedBufferGeometry();
  constructor(readonly most = 12) {
    const q = new PlaneGeometry(2, 2), g = this.g; g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.b = new InstancedBufferAttribute(new Float32Array(most * 2), 2); g.setAttribute('at', this.a); g.setAttribute('how', this.b); g.instanceCount = 0;
    this.mesh = new Mesh(g, over({}, 'attribute vec4 at; attribute vec2 how; varying vec2 q, w; void main() { q = position.xy; w = how; vec4 m = viewMatrix * vec4(at.xyz, 1.); m.z += 1.1; m.xy += q * at.w; gl_Position = projectionMatrix * m; }', `${HEAT} varying vec2 q, w; void main() { float r = length(q), k = max(0., 1. - r); k *= k; vec4 c = show(gold(clamp(w.y * (.25 + 1.3 * k), 0., 1.)), min(1., w.x * k)); gl_FragColor = vec4(c.rgb, c.a * .45); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  begin() { this.n = 0; }
  /** hot 0..1: orange to white. */
  add(p: Vector3, size: number, power: number, hot: number) { if (power < 0.005 || this.n >= this.most) return; this.a.setXYZW(this.n, p.x, p.y, p.z, size); this.b.setXY(this.n++, power, hot); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; this.a.needsUpdate = this.b.needsUpdate = true; }
}
/** Embers that run along the jet, round whatever stands in it, and leave it at its edge. The graphics card knows their way; nothing is written per picture. */
export class Stream {
  readonly mesh: Mesh;
  constructor(jet: Jet, n = 110) {
    const q = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.mesh = new Mesh(g, over(jet.u, `${WAY} attribute vec4 seed; varying vec2 q; varying float on, warm1;
      vec3 way(float x, float turn) {
        float a = seed.y * 6.2831853 + x * .5 + turn, k = clamp(x / len, 0., 1.6), r = wide(x) * (.55 + .75 * seed.z) + .28 * seed.w * k * k; vec3 p = vec3(mouth.x + dir.x * x, axis(x), mouth.z + dir.y * x) + r * cos(a) * vec3(dir.y, 0., -dir.x) + vec3(0., r * sin(a), 0.);
        vec3 A = normalize(vec3(dir.x, -drop * held, dir.y)), e = p - stone; float al = dot(e, A); vec3 s = e - al * A; float R = size * (1.06 + .25 * seed.w) * (1. + .22 * max(al, 0.)); float need = al < 0. ? sqrt(max(0., R * R - al * al)) : R, rs = length(s); if (rs < need) p += s / max(rs, .001) * (need - rs); p.y = max(p.y, .05 + .1 * seed.w); return p; }
      void main() {
        q = position.xy; float all = len + 3., speed = ${JET.flow.toFixed(1)} * (.8 + .5 * seed.w), x = fract(seed.x + time * speed / all) * all; vec3 p = way(x, 0.), b = way(x - .12, 0.);
        on = step(x, front) * smoothstep(tail - .8, tail, x) * smoothstep(.2, .9, x) * smoothstep(all, all - 1.5, x) * mix(1., .55 + .45 * seed.z, held); warm1 = seed.w; vec4 m = viewMatrix * vec4(p, 1.), l = viewMatrix * vec4(b, 1.); vec2 d = m.xy - l.xy; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.); on *= smoothstep(.012, .05, L); float w = mix(.016, .042, seed.z * seed.z); 
        m.xy += d * q.x * (w + L * 1.1) + vec2(-d.y, d.x) * q.y * w; if (on < .02 || m.z > -.8) { gl_Position = vec4(2., 2., 2., 1.); return; } gl_Position = projectionMatrix * m; }`,
      `${HEAT} varying vec2 q; varying float on, warm1; void main() { float a = smoothstep(1., .55, abs(q.y)) * smoothstep(1., .4, abs(q.x)); if (a * on < .01) discard; gl_FragColor = show(gold(.35 + .6 * smoothstep(.7, .1, abs(q.y)) * (.5 + .5 * warm1)), a * on); }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false;
  }
}
