/**
 * The memory of the bridge: paper lanterns on a rope across it, over the head of the beetle; the rope runs along the bridge with him. One lantern for every move of the phrase, with its drawing.
 *   golden = he has shown it, it waits; it swells as its beat comes near. Blue = you have danced it. Grey = gone by. Dark, without a drawing = it has gone out: you have to remember. Pale blue and empty = your turn to invent.
 */
import { AdditiveBlending, CanvasTexture, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { springy, srgb } from '../../comun/load.ts';
import { MOVES, type DanceView } from '../types.ts';
import { paint } from '../ui/signs.ts';
import { ROPE } from './bridge.ts';
import { air, BLUE, GOLD, Mason, PLACE } from './look.ts';

export const MOST = 6; const SIZE = 1.18, GAP = 1.55, OFF = new Color('#3a3148'), GREY = new Color('#55506a'), PALE = new Color('#2e6f8c');
interface Lamp { x: number; s: number; light: number; col: Color; pop: ReturnType<typeof springy>; swing: ReturnType<typeof springy>; sign: number; state: string }
export class Garland {
  readonly root = new Group(); /** where each lantern hangs, for sparks */ readonly at = Array.from({ length: MOST }, () => new Vector3()); /** middle of the lit ones */ n = 0;
  private readonly bodies: InstancedMesh; private readonly faces: InstancedMesh; private readonly halo: InstancedMesh; private readonly look: InstancedBufferAttribute; private readonly tint: InstancedBufferAttribute; private readonly rope: Mesh; private readonly o = new Object3D(); private z = NaN;
  private readonly lamps: Lamp[] = Array.from({ length: MOST }, (_, i) => ({ x: (i - 2.5) * GAP, s: 0, light: 0, col: OFF.clone(), pop: springy(0, 260, 12), swing: springy(0, 60, 3), sign: -1, state: '' }));
  constructor() {
    const S = 128, cv = document.createElement('canvas'); cv.width = S * 7; cv.height = S; const g = cv.getContext('2d')!; MOVES.forEach((m, i) => { paint(g, m, i * S + 14, 14, S - 28, '#fff', 3); }); const map = new CanvasTexture(cv); map.minFilter = LinearFilter; map.generateMipmaps = false;
    // the paper: a barrel with ribs; caps of dark wood
    const M = new Mason(), white = new Color('#fff'), wood = srgb('#46304a'), ring: [number, number][] = [[-0.42, 0.26], [-0.3, 0.41], [-0.1, 0.48], [0.1, 0.48], [0.3, 0.41], [0.42, 0.26]], N = 14, P = (k: number, j: number) => { const a = j / N * Math.PI * 2; return new Vector3(Math.sin(a) * ring[k][1], ring[k][0], Math.cos(a) * ring[k][1]); };
    for (let k = 0; k < 5; k++) for (let j = 0; j < N; j++) M.face(white.clone().multiplyScalar(k % 2 ? 1 : 0.88), P(k, j), P(k, j + 1), P(k + 1, j + 1), P(k + 1, j)); M.bar(0, 0.4, 0, 0, 0.5, 0, 0.28, wood, 10, 0.2); M.bar(0, -0.5, 0, 0, -0.4, 0, 0.18, wood, 10, 0.28); M.bar(0, 0.5, 0, 0, 0.86, 0, 0.025, wood, 4); M.bar(0, -0.72, 0, 0, -0.5, 0, 0.05, srgb('#c9444a'), 5, 0.02);
    const geo = M.build(); this.look = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2).setUsage(DynamicDrawUsage); this.tint = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage); const quad = new PlaneGeometry(0.86, 0.86), big = new PlaneGeometry(1, 1); for (const x of [geo, quad, big]) { x.setAttribute('look', this.look); x.setAttribute('tint', this.tint); }
    const U = { map: { value: map }, uHush: air.hush }, V = (more: string) => `attribute vec2 look; attribute vec3 tint; varying vec2 q, l; varying vec3 t, c, n; void main() { q = uv; l = look; t = tint; n = normal; ${more} }`;
    this.bodies = new InstancedMesh(geo, new ShaderMaterial({ uniforms: U, vertexShader: V('c = color; vec4 m = modelViewMatrix * instanceMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m;').replace('attribute vec2', 'attribute vec3 color; attribute vec2').replace('q = uv; ', 'q = position.xy; '), fragmentShader: 'varying vec2 q, l; varying vec3 t, c, n; uniform float uHush; void main() { float paper = step(.7, min(c.r, min(c.g, c.b))), edge = .55 + .45 * max(0., n.z); vec3 on = mix(t, vec3(1.), .12 * l.y) * (.55 + .75 * edge - .25 * abs(q.y)), off = mix(vec3(.13, .10, .17), t, .25) * (.4 + .6 * edge); gl_FragColor = vec4(mix(c * .5, mix(off, on, l.y) * c, paper) * (1. - .55 * uHush), 1.);\n#include <colorspace_fragment>\n }' }), MOST);
    this.faces = new InstancedMesh(quad, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: V('gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position + vec3(0., 0., .5), 1.); q.x = (q.x + max(0., look.x)) / 7.;'), fragmentShader: 'varying vec2 q, l; varying vec3 t, c, n; uniform sampler2D map; void main() { if (l.x < -.5) discard; float a = texture2D(map, q).a; if (a < .02) discard; gl_FragColor = vec4(mix(t * .9, vec3(.13, .06, .17), smoothstep(.25, .6, l.y)), a * (.35 + .65 * l.y));\n#include <colorspace_fragment>\n }' }), MOST);
    this.halo = new InstancedMesh(big, new ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: V('vec4 m = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy * 3.6 * length(instanceMatrix[0].xyz); m.z -= .3; gl_Position = projectionMatrix * m;'), fragmentShader: 'varying vec2 q, l; varying vec3 t, c, n; uniform float uHush; void main() { float r = length(q * 2. - 1.); if (r > 1.) discard; gl_FragColor = vec4(t * l.y * (1. - uHush) * (.5 * exp(-r * 3.6) + .06 * (1. - r)) * (1. - r), 1.); }' }), MOST);
    for (const m of [this.halo, this.bodies, this.faces]) { m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); this.root.add(m); } this.halo.renderOrder = 3; this.faces.renderOrder = 4;
    // the rope: it sags; two runners on the ropes along the bridge
    const R = new Mason(), dark = srgb('#4d3f55'), sag = (x: number) => ROPE - 0.02 - 0.34 * (1 - (x / PLACE.side) ** 2); for (let i = 0; i < 24; i++) { const a = -PLACE.side + i / 24 * 2 * PLACE.side, b = -PLACE.side + (i + 1) / 24 * 2 * PLACE.side; R.bar(a, sag(a), 0, b, sag(b), 0, 0.03, dark, 4); } for (const e of [-1, 1]) { R.bar(e * PLACE.side, ROPE, -0.22, e * PLACE.side, ROPE, 0.22, 0.09, srgb('#d9a23a'), 7); R.bar(e * PLACE.side, ROPE + 0.02, -0.03, e * PLACE.side, ROPE + 0.02, 0.03, 0.2, srgb('#d9a23a'), 9); }
    this.rope = new Mesh(R.build(), new ShaderMaterial({ uniforms: { uHush: air.hush, uNight: air.night }, vertexShader: 'attribute vec3 color; varying vec3 c; void main() { c = color * (.6 + .4 * normal.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 c; uniform float uHush, uNight; void main() { gl_FragColor = vec4(c * (1. - .4 * uNight) * (1. - .5 * uHush), 1.);\n#include <colorspace_fragment>\n }' })); this.root.add(this.rope);
  }
  reset() { this.z = NaN; for (const l of this.lamps) { l.s = l.light = 0; l.sign = -1; l.state = ''; l.col.copy(OFF); } }
  /** beat = that of the picture; z = where he stands. Returns nothing; `at` holds the places. */
  update(v: DanceView, z: number, t: number, dt: number) {
    this.z = Number.isNaN(this.z) ? z : this.z + (z - this.z) * (1 - Math.exp(-3 * dt)); this.root.position.z = this.z; const notes = v.lamps, n = notes.length, s = v.seg, lead = s.kind === 'lead', call = s.kind === 'call', copy = s.kind === 'copy'; if (n) this.n = n; const shown = n || 3; const gap = Math.min(GAP, 8 / shown); let next = -1; if (!call && !lead && !copy) next = notes.findIndex((q) => q.state === 'wait');
    for (let i = 0; i < MOST; i++) {
      const l = this.lamps[i], q = notes[i], on = i < shown; l.x += ((on ? (i - (shown - 1) / 2) * gap : Math.sign(i - 2.5 + 0.1) * 4.4) - l.x) * (1 - Math.exp(-9 * dt)); l.s += ((on ? (q ? 1 : 0.62) : 0.001) - l.s) * (1 - Math.exp(-10 * dt));
      let light = 0, col = OFF, sign = -1, swell = 0, state = 'off';
      if (q) {
        const d = q.at - v.beat; // beats to its moment
        if (lead) { if (q.lit) { light = 1; col = BLUE; sign = MOVES.indexOf(q.move); state = 'hit'; } else { col = PALE; light = 0.35; state = 'empty'; swell = 0.2 * Math.max(0, 1 - Math.abs(d) / 0.5); } }
        else if (copy) { light = q.lit ? 0.9 : 0; col = BLUE; sign = q.lit ? MOVES.indexOf(q.move) : -1; const a = s.acts.find((a) => a.at - s.at === i); if (a) swell = 0.22 * Math.max(0, 1 - Math.abs(a.at - v.beat) / 0.4); state = 'copy'; }
        else if (q.state === 'perfect' || q.state === 'good') { light = 1; col = BLUE; sign = MOVES.indexOf(q.move); state = 'hit'; } else if (q.state === 'miss') { light = 0.12; col = GREY; sign = MOVES.indexOf(q.move); state = 'miss'; }
        else if (q.lit) { const out = q.dark && !call; light = out ? 0 : call ? 1 : 0.8; col = out ? OFF : GOLD; sign = out ? -1 : MOVES.indexOf(q.move); state = out ? 'dark' : 'lit'; if (i === next && s.kind !== 'freeze' || (s.kind === 'freeze' && i === next && v.mood !== 'still')) { swell = 0.3 * Math.max(0, 1 - Math.abs(d) / 0.9); if (!out) light = 0.8 + 0.4 * Math.max(0, 1 - Math.abs(d) / 0.6); } }
        if (v.beat - q.wrong < 0.5 && q.wrong > 0) l.swing.kick(Math.sin(t * 60) * 0.9);
      }
      if (state !== l.state) { if (state === 'hit') { l.pop.kick(7); l.swing.kick(2.5 * (i % 2 ? 1 : -1)); } else if (state === 'lit') l.pop.kick(4.5); else if (state === 'miss') l.swing.kick(1.5); l.state = state; }
      const k = 1 - Math.exp(-16 * dt); l.light += (light - l.light) * k; l.col.lerp(col, k); if (sign >= 0 || l.light < 0.2) l.sign = sign;
      const pop = l.pop.to(0, Math.max(dt, 1e-4)), a = l.swing.to(0.05 * Math.sin(t * 1.3 + i), Math.max(dt, 1e-4)), y = ROPE - 0.36 - 0.34 * (1 - (l.x / PLACE.side) ** 2) - 0.5 * SIZE, size = SIZE * l.s * (1 + swell + 0.5 * pop);
      this.o.position.set(l.x + Math.sin(a) * 0.5, y, 0); this.o.rotation.z = a; this.o.scale.setScalar(Math.max(0.001, size)); this.o.updateMatrix(); for (const m of [this.bodies, this.faces, this.halo]) m.setMatrixAt(i, this.o.matrix); this.look.setXY(i, l.sign, Math.min(1.2, l.light)); this.tint.setXYZ(i, l.col.r, l.col.g, l.col.b); this.at[i].set(l.x, y, this.z + 0.4);
    }
    for (const m of [this.bodies, this.faces, this.halo]) m.instanceMatrix.needsUpdate = true; this.look.needsUpdate = this.tint.needsUpdate = true;
  }
}
