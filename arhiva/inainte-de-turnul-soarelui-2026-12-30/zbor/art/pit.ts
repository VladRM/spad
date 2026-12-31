/**
 * The way down. In the fall +z is down: there is no horizon, the eye looks into a funnel of evening clouds with the light of the falling sun at its bottom.
 *   funnel   behind everything: a sea of clouds far below that comes nearer for ever (three layers of the same noise, each grows and gives way to the next), gold in the middle, rose, violet, night at the rim
 *   puffs    painted heaps of cloud (those of the bridge) on the wall of the funnel, their lit heads towards the light; they rush up past him
 *   veil     clouds that close before the eye for a moment, behind him, so that he stays in sight: while the net has broken and the world tips over; and once more, of pure light, when the sun is caught. Under it the scenery is changed
 */
import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, BackSide, Vector2, Vector3 } from 'three';
import { clamp, ease } from '../../comun/fx/glsl.ts';
import { art } from '../../pod/art/sky-dome.ts';
import type { TownUniforms } from '../../pod/art/town-look.ts';
import { dice } from '../../solar/art/arena-sky.ts';
import type { FlightView } from '../types.ts';
import { LIFT, type Air, type Part } from '../view/part.ts';

const N = 84, LONG = 176, BEHIND = 8, PAL = `const vec3 GOLDEN = vec3(.98, .46, .14), ROSE = vec3(.86, .34, .36), VIOLET = vec3(.25, .12, .42), NIGHT = vec3(.045, .04, .17);
  vec3 depth(float a) { vec3 c = mix(GOLDEN, ROSE, smoothstep(.02, .26, a)); c = mix(c, VIOLET, smoothstep(.20, .62, a)); return mix(c, NIGHT, smoothstep(.55, 1.15, a)); }`;
export class Pit implements Part {
  readonly root = new Group(); /** the funnel is seen, the world with its horizon is not */ shown = false; /** 0..1 how far the sky has tipped over */ tip = 0; /** the evening after the fall */ end = false;
  private readonly u = { uRun: { value: 0 }, uMid: { value: new Vector3() }, uVeil: { value: 0 }, uLight: { value: 0 }, uAspect: { value: new Vector2(1.78, 1) }, uSun: { value: 1 } }; private readonly funnel: Mesh; private readonly puffs: Mesh; private readonly veil: Mesh; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private readonly list: { a: number; r: number; z: number; w: number; kind: number; turn: number }[] = []; private was = NaN; private open = 0;
  constructor(s: TownUniforms) {
    this.root.name = 'pit'; const shared = { ...s.u, ...this.u }, r = dice(57);
    this.funnel = new Mesh(new SphereGeometry(180, 32, 24), new ShaderMaterial({ uniforms: shared, side: BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uRun, uT, uSun; varying vec3 vD; ${PAL}
        void main() { vec3 d = normalize(vD); float a = acos(clamp(d.z, -1., 1.)); vec3 c = depth(a); vec2 q = d.xy / max(.12, d.z); float n = 0., n2 = 0., sum = 0.;
          for (int i = 0; i < 3; i++) { float f = uRun + float(i) / 3., k = fract(f), id = floor(f) + float(i) * 7.3, w = sin(3.1416 * k); w *= w; vec2 p = q * exp2(1.6 - 3.2 * k) * .30 + vec2(id * .37, id * .61); n += w * (texture2D(uGrain, p).r * .62 + texture2D(uGrain, p * 2.7 + .3).r * .38); n2 += w * (texture2D(uGrain, p - normalize(q + 1e-4) * .022).r * .62 + texture2D(uGrain, p * 2.7 + .3 - normalize(q + 1e-4) * .05).r * .38); sum += w; } n /= sum; n2 /= sum;
          float body = smoothstep(.36, .62, n), lit = clamp(.5 + (n - n2) * 7., 0., 1.); vec3 L = mix(vec3(1., .80, .56), vec3(.80, .46, .62), smoothstep(.05, .7, a)); c = mix(c * mix(.72, .55, smoothstep(0., .6, a)), mix(c, L, .30 + .55 * lit), body * smoothstep(1.35, .5, a) * .85);
          // the light at the bottom, and long rays from it
          float b = atan(d.y, d.x) / 6.2831853, ray = texture2D(uGrain, vec2(b * 5. + uT * .003, .37)).r * texture2D(uGrain, vec2(b * 9. - uT * .004, .81)).r; c += vec3(1., .66, .28) * uSun * (.10 * exp(-a * 9.) + .24 * exp(-a * 3.2) + smoothstep(.14, .44, ray) * .34 * exp(-a * 2.2) * smoothstep(.02, .14, a));
          gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}` })); this.funnel.renderOrder = 0.4;
    for (let i = 0; i < N; i++) { const near = i % 4 === 0; this.list.push({ a: i * 2.39996 + r() * 0.9, r: near ? 13 + 4 * r() : 19 + 17 * r(), z: (i + 0.8 * r()) / N * LONG, w: near ? 9 + 5 * r() : 17 + 13 * r(), kind: Math.floor(r() * 4), turn: (r() - 0.5) * 0.9 }); }
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); this.at = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); this.how = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = N;
    this.puffs = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, uShape: { value: art('clouds') } }, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `attribute vec4 at, how; uniform vec3 uMid; varying vec2 vUv, vP; varying float vA, vFar, vThin; void main() { vec3 c = vec3(uMid.x * .2 + cos(at.x) * at.y, uMid.y + sin(at.x) * at.y, at.z); float dist = c.z - cameraPosition.z; vP = position.xy + .5; vThin = smoothstep(3., 15., dist) * smoothstep(${LONG - BEHIND}., ${LONG - 60}., dist + ${BEHIND}.);
        /* its head looks towards the middle */ float t = at.x + 1.5708 + how.y; vec2 up = vec2(cos(t + 1.5708), sin(t + 1.5708)) , side = vec2(up.y, -up.x), size = vec2(at.w, at.w * .578); vec3 p = c + vec3(side * position.x * size.x + up * position.y * size.y, 0.); vFar = smoothstep(20., 150., dist); vA = acos(clamp(normalize(p - cameraPosition).z, -1., 1.));
        vec4 box = vec4(mod(how.x, 2.) * 768. + 12., 910. + floor(how.x / 2.) * 450., 744., 430.); vUv = vec2(box.x + vP.x * box.z, 1800. - box.y - box.w + vP.y * box.w) / vec2(1536., 1800.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); if (dist < 2.) gl_Position = vec4(0., 0., 9., 1.); }`,
      fragmentShader: `uniform sampler2D uShape; uniform float uSun; varying vec2 vUv, vP; varying float vA, vFar, vThin; ${PAL} void main() { vec4 t = texture2D(uShape, vUv); if (t.a < .02) discard; float v = t.r / t.a, thick = texture2D(uShape, vUv, 5.).a, high = smoothstep(.05, .85, vP.y); vec3 D = mix(vec3(.20, .11, .36), vec3(.36, .17, .42), high), L = mix(vec3(.95, .55, .50), vec3(1., .74, .50), high); vec3 c = mix(D, L, smoothstep(.55, .96, v) * (.25 + .75 * high)); c += vec3(1., .60, .28) * smoothstep(.95, .45, thick) * high * .55 * uSun; c = mix(c, depth(vA) * 1.1 + .02, .75 * vFar); gl_FragColor = vec4(c, t.a * smoothstep(.0, .22, vP.y + .06 * v) * vThin * .94);\n#include <colorspace_fragment>\n}` })); this.puffs.renderOrder = 2;
    this.veil = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: shared, transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; vec4 p = projectionMatrix * vec4(0., 0., -13., 1.); gl_Position = vec4(position.xy, p.z / p.w, 1.); }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uVeil, uLight, uT; uniform vec2 uAspect; varying vec2 q; void main() { vec2 p = q * uAspect; float r = length(p), n = 0., sum = 0.; for (int i = 0; i < 2; i++) { float f = uT * .55 + float(i) * .5, k = fract(f), w = sin(3.1416 * k); w *= w; vec2 z = p * exp2(.7 - 1.7 * k) * .26 + vec2(floor(f) * .37 + float(i) * .43, .2); n += w * (texture2D(uGrain, z).r * .62 + texture2D(uGrain, z * 2.9).r * .38); sum += w; } n /= sum; float a = smoothstep(1. - uVeil * 1.15, 1.25 - uVeil * 1.15, n * .55 + .45 * (1. - .35 * r)); vec3 c = mix(mix(mix(vec3(.40, .22, .52), vec3(.74, .42, .60), smoothstep(1.6, .1, r)), vec3(1., .80, .64), smoothstep(.36, .62, n)), mix(vec3(1., .82, .45), vec3(1., .97, .84), smoothstep(1.4, 0., r)), uLight); gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n}` })); this.veil.renderOrder = 8;
    for (const m of [this.funnel, this.puffs, this.veil]) { m.frustumCulled = false; m.visible = false; this.root.add(m); }
  }
  update(v: FlightView, a: Air, dt: number) {
    const f = v.flyer, u = this.u, sc = v.scene, falls = v.chapter === 2, leaving = v.chapter === 1 && sc > 0; let veil = 0, light = 0; u.uAspect.value.set(a.camera.aspect, 1);
    if (leaving) { this.tip = ease((sc - 0.46) / 0.44); this.shown = sc > 0.8; veil = ease((sc - 0.38) / 0.24); this.open = 1; } else if (falls && v.sun.state !== 'caught') { this.tip = 1; this.shown = true; this.open = Math.max(0, this.open - dt / 0.9); veil = ease(this.open); }
    else if (falls) { const k = sc || 1; light = 1; veil = k < 0.28 ? ease((k - 0.09) / 0.16) : 1 - ease((k - 0.32) / 0.18); this.shown = k < 0.28; this.end = k >= 0.28; this.tip = this.shown ? 1 : 0; } else { this.tip = 0; this.shown = false; this.open = 0; }
    if (!falls) this.end = false; this.funnel.visible = this.puffs.visible = this.shown; this.veil.visible = veil > 0.01; u.uVeil.value = veil; u.uLight.value = light; if (!this.shown) return;
    u.uRun.value += dt * (0.13 + 0.42 * (f.rush ?? 0)); u.uMid.value.set(0, LIFT + 0.4, f.z);
    const turn = Math.floor((f.z - BEHIND) / LONG * N); if (turn !== this.was) { this.was = turn; for (let i = 0; i < N; i++) { const n = turn + N - 1 - i, k = ((n % N) + N) % N, p = this.list[k]; this.at.setXYZW(i, p.a, p.r, p.z + Math.floor(n / N) * LONG, p.w); this.how.setXYZW(i, p.kind, p.turn, 0, 0); } this.at.needsUpdate = this.how.needsUpdate = true; }
  }
  reset() { this.shown = this.end = false; this.tip = this.open = 0; this.was = NaN; }
}
export const makePit = (s: TownUniforms) => new Pit(s);
