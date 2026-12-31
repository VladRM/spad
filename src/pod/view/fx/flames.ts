/**
 *   Fan   the crescent of a burning swing: a curved blade of fire that flies down the road through a whole streak, one smooth shape in clear layers with tongues that lick back from it, two echoes behind it, and the burning line it leaves on the tiles
 * Same look as the single tongues (tongues.ts): flame() of flame-look.ts over a smooth depth, nothing speckled.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { HEAT, over } from '../../../solar/view/fx/fire.ts';
import { FLAME } from './flame-look.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** 0..1: pointed tongues side by side, each with its own height; x runs along the edge. */
const LICKS = `
  float h1(float n) { return fract(sin(n * 91.345 + 3.1) * 47453.55); }
  float licks(float x, float t) { float o = 0.; for (int i = 0; i < 2; i++) { float X = x * (i == 0 ? 1. : 1.7) + float(i) * .43, c = floor(X), u = fract(X), r = h1(c + float(i) * 17.), a = .62 + .2 * sin(t * 6. + r * 40.); o = max(o, (i == 0 ? 1. : .62) * (.45 + .55 * r) * (.8 + .2 * sin(t * 11. + r * 23.)) * pow(u < a ? u / a : (1. - u) / (1. - a), 1.9)); } return o; }`;

/** Half the width of the crescent (the whole road), its height at the middle, how much its ends trail. */
const WIDE = 2.75, HIGH = 0.95, BOW = 2.3, ECHOES = 3;
export class Fan {
  private readonly u = { time: v(0), turn: v(0) };
  private readonly at = new InstancedBufferAttribute(new Float32Array(ECHOES * 4), 4); private readonly past = Array.from({ length: ECHOES }, () => new Vector3());
  /** A curved wall, hollow towards the eye; low ends far behind its middle. `at.w`: 1 the blade itself, less for its echoes. */
  readonly mesh: Mesh;
  private readonly fu = { time: this.u.time, a: v(new Vector3()), b: v(new Vector3()), power: v(0) };
  /** The line it burns on the tiles. */
  readonly line = new Mesh(new PlaneGeometry(1, 1, 1, 24), over(this.fu, `uniform vec3 a, b; varying vec2 q; varying float far; void main() { q = vec2(position.x * 2., position.y + .5); vec3 p = mix(a, b, q.y); far = length(b - a); p.x += position.x * 2.3; p.y = .07; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `${HEAT} ${FLAME} ${LICKS} uniform float time, power; varying vec2 q; varying float far; void main() { float y = abs(q.x), side = q.x < 0. ? 7. : 0., w = (.24 + .30 * licks(q.y * far * .34 + side + time * 1.1, time)) * power * smoothstep(0., .06, q.y) * smoothstep(1.02, .9, q.y), f = w - y, a = smoothstep(0., .05, f), g = .42 * exp(-y * 3.4) * smoothstep(1., .5, y) * power * smoothstep(0., .1, q.y) * smoothstep(1., .96, q.y); if (a + g < .01) discard;
      vec4 c = show(flame(clamp(f * 2.1, 0., 1.)), a), s = show(gold(.18), g); gl_FragColor = c + s * (1. - a) * vec4(1., 1., 1., .5); }`, { pull: 5 }));
  constructor() {
    const g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2, 28, 4); g.index = q.index; g.setAttribute('position', q.attributes.position); this.at.setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.instanceCount = ECHOES;
    this.mesh = new Mesh(g, over(this.u, `attribute vec4 at; uniform float turn; varying vec2 q; varying float s1; void main() { q = position.xy; s1 = at.w; float a = q.x * 1.15, c = cos(turn), s = sin(turn), e = sin(a) / sin(1.15); vec2 side = vec2(-c, s), up = vec2(s, c); if (up.y < 0.) up = -up; float y = q.y * ${HIGH.toFixed(2)} + .32 * (1. - q.x * q.x);
      vec3 p = at.xyz + vec3(side * e * ${WIDE.toFixed(2)} + up * y, (cos(a) - 1.) * ${BOW.toFixed(2)} - .35 * q.y); vec4 m = viewMatrix * vec4(p, 1.); if (at.w <= 0.) m = vec4(2., 2., 2., 1.); gl_Position = projectionMatrix * m; }`,
      `${HEAT} ${FLAME} ${LICKS} uniform float time; varying vec2 q; varying float s1; void main() {
        float e = 1. - q.x * q.x, w = .34 * pow(e, .8), y = q.y + .42, top = w + (.72 + .30 * (1. - s1)) * licks(q.x * 4.2 - sign(q.x) * time * 1.6 + 20. + s1 * 9., time) * pow(e, .6), up = y > 0. ? top - y : top, low = w * .42 + min(y, 0.), f = min(up * .8, low * 1.5 + max(y, 0.) * 1.2), a = smoothstep(0., .035, f) * min(1., s1 * 1.6); if (a < .01) discard;
        // hottest along its sharp front edge, cooler towards the tips of the tongues
        float h = clamp(f * 2.6, 0., 1.) * (1. - smoothstep(w * .3, top + .02, y)) - .35 * (1. - s1); h = max(h, .9 * smoothstep(.0, .05, f) * (1. - smoothstep(w * .1, w * .75, abs(y + w * .12))) * step(.95, s1)); gl_FragColor = show(flame(max(h, .03)), a); }`)); this.mesh.frustumCulled = this.line.frustumCulled = false; this.mesh.renderOrder = 9; this.line.renderOrder = 3; this.clear();
  }
  /** On its way now. power: 1..0 as it burns out; from: where the burning line begins. */
  set(at: Vector3, from: Vector3, turn: number, power: number, first: boolean, t: number) {
    const P = this.past; if (first) for (const p of P) p.copy(at); for (let i = ECHOES - 1; i > 0; i--) P[i].lerp(P[i - 1], 0.4); P[0].copy(at); this.u.time.value = t; this.u.turn.value = turn;
    // the oldest is drawn first
    for (let i = 0; i < ECHOES; i++) { const p = P[i], far = P[0].z - p.z; this.at.setXYZW(ECHOES - 1 - i, p.x, p.y, p.z, i && far < 0.25 ? 0 : power * (i ? 0.72 - 0.2 * i : 1)); } this.at.needsUpdate = true; this.mesh.visible = power > 0.01;
    this.fu.a.value.copy(from); this.fu.b.value.copy(at);
  }
  burn(power: number, t: number) { this.fu.power.value = power; this.u.time.value = t; this.line.visible = power > 0.02; }
  hide() { this.mesh.visible = false; }
  clear() { this.mesh.visible = this.line.visible = false; }
}
