/**
 *   Gems   the lights to collect: little four-pointed crystals of light blue, facets pale and deep, a white heart. They turn slowly about their own axis and pulse one after the other along the row, so that the row draws a way through the air. A thin dark blue edge keeps them clear before the evening sky; far ones are all light, else only the edge would be left. True size: a far one is small.
 *          Taken, one of them is a short streak that runs into the blade.
 *   Mark   what a slash would fly at: four thin arcs that turn slowly and close in once when something new is aimed at. Discreet, as big as the thing.
 * One draw call each; written anew for every picture.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { damp, light, u } from '../../comun/fx/glsl.ts';
import type { FlightView } from '../types.ts';
import { LIFT, type Air } from './part.ts';

export class Gems {
  readonly mesh: Mesh; private readonly g = new InstancedBufferGeometry(); private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private readonly hilt = new Vector3(); private readonly tip = new Vector3();
  constructor(time: IUniform<number>, private readonly most = 72) {
    const q = new PlaneGeometry(2, 2), g = this.g; g.index = q.index; g.setAttribute('position', q.attributes.position); this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4); this.how = new InstancedBufferAttribute(new Float32Array(most), 1); for (const a of [this.at, this.how]) a.setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.instanceCount = 0;
    // at: place, 0..1 since it was taken; how: its number in the row
    this.mesh = new Mesh(g, light({ time, hilt: u(this.hilt), tip: u(this.tip) }, `
      attribute vec4 at; attribute float how; uniform vec3 hilt, tip; uniform float time; varying vec2 q; varying float beat, got, spin, fade, close;
      void main() {
        q = position.xy; got = at.w; beat = pow(.5 + .5 * sin(time * 5.5 - how * .62), 3.); spin = time * 1.5 + how * .7; vec3 p = at.xyz; p.y += .07 * sin(time * 2.1 + how * .62); float e = got * got * (3. - 2. * got); vec3 to = mix(hilt, tip, .25 + .5 * hash(how)); p = mix(p, to, e);
        vec4 m = viewMatrix * vec4(p, 1.); float s = .62 * (1. + .16 * beat); close = smoothstep(58., 16., -m.z); fade = smoothstep(1.6, 4., -m.z) * smoothstep(92., 74., -m.z);
        if (got > 0.) { vec4 n = viewMatrix * vec4(to, 1.); vec2 d = n.xy - m.xy; float l = length(d); d = l > .01 ? d / l : vec2(0., 1.); vec2 r = vec2(.10 + .95 * sin(3.1416 * min(1., got * 1.1)), .17 * (1. - .6 * e)); m.xy += d * q.x * r.x + vec2(-d.y, d.x) * q.y * r.y; fade = smoothstep(1., .85, got); } else m.xy += q * s;
        gl_Position = projectionMatrix * m; }`, `
      varying vec2 q; varying float beat, got, spin, fade, close;
      void main() {
        vec4 o = vec4(0.); if (got > 0.) { float w = max(0., 1. - q.x * q.x), y = abs(q.y) / max(w, .02); over(o, BLUE, .75 * smoothstep(1., .5, y) * smoothstep(-1., .4, q.x)); over(o, vec3(1.), smoothstep(.5, .2, y) * smoothstep(-.8, .6, q.x)); gl_FragColor = o * fade; return; }
        float r = length(q); if (r > 1.) discard; float c = cos(spin), k = max(.34, abs(c)); vec2 p = vec2(q.x / k, q.y); vec2 a = abs(p); float aa = fwidth(r) * 1.4, d = sqrt(a.x / .60) + sqrt(a.y / .74) - 1., w = fwidth(d) * 1.1 + .02;
        // the edge of the night, then light round it, then the stone itself with its facets
        over(o, NIGHT, mix(.12, .55, close) * smoothstep(.46, .02, d) * smoothstep(1., .55, r)); add(o, ICE, (mix(.75, .30, close) + .35 * beat) * exp(-r * 4.2) * smoothstep(1., .5, r));
        float side = step(0., p.x * p.y * sign(c)), arm = step(a.x * 1.2, a.y); vec3 f = mix(mix(vec3(.16, .60, .98), vec3(.36, .82, 1.), arm), mix(vec3(.62, .97, 1.), vec3(.86, 1., 1.), arm), side); over(o, mix(vec3(.10, .52, .95), vec3(.02, .22, .62), close), smoothstep(.10 + w, .10, d)); over(o, f, smoothstep(w, -w, d));
        over(o, vec3(1.), smoothstep(mix(.42, .24, close) + .05 * beat + aa, .13, a.x + a.y * .75)); add(o, vec3(1.), .35 * beat * exp(-r * 9.)); gl_FragColor = o * fade; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  update(v: FlightView, a: Air) {
    this.hilt.copy(a.hero.hilt); this.tip.copy(a.hero.tip); let n = 0; for (const s of v.sparks) { if (n >= this.most) break; this.at.setXYZW(n, s.x, s.y + LIFT, s.z, s.got); this.how.setX(n++, s.id); } this.g.instanceCount = n; this.mesh.visible = n > 0; this.at.needsUpdate = this.how.needsUpdate = true;
  }
  clear() { this.g.instanceCount = 0; this.mesh.visible = false; }
}

/** Half the size of what is aimed at. */
const BIG = { cage: 1.22, ball: 1.0, chain: 1.05, dragon: 2.4 } as const;
export class Mark {
  readonly mesh: Mesh; private readonly un = { at: u(new Vector3()), size: u(1), k: u(0), turn: u(0), near: u(0) }; private readonly p = new Vector3(); private k = 0; private shut = 0; private kind = ''; private was = 0; private readonly aim: NonNullable<FlightView['aim']> = { x: 0, y: 0, z: 0, kind: 'dragon' };
  constructor() {
    this.mesh = new Mesh(new PlaneGeometry(2, 2), light(this.un, 'uniform vec3 at; uniform float size, near; varying vec2 q; void main() { q = position.xy; vec4 m = viewMatrix * vec4(at, 1.); m.xy += q * size * 1.25; m.xyz *= 1. - near / max(near + 1., -m.z); gl_Position = projectionMatrix * m; }', `
      varying vec2 q; uniform float k, turn; void main() { float r = length(q) * 1.25; if (r > 1.25) discard; float an = atan(q.y, q.x) + turn, x = abs(fract(an / 1.5708) - .5) * 1.5708, aa = fwidth(r), w = max(.022, aa * .8), arc = smoothstep(.40 + aa, .40, x), e = abs(r - 1.) - w, tick = max(abs(x * r) - w * .9, abs(r - .90) - .07); vec4 o = vec4(0.);
        over(o, NIGHT, .5 * arc * smoothstep(w * 2. + aa, 0., e)); over(o, ICE, arc * smoothstep(aa, 0., e)); over(o, vec3(.9, 1., 1.), smoothstep(aa, 0., tick)); gl_FragColor = o * k; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  /** `sun`: the picture has it nearer than the rules; then the mark goes with it. */
  update(v: FlightView, dt: number, t: number, sun: { at: Vector3; r: number } | null = null) {
    if (sun && v.aim) { this.aim.x = sun.at.x; this.aim.y = sun.at.y - LIFT; this.aim.z = sun.at.z - sun.r * 0.6; this.aim.kind = v.aim.kind; } const a = sun && v.aim ? this.aim : v.aim, z = v.flyer.z, n = this.un; if (a) { const jump = this.k < 0.05 || a.kind !== this.kind || Math.hypot(a.x - this.p.x, a.y - this.p.y) > 1.6 || Math.abs(a.z - this.was) > 6; if (jump) this.shut = 1; this.kind = a.kind; this.was = a.z; const e = 1 - Math.exp(-dt * 30); this.p.x += (a.x - this.p.x) * (jump ? 1 : e); this.p.y += (a.y - this.p.y) * (jump ? 1 : e); this.p.z = a.z - z; n.near.value = BIG[a.kind] * 0.9; }
    // very near it would lie over the hero; he strikes by then anyway
    this.k = damp(this.k, a ? Math.min(1, Math.max(0, (a.z - z - 3) / 5)) : 0, a ? 14 : 18, dt); this.shut = damp(this.shut, 0, 9, dt); this.mesh.visible = this.k > 0.02; if (!this.mesh.visible) return; n.at.value.set(this.p.x, this.p.y + LIFT, this.p.z + z); n.size.value = BIG[(this.kind || 'cage') as keyof typeof BIG] * (1 + 0.7 * this.shut); n.k.value = this.k * 0.85 * (1 - 0.6 * this.shut); n.turn.value = t * 0.7 + 1.4 * this.shut;
  }
  clear() { this.k = 0; this.kind = ''; this.mesh.visible = false; }
}
