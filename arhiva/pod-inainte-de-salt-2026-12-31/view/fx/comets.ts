/**
 * Freed light on its way home: a light-blue shooting star, one whole ball with a small core and a long tail with a dark blue edge, so that it is seen before the bright sky. It leaves the flyer, hangs for a blink, then flies in one thin arc, slowly first, high over the road and down into its lamp; from lamp to lamp it hops.
 * Written once when it is born, moved by the graphics card alone; one draw call for all.
 */
import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, type Color, type IUniform } from 'three';
import { clamp, lerp, light } from '../../../comun/fx/glsl.ts';

const SEG = 28, /** seconds: the blink before it flies; how long the tail remembers */ HANG = 0.11, TAIL = 0.42;
/** place: x along (0 head .. 1 end), y across, z 1 = the ball. way: born, seconds of the flight, size, seconds of hanging. */
const V = `
  attribute vec3 place, from, c1, c2, to, tint; attribute vec4 way; uniform float time; varying vec2 q; varying vec3 c; varying float a1, ball, beat;
  vec3 at(float s) {
    if (s < way.w) { float h = clamp(s / max(way.w, .001), 0., 1.); return from + (c1 - from) * .16 * h * h * (2. - h); }
    float x = clamp((s - way.w) / way.y, 0., 1.), a = mix(way.w > 0. ? .16 : 0., 1., mix(x, x * x, .72)), b = 1. - a; vec3 p = from * b * b * b + c1 * 3. * b * b * a + c2 * 3. * b * a * a + to * a * a * a;
    vec3 p0 = from + (c1 - from) * .16; if (way.w > 0.) { float w = .16, v = 1. - w; p += (p0 - (from * v * v * v + c1 * 3. * v * v * w + c2 * 3. * v * w * w + to * w * w * w)) * (1. - x) * (1. - x); } return p; }
  void main() {
    float s = time - way.x, end = way.y + way.w; c = tint; q = place.xy; ball = place.z; beat = s; a1 = 1.; if (s < 0. || s > end + ${TAIL}) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (ball > .5) { vec4 m = viewMatrix * vec4(at(s), 1.); float r = way.z * .66 * min(1., .55 + s * 9.) * (1. + .07 * sin(s * 30.)) * (1. - smoothstep(end - .03, end + .05, s)); r *= clamp((-m.z - .8) / 2.6, 0., 1.); m.xy += q * r; gl_Position = projectionMatrix * m; return; }
    float x = s - q.x * ${TAIL}; vec4 m = viewMatrix * vec4(at(x), 1.), n = viewMatrix * vec4(at(x - .010), 1.), o = viewMatrix * vec4(at(x + .010), 1.); vec2 d = o.xy / -o.z - n.xy / -n.z; float l = length(d); d = l > 1e-5 ? vec2(-d.y, d.x) / l : vec2(0., 1.);
    float w = max(way.z * .17, .0085 * -m.z) * clamp((-m.z - .8) / 2.6, 0., 1.); a1 = smoothstep(0., .004, l) * (1. - smoothstep(end + .02, end + ${TAIL}, s)); m.xy += d * q.y * w; q.x = clamp(q.x * max(1., ${TAIL} / max(s, .01)), 0., 1.); gl_Position = projectionMatrix * m;
  }`;
const F = `
  varying vec2 q; varying vec3 c; varying float a1, ball, beat;
  void main() {
    vec4 o = vec4(0.);
    if (ball > .5) { float r = length(q); if (r > 1.) discard; float an = beat * 5., rim = smoothstep(1., .5, r);
      add(o, c, .62 * exp(-r * 4.4) * rim); over(o, vec3(.04, .26, .70), .60 * smoothstep(.46, .27, r)); over(o, mix(BLUE, c, .55), .8 * smoothstep(.34, .25, r)); over(o, mix(c, vec3(1.), .45), smoothstep(.265, .235, r)); over(o, vec3(1.), smoothstep(.20, .10, length(q - vec2(-.03, .035))));
      vec2 z = q - .44 * vec2(cos(an), sin(an) * .55); float t = max(0., 1. - abs(z.x) * 9.) * max(0., 1. - abs(z.y) * 9.); t += .8 * exp(-dot(z, z) * 900.); add(o, vec3(1.), t * t * .7); vec2 x4 = abs(q); float arm = max(smoothstep(.045, .0, x4.x + .035 * x4.y * 1.3) * smoothstep(.92, .2, x4.y), smoothstep(.045, .0, x4.y + .035 * x4.x * 1.3) * smoothstep(.92, .2, x4.x)); over(o, vec3(1.), .85 * arm); }
    else { // a crisp ribbon: full behind the head, running out in one long point; fine lines of white run along in it
      float f = 1. - q.x, w = pow(f, .85) * (1. - .25 * smoothstep(.12, 0., q.x)), y = abs(q.y) / max(w, .02), side = q.y / max(w, .02); over(o, vec3(.02, .22, .70), .72 * sqrt(f) * smoothstep(1., .84, y)); over(o, mix(BLUE, c, smoothstep(.0, .7, f)), min(1., 2.6 * f) * smoothstep(.80, .70, y));
      over(o, vec3(1.), .85 * f * smoothstep(.16, .06, abs(side - .34)) * smoothstep(1., .45, q.x)); over(o, vec3(1.), .55 * f * smoothstep(.10, .03, abs(side + .30)) * smoothstep(.75, .3, q.x)); over(o, vec3(1.), smoothstep(.55, .3, y) * smoothstep(.30, .0, q.x)); o *= a1; }
    gl_FragColor = o * smoothstep(0., .03, beat);
  }`;
/** rich: 0..1, how far the streak has come. */
export interface Landing { at: number; lamp: number; x: number; y: number; z: number; rich: number }
export interface Flight { lamp: number; tint: Color; size: number; rich: number; /** seconds until it is born */ wait?: number; /** from lamp to lamp: no hanging, a low short hop */ hop?: boolean; /** speed with which the world runs towards him */ run?: number; /** -1 or 1: the side (x) free of the flyer who flies away; there it leaves, and it passes behind him */ off?: number }
const S = new Vector3();
export class Comets {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute[]; private i = 0; private until = -1; private readonly land: Landing[];
  constructor(private readonly time: IUniform<number>, private readonly n = 28) {
    const g = new InstancedBufferGeometry(), p: number[] = [], idx: number[] = []; for (let s = 0; s <= SEG; s++) { p.push(s / SEG, -1, 0, s / SEG, 1, 0); if (s) idx.push(s * 2 - 2, s * 2 - 1, s * 2, s * 2 - 1, s * 2 + 1, s * 2); } const b = p.length / 3; p.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    const a = new BufferAttribute(new Float32Array(p), 3); g.setAttribute('position', a); g.setAttribute('place', a); g.setIndex(idx); g.instanceCount = n;
    this.at = (['from', 'c1', 'c2', 'to', 'tint', 'way'] as const).map((name) => { const size = name === 'way' ? 4 : 3, x = new InstancedBufferAttribute(new Float32Array(n * size), size); x.setUsage(DynamicDrawUsage); g.setAttribute(name, x); return x; });
    this.land = Array.from({ length: n }, () => ({ at: Infinity, lamp: -1, x: 0, y: 0, z: 0, rich: 0 })); this.mesh = new Mesh(g, light({ time }, V, F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.clear();
  }
  /** Returns the seconds until it is in its lamp. */
  send(from: Vector3, to: Vector3, o: Flight): number {
    const i = this.i = (this.i + 1) % this.n, [f, c1, c2, t, tint, way] = this.at, hop = !!o.hop, d = from.distanceTo(to), hang = hop ? 0 : HANG, long = hop ? clamp(0.16 + d * 0.014, 0.2, 0.34) : clamp(0.32 + d * 0.012, 0.38, 0.56), born = this.time.value + (o.wait ?? 0), run = (o.run ?? 0) * hang;
    f.setXYZ(i, from.x, from.y, from.z);
    // up at once, then over: where it crosses the road it is far above every head
    if (hop) { const up = Math.max(from.y, to.y) + 0.35 + 0.05 * d; c1.setXYZ(i, lerp(from.x, to.x, 0.25), up, lerp(from.z, to.z, 0.25)); c2.setXYZ(i, lerp(from.x, to.x, 0.78), up, lerp(from.z, to.z, 0.78)); }
    else { const up = to.y + 0.75 + 0.05 * d; S.set(lerp(from.x, to.x, 0.12), Math.max(up, from.y + 1.4), from.z + Math.max(1.2, (to.z - from.z) * 0.28) + run); c1.setXYZ(i, S.x, S.y, S.z); c2.setXYZ(i, lerp(from.x, to.x, 0.86), up, lerp(from.z, to.z, 0.8)); }
    // the flyer flies on that way: out on the free side, far ahead, and home from behind him, so that he and the next ones hide it and never the other way round
    if (o.off && hop) { c1.setZ(i, Math.max(from.z, to.z) + 22); c2.setZ(i, Math.max(from.z, to.z) + 16); }
    else if (o.off) { f.setX(i, from.x + o.off * 0.9); c1.setXYZ(i, o.off * 3.2, from.y + 1.9, from.z + 20); c2.setXYZ(i, lerp(o.off, to.x, 0.6), to.y + 1.2, from.z + 30); }
    t.setXYZ(i, to.x, to.y, to.z); tint.setXYZ(i, o.tint.r, o.tint.g, o.tint.b); way.setXYZW(i, born, long, o.size, hang); for (const x of this.at) x.needsUpdate = true;
    const end = born + hang + long; this.until = Math.max(this.until, end + TAIL); const l = this.land[i]; l.at = end - 0.02; l.lamp = o.lamp; l.x = to.x; l.y = to.y; l.z = to.z; l.rich = o.rich; return end - this.time.value;
  }
  /** Calls `there` for every one that arrives now. */
  update(there: (l: Landing) => void) { const t = this.time.value; for (const l of this.land) if (l.at <= t) { l.at = Infinity; there(l); } this.mesh.visible = t <= this.until; }
  clear() { for (let i = 0; i < this.n; i++) { this.at[5].setXYZW(i, -99, 1, 0, 0); this.land[i].at = Infinity; } this.at[5].needsUpdate = true; this.until = -1; this.mesh.visible = false; }
}
