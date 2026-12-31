/** Sky and mist of the town.
 *  skyMaterial   storm clouds with body, lit from below by the town and from behind by a lightning nobody hears; in the last part the dawn breaks through them; the far city stands in front of it as two paper-thin planes
 *  mistMesh      one draw call: smoke that rises from the chimneys, mist that lies between the rows of houses */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, type Texture } from 'three';
import { AIR, OUT, type Uniforms } from './town-paint.ts';

export function skyMaterial(u: Uniforms, storm: Texture, morning: Texture) {
  return new ShaderMaterial({
    uniforms: { ...u, uFl: { value: new Vector3() }, uStorm: { value: storm }, uMorn: { value: morning } }, side: DoubleSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `${AIR} uniform sampler2D uNoise, uStorm, uMorn; uniform float uT, uFlash; uniform vec3 uFl; varying vec3 vD;
      float n1(float n) { return fract(sin(n * 91.7 + 4.1) * 43758.5453); }
      // roofs and towers of a city, height in degrees
      float roofs(float a, float w, float s) { float x = a / w, i = floor(x), f = fract(x) - .5, k = n1(i + s), h = .5 + 1.7 * k; if (k > .80) h += 2.4 * smoothstep(.34, .26, abs(f)) + 1.5 * max(0., .26 - abs(f)) * 4.; else if (k > .45) h += (.5 - abs(f)) * 1.8; else h += .5 * step(abs(f + .2), .09); return h; }
      void main() { vec3 d = normalize(vD); float el = degrees(asin(clamp(d.y, -1., 1.))), az = degrees(atan(-d.x, d.z));
        // two painted skies with the same clouds (img/joc/drum_storm, drum_dawn): the storm deep and heavy, the dawn violet with burning edges; it opens from the horizon upwards, thin places first
        vec2 sunAt = vec2(1., 10.), q = vec2(az / 90. + .5 + sin(uT * .011) * .012, (el + 7.) / 58.); vec3 L = normalize(vec3(0., .17, 1.)); float to = max(0., dot(d, L)), near_ = pow(to, 10.), /* the dawn belongs to the last part */ new_ = clamp((uDawn - .32) / .60, 0., 1.), day = smoothstep(.02, .70, new_);
        vec3 a = texture2D(uStorm, q).rgb, b = texture2D(uMorn, q).rgb; float lum = dot(a, vec3(.3, .5, .2)), fine = texture2D(uNoise, vec2(az * .011 + uT * .0006, el * .021)).r - .5, body = 1. - smoothstep(.02, .14, lum), edge = smoothstep(.10, .60, b.r - b.b * .62);
        vec3 night = a * (.50 + 3.4 * lum) * vec3(1.16, .82, 1.) * (1. + .5 * fine) + vec3(.010, .004, .022), morn = b * mix(vec3(.62, .36, .52), vec3(1.05, .54, .40), edge) * mix(.62, 1.05, near_ + .3 * edge) * (1. + .4 * fine);
        float m = smoothstep(0., .55, new_ * 1.75 - q.y * .62 + lum * 1.1 - .06) * smoothstep(0., .10, new_), thick = body * .8, lit = smoothstep(.02, .20, lum); vec3 c = mix(night, morn, m);
        // the sun behind the fortress and its rays
        float r = distance(vec2(az, el), sunAt), ang = atan(az - sunAt.x, el - sunAt.y), ray = texture2D(uNoise, vec2(ang * .21 + uT * .002, .31)).g * texture2D(uNoise, vec2(ang * .43 - uT * .003, .77)).r; c += day * vec3(1., .56, .30) * (exp(-r * .16) * .55 + ray * smoothstep(46., 5., r) * smoothstep(-2., 9., el) * .42) * (1. - .55 * thick); c = mix(c, vec3(1., .90, .66), day * smoothstep(2.3, 1.9, r) * (1. - .5 * thick));
        // far lightning: a cloud glows from inside
        float f = max(0., dot(d, uFl)); f *= f; f *= f; f *= f; c += vec3(.46, .30, .88) * uFlash * f * (.04 + 1.5 * lit);
        c = mix(c, air(d), (1. - smoothstep(-2., 7., el)) * .85);
        // two planes of the far city
        float h2_ = roofs(az + 40., 3.1, 7.) * 1.25 + 2.2, h1_ = roofs(az, 2.2, 31.) + .4; vec3 A = air(d); c = mix(c, mix(A, c, .38) * .86, smoothstep(.06, -.06, el - h2_)); c = mix(c, A * .74, smoothstep(.06, -.06, el - h1_));
        vec2 wn = vec2(az * 2.6, el * 2.2), id = floor(wn), wq = abs(fract(wn) - .5); c += mix(vec3(.42, .20, .07), vec3(.20, .09, .05), day) * step(.80, n1(id.x * 3.1 + id.y * 17.)) * smoothstep(.20, .12, max(wq.x * 1.2, wq.y)) * step(el, h1_ - .5) * step(.3, el);
        c = mix(c, A, 1. - smoothstep(-1.5, 1.4, el)); c = calm(c, d * 90.); gl_FragColor = vec4(c, 1.); ${OUT} }`,
  });
}

/** at = place and size; how = kind (0 mist, 1 smoke), strength, its own number, share of its way (smoke). */
export class Mist {
  readonly mesh: Mesh; n = 0; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private readonly geo = new InstancedBufferGeometry();
  constructor(u: Uniforms, private readonly most = 56) {
    const g = this.geo; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.how = new InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = 1;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 at, how; uniform float uT; varying vec2 vQ; varying vec4 vH; varying float vA, vE; varying vec3 vW; void main() { vQ = position.xy; vH = how; vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), p = at.xyz; vec2 s = vec2(at.w);
        if (how.x > .5) { float l = fract(uT * .11 + how.w); p += vec3(.9 * l * l + .12 * sin(uT * .9 + how.z * 9. + l * 5.), 3.4 * l, .5 * l * l); s *= .35 + 1.1 * l; vA = how.y * smoothstep(0., .12, l) * (1. - l) * (1. - l * .3); } else { p.x += .8 * sin(uT * .13 + how.z * 9.); s *= vec2(1.6, .55); vA = how.y; }
        vec4 w = vec4(p + rt * position.x * s.x + vec3(0., 1., 0.) * position.y * s.y, 1.); float d = distance(w.xyz, cameraPosition); vA *= smoothstep(12., 26., d) * smoothstep(84., 60., d); vW = w.xyz; vE = d; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${AIR} uniform sampler2D uNoise; uniform float uT; uniform vec3 uUp; varying vec2 vQ; varying vec4 vH; varying float vA, vE; varying vec3 vW; void main() { float r = length(vQ), smoke = step(.5, vH.x); vec2 q = vQ * mix(.16, .13, smoke) + vH.z * 7.; float a = texture2D(uNoise, q + vec2(uT * .010, -uT * .02 * smoke)).r, k = smoothstep(1., .25, r + (a - .5) * .9) * vA;
        vec3 A = air(normalize(vW - cameraPosition)), c = mix(A * 1.18, mix(uHaze * .75, uUp * .42, .45 + .4 * vQ.y * smoke + .3 * (a - .5)), smoke); c = mix(c, A, fog(vE) * smoke); gl_FragColor = vec4(c, k); ${OUT} }` }));
    this.mesh.name = 'mist';
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, size: number, kind: 0 | 1, k: number, own: number, way = 0) { if (this.n >= this.most) return; this.at.setXYZW(this.n, x, y, z, size); this.how.setXYZW(this.n++, kind, k, own, way); }
  end() { this.geo.instanceCount = Math.max(1, this.n); if (!this.n) this.how.setXYZW(0, 0, 0, 0, 0); this.at.needsUpdate = this.how.needsUpdate = true; }
}
