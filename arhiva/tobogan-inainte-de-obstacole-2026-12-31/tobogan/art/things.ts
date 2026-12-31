/**
 * What comes at him: the trunk, the pearl with its tail of light, and the few signs that say when: a golden line at the height of the claw, a ring of light that closes round the hero as the pearl arrives. Waves are water (water.ts).
 * Gold = coming at him, light blue = thrown back by him.
 */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshPhysicalMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { clamp, ease, HUE, light, u } from '../../comun/fx/glsl.ts';
import { GUIDE } from '../../comun/fx/guides.ts';
import { material } from '../../comun/load.ts';
import { PEARL } from '../tuning.ts';
import type { SlideView, Thing } from '../types.ts';
import type { Air } from '../view/part.ts';
import { ball, trunk } from './stone.ts';

const TAIL = 26;
export class Things {
  readonly root = new Group(); private readonly logs: Group[] = []; private readonly pearl: Mesh; private readonly halo: Mesh; private readonly ring: Mesh; private readonly line: Mesh; private readonly tail: Mesh; private readonly at = new Float32Array((TAIL + 1) * 6); private readonly past: Vector3[] = []; private readonly hu = { c: u(new Color()), k: u(0), t: u(0) }; private readonly ru = { k: u(0), t: u(0), a: u(0) }; private readonly lu = { a: u(0), side: u(1), t: u(0), k: u(0) }; private readonly tu = { c: u(new Color()), a: u(0) }; private shown = -1; private spin = 0; private was = ''; private tailA = 0;
  constructor() {
    this.root.name = 'things'; const wood = trunk(); for (let i = 0; i < 2; i++) { const g = new Group(), m = new Mesh(wood, material('paint')); m.castShadow = true; m.receiveShadow = true; m.scale.setScalar(1.05); g.add(m); g.visible = false; this.root.add(g); this.logs.push(g); }
    this.pearl = new Mesh(ball(PEARL.size, 36), new MeshPhysicalMaterial({ color: new Color('#fff6f2'), roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.8, iridescenceIOR: 1.5, sheen: 0.5, sheenColor: new Color('#ffd9e8'), envMapIntensity: 1.9, emissive: new Color('#bcd6e6'), emissiveIntensity: 0.22 })); this.pearl.castShadow = true; this.root.add(this.pearl);
    const flat = (n: number, m: ShaderMaterial, order: number) => { const x = new Mesh(new PlaneGeometry(n, n), m); x.renderOrder = order; x.frustumCulled = false; this.root.add(x); return x; }, V = 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
    this.halo = flat(3.4, light(this.hu, V, 'uniform vec3 c; uniform float k, t; varying vec2 q; void main() { float r = length(q); if (r > 1.) discard; vec4 o = vec4(0.); add(o, c, k * (.55 * exp(-r * 4.2) + .5 * smoothstep(.05, 0., abs(r - .30))) * smoothstep(1., .5, r)); gl_FragColor = o; }'), 6);
    this.ring = flat(6.4, light(this.ru, V, 'uniform float k, t, a; varying vec2 q; void main() { float r = length(q) * 3.2, R = mix(1.28, 3., k), w = .035 + .05 * k; vec4 o = vec4(0.); over(o, vec3(.62, .97, 1.), a * smoothstep(w, w * .3, abs(r - R))); add(o, vec3(.3, .85, 1.), a * .35 * exp(-abs(r - R) * 9.)); gl_FragColor = o; }', { depth: false }), 7);
    this.line = flat(1, light(this.lu, V, 'uniform float a, side, t, k; varying vec2 q; void main() { float x = q.x * side, e = smoothstep(1., .55, abs(q.x)), w = .16 + .12 * x; vec4 o = vec4(0.); over(o, GOLD, a * e * smoothstep(w, w * .3, abs(q.y)) * (.35 + .65 * smoothstep(-.3, .2, x + k * 2. - 1.))); add(o, DEEP, a * e * .5 * exp(-abs(q.y) * 4.)); gl_FragColor = o; }'), 7);
    const g = new BufferGeometry(), idx: number[] = [], k = new Float32Array((TAIL + 1) * 4); for (let i = 0; i <= TAIL; i++) { k.set([i / TAIL, -1, i / TAIL, 1], i * 4); if (i < TAIL) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } g.setIndex(idx); g.setAttribute('position', new BufferAttribute(this.at, 3).setUsage(DynamicDrawUsage)); g.setAttribute('k', new BufferAttribute(k, 2));
    this.tail = new Mesh(g, new ShaderMaterial({ uniforms: this.tu, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: 'attribute vec2 k; varying vec2 q; void main() { q = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float a; varying vec2 q; void main() { float e = abs(q.y), f = (1. - q.x) * (1. - q.x), o = a * f * smoothstep(1., .5, e); vec3 x = mix(c, vec3(1.), smoothstep(.55, .1, e) * .8 * f); gl_FragColor = vec4(x * o, o * .7); }' })); this.tail.renderOrder = 6; this.tail.frustumCulled = false; this.root.add(this.tail);
  }
  reset() { this.shown = -1; this.past.length = 0; this.was = ''; this.tailA = 0; }
  update(v: SlideView, a: Air, dt: number) {
    let n = 0; this.spin += dt; const cam = a.camera, y = (z: number) => a.way.y(z), h = v.hero;
    for (const o of v.things) if (o.what === 'log' && n < 2) { const g = this.logs[n++], up = o.state === 'warn'; g.visible = o.k > 0.18 && o.z < 5; const fall = up ? ease((o.k - 0.18) / 0.27) : 1, bob = 0.08 * Math.sin(a.t * 5); g.position.set(o.x + a.way.x(o.z) + (up ? o.side * 0.6 : 0), a.way.y(o.z) + 0.32 + bob + (up ? 1.6 + 1.2 * fall : Math.max(0, 1.7 - (o.k - 0.46) * 9)), o.z); g.rotation.set(0.25 * Math.sin(a.t * 3), o.side > 0 ? 0.13 : Math.PI - 0.13, (up ? o.side * 0.5 * fall : 0) + 0.05 * Math.sin(a.t * 4)); g.scale.setScalar(up ? 0.4 + 0.6 * fall : 1); }
    for (; n < 2; n++) this.logs[n].visible = false;
    // the pearl
    let p: Thing | null = null; for (const o of v.things) if (o.what === 'pearl' && (!p || o.state !== 'sunk')) p = o; const q = this.pearl, show = !!p && !(p.state === 'sunk' && p.y < -0.8) && !(p.state === 'warn' && p.nth < 2 && p.k < 0.04) && p.z < 3; q.visible = show; this.halo.visible = show; let ring = 0;
    if (p && show) {
      const back = p.state === 'back', mine = back || p.state === 'sunk'; q.position.set(p.x + a.way.x(p.z), y(p.z) + p.y, p.z); if (p.state === 'warn' && p.nth < 2) q.scale.setScalar(ease(p.k / 0.12)); else q.scale.setScalar(1); q.rotation.set(this.spin * 5, this.spin * 2, 0); this.halo.position.copy(q.position); this.halo.quaternion.copy(cam.quaternion); this.hu.c.value.copy(mine ? HUE.ice : HUE.gold); this.hu.k.value = p.state === 'warn' ? 0.55 * p.k : p.state === 'sunk' ? 0 : 0.8; this.hu.t.value = a.t;
      if (p.state === 'come') { const k = clamp(p.left / 1.0); ring = (1 - ease((k - 0.75) / 0.25)) * GUIDE.strength * (h.shield ? 0.25 : 1); this.ru.k.value = k; }
      const key = `${p.id}${back}`; if (key !== this.was) { this.was = key; this.past.length = 0; } this.tu.c.value.copy(mine ? HUE.ice : HUE.gold); this.tailA = p.state === 'come' || back || p.nth > 1 && p.state === 'warn' ? 1 : 0; if (dt > 0) { this.past.unshift(q.position.clone()); if (this.past.length > TAIL + 1) this.past.length = TAIL + 1; }
    } else { this.tailA = Math.max(0, this.tailA - dt * 6); }
    this.ribbon(cam.position); this.ring.visible = ring > 0.01; this.ru.a.value = ring; if (this.ring.visible) { this.ring.position.copy(a.hero.guard); this.ring.position.y = y(0) + h.y + 1.05; this.ring.quaternion.copy(cam.quaternion); }
    // the height of the claw
    const c = v.things.find((o) => o.what === 'claw' && (o.state === 'warn' || o.state === 'come')), k = c ? ease((c.k - 0.45) / 0.15) * (c.k > 0.8 ? 0.7 : 1) : 0; this.line.visible = k > 0.01; if (c) { this.lu.a.value = k * GUIDE.strength; this.lu.side.value = c.side; this.lu.k.value = c.k; this.line.position.set(0, y(-0.8) + 1.72, -0.9); this.line.scale.set(6.4, 0.55, 1); }
  }
  private ribbon(eye: Vector3) {
    const L = this.past, n = L.length; this.tu.a.value = this.tailA; this.tail.visible = n > 2 && this.tailA > 0.01; if (!this.tail.visible) return; for (let i = 0; i <= TAIL; i++) { const j = Math.min(i, n - 1), p = L[j]; D.copy(L[Math.max(0, j - 1)]).sub(L[Math.min(n - 1, j + 1)]); W.copy(eye).sub(p).cross(D).normalize().multiplyScalar(PEARL.size * 0.8 * (1 - i / TAIL) * (i > n - 1 ? 0 : 1)); this.at.set([p.x - W.x, p.y - W.y, p.z - W.z, p.x + W.x, p.y + W.y, p.z + W.z], i * 6); } this.tail.geometry.attributes.position.needsUpdate = true;
  }
}
const D = new Vector3(), W = new Vector3();
