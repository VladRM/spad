/**
 * THE LIGHT OF THE SWORD: a white core in a light blue mantle, drawn along the path of the rules. It grows out of the middle of his blade; every further one is seen exactly where the rules have it (the plate), at the depth of what it meets,
 * so stone and dragon may stand before it. It has no memory: what the rules say now is drawn now.
 * In the dark, as long as it finds nothing, it is a searchlight: the same line, but it opens into a soft cone of mist and dust with a pool of light in the clouds; what it touches makes it narrow again.
 */
import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3 } from 'three';
import { clamp, damp, HUE, light, rnd, u } from '../../comun/fx/glsl.ts';
import type { Lights } from '../art/light.ts';
import { at, clashZ, onTower, PLATE, seen } from '../art/plate.ts';
import { PATCHES, TOWER, type EclipseEvent, type EclipseView } from '../types.ts';
import type { Air, Part } from './part.ts';

const MOST = 4, P = new Vector3(), Q = new Vector3(), S = { x: 0, y: 0 };
export class Beam implements Part {
  readonly root = new Group(); private k = 0; private rate = 0; private burn = 0; private wide = 0.4; private pulse = 0; private search = 0; private readonly from: InstancedBufferAttribute; private readonly to: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private readonly strip: Mesh; private readonly star: Mesh; private readonly un = { time: u(0), k: u(0), burn: u(0), size: u(1), spin: u(0), at: u(new Vector3()), pulse: u(0), search: u(0) };
  constructor(private readonly l: Lights) {
    this.root.name = 'beam'; const g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1, 24, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = 0; const attr = (n: string, s: number) => { const a = new InstancedBufferAttribute(new Float32Array(MOST * s), s); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.from = attr('a', 4); this.to = attr('b', 4); this.how = attr('how', 4);
    // a, b: ends of a piece, w = half width there. how: length from the blade to its beginning, own length, 1 = its beginning is a dish, 1 = its end meets something
    this.strip = new Mesh(g, light(this.un, `
      attribute vec4 a, b, how; uniform float search; varying vec2 q; varying float s, w; varying vec4 vh;
      void main() { float x = position.x + .5; vec4 m = viewMatrix * vec4(a.xyz, 1.), n = viewMatrix * vec4(b.xyz, 1.); vec2 e = n.xy / -n.z - m.xy / -m.z; float l = length(e); e = l > 1e-5 ? e / l : vec2(1., 0.); vec4 c = mix(m, n, x); s = how.x + how.y * x; w = b.w; vh = how; q = vec2(x, position.y * 2.); c.xy += vec2(-e.y, e.x) * position.y * 2. * w * 3.4 * (1. + search * (.15 + 1.75 * x)); c.xyz *= 1. - 1.6 / max(3., -c.z); gl_Position = projectionMatrix * c; }`, `
      uniform float time, k, pulse, search; varying vec2 q; varying float s, w; varying vec4 vh;
      void main() {
        float how1 = vh.y, grow = vh.z > .5 ? 1. : mix(.26, 1., smoothstep(0., 1., s / min(4.2, how1 * .75))), y = abs(q.y) * 3.4 / grow, x = s, run = x * .55 - time * 9.; vec4 o = vec4(0.);
        float n = n2(vec2(run, q.y * 5. + 3.)), m = n2(vec2(run * 2.3 + 9., q.y * 11.)), thread = smoothstep(.60, .92, n2(vec2(x * .28 - time * 14., q.y * 17. + 40.))), edge = 1. + .16 * (n - .5) + .10 * (m - .5) + .05 * sin(x * 3. - time * 31.);
        float aa = fwidth(y) * 1.2, near = (vh.z > .5 ? 1. : smoothstep(0., .5, s)) * k * smoothstep(1., .8, abs(q.y));
        add(o, vec3(.05, .34, .95), .46 * exp(-y * y * .55) * near); add(o, BLUE, .55 * exp(-y * 1.7) * near);
        over(o, vec3(.10, .50, .96), .80 * smoothstep(edge + .18, edge - .10, y) * near); over(o, ICE, smoothstep(edge * .86 + .16, edge * .62, y) * near); over(o, ICE * 1.05, .7 * thread * smoothstep(edge, edge * .5, y) * near);
        over(o, vec3(1.), smoothstep(.50 * edge + .10 + aa, .50 * edge - .08, y) * near);
        // bright knots that run out along it
        float knot = pow(.5 + .5 * sin(x * 1.1 - time * 19.), 12.) * smoothstep(1.7, .2, y); add(o, ICE, .55 * knot * near); add(o, ICE, pulse * .8 * exp(-pow(q.x - (1. - pulse) * 1.1, 2.) * 60.) * exp(-y * .9) * near);
        // grains of light that drift in the mantle
        vec2 cell = vec2(x * 1.7 - time * 7., q.y * 4.6), id = floor(cell), f = fract(cell) - .5; float h = hash(id.x * 3.1 + id.y * 17.7), g = smoothstep(.20 * h, .02, length(f - vec2(h - .5, fract(h * 9.) - .5) * .5)) * step(.62, h) * smoothstep(3.2, 1.2, y); over(o, vec3(.86, 1., 1.), g * near);
        // the searchlight: mist that drifts through a cone, dust that glitters in it
        if (search > .01) { float c = abs(q.y), t = smoothstep(0., .9, s), body = pow(max(0., 1. - c * c), 1.6), mist = n2(vec2(x * .34 - time * .9, q.y * 1.7 + 3.)) * .6 + n2(vec2(x * .9 - time * 1.7, q.y * 4. + 11.)) * .4, streak = n2(vec2(x * .10 - time * .5, q.y * 9. + 5.)); vec4 z = vec4(0.);
          z.rgb = (mix(BLUE, ICE, .35 + .5 * body) * body * (.16 + .42 * mist * mist + .20 * streak * streak) + ICE * .34 * pow(body, 7.) * (.6 + .5 * mist)) * (1.25 - .75 * q.x); z.a = body * .16;
          vec2 dc = vec2(x * 1.3 - time * 1.1, q.y * (3.5 + 5. * q.x) + time * .15), di = floor(dc), df = fract(dc) - .5; float dh = hash(di.x * 3.1 + di.y * 17.7); z.rgb += vec3(.8, 1., 1.) * smoothstep(.13, .02, length(df - (vec2(dh, fract(dh * 9.)) - .5) * .6)) * step(.72, dh) * body * (.5 + .5 * sin(time * 5. + dh * 40.));
          float root = 1. - smoothstep(0., 2.4, s); o = mix(o, z * k * t + o * root * .8, search); }
        gl_FragColor = o; }`)); this.strip.frustumCulled = false; this.strip.renderOrder = 6; this.root.add(this.strip);
    // where it ends: a hot heart, a star of light, a soft burst
    this.star = new Mesh(new PlaneGeometry(2, 2), light(this.un, `uniform vec3 at; uniform float size; varying vec2 q; void main() { q = position.xy; vec4 m = viewMatrix * vec4(at, 1.); m.xy += q * size; m.xyz *= 1. - 1.2 / max(2., -m.z); gl_Position = projectionMatrix * m; }`, `
      uniform float time, burn, spin, search, k; varying vec2 q;
      float ray(vec2 p, float l, float w) { float e = max(0., 1. - abs(p.x) / l); return w * e * e - abs(p.y); }
      void main() { float r = length(q); if (r > 1.) discard; float an = atan(q.y, q.x); vec4 o = vec4(0.);
        if (search > .5) { float m = n2(q * 2.3 + vec2(time * .25, 4.)) * .6 + n2(q * 5.1 - vec2(time * .4, 9.)) * .4, b = pow(1. - r, 1.5); gl_FragColor = vec4(mix(BLUE, ICE, b) * b * (.15 + 1.1 * m * m) * k * (search * 2. - 1.), 0.); return; }
        float f = n2(vec2(an * 2.6 + time * 2.4, time * 5.)), g = n2(vec2(an * 5. - time * 3., time * 7. + 5.));
        add(o, BLUE, .75 * exp(-r * 3.6) * smoothstep(1., .55, r) * burn); add(o, ICE, .8 * exp(-r * 7.) * burn); float heart = .17 + .06 * f + .03 * g; over(o, ICE, smoothstep(heart + .07, heart - .02, r) * burn);
        float c = cos(spin), s = sin(spin); vec2 p = mat2(c, s, -s, c) * q; float w = max(ray(p, .92, .05), ray(p.yx, .72 + .2 * f, .045)); p = mat2(.7071, .7071, -.7071, .7071) * p; w = max(w, max(ray(p, .5 + .15 * g, .03), ray(p.yx, .42, .03))); over(o, vec3(.75, 1., 1.), smoothstep(-.012, .012, w) * burn); over(o, vec3(1.), smoothstep(heart * .8, heart * .45, r) * burn);
        float ring = abs(r - fract(time * 1.9) * .85); add(o, ICE, .5 * smoothstep(.05, .0, ring) * (1. - fract(time * 1.9)) * burn); gl_FragColor = o; }`, { depth: false })); this.star.frustumCulled = false; this.star.renderOrder = 8; this.root.add(this.star);
  }
  onEvent(e: EclipseEvent, _v: EclipseView, a: Air) {
    if (e.type === 'push' || e.type === 'turn') this.pulse = 1;
    if (e.type === 'lit') { a.dragon.patch(PATCHES.indexOf(e.patch), P); a.sparks.burst(P, 26, 8, HUE.ice, 0.08, 0.7, 0.25, 0, 0.4, 5); a.sparks.burst(P, 18, 6, HUE.gold, 0.09, 0.9, 0.35, 0, 0.4, 5); }
  }
  update(v: EclipseView, a: Air, dt: number) {
    const b = v.beam; this.un.time.value = a.t % 1000; this.k = b.on ? Math.max(0.2, b.power) : damp(this.k, 0, 22, dt); if (this.k < 0.01) this.k = 0; this.wide = b.half * 0.8 * (1 + 0.18 * (v.hero.close ?? 0)); this.pulse = Math.max(0, this.pulse - dt * 3.2);
    const lone = b.on && b.hits === 'sky' && v.gloom > 0.4 && !v.hero.raise && b.path.length === 2; this.search = damp(this.search, lone ? 1 : 0, lone ? 5 : 16, dt); if (this.search < 0.005) this.search = 0; this.un.search.value = this.search;
    const n = Math.min(MOST + 1, b.path.length), pts = a.beam.p, shown = this.k > 0 && n > 1; a.beam.k = this.k; a.beam.n = shown ? n : 0; const beamK = this.l.u.uBeamK.value; beamK[0] = beamK[1] = beamK[2] = 0;
    // the sword up: the light goes where the blade shows
    if (b.on && (v.hero.raise || v.scene?.what === 'sunrise' || v.state === 'won')) { pts[0].lerpVectors(a.hero.hilt, a.hero.tip, 0.5); pts[1].subVectors(a.hero.tip, a.hero.hilt).setLength(26).add(pts[0]); a.beam.n = 2; return this.write(v, a, dt, 2, true, 'sky'); }
    if (b.on) { pts[0].lerpVectors(a.hero.hilt, a.hero.tip, 0.5); for (let i = 1; i < n; i++) this.depth(v, a, i, i === n - 1, pts[i]);
      // what he touches with the blade itself: no light between
      if (n === 2) { const p = b.path[1], d = b.degrees * Math.PI / 180, w = seen(S, pts[0]); if ((p.x - w.x) * Math.cos(d) + (p.y - w.y) * Math.sin(d) < 0.05) pts[0].copy(pts[1]); } }
    this.write(v, a, dt, n, shown, b.hits);
  }
  private write(_v: EclipseView, a: Air, dt: number, n: number, shown: boolean, hits: EclipseView['beam']['hits']) {
    const pts = a.beam.p, how = this.how, t = a.t, U = this.un, beamK = this.l.u.uBeamK.value, L = this.l.u.uBeamP.value; this.strip.visible = shown;
    if (shown) {
      let long = 0; for (let i = 0; i < n - 1; i++) { const p = pts[i], q = pts[i + 1], l = Math.max(0.3, p.distanceTo(q)); this.from.setXYZW(i, p.x, p.y, p.z, this.wide); this.to.setXYZW(i, q.x, q.y, q.z, this.wide); how.setXYZW(i, long, l, i ? 1 : 0, i === n - 2 && hits !== 'sky' ? 1 : 0); long += l; } (this.strip.geometry as InstancedBufferGeometry).instanceCount = n - 1; this.from.needsUpdate = this.to.needsUpdate = how.needsUpdate = true;
      for (let i = 0; i < 4; i++) { L[i].copy(pts[Math.min(i, n - 1)]); if (i < 3 && i < n - 1) beamK[i] = this.k * 0.9; }
    }
    const end = a.beam.end; if (shown) end.copy(pts[n - 1]); const meets = shown && hits !== 'sky', hot = meets ? this.k * (hits === 'patch' ? 1 : hits === 'breath' ? 0 : 0.75) : 0; this.burn = damp(this.burn, hot, hot > this.burn ? 30 : 16, dt); U.k.value = this.k; U.pulse.value = this.pulse; U.burn.value = this.burn; U.at.value.copy(end); U.size.value = (hits === 'patch' ? 2.9 : 2.3) * (0.9 + 0.35 * this.wide) * (1 + 0.06 * Math.sin(t * 37)); U.spin.value = t * 0.7; this.star.visible = this.burn > 0.02;
    if (shown && this.search > 0.5 && this.burn < 0.05) { const s = seen(S, end), k = Math.min(1, 14.2 / Math.max(0.1, Math.abs(s.x)), 7.6 / Math.max(0.1, Math.abs(s.y))); at(U.at.value, s.x * k, s.y * k, PLATE - 3); U.size.value = 4.4; this.star.visible = true; }
    this.l.u.uEnd.value.set(end.x, end.y, end.z + 0.7, Math.max(this.burn * (0.92 + 0.08 * Math.sin(t * 41)), 0.8 * this.search * this.k));
    // sparks where it meets something, dust that flies along it
    if (dt > 0 && shown) { this.rate += dt * (meets && hot ? 55 : 0); while (this.rate > 1) { this.rate -= 1; const w = rnd(Math.PI * 2), s = rnd(2.5, 8); a.sparks.one(end.x, end.y, end.z + 0.5, Math.cos(w) * s, Math.sin(w) * s + 1.5, rnd(1, 5), rnd(0.25, 0.6), hits === 'patch' && Math.random() < 0.35 ? HUE.gold : HUE.ice, rnd(0.04, 0.085), 0.03, 0, 7); }
      if (Math.random() < dt * 34) { const i = Math.floor(rnd(n - 1)), k = rnd(); P.lerpVectors(pts[i], pts[i + 1], k); Q.subVectors(pts[i + 1], pts[i]).normalize(); a.sparks.one(P.x + rnd(-0.3, 0.3), P.y + rnd(-0.3, 0.3), P.z, Q.x * 5 + rnd(-0.6, 0.6), Q.y * 5 + rnd(-0.6, 0.6), Q.z * 5, rnd(0.4, 0.9), HUE.ice, rnd(0.05, 0.1), 0, 3, 0); } }
  }
  /** How deep in the picture the i-th point lies: a dish, a piece of him, stone, the ball between the two fires, or far away in the sky. */
  private depth(v: EclipseView, a: Air, i: number, last: boolean, o: Vector3) {
    const p = v.beam.path[i], hits = v.beam.hits; for (const d of a.dishes) { const m = v.mirrors.find((x) => x.id === d.id); if (m && Math.abs(m.x - p.x) + Math.abs(m.y - p.y) < 0.05) return at(o, p.x, p.y, d.at.z); }
    if (last && hits === 'patch') { let best = 9, z = PLATE; for (let k = 0; k < v.patches.length; k++) { const q = v.patches[k], w = q.glow > 0.02 ? Math.hypot(q.x - p.x, q.y - p.y) - q.glow : 9; if (w < best) { best = w; z = a.dragon.patch(k, P).z; } } return at(o, p.x, p.y, z + 0.55); }
    if (last && hits === 'tower') return onTower(o, p.x, p.y, TOWER, true, 0.25); if (last && hits === 'sky') return at(o, p.x, p.y, PLATE + 1); return at(o, p.x, p.y, clashZ(v.clash?.at ?? 1, a.dragon.mouth.z));
  }
  reset() { this.k = this.search = this.burn = this.pulse = this.rate = 0; this.strip.visible = this.star.visible = false; this.l.u.uEnd.value.w = 0; }
}
export const makeBeam = (l: Lights): Part => new Beam(l);
