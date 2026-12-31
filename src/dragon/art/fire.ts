/** The two fires of the dragon. Wave: a low wall of flame from rail to rail. Stream: a thick jet from his open mouth at the hero's chest, at its end as tall as he is and wider than a step to the side, which breaks on the shield. Gold with a dark edge, so that they stand out against the sunset. */
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, Vector3 } from 'three';
import { clamp, light, u } from '../../comun/fx/glsl.ts';

/** Half the width, height of the solid part and of the tips. */
export const WAVE = { half: 6.4, low: 0.42, high: 0.9 } as const;
const HOT = `
  vec3 heat(float k) { return k < .5 ? mix(vec3(.93, .27, .04), vec3(1., .60, .08), k * 2.) : mix(vec3(1., .60, .08), vec3(1., .95, .66), k * 2. - 1.); }`;
export class Wave {
  readonly root = new Group(); private readonly un = { time: u(0), wide: u(0), power: u(1) };
  constructor() {
    const pos: number[] = [], id: number[] = [], idx: number[] = []; [0.34, 0.12, -0.12].forEach((z, i) => { for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { pos.push(x * WAVE.half, y * WAVE.high * 1.25, -z); id.push(i); } const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('id', new BufferAttribute(new Float32Array(id), 1)); g.setIndex(idx);
    const wall = new Mesh(g, light(this.un, `attribute float id; varying vec2 p; varying float layer; void main() { p = position.xy; layer = id; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `${HOT}
      uniform float time, wide, power; varying vec2 p; varying float layer;
      void main() {
        float x = p.x, y = p.y / ${WAVE.high.toFixed(2)}, t = time, s = layer * 17.3, end = smoothstep(wide * ${WAVE.half.toFixed(1)}, wide * ${WAVE.half.toFixed(1)} - .7, abs(x));
        float big = n2(vec2(x * 1.5 + s + t * .5, t * 1.3 + s)), fine = n2(vec2(x * 5.2 - s, y * 2.6 - t * 6.5)), lick = n2(vec2(x * 2.9 + s * 2., y * 1.3 - t * 4.2));
        float top = (.40 + .22 * big + .46 * lick * lick + .16 * fine) * end, d = top - y; vec4 o = vec4(0.);
        over(o, SHADE * .8, .75 * smoothstep(-.13, .02, d) * (layer < .5 ? 1. : .55)); over(o, heat(clamp(d * 1.5 + .16 * fine + layer * .07, 0., 1.)), smoothstep(-.015, .035, d)); add(o, vec3(1., .5, .1), .22 * exp(-abs(d) * 7.));
        gl_FragColor = o * power * smoothstep(0., .03, end) * smoothstep(-.02, .09, y + .05 * fine);
      }`)); wall.frustumCulled = false; wall.renderOrder = 6;
    const glow = new Mesh(new PlaneGeometry(2, 2), light(this.un, 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', `uniform float time, wide, power; varying vec2 p; void main() { float e = smoothstep(wide, wide * .8, abs(p.x)); gl_FragColor = vec4(vec3(1., .46, .10) * power * e * .62 * exp(-abs(p.y) * 3.4) * smoothstep(1., .5, abs(p.y)) * (.85 + .15 * n2(vec2(p.x * 9., time * 7.))), 0.); }`, { pull: 2 }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; glow.scale.set(WAVE.half, 1.7, 1); glow.frustumCulled = false; glow.renderOrder = 3; this.root.add(glow, wall); this.root.visible = false;
  }
  /** wide 0..1: how far it has spread to both sides. */
  set(on: boolean, z: number, wide: number, power: number, time: number) { this.root.visible = on; if (!on) return; this.root.position.z = z; this.un.wide.value = clamp(wide); this.un.power.value = power; this.un.time.value = time; }
  warm() { this.root.visible = true; }
}
const PUFFS = 16;
/** Half the width and half the height where it meets the hero (feet to over his head, wider than a step to the side), radius at the mouth. */
export const JET = { wide: 2.7, high: 1.35, mouth: 0.34 } as const;
export class Stream {
  readonly root = new Group(); private readonly un = { time: u(0), from: u(new Vector3()), to: u(new Vector3()), front: u(0), tail: u(0), power: u(1) }; private readonly sp = { time: this.un.time, power: u(0), at: u(new Vector3()) }; private readonly splash: Mesh;
  constructor() {
    // puffs of fire one behind the other, from the mouth to the front, which fly along and grow: together a thick jet with ragged flames all round. Drawn from the back to the front.
    const at: number[] = [], idx: number[] = []; for (let i = 0; i < PUFFS; i++) { for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) at.push(x, y, i); const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(idx);
    const body = new Mesh(g, light(this.un, `uniform vec3 from, to; uniform float front, tail, time; varying vec2 p; varying float id, solid, along;
      void main() {
        float run = time * 26., k = (position.z + fract(run)) / ${PUFFS.toFixed(1)}, K = mix(tail, front, k), low = step(position.y, 0.); id = mod(floor(run) - position.z, 61.); p = position.xy * 1.45; along = K; solid = smoothstep(1., .93, k) * smoothstep(tail - .001, tail + .08, K + step(tail, .01));
        vec2 size = vec2(mix(${JET.mouth.toFixed(2)}, ${JET.wide.toFixed(2)}, pow(K, 1.15)), mix(${JET.mouth.toFixed(2)}, ${JET.high.toFixed(2)}, pow(K, .7))) * (1. - .22 * smoothstep(.7, 1., k)); vec3 c = mix(from, to, K); c.xy += p * size * vec2(1., 1. + .3 * low); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.);
      }`, `${HOT}
      uniform float time, power; varying vec2 p; varying float id, solid, along;
      void main() {
        float r = length(p); if (r > 1.44) discard; vec2 q = p / max(r, .001); float t = time, s = id * 7.7, puff = n2(p * 3.1 + vec2(s, -t * 4.)), turn = (puff - .5) * 1.5; q = vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn)); float w = q.y * q.y;
        float a = mix(n2(vec2(q.y * 4.6 + s, r * 1.2 - t * 3.)), n2(vec2(q.x * 4.6 + s + 40., r * 1.2 - t * 3.)), w), b = mix(n2(vec2(q.y * 11. - s, r * 2.6 - t * 7.)), n2(vec2(q.x * 11. - s + 20., r * 2.6 - t * 7.)), w);
        b = mix(n2(p * 6.5 - vec2(s, t * 5.)), b, smoothstep(.15, .6, r)); float edge = .60 + .70 * a * a + .34 * b, d = edge - r; vec4 o = vec4(0.);                       // long tongues all round
        over(o, SHADE, .26 * smoothstep(-.10, .01, d)); over(o, heat(clamp(d * .95 + .75 * (b - .5) + .3 * (puff - .5) + .22 * (1. - along), 0., .95)), smoothstep(-.01, .05, d) * mix(.92, .6, smoothstep(.75, .2, r))); gl_FragColor = o * solid * power;
      }`)); body.frustumCulled = false; body.renderOrder = 7;
    this.splash = new Mesh(new PlaneGeometry(2, 2), light(this.sp, `uniform vec3 at; varying vec2 p; void main() { p = position.xy; vec4 m = viewMatrix * vec4(at, 1.); m.xy += p * 1.55; gl_Position = projectionMatrix * m; }`, `${HOT}
      uniform float time, power; varying vec2 p;
      void main() { float r = length(p), a = atan(p.y, p.x), n = n2(vec2(a * 3.2 + 9., r * 5. - time * 9.)), m = n2(vec2(a * 8., r * 9. - time * 15.)), out1 = .56 + .36 * n * (.7 + .5 * abs(cos(a))), d = out1 - r; vec4 o = vec4(0.); if (r > 1.) discard;
        over(o, SHADE, .6 * smoothstep(-.1, 0., d)); over(o, heat(clamp(d * 1.6 + .4 * (m - .5) + .15, 0., 1.)), smoothstep(-.01, .04, d) * smoothstep(.1, .5, r + .3 * m)); gl_FragColor = o * power; }`)); this.splash.frustumCulled = false; this.splash.renderOrder = 8;
    this.root.add(this.splash, body); this.root.visible = false;
  }
  /** front, tail: the part of the way that burns, 1 = at the hero. broken: it meets the shield. */
  set(on: boolean, from: Vector3, to: Vector3, front: number, tail: number, broken: number, time: number) { this.root.visible = on; if (!on) return; const n = this.un; n.from.value.copy(from); n.to.value.copy(to); n.front.value = front; n.tail.value = tail; n.time.value = time; this.sp.power.value = broken; this.sp.at.value.copy(to); this.splash.visible = broken > 0.01; }
  warm() { this.root.visible = this.splash.visible = true; }
}
