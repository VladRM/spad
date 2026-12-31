/** His fire: the wave that runs before him over the floor, the ball, the breath. All three from the clocks of the rules; the breath and the ball are those of src/solar, the wave is new: sculpted tongues in three rows, low, as wide as the bridge. */
import { DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { clamp, ease, lerp } from '../../comun/fx/glsl.ts';
import { FLAME } from '../../pod/view/fx/flame-look.ts';
import { Halos } from '../../solar/view/fx/blast.ts';
import { Jet } from '../../solar/view/fx/breath.ts';
import { HEAT } from '../../solar/view/fx/fire.ts';
import { Sun } from '../../solar/view/fx/suns.ts';
import type { DawnView } from '../types.ts';
import { COME, type Dragon } from './dragon.ts';

const ROWS = 4, WIDE = 3.75, V = new Vector3(), W = new Vector3(), D = new Vector3();
export class Fire {
  readonly root = new Group(); private readonly ball = new Sun(); private readonly jet = new Jet(); private readonly halos = new Halos(16); private readonly wave: Mesh; private readonly u = { t: { value: 0 }, k: { value: 0 } }; /** where the wave is; NaN: there is none */ waveZ = NaN; readonly ballAt = new Vector3(); private readonly from = new Vector3(0, 6, 20); private flying = false;
  constructor() {
    const q = new PlaneGeometry(2 * WIDE, 1, 60, 1).translate(0, 0.5, 0), g = new InstancedBufferGeometry(); g.index = q.index; for (const k of ['position', 'uv'] as const) g.setAttribute(k, q.attributes[k]!); g.setAttribute('row', new InstancedBufferAttribute(new Float32Array([3, 2, 1, 0]), 1)); g.instanceCount = ROWS;
    this.wave = new Mesh(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, premultipliedAlpha: true,
      vertexShader: `attribute float row; uniform float t, k; varying vec2 p; varying float r, top; float tongue(float x) { return pow(abs(sin(x)), 1.6); }
        void main() { r = row; float x = position.x, w = x * 1.25 + row * 1.9; top = (.42 + .58 * tongue(w - t * (2.1 + .5 * row)) * (.7 + .3 * sin(x * .8 + t * 3. + row)) + .16 * sin(x * 3.7 + t * 9. + row * 2.)) * (1.25 - .16 * row) * k; p = vec2(x, uv.y); vec3 q = vec3(x + .16 * uv.y * sin(t * 7. + x * 2. + row), uv.y * 1.35, .30 * row + .25 * sin(x * .9 + row + t * 1.4) + .35 * uv.y * uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
      fragmentShader: `${HEAT} ${FLAME} varying vec2 p; varying float r, top; uniform float k; void main() { float side = smoothstep(${WIDE.toFixed(2)}, ${(WIDE - 0.5).toFixed(2)}, abs(p.x)), f = top * side - p.y; if (f < 0.) discard; float h = clamp(f * (1.15 + .12 * r) - .05 * r + .02, 0., 1.); gl_FragColor = show(flame(h), smoothstep(0., .05, f) * (r < .5 ? .97 : .9)); }` })); this.wave.frustumCulled = false; this.wave.renderOrder = 6; this.wave.visible = false;
    this.root.add(this.wave, this.ball.volume.mesh, this.jet.volume.mesh, this.jet.embers, this.halos.mesh);
  }
  reset() { this.wave.visible = false; this.ball.off(); this.jet.off(); this.flying = false; this.waveZ = NaN; this.halos.begin(); this.halos.end(); }
  warm() { for (const o of this.root.children) o.visible = true; }
  update(v: DawnView, dragon: Dragon, hero: Vector3, thrower: Vector3 | null, t: number, dt: number) {
    const d = v.dragon, u = this.u; u.t.value = t; this.halos.begin();
    // ── the wave: at his feet exactly at the touch
    const l = d.ask === 'skim' ? d.left : d.was === 'skim' ? -d.gone : 9, on = v.part < 2 && l < 2.3 && l > -0.7; this.wave.visible = on; this.waveZ = on ? COME * l : NaN;
    if (on) { const k = ease((2.3 - l) / 0.5) * (1 - ease((-l - 0.35) / 0.35)); u.k.value = k; this.wave.position.set(0, 0.02, this.waveZ); this.wave.rotation.y = Math.PI; for (let i = -1; i < 2; i++) this.halos.add(V.set(i * 2.5, 0.4, this.waveZ), 3.2, 0.32 * k, 0.5); }
    // ── between his teeth it gathers
    if (dragon.heat > 0.02) { dragon.mouth(V); this.halos.add(V, 1.2 + 3.2 * dragon.heat, 0.9 * dragon.heat * (0.9 + 0.1 * Math.sin(t * 37)), 0.7); }
    // ── the ball: from his mouth to the shield, and back
    const b = v.ball; if (b.act === 'fly') { if (!this.flying) { this.flying = true; if (thrower) this.from.copy(thrower); else dragon.mouth(this.from); } const all = Math.max(0.2, b.since + b.left), k = clamp(b.since / all); W.set(hero.x, 1.25, hero.z + 0.9); this.ballAt.lerpVectors(this.from, W, k); this.ballAt.y += (v.part === 2 ? 0.8 : 1.1) * Math.sin(Math.PI * k); D.copy(W).sub(this.from).normalize(); this.ball.set(this.ballAt, D, v.part === 2 ? 0.42 : 0.72, 3.4, false, t); this.halos.add(this.ballAt, 3, 0.55, 0.6); }
    else if (b.act === 'back' && b.since < 0.55) { this.flying = false; if (thrower) V.copy(thrower); else dragon.head(V); const k = clamp(b.since / 0.5); W.set(hero.x, 1.35, hero.z + 0.9); this.ballAt.lerpVectors(W, V, k); D.copy(V).sub(W).normalize(); this.ball.set(this.ballAt, D, 0.75, 5, true, t); this.halos.add(this.ballAt, 3.4, 0.7, 0.7, true); }
    else { this.flying = false; this.ball.off(); }
    // ── the breath: it breaks on the ball of light round his shield
    const j = v.jet, soon = d.ask === 'jet' && d.left < 0.33 ? 0.33 - d.left : j >= 0 ? 0.33 + j : -1; if (soon >= 0 && soon < 1.75) { dragon.mouth(V); const len = Math.max(4, Math.hypot(V.x - hero.x, V.z - hero.z)), dx = (hero.x - V.x) / len, dz = (hero.z - V.z) / len, front = soon * len / 0.33, tail = Math.max(-1, (soon - 1.2) * 60); this.jet.set(V, dx, dz, len, 4, 1.1, front, tail, W.set(hero.x, 0, hero.z), true, v.hero.shield, t, dt); this.halos.add(V, 4, 0.7, 0.8); if (v.hero.shield && front > len) this.halos.add(W.set(hero.x, 1.1, hero.z + 1.1), lerp(2, 2.6, Math.sin(t * 40) * 0.5 + 0.5), 0.6, 0.9); } else this.jet.off();
    this.halos.end();
  }
}
