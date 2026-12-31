/**
 * The two fires of the road, sculpted and not noisy: a few curved sheets one behind another, on each of them tongues worked out as smooth shapes (never a texture), in clear layers of wine red, orange, gold and a near-white heart (FLAME, shared with view/fx).
 * Every edge is as sharp as one pixel at any distance; nothing in them is finer than a hand.
 *   Wave     the breath of the great dragon: a breaker over the whole road that rolls towards the hero, higher than he is, its crest leans over; it parts round the ball of his shield, or runs low round his legs.
 *   Curtain  what the fat baby dragon spits: from both corners of his mouth a jet that fans out to the rail, with a clear gap where he sits; struck, it goes out from the middle to the sides.
 */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, type IUniform } from 'three';
import { HEAT } from '../../solar/view/fx/fire.ts';
import { FLAME } from '../view/fx/flame-look.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
/** Height of the breaker; from its foot to the last flames behind it; half the road. */
export const CREST = 2.25, LONG = 3.6, HALF = 3.35;
/** tongues(): 0..1, pointed, side by side, each with its own height, they rise, sway and sink. layers(): from e = 0 in the root .. 1 at the outline to the heat: three shapes one inside another, each with tongues of its own. */
const SHAPES = `
  float h1(float n) { return fract(sin(n * 91.345 + 3.1) * 47453.55); }
  float tongues(float x, float t, float q) {
    float o = 0.; for (int i = 0; i < 2; i++) {
      float X = x / (i == 0 ? 1.15 : .62) + q * 7. + float(i) * .37, c = floor(X), u = fract(X), r = h1(c + float(i) * 17.), a = .5 + .24 * sin(t * (2.5 + 2. * r) + r * 40.), k = u < a ? u / a : (1. - u) / (1. - a);
      k = (.35 + .65 * r) * (.74 + .26 * sin(t * (5. + 4. * r) + r * 23.)) * (i == 0 ? 1. : .66) * k * sqrt(k); o = max(o, k) + .10 * min(o, k); }
    return o; }
  float layers(float e, float x, float t, float q, float hot) {
    float mid = e / (.60 + .42 * tongues(x * 1.15, t * 1.15, q + 3.3) + hot * .4), core = e / (.26 + .52 * tongues(x * .95, t * 1.3, q + 6.1) + hot * .55);
    return .33 * clamp((1. - e) * 2.4, 0., 1.) + .27 * smoothstep(0., .30, 1. - mid) + .34 * smoothstep(0., .34, 1. - core); }`;
const OUT = `
    if (a < .004) discard; vec3 c = flame(clamp(h, 0., 1.)); gl_FragColor = vec4(linearToOutputTexel(vec4(c, 1.)).rgb * a, a); }`;
/** `n` sheets, the last one first (they are painted over one another); position = (-1..1 across, 0..1 up, number of the sheet, 0 = in front). */
function sheets(n: number, across: number, up: number) {
  const at: number[] = [], index: number[] = [], g = new BufferGeometry(); for (let s = n - 1; s >= 0; s--) { const base = at.length / 3; for (let j = 0; j <= up; j++) for (let i = 0; i <= across; i++) at.push(i / across * 2 - 1, j / up, s); for (let j = 0; j < up; j++) for (let i = 0; i < across; i++) { const a = base + j * (across + 1) + i, b = a + across + 1; index.push(a, a + 1, b + 1, a, b + 1, b); } }
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(index); return g;
}
const paint = (g: BufferGeometry, uniforms: Record<string, IUniform>, vertexShader: string, fragmentShader: string) => {
  const s = new ShaderMaterial({ uniforms, vertexShader, fragmentShader: `${HEAT} ${FLAME} ${SHAPES} ${fragmentShader}`, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); s.forceSinglePass = true; const m = new Mesh(g, s); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; return m;
};

export class Wave {
  private readonly u = { stone: v(new Vector3(0, -9, 0)), time: v(0), front: v(0), size: v(0.6), held: v(0), after: v(0), lift: v(0), wide: v(HALF), seed: v(0) };
  readonly mesh = paint(sheets(6, 20, 12), this.u, `uniform float front, lift, wide; varying vec3 P; varying float S;
    void main() { S = position.z; float y = position.y * 3.9, k = y / 2.2; P = vec3(position.x * (wide + .95), y + lift, front + .35 + S * ${(LONG / 6).toFixed(2)} - .62 * k * k / (1. + .35 * k) * (1.15 - .10 * S) + .30 * sin(position.x * 4. + S * 1.9)); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`, `
    uniform vec3 stone; uniform float time, size, held, after, lift, wide, seed; varying vec3 P; varying float S;
    void main() {
      float y = P.y - lift, q = seed + S * .371, x = P.x + (.10 + y * .17) * sin(y * 3.1 - time * 5.5 + P.x * .9 + S * 2.) + y * .06 * sin(y * 6.3 - time * 9. + P.x * 2.1), side = smoothstep(.90, -1.1, abs(P.x) - wide);
      float env = S < .5 ? .60 : S < 1.5 ? .90 : S < 2.5 ? 1.06 : S < 3.5 ? .95 : S < 4.5 ? .72 : .45, H = ${CREST.toFixed(2)} * side * env * (.58 + .12 * sin(P.x * .8 + time * 1.3 + S) + .82 * tongues(x, time, q)) * (1. - after);
      // the ball of the shield: a clean cut, white-hot along it, a quiet pocket behind; without it only a hole as wide as he is, and low flames before the lens
      vec3 d = P - stone; float past = smoothstep(.2, -.9, d.z); H = min(H, mix(9., mix(.42, 1.7, held) * (.6 + .6 * tongues(x, time, q)), past)); float open1 = size * (1. + held * .20 * max(0., -d.z)), gap = length(vec3(d.x, d.y * mix(.55, .9, held), max(d.z, 0.) + min(d.z, 0.) * .12)) - open1;
      float in1 = H - y, e = y / max(H, .02), a = smoothstep(0., fwidth(in1) * 1.3 + .004, in1) * smoothstep(0., fwidth(gap) * 1.3 + .004, gap); a *= smoothstep(-2.5, -1.3, d.z) * smoothstep(.6, 1.5, distance(cameraPosition, P)) * (1. - smoothstep(.6, 1., after));
      float hot = held * exp(-max(gap, 0.) * 2.6), h = layers(e, x, time, q, .18 * step(S, 1.5) + hot) - .05 * S * (1. - hot);${OUT}`);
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
      float fan = smoothstep(0., 1.9, s), fall1 = smoothstep(4., 1.9, s), run = s - .28 * max(0., y - .8) - time * 1.5 + (.05 + y * .13) * sin(y * 4.2 - time * 7. + s);
      float mid = mix(mouth.y, .30, smoothstep(.2, 2.2, s)) + .05 * sin(s * 3. - time * 9.) * smoothstep(1.6, .2, s), up = mix(mouth.y + .09, .45 + fall1 * (.62 - .14 * S + (1.75 - .25 * abs(S - 1.)) * tongues(run, time, q)), fan), low = mix(mouth.y - .10, -.9, smoothstep(.05, 1.4, s));
      float e = y > mid ? (y - mid) / max(.03, up - mid) : (mid - y) / max(.03, mid - low), end = smoothstep(reach - 1.3, reach + .15 + .22 * sin(y * 3.3 - time * 7. + S * 2.), s); e = 1. - (1. - e) * (1. - end * end);
      float cut = empty > .01 ? s - empty + .20 * sin(y * 3.6 - time * 9. + S) : 9., gap = min(cut, length(vec3(P.x - stone.x, (y - stone.y) * .55, P.z - stone.z)) - size), in1 = 1. - e;
      float a = smoothstep(0., fwidth(in1) * 1.3 + .003, in1) * smoothstep(0., fwidth(gap) * 1.3 + .004, gap) * smoothstep(.6, 1.5, distance(cameraPosition, P)), h = layers(e, run, time, q, .9 * exp(-s * 1.5)) - .07 * S; h = min(h, .10 + gap * 1.2); if (s < 0.) discard;${OUT}`);
  /** `corner` half his mouth; reach: how far it has come (units from the corner); empty: how far it has gone out again; hole: radius of what is torn open round the hero. */
  set(mouth: Vector3, corner: number, reach: number, empty: number, hero: Vector3, hole: number, t: number, seed: number) {
    const u = this.u; u.mouth.value.copy(mouth); u.corner.value = corner; u.reach.value = reach; u.empty.value = empty; u.stone.value.set(hero.x, hero.y + 0.9, hero.z); u.size.value = hole; u.time.value = t % 600; u.seed.value = seed; this.mesh.visible = reach > 0.05 && empty < reach;
  }
  off() { this.mesh.visible = false; }
}
