/**
 * A stolen little sun: a round, glowing creature with big eyes, a smile and hair of rays. Drawn by its own shader on a plane that looks at the camera (a ball looks the same from everywhere),
 * always in its true size (SUN_R). The dark red rim keeps it apart from the sunset; squash and stretch follow the way it moves, the face stays upright.
 * While it is thrown at the hero it dares him (one brow up, a crooked grin with teeth, chin down, hair spinning, eyes never shut); it is happy only after the blow.
 */
import { Group, Mesh, PlaneGeometry, Vector2, Vector3, type Camera } from 'three';
import { clamp, damp, light, u } from '../../comun/fx/glsl.ts';

const V = `
  uniform float size, stretch, tilt; uniform vec2 dir; varying vec2 p;
  void main() {
    p = position.xy * 2.5; float c = cos(tilt), s = sin(tilt); vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * size;
    float along = dot(q, dir), k = 1. + stretch; q = dir * along * k + (q - dir * along) / sqrt(k);
    vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); m.xy += q; gl_Position = projectionMatrix * m;
  }`;
const F = `
  uniform float time, hot, open, joy, dare, spin, blink, seed, alpha, soft; uniform vec2 look; varying vec2 p;
  float oval(vec2 q, vec2 r) { float l = length(q / r); return (l - 1.) * min(r.x, r.y); }
  void main() {
    float r = length(p), aa = max(fwidth(p.x), .004) * 1.1, a = atan(p.x, p.y) + spin; if (r > 2.48) discard;
    // hair: short tufts of light that sway
    const float N = 12.; float g = mod(a / TAU, 1.) * N + .15 * sin(time * 2.1 + seed), id = mod(floor(g), N), f = fract(g) - .5, long1 = .36 + .13 * hash(id + 3.), h = (r - .9) / long1;
    float ray = (abs(f + (.10 * sin(time * 5. + id * 2.4 + seed) + .10) * max(h, 0.)) * TAU * r / N - .235 * (1. - h * h * .35 - h * .65)) * .86; ray = max(ray, (r - .9 - long1) * .7); if (h < 0.) ray = r - 1.;
    float d = min(r - 1., ray); vec4 o = vec4(0.);
    over(o, vec3(.30, .04, .10), .62 * smoothstep(.75, .0, d) * (1. - soft)); add(o, mix(vec3(1., .55, .12), vec3(1., .86, .5), hot), (.34 + .4 * hot) * exp(-max(d, 0.) * 2.6) * smoothstep(2.45, 1.5, r));
    over(o, vec3(.36, .05, .07), smoothstep(aa, -aa, d - .105) * (1. - .6 * soft));
    vec3 hair = mix(vec3(1., .47, .05), vec3(1., .80, .22), smoothstep(1.3, .95, r)); over(o, mix(hair, vec3(1., .93, .62), hot * .5), smoothstep(aa, -aa, ray));
    float nz = sqrt(max(0., 1. - r * r)); vec3 skin = mix(vec3(1., .56, .08), vec3(1., .80, .20), smoothstep(.1, .62, nz)); skin = mix(skin, vec3(1., .95, .62), smoothstep(.55, 1., nz) * (.55 + .4 * hot)); skin += vec3(.0, .10, .16) * smoothstep(.75, .0, length(p - vec2(-.38, .52)));
    over(o, skin, smoothstep(aa, -aa, r - 1.));
    // face
    vec2 q = p - look * vec2(.26, .2); const vec3 INK = vec3(.24, .05, .09); float in1 = smoothstep(aa, -aa, r - .97);
    for (float s = -1.; s < 2.; s += 2.) {
      over(o, vec3(1., .42, .22), .55 * in1 * smoothstep(.2, .05, length((q - vec2(s * .66, -.20)) * vec2(1., 1.4))));
      vec2 e = q - vec2(s * .35, .17); float lid = max(.08, 1. - blink), eye = oval(e, vec2(.255, .33 * lid));
      float laugh = max(abs(length(e + vec2(0., .12)) - .24) - .062, -(e.y + .08));                       // eyes closed with joy: two little arches
      over(o, INK, in1 * joy * smoothstep(aa, -aa, laugh));
      float on = in1 * (1. - joy); over(o, INK, on * smoothstep(aa, -aa, eye - .045)); over(o, vec3(1.), on * smoothstep(aa, -aa, eye));
      vec2 w = e - mix(look * vec2(.07, .08), vec2(0., .055), dare); float in2 = on * smoothstep(aa, -aa, eye); over(o, INK, in2 * smoothstep(aa, -aa, oval(w, vec2(.175, .225)))); over(o, vec3(1.), in2 * smoothstep(aa, -aa, length(w - vec2(.06, .09)) - .068)); over(o, vec3(1.), .8 * in2 * smoothstep(aa, -aa, length(w + vec2(.06, .10)) - .032));
    }
    for (float s = -1.; s < 2.; s += 2.) { vec2 b = q - vec2(s * .37, s > 0. ? .78 : .60); b.y += (s > 0. ? 1.5 : .8) * b.x * b.x - s * .10 * b.x; over(o, INK, in1 * dare * smoothstep(aa, -aa, oval(b, vec2(.25, .062)))); }
    vec2 m = q - vec2(.05 * dare, -.22); float cr = .20 * dare; m = vec2(m.x * cos(cr) + m.y * sin(cr), m.y * cos(cr) - m.x * sin(cr)); m.x /= 1. + .22 * dare; float deep = mix(.17, .44, open), mouth = max(oval(m, vec2(.33 + .06 * open, deep)), m.y - .10 * (m.x * m.x) * 6.);
    over(o, INK, in1 * smoothstep(aa, -aa, mouth - .03)); over(o, vec3(.62, .10, .14), in1 * smoothstep(aa, -aa, mouth)); over(o, vec3(1., .47, .42), in1 * smoothstep(aa, -aa, max(mouth + .02, oval(m + vec2(0., deep), vec2(.24, .2)))));
    over(o, vec3(1., .98, .92), in1 * dare * smoothstep(aa, -aa, max(mouth + .025, -.10 - m.y + .6 * m.x * m.x)));
    gl_FragColor = o * alpha;
  }`;
const FLOOR = `uniform float power; varying vec2 p; void main() { float r = length(p); gl_FragColor = vec4(vec3(1., .62, .22) * power * exp(-r * 3.) * smoothstep(1., .6, r), 0.); }`;
const PLANE = new PlaneGeometry(2, 2), A = new Vector3(), B = new Vector3();

export type SunFace = 'show' | 'fly' | 'struck' | 'laugh' | 'calm';
export class SunBody {
  readonly root = new Group(); readonly at = new Vector3(); id = -1; private readonly was = new Vector3(); private fresh = true; private jolt = 0; private joltV = 0; private mouth = 0.5; private joy = 0; private dare = 0; private hot = 0; private t = 0;
  private readonly un = { time: u(0), size: u(0.42), stretch: u(0), tilt: u(0), dir: u(new Vector2(0, 1)), hot: u(0), open: u(0.5), joy: u(0), dare: u(0), spin: u(0), blink: u(0), seed: u(0), alpha: u(1), soft: u(0), look: u(new Vector2()) };
  private readonly body = new Mesh(PLANE, light(this.un, V, F)); private readonly pool = { power: u(0) }; private readonly spot = new Mesh(PLANE, light(this.pool, 'varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', FLOOR, { pull: 2 }));
  constructor(readonly size: number, seed = 0) { this.un.size.value = size; this.un.seed.value = seed; this.body.frustumCulled = this.spot.frustumCulled = false; this.body.renderOrder = 8; this.spot.renderOrder = 3; this.spot.rotation.x = -Math.PI / 2; this.root.add(this.body, this.spot); this.root.visible = false; }
  /** A blow: it is squashed, then rings. */
  kick(v: number) { this.joltV += v; }
  begin(id: number) { this.id = id; this.fresh = true; this.jolt = this.joltV = 0; this.root.visible = true; }
  end() { this.id = -1; this.root.visible = false; }
  /** hits: how often it was struck; dt: seconds of the game. */
  update(camera: Camera, face: SunFace, hits: number, dt: number, alpha = 1, soft = 0) {
    const n = this.un, at = this.at; this.t += dt; n.time.value = this.t; n.alpha.value = alpha; n.soft.value = soft; this.body.position.copy(at); if (this.fresh) this.was.copy(at);
    A.copy(at).sub(this.was).transformDirection(camera.matrixWorldInverse); const far = B.copy(at).sub(this.was).length(), speed = dt > 1e-4 ? far / dt : 0, side = Math.hypot(A.x, A.y); this.was.copy(at);
    for (let i = 0; i < 4; i++) { this.joltV += (-this.jolt * 420 - this.joltV * 13) * dt / 4; this.jolt += this.joltV * dt / 4; }
    const want = clamp(speed * 0.014 * side, 0, 0.2); if (dt > 1e-4) { n.stretch.value = clamp((this.fresh ? want : damp(n.stretch.value, want, 14, dt)) + this.jolt * 0.2, -0.42, 0.42); if (side > 0.05) n.dir.value.set(A.x / side, A.y / side); }
    const fly = face === 'fly'; this.dare = this.fresh ? (fly ? 1 : 0) : damp(this.dare, fly ? 1 : 0, 16, dt); n.dare.value = this.dare; n.spin.value = (n.spin.value + dt * 3.4 * this.dare) % (Math.PI * 2);
    const laugh = face === 'laugh' ? 1 : 0, happy = laugh || face === 'struck' ? 1 : 0; this.joy = damp(this.joy, happy, 22, dt); n.joy.value = this.joy > 0.5 ? 1 : 0; this.mouth = damp(this.mouth, face === 'laugh' ? 0.8 + 0.2 * Math.sin(this.t * 26) : face === 'struck' ? 1 : fly ? 0.6 : face === 'show' ? 0.55 : 0.3, 18, dt); n.open.value = this.mouth;
    n.tilt.value = laugh ? 0.22 * Math.sin(this.t * 13) : 0.09 * Math.sin(this.t * 3.1 + n.seed.value) * (1 - this.dare) - 0.12 * this.dare; n.blink.value = (this.t + n.seed.value) % 2.7 < 0.11 && !happy && !fly ? 1 : 0; n.look.value.set(0.12 * Math.sin(this.t * 1.7) * (1 - this.dare), -0.18 - 0.42 * this.dare);
    this.hot = this.fresh ? clamp(hits / 5) : damp(this.hot, clamp(hits / 5), 8, dt); n.hot.value = this.hot; this.spot.position.set(at.x, 0.045, at.z); this.spot.scale.setScalar(this.size * 5); this.pool.power.value = alpha * (0.55 + 0.35 * this.hot) * clamp(1 - at.y / 6); this.fresh = false;
  }
}
