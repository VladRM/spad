/** What travels by itself: electric rings on the floor (their height is the true one), and the giant blade of the epic blow with the cut it leaves on the floor and in the clouds. */
import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, type IUniform } from 'three';
import type { Hazard } from '../../types.ts';
import { clamp, damp, light, u, type U } from '../../../comun/fx/glsl.ts';

type Ring = Extract<Hazard, { kind: 'ring' }>; type Blade = Extract<Hazard, { kind: 'blade' }>;
/** part 0: the wall (y 0..1 = 0..h); part 1: light on the floor, before (y > 0) and behind the wall. */
const RING_V = `
  attribute float part; uniform float r, h, time; varying vec3 q; varying float what;
  void main() {
    float a = position.x * TAU, y = position.y, R = part < .5 ? r - .10 * y : max(.1, r + (y - .72) * 1.9), H = 0.;
    if (part < .5) { H = y * h * (1. + .10 * (vn(position.x * 90. + floor(time * 16.) * 5.1) - .3) * step(.5, y)); }
    q = vec3(a * r, y, a); what = part; gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * R, H + .03, cos(a) * R, 1.);
  }`;
const RING_F = `
  uniform float time, fade, h; varying vec3 q; varying float what;
  void main() {
    vec4 o = vec4(0.); float y = q.y;
    if (what < .5) {
      float aa = fwidth(y) * 1.2, st = floor(time * 14.), z = abs(fract(q.x * .55 + (vn(y * 4. + st * 3.1 + floor(q.x * .55) * 7.) - .5) * .7) - .5), z2 = abs(fract(q.x * 1.3 + .4 + (vn(y * 5. + st * 5.7 + floor(q.x * 1.3 + .4) * 3.) - .5) * .8) - .5);
      over(o, DEEP, .62); over(o, GOLD, .75 * smoothstep(.1, .95, y)); over(o, CREAM, smoothstep(.09, .04, z)); over(o, CREAM, .7 * smoothstep(.10, .04, z2) * smoothstep(.75, .4, y));
      over(o, SHADE, .55 * band(y, .70, .78, .03)); over(o, vec3(1., .99, .9), smoothstep(.78 - aa, .78 + aa, y)); over(o, CREAM, smoothstep(.10, .04, y));
    } else {
      float b = y > .72 ? smoothstep(1., .72, y) : smoothstep(0., .72, y); over(o, SHADE, .5 * smoothstep(1., .9, y) * step(.72, y)); over(o, GOLD, b * b * .75); add(o, DEEP, b * .35);
      float wave = band(fract(y * 3. - time * 3.), .0, .22, .05) * step(y, .7); over(o, GOLD, wave * b * .5);
    }
    gl_FragColor = o * fade;
  }`;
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

function ringGeometry(N = 120) {
  const P: number[] = [], part: number[] = [], idx: number[] = [], rows = [[0, 0], [1, 0], [0, 1], [0.72, 1], [1, 1]];
  for (let i = 0; i <= N; i++) for (const [y, w] of rows) { P.push(i / N, y, 0); part.push(w); }
  for (let i = 0; i < N; i++) for (const j of [0, 2, 3]) { const a = i * 5 + j, b = a + 5; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex(idx); return g;
}
function twoQuads() {
  const P: number[] = [], part: number[] = []; for (const w of [1, 0]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); part.push(w); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g;
}

const RINGS = 5;
export class Travellers {
  readonly root = new Group(); private readonly rings: { mesh: Mesh; u: U }[] = []; private readonly blade: Mesh; private readonly bu: U; private readonly sky: Mesh; private readonly su: U;
  private used = 0; private cut = 0; private from = 0; private tear = 0; private size = 3; private bladeOn = false;
  constructor(time: IUniform<number>) {
    const g = ringGeometry();
    for (let i = 0; i < RINGS; i++) { const own: U = { r: u(1), h: u(0.5), fade: u(1), time }, mesh = new Mesh(g, light(own, RING_V, RING_F, { pull: 3 })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5; this.rings.push({ mesh, u: own }); this.root.add(mesh); }
    this.bu = { size: u(3), back: u(1), fade: u(1), core: u(1), time }; this.blade = new Mesh(twoQuads(), light(this.bu, BLADE_V, BLADE_F, { pull: 4 })); this.blade.frustumCulled = false; this.blade.visible = false; this.blade.renderOrder = 8; this.root.add(this.blade);
    this.su = { open: u(0), fade: u(1), time }; this.sky = new Mesh(new PlaneGeometry(2, 2), light(this.su, SKY_V, SKY_F)); this.sky.frustumCulled = false; this.sky.visible = false; this.sky.renderOrder = -5; this.root.add(this.sky);
  }
  begin() { this.used = 0; this.bladeOn = false; }
  ring(h: Ring) {
    const x = this.rings[this.used++]; if (!x) return; x.mesh.visible = true; x.mesh.position.set(h.x, 0, h.z); x.u.r.value = h.r; x.u.h.value = h.h; x.u.fade.value = clamp((h.max - h.r) / 1.2) * clamp(h.r / 1.5 + 0.3);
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
    for (let i = this.used; i < RINGS; i++) this.rings[i].mesh.visible = false;
    if (!this.bladeOn && this.blade.visible) { this.cut -= dt * 3.6; this.bu.core.value = 0; this.bu.fade.value = Math.max(0, this.cut) ** 1.5; this.bu.size.value = this.size * (1 + 0.7 * (1 - this.cut)); if (this.cut <= 0) this.blade.visible = false; }
    if (this.tear > 0) { this.tear -= dt; this.su.open.value = damp(this.su.open.value, this.tear > 0.9 ? 1 : 0, this.tear > 0.9 ? 7 : 3.5, dt); this.sky.visible = this.tear > 0; if (this.tear <= 0) this.su.open.value = 0; }
  }
  clear() { for (const r of this.rings) r.mesh.visible = false; this.blade.visible = this.sky.visible = false; this.tear = this.cut = 0; this.su.open.value = 0; }
  warm(on: boolean) { this.rings[0].mesh.visible = this.blade.visible = this.sky.visible = on; }
}
