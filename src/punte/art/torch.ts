/** The torch the thief throws, and the clear bubble of the shield that sends it home. Always of the same size. */
import { CustomBlending, DoubleSide, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, PointLight, ShaderMaterial, Vector3, type PerspectiveCamera } from 'three';
import { damp, light, u } from '../../comun/fx/glsl.ts';
import { LICK, licks } from '../../pod/art/fire-look.ts';
import type { BridgeEvent, BridgeView } from '../types.ts';
import { thingMaterial } from './things-mat.ts';
import { shapeOf } from './things.ts';

const EYE = new Vector3();
export class Torch {
  readonly root = new Group(); private readonly stick = new Group(); private readonly fire: Mesh; private readonly t = { value: 0 }; private readonly ice = { value: 0 }; readonly lamp = new PointLight('#ff9a3a', 0, 9, 1.6);
  constructor() {
    this.fire = new Mesh(new PlaneGeometry(1.25, 1.39), new ShaderMaterial({ uniforms: { time: this.t, ice: this.ice, licks: { value: licks() } }, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: 'varying vec2 q; void main() { q = position.xy / .66; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // curled tongues on a round belly (src/pod/art/fire-look.ts), two layers: a red one that runs on, a bright one before it; sent home it burns in the blue of the shield
      fragmentShader: `varying vec2 q; uniform float time, ice; ${LICK}
        vec4 coat(float size, float t, float seed, float warm) { vec2 p = q + vec2(.05 * sin(q.y * 5. - t * 9.), .34); float up = p.y > 0. ? p.y / (1.22 * size) : -p.y / (.34 * size), wide = p.y > 0. ? mix(.40, .16, clamp(up, 0., 1.)) : .40, e = length(vec2(p.x / (wide * size * 1.25), up)); e = clamp(e * .92, 0., 1.4); float f = lick(e, vec2(p.x * 1.5, p.y * 1.25), t * 1.7, seed), a = smoothstep(0., fwidth(f) * 1.3 + .02, f) * (1. - smoothstep(.96, 1.15, e)); return vec4(burn(clamp(f * .62 + warm, 0., 1.)), a); }
        void main() { vec4 b = coat(1., time * .8, .37, .02), c = coat(.78, time, .11, .40); vec3 col = mix(b.rgb, c.rgb, c.a); float a = max(b.a, c.a), l = dot(col, vec3(.35, .5, .15)); col = mix(col, mix(vec3(.02, .22, .80), vec3(.70, 1., 1.), smoothstep(.08, .75, l)), ice); float r = length((q + vec2(0., .1)) / vec2(.95, 1.02)), glow = exp(-r * 3.2) * smoothstep(1., .55, r) * (1. - a); if (a + glow < .004) discard;
          vec3 g = mix(vec3(1., .36, .08), vec3(.10, .55, 1.), ice); gl_FragColor = vec4(linearToOutputTexel(vec4(col, 1.)).rgb * a + g * glow * .62, a + glow * .06); }` })); this.fire.renderOrder = 7; this.root.add(this.stick, this.fire, this.lamp); this.root.visible = false;
  }
  /** Wood, rope, a basket of bronze with glowing cloth in it (blender/punte_lucruri.py). */
  async load() { if (this.stick.children.length) return; const m = new Mesh(await shapeOf('torch'), thingMaterial()); m.castShadow = true; m.position.y = -0.1; this.stick.add(m); }
  update(v: BridgeView, t: number, camera: PerspectiveCamera) { const s = v.shot; this.root.visible = !!s; this.lamp.intensity = s ? 6 : 0; if (!s) return; this.t.value = t % 600; this.root.position.set(s.x, s.act === 'fall' ? s.y - 6 * s.since * s.since : s.y, s.z); this.stick.rotation.set(s.act === 'back' ? -t * 22 : t * 9, 0, 0.4); this.fire.quaternion.copy(camera.quaternion); this.fire.position.set(0, 0.5, 0).applyQuaternion(this.stick.quaternion); this.fire.position.y += 0.14; this.fire.position.addScaledVector(EYE.copy(camera.position).sub(this.root.position).normalize(), 0.3); this.ice.value = s.act === 'back' ? 1 : 0; this.lamp.color.set(s.act === 'back' ? '#7fe6ff' : '#ff9a3a'); this.fire.scale.setScalar(s.act === 'fall' ? Math.max(0, 1 - s.since * 2.4) : 1); }
}
export class Bubble {
  readonly mesh: Mesh; private readonly u = { t: u(0), on: u(0), hit: u(0) }; private on = 0; private hit = 9;
  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(4.4, 4.4), light(this.u, 'varying vec2 q; void main() { q = position.xy / .66; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform float t, on, hit; varying vec2 q; void main() { float R = 1.2 * (1. + .10 * exp(-hit * 9.) * sin(hit * 40.)), r = length(q), a = atan(q.y, q.x), k = r / R, h = exp(-hit * 5.5); if (r > 2.2) discard; vec4 o = vec4(0.);
      float in_ = smoothstep(1.02, .97, k), rim = smoothstep(.045, .0, abs(k - 1.)), soft = exp(-abs(k - 1.) * 9.), shine = smoothstep(.55, 1., k) * in_; over(o, vec3(.10, .62, .86), in_ * (.08 + .30 * shine * shine + .16 * h)); add(o, vec3(.45, .95, 1.), .55 * soft * (.6 + h)); over(o, mix(vec3(.62, .97, 1.), vec3(1.), .6), rim); add(o, vec3(.7, 1., 1.), h * 1.1 * pow(.5 + .5 * sin(a * 11. + sin(a * 5.) * 2.), 7.) * smoothstep(1.75, .3, k)); add(o, vec3(1.), h * exp(-k * k * 7.) * .9); gl_FragColor = o * on * step(.001, on); }`, { depth: true })); this.mesh.renderOrder = 8; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  reset() { this.on = 0; this.hit = 9; } onEvent(e: BridgeEvent) { if (e.type === 'reflect') this.hit = 0; }
  update(v: BridgeView, chest: Vector3, t: number, dt: number, camera: PerspectiveCamera) { this.hit += dt; const want = v.hero.shield ? 1 : 0; this.on = damp(this.on, want, want ? 40 : 14, dt); const q = this.u; q.t.value = t; q.hit.value = this.hit; q.on.value = Math.max(this.on, Math.exp(-this.hit * 5) * 0.9); this.mesh.visible = q.on.value > 0.02; this.mesh.position.set(v.hero.x, 1.0 + v.hero.y * 0.8, v.hero.z + 0.45); this.mesh.position.lerp(chest, 0.2); this.mesh.quaternion.copy(camera.quaternion); this.mesh.scale.setScalar(0.55 + 0.45 * Math.min(1, this.on * 1.02)); }
}
