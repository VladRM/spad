/**
 * What burns on the great dragon of the road, besides his own body: the breath out of his mouth (its way is that of src/solar/view/fx/breath.ts, its look its own: a smooth, sculpted flame in four clear layers, see FLAME), halos round his glowing joints, chest and mouth, the light of the stolen sun in his chest and later the ball of it that flies free,
 * and embers that his wings whirl up. No light of its own is added to the scene (their number is part of every shader).
 */
import { BackSide, BoxGeometry, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, Vector4, type IUniform } from 'three';
import { clamp, HUE, light, rnd, u } from '../../comun/fx/glsl.ts';
import { Sparks } from '../../comun/fx/sparks.ts';
import { FLOW, Jet } from '../../solar/view/fx/breath.ts';
import { HEAT, noise } from '../../solar/view/fx/fire.ts';
import { FLAME } from '../view/fx/flame-look.ts';

/** Light of the sun: a quiet core, rays that turn. cold 0 gold (stolen) .. 1 ice blue (free). near: so far towards the eye, so that his plates do not cut it. */
const SUN_V = 'uniform vec3 at; uniform float size, near; varying vec2 p; void main() { p = position.xy; vec4 m = viewMatrix * vec4(at, 1.); m.xy += p * size; m.xyz *= 1. - near / max(1., -m.z); gl_Position = projectionMatrix * m; }';
const SUN_F = `uniform float time, power, cold, core; varying vec2 p; void main() { float r = length(p); if (r > 1.) discard; vec4 o = vec4(0.); float a = atan(p.y, p.x), n = .5 + .5 * sin(a * 8. + time * 1.3), m = .5 + .5 * sin(a * 5. - time * 2.1), edge = smoothstep(1., .55, r);
  vec3 warm = mix(GOLD, CREAM, smoothstep(.45, .1, r)), ice = mix(ICE, vec3(1.), smoothstep(.4, .1, r)), c = mix(warm, ice, cold); add(o, c, power * edge * (.95 * exp(-r * 4.2) + .30 * exp(-r * 2.6) * pow(n * .6 + m * .4, 3.) * 2.2)); float b = .21 + .014 * sin(time * 17.);
  if (core > .0) { over(o, mix(DEEP, BLUE, cold), core * smoothstep(b + .05, b + .02, r)); over(o, c, core * smoothstep(b + .02, b - .01, r)); over(o, vec3(1.), core * smoothstep(b * .75, b * .45, r)); } gl_FragColor = o; }`;

/**
 * The breath as a sculptor would do it. The ray looks for the place where it comes deepest into the flame (0 skin .. 1 axis): that depth alone gives the layer, so every layer has one smooth outline and there is nothing to flicker.
 * Only large, long lumps, pulled along the flow. Colours: FLAME, the same for all fire of the road.
 */
const FLAME_V = 'varying vec3 wall; void main() { vec4 w = modelMatrix * vec4(position, 1.); wall = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const FLAME_F = `precision highp float; precision highp sampler3D; uniform sampler3D lumps; uniform mat4 inv, projectionMatrix; uniform vec3 mouth; uniform vec2 dir; uniform float len, past, drop, time, front, tail; varying vec3 wall; ${HEAT} ${FLAME}
  float axis(float x) { float y = mouth.y - drop * x, e = y - .42; return drop > 0. ? .42 + .5 * (e + sqrt(e * e + .06)) : y; }
  /** x: units into the flame (< 0 outside); y: 0 skin .. 1 axis; z: way along it */
  vec3 tongue(vec3 p) {
    vec2 q = p.xz - mouth.xz; float x = dot(q, dir), l = q.x * dir.y - q.y * dir.x, y = p.y - axis(x), k = clamp(x / len, 0., 1.4), over1 = drop > 0. ? smoothstep(-.6, 1.2, x - len) : 0.; float steep = 1. / sqrt(1. + drop * drop * (1. - over1)); y *= steep;
    float w = .17 + .92 * pow(k, .7) + .25 * over1; l /= 1. + .75 * over1; y *= 1. + .35 * over1; float r = length(vec2(l, y)), run = x / steep - time * ${(FLOW * 0.62).toFixed(1)}, a = atan(l, y);
    vec2 n = texture(lumps, vec3(l * .15 + .3, y * .15, run * .055)).rg; float m = texture(lumps, vec3(l * .24, y * .24 + .5, run * .085 + .2)).r;
    float lick = (n.r - .5) * 1.5 + (m - .5) * .9 + .10 * sin(a * 3. + x * 1.1 - time * 7.);
    float ahead = front - x, back = x - tail, ends = sqrt(clamp(ahead / 1.3, 0., 1.)) * smoothstep(-.1, 2.2, back) * smoothstep(-.12, .15, x) * (1. - .75 * smoothstep(len + past * .2, len + past, x));
    float edge = w * ends * (1. + lick * smoothstep(0., .5, k)); return vec3(edge - r - .05 * (1. - ends), clamp(1. - r / max(edge, .02), 0., 1.), x);
  }
  void main() {
    vec3 eye = cameraPosition, ray = normalize(wall - eye), O = (inv * vec4(eye, 1.)).xyz, D = (inv * vec4(ray, 0.)).xyz, a1 = (-.5 - O) / D, a2 = (.5 - O) / D, lo = min(a1, a2), hi = max(a1, a2); float from = max(max(lo.x, max(lo.y, lo.z)), .25), to = min(hi.x, min(hi.y, hi.z)); if (ray.y < 0.) to = min(to, (.012 - eye.y) / ray.y); if (to <= from) discard;
    float t = from, best = -9., at = from, first = -1.; vec3 B = vec3(-9., 0., 0.);
    for (int i = 0; i < 26; i++) { if (t > to) break; vec3 f = tongue(eye + ray * t); if (first < 0. && f.x > 0.) first = t; float s = f.x > 0. ? f.x + f.y : f.x; if (s > best) { best = s; at = t; B = f; } t += f.x < 0. ? clamp(-f.x * .62, .14, 1.4) : .17; }
    float h = .12; for (int i = 0; i < 4; i++) { vec3 p = tongue(eye + ray * (at - h)), q = tongue(eye + ray * min(at + h, to)); float sp = p.x > 0. ? p.x + p.y : p.x, sq = q.x > 0. ? q.x + q.y : q.x; if (sp > best) { best = sp; at -= h; B = p; } else if (sq > best) { best = sq; at = min(at + h, to); B = q; } h *= .5; }
    float px = .0016 * at, a = smoothstep(-px, px, B.x), way = B.z / (len + past), H = B.y + .30 * smoothstep(.35, 0., way) - .26 * smoothstep(.45, 1., way) + .10 * smoothstep(1.6, .2, front - B.z);
    vec3 c = flame(clamp(H, 0., 1.)) * (1. + .08 * smoothstep(.4, .75, H));
    float halo = (1. - a) * .42 * exp(min(B.x, 0.) * 5.5) * smoothstep(-.9, -.1, B.x); vec4 o = show(c, a); o.rgb += linearToOutputTexel(vec4(lin(1., .42, .08), 1.)).rgb * halo; o.a += halo * .35; if (o.a < .004) discard; gl_FragColor = o;
    vec3 p = eye + ray * (first > 0. ? first : at); p -= ray * 1.2 * smoothstep(2.8, .8, distance(p, mouth)); vec4 z = projectionMatrix * viewMatrix * vec4(p, 1.); gl_FragDepth = clamp(.5 + .5 * z.z / z.w, 0., 1.);
  }`;
class Flame {
  readonly mesh: Mesh; private readonly inv = { value: new Matrix4() };
  constructor(u1: Record<string, IUniform>) {
    this.mesh = new Mesh(new BoxGeometry(1, 1, 1), new ShaderMaterial({ uniforms: { ...u1, lumps: noise(), inv: this.inv }, vertexShader: FLAME_V, fragmentShader: FLAME_F, side: BackSide, transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
  }
  box(mid: Vector3, ax: number, az: number, long: number, high: number, wide: number) { this.mesh.matrix.set(ax * long, 0, -az * wide, mid.x, 0, high, 0, mid.y, az * long, 0, ax * wide, mid.z, 0, 0, 0, 1); this.mesh.matrixWorldNeedsUpdate = true; this.inv.value.copy(this.mesh.matrix).invert(); }
}

/** Soft light round the joints of his wings, his chest and his mouth: one call for all four. w of `at`: size; w of `how`: how far towards the eye. */
const HALOS = 4;
const HALO_V = `attribute float nr; uniform vec4 at[${HALOS}], how[${HALOS}]; varying vec2 p; varying vec3 c; varying float rays; void main() { int i = int(nr + .5); p = position.xy; c = how[i].rgb; rays = i == 2 ? 1. : 0.; if (at[i].w < .01) { gl_Position = vec4(2., 2., 2., 1.); return; } vec4 m = viewMatrix * vec4(at[i].xyz, 1.); m.xy += p * at[i].w; m.xyz *= 1. - how[i].w / max(1., -m.z); gl_Position = projectionMatrix * m; }`;
const HALO_F = `uniform float time; varying vec2 p; varying vec3 c; varying float rays; void main() { float r = length(p); if (r > 1.) discard; float a = atan(p.y, p.x), n = pow(.5 + .5 * sin(a * 4. + 1.57), 14.) + .5 * pow(.5 + .5 * sin(a * 7. - time * .9), 8.), k = smoothstep(1., .4, r) * (.55 * exp(-r * 5.) + .22 * exp(-r * 2.2) + rays * .5 * n * exp(-r * 3.4)); vec4 o = vec4(0.); add(o, c, k); gl_FragColor = o; }`;

export class Fire {
  readonly root = new Group(); readonly sparks: Sparks; private readonly now = u(0); private readonly jet = new Jet();
  private readonly s = { time: this.now, at: u(new Vector3()), size: u(2), near: u(1.2), power: u(0), cold: u(0), core: u(0) }; readonly sun = new Mesh(new PlaneGeometry(2, 2), light(this.s, SUN_V, SUN_F));
  private readonly flame = new Flame(this.jet.u); private readonly h = { time: this.now, at: u(Array.from({ length: HALOS }, () => new Vector4())), how: u(Array.from({ length: HALOS }, () => new Vector4())) }; private readonly halos: Mesh;
  private front = 0; private tail = -1; private on = false; private readonly mid = new Vector3(); private readonly aim = new Vector3(); private readonly lips = new Vector3(); private owe = 0;
  constructor() { this.sparks = new Sparks(this.now, 260); this.sun.frustumCulled = false; this.sun.renderOrder = 7; this.sun.visible = false; const q = new PlaneGeometry(2, 2), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('nr', new InstancedBufferAttribute(new Float32Array([0, 1, 2, 3]), 1)); g.instanceCount = HALOS; this.halos = new Mesh(g, light(this.h, HALO_V, HALO_F)); this.halos.frustumCulled = false; this.halos.renderOrder = 5;
    this.root.add(this.flame.mesh, this.jet.embers, this.halos, this.sun, this.sparks.mesh); }
  /** nr: 0, 1 joints of the wings, 2 chest (with rays), 3 mouth. */
  halo(nr: number, at: Vector3, size: number, r: number, g: number, b: number, near: number) { this.h.at.value[nr].set(at.x, at.y, at.z, size); this.h.how.value[nr].set(r, g, b, near); }
  reset() { this.on = false; this.front = 0; this.tail = -1; this.off(); this.sun.visible = false; this.sparks.clear(); }
  begin(dt: number) { this.now.value += dt; }
  private off() { this.jet.off(); this.flame.mesh.visible = false; }
  end() { this.sparks.flush(); }
  get burning() { return this.on || this.front > 0; }
  /** The breath: while `blow` it runs out of `mouth` to `aim` (on the road, or in the sky when that lies higher), then its end leaves the mouth and follows. `past`: how far it runs on over the floor. */
  breathe(blow: boolean, from1: Vector3, aim: Vector3, past: number, t: number, dt: number) {
    if (blow && !this.on) { this.on = true; this.front = 0; this.tail = -1; } if (!blow && this.on) { this.on = false; this.tail = 0; } if (blow) { this.aim.copy(aim); this.lips.copy(from1); } const mouth = this.lips; /* what has left his mouth stays where it was blown */ if (!this.on && this.front <= 0) return;
    const a = this.aim, dx = a.x - mouth.x, dz = a.z - mouth.z, len = Math.max(2.5, Math.hypot(dx, dz)), X = dx / len, Z = dz / len, slope = Math.hypot(1, (mouth.y - a.y) / len), all = len + past; this.front = Math.min(this.front + FLOW * dt / slope, all + 1); if (!this.on) this.tail += FLOW * 0.9 * dt / slope;
    if (this.tail > all) { this.front = 0; this.off(); return; }
    this.jet.set(mouth, X, Z, len, past, a.y, this.front, this.tail, a, false, false, t, dt);
    // the box of the fight begins at the floor and ends at his mouth: here he may blow from high above, or upwards
    const from = Math.max(-0.3, this.tail - 0.2), to = Math.min(this.front, all) + 0.4, y0 = mouth.y - (mouth.y - a.y) / len * Math.min(len, Math.max(0, from)), y1 = mouth.y - (mouth.y - a.y) / len * Math.min(len, to), low = Math.max(0, Math.min(y0, y1) - 1.7), high = Math.max(y0, y1) + 1.7;
    if (to > from) { this.mid.set(mouth.x + X * (from + to) / 2, (low + high) / 2, mouth.z + Z * (from + to) / 2); this.flame.mesh.visible = true; this.flame.box(this.mid, X, Z, to - from, high - low, 5); }
  }
  /** power 0 = nothing; core 0..1: a ball of its own (free), else only the shine round the jewel in his chest. */
  shine(at: Vector3, size: number, power: number, cold: number, core: number, near: number) { this.sun.visible = power > 0.01; const s = this.s; s.at.value.copy(at); s.size.value = size; s.power.value = power; s.cold.value = clamp(cold); s.core.value = core; s.near.value = near; }
  /** Embers in the wind of a wing: they whirl away from under it, towards us. */
  whirl(at: Vector3, side: number, speed: number, k: number, dt: number) {
    this.owe += k * dt * 34; while (this.owe > 1) { this.owe--; const s = side * rnd(1); this.sparks.one(at.x + rnd(-2.2, 2.2), at.y + rnd(-1.6, 1), at.z + rnd(-1.2, 1.2), s * 3 + rnd(-1.5, 1.5), rnd(-4.5, -0.5), speed * rnd(0.1, 0.5), rnd(0.7, 1.4), Math.random() < 0.6 ? HUE.deep : HUE.gold, rnd(0.04, 0.09), 0.02, Math.random() < 0.5 ? 0 : 3, -1.6); }
  }
  /** A burst of light and splinters where something is torn off or thrown. */
  puff(at: Vector3, n: number, vz: number) { for (let i = 0; i < n; i++) this.sparks.one(at.x + rnd(-0.6, 0.6), at.y + rnd(-0.6, 0.6), at.z + rnd(-0.6, 0.6), rnd(-6, 6), rnd(-3, 5), vz + rnd(-5, 3), rnd(0.35, 0.8), i % 3 ? HUE.gold : HUE.cream, rnd(0.04, 0.08), 0.03, 0, 9); }
}
