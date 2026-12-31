/** What travels by itself: rings of fire on the floor (their height is the true one), and the giant blade of the epic blow with the cut it leaves on the floor and in the clouds. */
import { BufferAttribute, BufferGeometry, CircleGeometry, Group, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import type { Hazard } from '../../types.ts';
import { clamp, damp, light, u, type U } from '../../../comun/fx/glsl.ts';
import { HEAT, noise, over, Volume } from './fire.ts';

type Wave = Extract<Hazard, { kind: 'ring' }>; type Blade = Extract<Hazard, { kind: 'blade' }>;
/** The wave is walked through only inside a thin skin round it: a tube with a square section. position = (share of the circle, inner 0 / outer 1, low 0 / high 1). */
const RING_V = 'uniform float r; uniform vec3 mid; vec4 place() { float a = position.x * 6.2831853, R = max(.05, r + mix(-1.75, .5, position.y)); return vec4(mid + vec3(sin(a) * R, position.z * 1.15, cos(a) * R), 1.); }';
const RING_F = `uniform vec3 mid; uniform float r, tall, time, fade;
  void field(vec3 p, out float f, out float h) {
    vec3 e = p - mid; float R = length(e.xz), z = R - r, y = p.y; h = 0.; if (z > .56 || z < -1.82 || y > 1.22) { f = -10.; return; } vec2 d = e.xz / max(R, .01);
    vec2 c = d * (R - r * .35); float big = texture(lumps, vec3(c * .16, time * .25)).r, lick = texture(lumps, vec3(c * .36, y * .30 - time * 1.05)).r, fine = texture(lumps, vec3(c * .60, y * .6 - time * 1.7)).g;
    // solid to its true height, with thin tongues above; a bright lip curls over in front, a long low back behind
    float H = tall * (.74 + .50 * big), tip = H + 1.5 * max(lick - .43, 0.) + .08 * (fine - .5), k = clamp(y / H, 0., 1.8), face = .30 * k * k * smoothstep(1.7, .9, k) + .05 * (fine - .5) + .24 * (lick - .5) * smoothstep(.9, .0, k) - .20 * smoothstep(.55, .0, abs(k - .40)) - .02, rear = mix(1.45, .22, smoothstep(0., .85, k)) * (.45 + 1.1 * lick);
    f = min(min(face - z, z + rear), tip - y) * .72 - .5 * (1. - fade); float ahead = face - z;
    h = clamp(.78 * smoothstep(.24, .0, ahead) * smoothstep(.35, .95, k) + .48 - .40 * ahead + .50 * (fine - .5) - .22 * smoothstep(1., 1.8, k) + .25 * (lick - .5) - .24 * smoothstep(.75, .1, k) * smoothstep(.45, .0, ahead), 0., 1.); }`;
/** Light on the floor before the wave and lines that cool behind it. */
const WAKE_F = `precision highp sampler3D; uniform sampler3D lumps; ${HEAT} uniform vec3 mid; uniform float r, time, fade; varying vec3 w; void main() { float R = length(w.xz - mid.xz), d = r - R; if (d < -1.1 || d > 4.2 || R < 1.) discard; float k = clamp(d / 4.2, 0., 1.), n = texture(lumps, vec3(w.xz * .30, .15)).g, m = texture(lumps, vec3(w.xz * .16, .6)).r;
  float line = smoothstep(.09 * (1. - k) + .01, .0, abs(n - .5)) + .7 * smoothstep(.06 * (1. - k) + .001, .0, abs(m - .5)), hot = clamp(line, 0., 1.) * smoothstep(1., .1, k) * smoothstep(-.1, .3, d) * fade, soot = .40 * (1. - k) * smoothstep(-.1, .6, d) * fade; vec4 o = show(mix(lin(.16, .07, .08), fire(.68 * (1. - k) + .05), hot / max(.001, hot + soot * (1. - hot))), hot + soot * (1. - hot)); float g = smoothstep(-1.1, .0, d) * smoothstep(1.6, 0., d) * fade; o.rgb += show(lin(1., .42, .08), .5 * g * g).rgb; gl_FragColor = o; }`;
/** part 0: the blade itself, turned to the camera around its height; part 1: its cut in the floor behind it. */
const BLADE_V = `
  attribute float part; uniform float size, back; varying vec2 p; varying float what;
  void main() { what = part; p = position.xy;
    if (part < .5) gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x * size * .95, (p.y * .5 + .5) * size * 2.6 - .1, 0., 1.);
    else gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x * 1.6, .05, (p.y * .5 - .5) * back, 1.); }`;
const BLADE_F = `
  uniform float time, fade, core; varying vec2 p; varying float what;
  void main() {
    vec4 o = vec4(0.);
    if (what < .5) {
      // a blade of light standing on the floor, wide wings of wake to both sides
      float y = p.y * .5 + .5, w = .20 * pow(clamp((1. - y) / .85, 0., 1.), .55) * smoothstep(-.02, .10, y), x = abs(p.x), aa = fwidth(p.x) * 1.2, d = x - w;
      add(o, BLUE, .9 * exp(-max(d, 0.) * 5.) * smoothstep(1., .55, x) * smoothstep(1., .8, y)); float wing = abs(x - (.10 + .85 * pow(1. - y, 2.2))); over(o, ICE, .75 * smoothstep(.10 * (1. - y) + .02, .0, wing) * smoothstep(1., .2, x) * smoothstep(.9, .3, y));
      float run = n2(vec2(x * 16., y * 5. + time * 9.)); over(o, ICE, .45 * smoothstep(.55, .8, run) * exp(-max(d, 0.) * 4.) * smoothstep(1., .6, x) * smoothstep(1., .7, y));
      // solid on its way; at the boss only its edge and a crack of light stay, so that his face is seen through it
      float line = band(d, -.035, .0, aa); o *= mix(.35, 1., core); over(o, NIGHT, .5 * core * smoothstep(.07, .0, d) * step(0., y)); over(o, ICE, max(core, .10) * smoothstep(aa, -aa, d)); over(o, vec3(1.), core * smoothstep(aa, -aa, d + w * .35)); over(o, vec3(.9, 1., 1.), line * step(.01, w)); over(o, vec3(1.), smoothstep(.022 * w / .2 + aa, .0, x) * step(.01, w));
    } else { float x = abs(p.x), l = p.y * .5 + .5; over(o, NIGHT, .5 * smoothstep(.30, .1, x) * l); add(o, BLUE, exp(-x * 5.) * l * smoothstep(1., .6, x)); over(o, ICE, smoothstep(.12, .07, x) * l); over(o, vec3(1.), smoothstep(.06, .03, x) * l); }
    gl_FragColor = o * fade;
  }`;
/** A tear in the clouds, far behind the boss, from the horizon to the top; it opens and closes. */
const SKY_V = 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const SKY_F = `
  uniform float open, time, fade; varying vec2 p;
  void main() {
    float y = p.y * .5 + .5, rag = (n2(vec2(y * 7., 3. + sign(p.x) * 5.)) - .5) * .16 + (n2(vec2(y * 21., 9. + sign(p.x) * 3.)) - .5) * .05, w = open * (.05 + .34 * pow(y, 1.3)) + rag * open, x = abs(p.x), aa = .012; vec4 o = vec4(0.);
    add(o, BLUE, .55 * exp(-max(0., x - w) * 5.) * open * smoothstep(1., .7, x)); over(o, vec3(.42, .78, .98), smoothstep(aa, -aa, x - w) * .92); over(o, vec3(.80, .97, 1.), smoothstep(.02, -.10, x - w * .75)); over(o, vec3(1.), smoothstep(.03, -.03, x - w * .30));
    over(o, vec3(1., .99, .94), .95 * band(x - w, -.018, .022, .008) * open);
    float a = atan(p.x, y + .25), ray = smoothstep(.45, .8, n2(vec2(a * 13., time * .5))); add(o, vec3(.7, .93, 1.), .38 * ray * open * smoothstep(1., .3, x) * smoothstep(1., .5, y));
    gl_FragColor = o * fade * smoothstep(0., .10, y) * smoothstep(1., .82, y);
  }`;

function ringGeometry(N = 110) {
  const P: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (const [y, z] of [[1, 0], [1, 1], [0, 1], [0, 0]]) P.push(i / N, y, z);
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); return g;
}
function twoQuads() {
  const P: number[] = [], part: number[] = []; for (const w of [1, 0]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); part.push(w); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g;
}

const RINGS = 3;
class Ring { readonly u = { r: u(1), mid: u(new Vector3()), tall: u(0.5), time: u(0), fade: u(1), lumps: noise() }; readonly volume: Volume; readonly wake: Mesh;
  constructor(g: BufferGeometry) { this.volume = new Volume(this.u, { steps: 34, thick: 7, smoke: 1.4, rim: 0.1, near: 0.06, far: 0.6, order: 5, field: RING_F, skin: { g, vertex: RING_V, deep: 3.6 } }); this.wake = new Mesh(new CircleGeometry(1, 64).rotateX(-Math.PI / 2), over(this.u, 'varying vec3 w; void main() { vec4 m = modelMatrix * vec4(position, 1.); w = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }', WAKE_F, { pull: 2 })); this.wake.frustumCulled = false; this.wake.renderOrder = 1; this.wake.visible = false; }
}
export class Travellers {
  readonly root = new Group(); private readonly rings: Ring[] = []; private readonly time: IUniform<number>; private readonly blade: Mesh; private readonly bu: U; private readonly sky: Mesh; private readonly su: U;
  private used = 0; private cut = 0; private from = 0; private tear = 0; private size = 3; private bladeOn = false;
  constructor(time: IUniform<number>) {
    this.time = time; const g = ringGeometry(); for (let i = 0; i < RINGS; i++) { const x = new Ring(g); this.rings.push(x); this.root.add(x.wake, x.volume.mesh); }
    this.bu = { size: u(3), back: u(1), fade: u(1), core: u(1), time }; this.blade = new Mesh(twoQuads(), light(this.bu, BLADE_V, BLADE_F, { pull: 4 })); this.blade.frustumCulled = false; this.blade.visible = false; this.blade.renderOrder = 8; this.root.add(this.blade);
    this.su = { open: u(0), fade: u(1), time }; this.sky = new Mesh(new PlaneGeometry(2, 2), light(this.su, SKY_V, SKY_F)); this.sky.frustumCulled = false; this.sky.visible = false; this.sky.renderOrder = -5; this.root.add(this.sky);
  }
  begin() { this.used = 0; this.bladeOn = false; }
  ring(h: Wave) {
    const x = this.rings[this.used++]; if (!x) return; const n = x.u; x.volume.mesh.visible = x.wake.visible = true; n.r.value = h.r; n.mid.value.set(h.x, 0, h.z); n.tall.value = h.h; n.time.value = this.time.value; n.fade.value = clamp((h.max - h.r) / 1.2); x.wake.position.set(h.x, 0.024, h.z); x.wake.scale.setScalar(h.r + 1.2);
  }
  /** (hx, hz): where the hero stands; the cut runs from there to the blade. gap: to the middle of the boss. */
  fly(h: Blade, hx: number, hz: number, gap: number) {
    this.bu.core.value = clamp((gap - 3) / 1.6);
    if (!this.blade.visible || this.cut <= 0) this.from = 0; this.bladeOn = true; this.cut = 1; this.blade.visible = true; this.from = Math.max(this.from, Math.hypot(h.x - hx, h.z - hz));
    this.blade.position.set(h.x, 0, h.z); this.blade.rotation.y = h.dir; this.bu.size.value = this.size = h.size * 2.9; this.bu.back.value = this.from; this.bu.fade.value = 1;
  }
  /** The clouds open in the direction `dir` seen from (x, z). */
  split(x: number, z: number, dir: number) { this.tear = 3.2; this.sky.position.set(x + Math.sin(dir) * 62, 24, z + Math.cos(dir) * 62); this.sky.rotation.y = dir + Math.PI; this.sky.scale.set(26, 30, 1); }
  get light() { return Math.max(this.su.open.value as number, 0); }
  end(dt: number) {
    for (let i = this.used; i < RINGS; i++) this.rings[i].volume.mesh.visible = this.rings[i].wake.visible = false;
    if (!this.bladeOn && this.blade.visible) { this.cut -= dt * 3.6; this.bu.core.value = 0; this.bu.fade.value = Math.max(0, this.cut) ** 1.5; this.bu.size.value = this.size * (1 + 0.7 * (1 - this.cut)); if (this.cut <= 0) this.blade.visible = false; }
    if (this.tear > 0) { this.tear -= dt; this.su.open.value = damp(this.su.open.value, this.tear > 0.9 ? 1 : 0, this.tear > 0.9 ? 7 : 3.5, dt); this.sky.visible = this.tear > 0; if (this.tear <= 0) this.su.open.value = 0; }
  }
  clear() { for (const r of this.rings) r.volume.mesh.visible = r.wake.visible = false; this.blade.visible = this.sky.visible = false; this.tear = this.cut = 0; this.su.open.value = 0; }
  warm(on: boolean) { this.rings[0].volume.mesh.visible = this.rings[0].wake.visible = this.blade.visible = this.sky.visible = on; }
}
