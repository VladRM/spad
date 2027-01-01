/**
 * The two fires of the road, sculpted and not noisy: a few curved sheets one behind another, on each of them curled tongues that stream upwards, each sheet at a speed of its own, grow thin and tear off (fire-look.ts): deep red skin, orange, gold, a cream-white heart at the root.
 * The sheets in front are low and bright, those behind tall and red; round all of it a breath of warm light, above it a thin dark smoke. Every edge is as sharp as one pixel at any distance.
 *   Wave     the breath of the great dragon: a breaker over the whole road that rolls towards the hero, higher than he is, its crest leans over; it parts round the ball of his shield, or runs low round his legs.
 *   Curtain  what the fat baby dragon spits: from both corners of his mouth a jet that fans out to the rail, with a clear gap where he sits; struck, it goes out from the middle to the sides.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type IUniform } from 'three';
import { LICK, licks } from './fire-look.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** Height of the breaker; from its foot to the last flames behind it; half the road. */
export const CREST = 2.25, LONG = 3.6, HALF = 3.35;
/** `f` depth of the fire (< 0 outside), `h` its heat, `a` what else cuts it, `air` strength of the glow round it. */
export const OUT = `
    float px = fwidth(f), in1 = smoothstep(0., px * 1.3 + .02, f) * a, halo = air * a * smoothstep(-.62, .0, f) * (1. - in1); if (in1 + halo < .004) discard;
    vec3 c = linearToOutputTexel(vec4(burn(clamp(h, 0., 1.)), 1.)).rgb; gl_FragColor = vec4(c * in1 + vec3(1., .42, .10) * halo * halo * .55, in1 + halo * .10); }`;
/** `n` sheets, the last one first (they are painted over one another); position = (-1..1 across, 0..1 up, number of the sheet, 0 = in front). */
export function sheets(n: number, across: number, up: number) {
  const at: number[] = [], index: number[] = [], g = new BufferGeometry(); for (let s = n - 1; s >= 0; s--) { const base = at.length / 3; for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) at.push(i / across * 2 - 1, j / up, s); for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = base + j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b + 1, a, b + 1, b); } }
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); return g;
}
export const paint = (g: BufferGeometry, uniforms: Record<string, IUniform>, vertexShader: string, fragmentShader: string) => {
  const s = new ShaderMaterial({ uniforms: { ...uniforms, licks: { value: licks() } }, vertexShader, fragmentShader: `${LICK} ${fragmentShader}`, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); s.forceSinglePass = true; const m = new Mesh(g, s); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; return m;
};

export class Wave {
  private readonly u = { stone: v(new Vector3(0, -9, 0)), time: v(0), front: v(0), size: v(0.6), held: v(0), after: v(0), lift: v(0), wide: v(HALF), seed: v(0) };
  /** Sheets 0..4 are fire, the last one is its smoke. */
  readonly mesh = paint(sheets(6, 20, 12), this.u, `uniform float front, lift, wide; varying vec3 P; varying float S;
    void main() { S = position.z; float y = position.y * 3.9, k = y / 2.2; P = vec3(position.x * (wide + .95), y + lift, front + .35 + S * ${(LONG / 6).toFixed(2)} - .62 * k * k / (1. + .35 * k) * (1.15 - .10 * S) + .30 * sin(position.x * 4. + S * 1.9)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, `
    uniform vec3 stone; uniform float time, size, held, after, lift, wide, seed; varying vec3 P; varying float S;
    void main() {
      float y = P.y - lift, q = seed + S * .371, x = P.x, side = smoothstep(.75, -1.3, abs(P.x) - wide); vec3 d = P - stone; float past = smoothstep(.2, -.9, d.z), near = smoothstep(-2.5, -1.3, d.z) * smoothstep(.6, 1.5, distance(cameraPosition, P)) * (1. - smoothstep(.6, 1., after));
      // the ball of the shield: a clean cut, white-hot along it, a quiet pocket behind; without it only a hole as wide as he is, and low flames before the lens
      float open1 = size * (1. + held * .20 * max(0., -d.z)), gap = length(vec3(d.x, d.y * mix(.55, .9, held), max(d.z, 0.) + min(d.z, 0.) * .12)) - open1;
      if (S > 4.5) { float n = texture2D(licks, vec2(x * .11 + .03 * sin(y + time) + seed, y * .16 - time * .20)).a, m = texture2D(licks, vec2(x * .2 - seed, y * .24 - time * .31)).a, k = smoothstep(.42, .66, n * .65 + m * .45) * smoothstep(1.1, 2., y) * smoothstep(3.7, 2.4, y) * side * near * (1. - past) * smoothstep(0., .6, gap) * .34; if (k < .004) discard; gl_FragColor = vec4(mix(vec3(.16, .09, .17), vec3(.46, .20, .15), smoothstep(2.5, 1.2, y)) * k, k); return; }
      // the front ones low and quick, the ones behind tall and slow; slow swells run along the crest
      float env = S < .5 ? .44 : S < 1.5 ? .68 : S < 2.5 ? .88 : S < 3.5 ? .95 : .76, swell = texture2D(licks, vec2(x * .07 + time * .06 + q, q)).a, H = ${CREST.toFixed(2)} * side * env * (.62 + .85 * swell) * (1. - after); H = min(H, mix(9., mix(.42, 1.7, held) * (.7 + .8 * swell), past));
      float e = y / max(H * 1.12, .02), t = time * (1.25 - .13 * S), f = lick(e, vec2(x * sign(fract(q * 7.) - .5), y), t, q), hot = held * exp(-max(gap, 0.) * 2.6), a = near * smoothstep(0., .20, y - .55 * (texture2D(licks, vec2(x * .22 + S * .3, time * .20 + q)).a - .30) - .02 * S) * smoothstep(0., fwidth(gap) * 1.3 + .004, gap) * (1. - smoothstep(.97, 1.25, e));
      float h = f * (.84 - .11 * S) + (S < .5 ? .30 : S < 1.5 ? .14 : S < 2.5 ? .02 : 0.) + .30 * smoothstep(1.1, .1, y) + hot * .5, air = .75 * (1. - .5 * past);${OUT}`);
  /** `z` of its foot; the hero; held 0..1 the shield; after 0..1 it dies; lift, wide: while it still falls from his mouth. */
  set(z: number, hero: Vector3, held: number, after: number, lift: number, wide: number, t: number, seed: number) {
    const u = this.u; u.time.value = t % 600; u.front.value = z; u.stone.value.set(hero.x, hero.y + 0.85 + 0.15 * held, hero.z + 0.1 * held); u.held.value = held; u.size.value = 0.62 + 0.72 * held; u.after.value = after; u.lift.value = lift; u.wide.value = wide; u.seed.value = seed; this.mesh.visible = after < 1 && z + LONG > hero.z - 2.6;
  }
  off() { this.mesh.visible = false; }
}

export class Curtain {
  private readonly u = { mouth: v(new Vector3()), stone: v(new Vector3(0, -9, 0)), time: v(0), reach: v(0), empty: v(0), size: v(0.1), corner: v(0.33), seed: v(0) };
  readonly mesh = paint(sheets(3, 24, 6), this.u, `uniform vec3 mouth; uniform float corner; varying vec3 P; varying float S;
    void main() { S = position.z; float x = position.x * 4.9; P = vec3(mouth.x + x, position.y * 3.5, mouth.z + (S - 1.) * .26 * smoothstep(0., 1.4, abs(x) - corner) + .12 * sin(x * 1.7 + S * 2.)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, `
    uniform vec3 mouth, stone; uniform float time, reach, empty, size, corner, seed; varying vec3 P; varying float S;
    void main() {
      float x = P.x - mouth.x, s = abs(x) - corner, y = P.y, q = seed + S * .371 + (x < 0. ? .53 : 0.);
      // the jet leaves the corner of his mouth level and thin, then fans out: down to the road, up over the hero's head; its tongues lean outwards and run on
      float fan = smoothstep(0., 1.9, s), fall1 = smoothstep(4., 1.9, s), n = texture2D(licks, vec2(s * .10 - time * .32 + q, .3 * S + q)).a;
      float mid = mix(mouth.y, .30, smoothstep(.2, 2.2, s)) + .05 * sin(s * 3. - time * 9.) * smoothstep(1.6, .2, s), up = mix(mouth.y + .12, .50 + fall1 * (.70 - .14 * S + (1.25 - .25 * abs(S - 1.)) * n), fan), low = mix(mouth.y - .12, -1.6, smoothstep(.05, 1.4, s));
      float e = y > mid ? (y - mid) / max(.03, up - mid) : (mid - y) / max(.03, mid - low), end = smoothstep(reach - 1.3, reach + .15 + .22 * sin(y * 3.3 - time * 7. + S * 2.), s); e = max(e, mix(e, 1.3, end * end));
      float cut = empty > .01 ? s - empty + .20 * sin(y * 3.6 - time * 9. + S) : 9., gap = min(cut, length(vec3(P.x - stone.x, (y - stone.y) * .55, P.z - stone.z)) - size);
      // they run outwards from his mouth and bend upwards on their way
      vec2 way = vec2(y * 1.2 - s * .35, s * .80 + y * .55); float f = lick(e, way, time * (1.7 - .22 * S), q) * mix(.7, 1., fan), a = smoothstep(0., .24, y - .55 * (texture2D(licks, vec2(s * .22 - time * .3 + S * .3, time * .20 + q)).a - .28)) * smoothstep(0., fwidth(gap) * 1.3 + .004, gap) * smoothstep(.6, 1.5, distance(cameraPosition, P)) * (1. - smoothstep(.97, 1.2, e)), h = f * (.84 - .16 * S) + .06 + .5 * exp(-s * 1.5), air = .6; h = min(h, .10 + gap * 1.2); if (s < 0.) discard;${OUT}`);
  /** `corner` half his mouth; reach: how far it has come (units from the corner); empty: how far it has gone out again; hole: radius of what is torn open round the hero. */
  set(mouth: Vector3, corner: number, reach: number, empty: number, hero: Vector3, hole: number, t: number, seed: number) {
    const u = this.u; u.mouth.value.copy(mouth); u.corner.value = corner; u.reach.value = reach; u.empty.value = empty; u.stone.value.set(hero.x, hero.y + 0.9, hero.z); u.size.value = hole; u.time.value = t % 600; u.seed.value = seed; this.mesh.visible = reach > 0.05 && empty < reach;
  }
  off() { this.mesh.visible = false; }
}

/** What the breath leaves on the paving, for as long as it takes to cool: charred stone, cracks that glow; hottest at the foot of the fire. World-locked: it does not slide with the wave. */
export class Burn {
  private readonly u = { z0: v(0), z1: v(1), heat: v(0), time: v(0) };
  readonly mesh = (() => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = paint(g, this.u, `uniform float z0, z1; varying vec2 p; void main() { p = vec2(position.x * 3.3, mix(z0, z1, position.y)); gl_Position = projectionMatrix * viewMatrix * vec4(p.x, .035, p.y, 1.); }`, `
    uniform float z0, z1, heat, time; varying vec2 p;
    void main() { vec4 n = texture2D(licks, p * .27), m = texture2D(licks, p * .37 + .3); float lump = n.a * .7 + m.a * .3, d = p.y - z0, in1 = smoothstep(0., .9, d + (lump - .5) * 1.6) * smoothstep(0., 2.2, z1 - p.y + (lump - .5) * 2.) * smoothstep(3.3, 2.5, abs(p.x) + (lump - .5) * 1.4); if (in1 * heat < .004) discard;
      // it cools behind the fire
      float hot = heat * smoothstep(.0, .35, in1) * exp(-max(d - 2.5, 0.) * .16) * (.80 + .20 * sin(time * 7. + lump * 30.)), w = fwidth(n.b) * 1.2, line = 1. - smoothstep(.03 + .09 * hot * lump, .10 + .12 * hot * lump + w, n.b), glow = exp(-n.b * 5.) * hot; float lit = line * smoothstep(.04, .5, hot) * smoothstep(.42, .62, lump);
      float dark = in1 * heat * (.50 + .30 * m.a); vec3 c = linearToOutputTexel(vec4(burn(.10 + .55 * hot * (.3 + .9 * lump)), 1.)).rgb; gl_FragColor = vec4(c * lit * in1 + vec3(.95, .26, .04) * glow * .42 * in1, max(dark, lit * in1)); }`); m.renderOrder = 0; const s = m.material as ShaderMaterial; s.polygonOffset = true; s.polygonOffsetFactor = -1; s.polygonOffsetUnits = -2; return m; })();
  /** From the foot of the fire back to where it began; heat 1..0. */
  set(z0: number, z1: number, heat: number, t: number) { const u = this.u; u.z0.value = z0; u.z1.value = z1; u.heat.value = heat; u.time.value = t % 600; this.mesh.visible = heat > 0.01 && z1 > z0 + 0.3; }
  off() { this.mesh.visible = false; }
}
