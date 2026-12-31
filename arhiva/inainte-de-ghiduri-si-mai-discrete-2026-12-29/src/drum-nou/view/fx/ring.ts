/** "Now!": a ring of the player's light round somebody who can be struck. It runs empty with the time, beats at every hit, and never lies over the figure: drawn at his depth, hollow; below the floor it bends onto the stones. */
import { BufferAttribute, BufferGeometry, Mesh, Vector3, type IUniform, type PerspectiveCamera } from 'three';
import { clamp, damp, light, u, type U } from '../../../act/view/fx/glsl.ts';
import { GUIDE } from '../../../act/view/fx/guides.ts';

const SEG = 72;
const V = `
  uniform vec3 mid; uniform float rad, floor1; varying vec2 q; void main() { q = position.xy; float a = q.x * TAU, r = rad * mix(.80, 1.24, q.y); vec3 x = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), w = mid + (x * sin(a) + y * cos(a)) * r;
  if (w.y < floor1) w = cameraPosition + (w - cameraPosition) * (cameraPosition.y - floor1) / max(.05, cameraPosition.y - w.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const F = `
  varying vec2 q; uniform float k, beat, fade, time, full;
  void main() {
    float r = mix(.80, 1.24, q.y), aa = fwidth(r) * 1.3, w = ${(0.072 * GUIDE.line).toFixed(3)} + .02 * beat, late = smoothstep(.3, .06, k) * (1. - full), on = step(abs(fract(q.x + .5) - .5) * 2., k); vec4 o = vec4(0.);
    over(o, NIGHT, .62 * band(r, .955 - w, 1.05, .02)); over(o, ICE, .28 * band(r, 1. - w, 1., aa)); over(o, mix(ICE, vec3(1.), max(late, .25 + .7 * beat)), on * band(r, 1. - w, 1., aa)); add(o, ICE, on * (.18 + .2 * beat) * exp(-abs(r - .97) * 15.) * smoothstep(1.24, 1.1, r) * smoothstep(.80, .86, r));
    float a = fract(q.x * 4. + .5) - .5, sp = abs(a) / 4. * TAU * r, d = max(sp - (r - 1.045) * .62, r - 1.19 + .04 * sin(time * 9.)); over(o, NIGHT, .6 * smoothstep(.03, 0., d)); over(o, vec3(1.), smoothstep(aa, -aa, d)); gl_FragColor = o * fade * ${GUIDE.strength.toFixed(3)};
  }`;
export class ChanceRing {
  readonly mesh: Mesh; private readonly u: U; private seen = 0; private age = 0; private readonly at = new Vector3();
  constructor(time: IUniform<number>) {
    const g = new BufferGeometry(), p: number[] = [], idx: number[] = []; for (let i = 0; i <= SEG; i++) { p.push(i / SEG, 0, 0, i / SEG, 1, 0); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx);
    this.u = { mid: u(this.at), rad: u(1), floor1: u(0.06), k: u(1), beat: u(0), fade: u(0), full: u(0), time }; this.mesh = new Mesh(g, light(this.u, V, F, { pull: 4 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  hit() { this.u.beat.value = 1; }
  /** full: it waits for the player and does not run empty. */
  update(on: boolean, at: Vector3, rad: number, k: number, full: boolean, camera: PerspectiveCamera, dt: number) {
    if (!full) { on &&= k > 1 - GUIDE.lasts; k = (k - 1 + GUIDE.lasts) / GUIDE.lasts; }   // it runs empty a little before the chance does
    if (on) { if (!this.seen) { this.age = 0; this.at.copy(at); this.u.rad.value = rad; } this.at.lerp(at, 1 - Math.exp(-dt * 26)); this.u.k.value = clamp(k); this.u.full.value = full ? 1 : 0; this.seen = 1; this.age += dt; } else this.seen = Math.max(0, this.seen - dt / GUIDE.out);
    void camera; this.u.beat.value = damp(this.u.beat.value as number, 0, 8, dt); this.u.fade.value = this.seen * clamp(this.age * 9, 0.15, 1); this.u.rad.value = rad ? rad * (1 + 0.2 * Math.exp(-this.age * 13) + 0.03 * (this.u.beat.value as number) + (full ? 0.02 * Math.sin(this.age * 5) : 0)) : this.u.rad.value; this.mesh.visible = this.seen > 0;
  }
  clear() { this.seen = 0; this.mesh.visible = false; }
}
