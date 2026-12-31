/**
 * What the great dragon throws. Colours are those of all fire (FLAME of src/pod/view/fx/flame-look.ts): wine red, orange, gold, near-white in clear layers.
 *   Jet    a flat fan from his mouth to the line of the rules and a little beyond. It is a wedge in space: planes from the mouth, `half` to both sides of the line where the hero flies; so the ray of a pixel enters and leaves it at places one can reckon, and a few steps between them are enough.
 *          Every step asks how deep it lies in the flame (0 skin .. 1 middle); the deepest gives the colour: smooth layers, nothing flickers. Close to the eye it thins out, before the lens there is nothing.
 *          The warning (one quad in the plane of the hero) shows the very band that will burn: two lines, a middle line that grows with the time, and a veil between them; what is dark there burns, what is clear is free
 *   Balls  five of them in one call: ball, dark red rim, tail back to where they come from; sent back they are light blue
 */
import { BackSide, BoxGeometry, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { clamp, damp, ease, HUE, light, rnd, u } from '../../comun/fx/glsl.ts';
import type { Sparks } from '../../comun/fx/sparks.ts';
import { FLAME } from '../../pod/view/fx/flame-look.ts';
import { HEAT, noise } from '../../solar/view/fx/fire.ts';
import type { Ball, Beam } from '../types.ts';
import { LIFT, rise, side } from '../view/part.ts';

/** Half length of the fan where the hero is: beyond both sides of the picture. */
const WIDE = 17, STEPS = 6;
const FAN_V = `uniform vec3 mouth, aim; uniform vec2 D; uniform vec4 reach; varying vec3 wall; void main() { float e = mix(reach.x, reach.y, position.z + .5); vec2 N = vec2(-D.y, D.x), c = mix(mouth.xy, aim.xy, e) + D * position.x * 2. * (.6 + reach.z * max(e, 0.)) + N * position.y * 2. * (.5 + reach.w * 1.5 * max(e, 0.)); wall = vec3(c, mix(mouth.z, aim.z, e)); gl_Position = projectionMatrix * viewMatrix * vec4(wall, 1.); }`;
const FAN_F = `precision highp float; precision highp sampler3D; uniform sampler3D lumps; uniform mat4 projectionMatrix; uniform vec3 mouth, aim, him; uniform vec2 D; uniform vec4 reach; uniform float time, front, tail, fierce, power, veil; varying vec3 wall; ${HEAT} ${FLAME}
  void main() {
    vec3 eye = cameraPosition, ray = normalize(wall - eye); vec2 N = vec2(-D.y, D.x), way = aim.xy - mouth.xy; float L = mouth.z - aim.z;
    // place on the ray in the axes of the fan: u = 0 mouth .. 1 hero, a along the line, b across; all of them run evenly
    float u0 = (mouth.z - eye.z) / L, u1 = -ray.z / L; vec2 q0 = eye.xy - mouth.xy - way * u0, q1 = ray.xy - way * u1; float a0 = dot(q0, D), a1 = dot(q1, D), b0 = dot(q0, N), b1 = dot(q1, N), W = reach.z, H = reach.w * 1.45;
    float from = 2.2, to = 90.; vec2 f[6]; f[0] = vec2(.5 + H * u0 - b0, H * u1 - b1); f[1] = vec2(.5 + H * u0 + b0, H * u1 + b1); f[2] = vec2(.6 + W * u0 - a0, W * u1 - a1); f[3] = vec2(.6 + W * u0 + a0, W * u1 + a1); f[4] = vec2(u0 - reach.x, u1); f[5] = vec2(min(reach.y, front) - u0, -u1);
    for (int i = 0; i < 6; i++) { if (abs(f[i].y) < 1e-6) { if (f[i].x < 0.) discard; continue; } float t = -f[i].x / f[i].y; if (f[i].y > 0.) from = max(from, t); else to = min(to, t); } if (to <= from) discard;
    // the deepest place in the sheet is known: there first, then a few more for the tongues before and behind it
    float d1 = (to - from) / float(${STEPS}), deep = abs(b1) > 1e-5 ? clamp(-b0 / b1, from, to) : from, best = 0., at = to, cover = 0., hot = 1e9;
    for (int i = 0; i <= ${STEPS}; i++) {
      float t = i == 0 ? deep : from + d1 * (float(i) - .5), u = u0 + u1 * t, a = a0 + a1 * t, b = b0 + b1 * t, wide = .34 + reach.w * u, spread = a / (1.2 + W * u); vec3 q = vec3(spread * 2.6 + .1 * sin(u * 5.), b * .11 + .3, u * 1.1 - time * 2.5);
      vec4 n = texture(lumps, q); float m = texture(lumps, vec3(spread * 5.6 + n.g * .3, b * .20, u * 2.3 - time * 4.2)).r, big = smoothstep(.28, .66, n.r * .62 + m * .38), band = smoothstep(.80, .92, u) * smoothstep(1.085, 1.01, u), lick = 1. + mix(.75 * (big - .45) * smoothstep(0., .25, u), .34 * (big - .72), band), d = clamp(1. - abs(b) / (wide * lick), 0., 1.);
      // a jet out of his mouth that opens into the band: between the two only thin flames, so that nobody takes the way of the fire for the place where it burns
      float jet = 1. - smoothstep(.25, 1., abs(a) / (.7 + W * (.16 * u + .84 * pow(max(u, 0.), 7.)))), full = max(band, jet * .8), ends = smoothstep(1., .72, abs(a) / (.45 + W * u)) * smoothstep(front, front - .16, u) * smoothstep(tail, tail + .22, u), near = smoothstep(4., 6.8, t);
      float h = d * (.34 + .62 * big + .16 * fierce) + .42 * smoothstep(.30, 0., u) * d; h *= mix(.55, 1., full); float c = smoothstep(0., .12, d) * ends * near * max(band, jet * mix(.95, .30 + .5 * smoothstep(.4, .7, big), smoothstep(.25, .7, u))) * smoothstep(1.1, 1.02, u);
      if (c > .35) hot = min(hot, t); cover = max(cover, c); best = max(best, h * c);
    } at = hot < 1e8 ? hot : to;
    // he and his chains stay in sight through his own fire: before him it is a thin veil, the more the flatter the band lies (then all of it would hang before him); at the place where it burns it stays whole
    vec3 h_ = cross(him - eye, ray); float clear = smoothstep(9.5, 3.5, length(h_ * vec3(1.25, .8, 1.))) * mix(.55, .86, abs(D.x)); cover *= 1. - clear; best *= 1. - .35 * clear;
    cover *= power * .96; if (cover < .004) discard; vec3 c = flame(clamp(best * (1. + .2 * fierce), 0., 1.)); c = mix(c, lin(.80, .02, .06), fierce * .8 * smoothstep(.30, .06, best)); c *= 1. + .35 * smoothstep(.6, 1., best); gl_FragColor = show(c, cover);
    vec3 p = eye + ray * at; vec4 z = projectionMatrix * viewMatrix * vec4(p, 1.); gl_FragDepth = clamp(.5 + .5 * z.z / z.w, 0., 1.);
  }`;
/** p: units along / across the line. */
const SIGN_V = 'uniform vec3 aim; uniform vec2 D, size; varying vec2 p; void main() { p = position.xy * size; vec4 m = viewMatrix * vec4(aim + vec3(D * p.x + vec2(-D.y, D.x) * p.y, .55), 1.); gl_Position = projectionMatrix * m; }';
const SIGN_F = `uniform float k, half1, time, there, fierce; varying vec2 p; void main() { vec4 o = vec4(0.); float b = abs(p.y), far = smoothstep(17., 9., abs(p.x)), in1 = smoothstep(half1 + .02, half1 - .04, b), beat = .5 + .5 * sin(time * (7. + 11. * k));
  float run = fract((abs(p.x) + b * .9) * .38 - time * 1.3), hatch = smoothstep(.0, .08, run) * smoothstep(.5, .42, run); vec3 hue = mix(DEEP, vec3(1., .16, .10), fierce);
  over(o, mix(vec3(.62, .10, .02), hue, .4 + .4 * k), there * far * in1 * (.13 + .16 * k + .10 * hatch * (.5 + k)));
  float e = abs(b - half1); over(o, vec3(.30, .03, .05), there * far * .7 * smoothstep(.15, .06, e)); over(o, mix(GOLD, hue, .35), there * far * smoothstep(.075, .035, e)); add(o, hue, there * far * .45 * exp(-e * 5.));
  float len = 17. * (1. - pow(1. - k, 1.6)), mid = smoothstep(len, len - .8, abs(p.x)), w = .05 + .13 * k; add(o, hue, there * mid * far * (.45 + .35 * beat) * exp(-b * mix(5., 2.6, k))); over(o, GOLD, there * mid * far * smoothstep(w + .06, w, b)); over(o, CREAM, there * mid * far * smoothstep(w * .7, w * .3, b));
  gl_FragColor = o; }`;
export class Jet {
  readonly root = new Group(); private readonly s = { lumps: noise(), mouth: u(new Vector3()), him: u(new Vector3()), aim: u(new Vector3(0, 0, 1)), D: u(new Vector2(1, 0)), reach: u(new Vector4(-0.01, 1.1, WIDE, 1.5)), time: u(0), front: u(0), tail: u(-1), fierce: u(0), power: u(1), veil: u(0) }; private readonly g = { aim: u(new Vector3()), D: u(new Vector2(1, 0)), size: u(new Vector2(17, 3)), k: u(0), half1: u(1.5), time: this.s.time, there: u(0), fierce: u(0) };
  private readonly fan: Mesh; private readonly sign: Mesh; private burn = false; private owe = 0; /** 0..1 how much burns just now */ heat = 0;
  constructor() {
    this.fan = new Mesh(new BoxGeometry(1, 1, 1), new ShaderMaterial({ uniforms: this.s, vertexShader: FAN_V, fragmentShader: FAN_F, side: BackSide, transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.fan.renderOrder = 6; this.sign = new Mesh(new PlaneGeometry(2, 2), light(this.g, SIGN_V, SIGN_F)); this.sign.renderOrder = 6;
    for (const m of [this.fan, this.sign]) { m.frustumCulled = false; m.visible = false; this.root.add(m); }
  }
  reset() { this.burn = false; this.heat = 0; this.g.there.value = 0; this.fan.visible = this.sign.visible = false; }
  /** The middle of what burns, and its strength: for the light on the stones. */
  at(k: number, o: Vector3) { return o.lerpVectors(this.s.mouth.value, this.s.aim.value, k); }
  update(b: Beam | null, mouth: Vector3, hero: { x: number; y: number; z: number }, eyeZ: number, speed: number, him: Vector3, sparks: Sparks, t: number, dt: number) {
    const s = this.s, g = this.g; s.time.value = t % 300; s.mouth.value.copy(mouth); s.him.value.copy(him);
    const live = !!b && (b.live || b.k > 0.93); if (b) { g.aim.value.set(b.x, b.y + LIFT, hero.z); g.D.value.set(side(b.degrees), rise(b.degrees)); g.half1.value = b.half; g.k.value = b.k; g.size.value.set(WIDE, b.half + 1.4); g.fierce.value = b.fierce ? 1 : 0; } else g.aim.value.z = hero.z;
    // what has left his mouth burns out where it was, also when the next warning already shows another line
    if (live) { s.aim.value.copy(g.aim.value); s.D.value.copy(g.D.value); s.reach.value.w = b!.half; s.fierce.value = g.fierce.value; } else s.aim.value.z = hero.z;
    g.there.value = damp(g.there.value, b && !b.live ? Math.min(1, b.k * 6) : 0, b && !b.live ? 20 : 14, dt); this.sign.visible = g.there.value > 0.02;
    // the fire leaves his mouth a moment before it counts, so that it is there when it does
    if (live && !this.burn) { this.burn = true; s.front.value = 0; s.tail.value = -0.3; } if (this.burn) { s.front.value = Math.min(1.35, s.front.value + dt * 9); if (!live) { s.tail.value = Math.max(0, s.tail.value) + dt * 5.5; if (s.tail.value > 1.3) this.burn = false; } }
    this.heat = damp(this.heat, this.burn && live ? 1 : 0, live ? 20 : 7, dt); this.fan.visible = this.burn; s.power.value = 1; if (!this.burn) return;
    s.reach.value.y = clamp((mouth.z - eyeZ - 2.4) / Math.max(1, mouth.z - hero.z), 1.02, 1.11);
    this.owe += dt * (b?.fierce ? 95 : 60) * this.heat; const D = s.D.value, h = s.reach.value.w; while (this.owe > 1) { this.owe--; const k = rnd(0.35, 0.95), a = rnd(-12, 12) * k, c = rnd(-1.15, 1.15) * h * k; this.at(k, P); sparks.one(P.x + D.x * a - D.y * c, P.y + D.y * a + D.x * c, P.z, D.x * a * 0.4 + rnd(-2, 2), D.y * a * 0.4 + rnd(-1, 4), speed - rnd(8, 26), rnd(0.35, 0.8), Math.random() < 0.6 ? HUE.gold : HUE.deep, rnd(0.05, 0.11), 0.02, Math.random() < 0.6 ? 0 : 3, -1); }
  }
}
const P = new Vector3(), Q = new Vector3();

const MOST = 6, RADIUS = 0.85, TAIL = 7.5;
const BALL_V = `attribute vec4 at; attribute vec4 to; varying vec2 p; varying float len, back, seed; void main() { back = to.w > 1.5 ? 1. : 0.; seed = at.z * .013 + at.x; float size = at.w; if (size < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
  // seen from here the tail may be short: it lies behind the ball
  vec4 A = viewMatrix * vec4(at.xyz, 1.), B = viewMatrix * vec4(at.xyz + to.xyz, 1.); vec2 d = B.xy / max(.5, -B.z) + A.xy / A.z; float l = length(d); vec2 X = l > 1e-4 ? d / l : vec2(0., 1.); len = l * -A.z / size; p = vec2(mix(-2.4, len + 2.4, position.x + .5), position.y * 4.8);
  A.xy += (X * p.x + vec2(-X.y, X.x) * p.y) * size; gl_Position = projectionMatrix * A; }`;
const BALL_F = `uniform float time; varying vec2 p; varying float len, back, seed; void main() {
  float x = p.x, y = p.y, k = clamp(x / max(len, .3), 0., 1.), n = n2(vec2(x * 1.6 - time * 9. + seed * 7., y * 2.2)), m = n2(vec2(x * 3.1 - time * 15., y * 4.4 + seed)), w = 1.02 * pow(1. - k, .8) * step(0., x) * (.72 + .75 * (n - .35)), d = length(p), ball = 1. - d + .10 * (n - .5), tail = x > 0. && len > .4 ? w - abs(y) - 1.4 * max(0., k - .7) - max(0., x - len) : -1., f = max(ball, tail * .8), h = max(smoothstep(0., .9, ball + .30 * (m - .4)), clamp(tail * 1.1 - k * .45, 0., .8)); vec4 o = vec4(0.);
  float edge = smoothstep(2.4, 1.2, length(vec2(x < 0. ? x : max(0., x - len), y))), out1 = max(0., -f); vec3 rim = mix(vec3(.42, .03, .06), vec3(.03, .10, .42), back), one = mix(vec3(.96, .28, .03), BLUE, back), two = mix(GOLD, ICE, back), three = mix(CREAM, vec3(1.), back);
  over(o, rim, .80 * edge * exp(-out1 * 3.2)); add(o, one, edge * .40 * exp(-out1 * 2.1)); over(o, rim, .97 * smoothstep(-.27, -.14, f)); over(o, one, smoothstep(-.02, .06, f)); over(o, two, smoothstep(.26, .40, h)); over(o, three, smoothstep(.52, .66, h)); gl_FragColor = o; }`;
export class Balls {
  private readonly time = u(0); private readonly at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); private readonly to = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4); readonly mesh: Mesh; private owe = 0;
  constructor() { const q = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('at', this.at); g.setAttribute('to', this.to); g.instanceCount = MOST; this.mesh = new Mesh(g, light({ time: this.time }, BALL_V, BALL_F)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; }
  reset() { this.mesh.visible = false; }
  /** now: clock of the rules; heart: where the ones sent back end; z0: the hero, behind him they are soon burnt out (nothing before the lens). */
  update(balls: readonly Ball[], now: number, mouth: Vector3, heart: Vector3, z0: number, speed: number, sparks: Sparks, t: number, dt: number) {
    this.time.value = t % 300; let n = 0; this.owe += dt * 26; const spit = this.owe > 1; if (spit) this.owe %= 1;
    for (const b of balls) {
      if (n >= MOST) break; const age = now - b.since; P.set(b.x, b.y + LIFT, b.z); if (b.back) { const k = ease((P.z - heart.z + 14) / 14); P.lerp(heart, k * 0.8); Q.set((P.x - heart.x) * 0.15, (P.y - heart.y) * 0.15, -TAIL * 1.3); } else { P.lerpVectors(mouth, P, ease(age / 0.3)); Q.subVectors(mouth, P); const l = Q.length(); Q.multiplyScalar(Math.min(1, TAIL / Math.max(0.1, l))); }
      this.at.setXYZW(n, P.x, P.y, P.z, RADIUS * (b.back ? 0.9 : 1) * clamp(0.4 + age * 6) * (b.back ? 1 : ease(1 + (b.z - z0) / 3))); this.to.setXYZW(n++, Q.x, Q.y, Q.z, b.back ? 2 : 1);
      if (spit) sparks.one(P.x + rnd(-0.4, 0.4), P.y + rnd(-0.4, 0.4), P.z + 0.4, rnd(-1.5, 1.5), rnd(-1, 2), speed - 6, rnd(0.3, 0.6), b.back ? HUE.ice : HUE.gold, rnd(0.05, 0.09), 0.02, 3, 0);
    }
    this.mesh.visible = n > 0; if (!n) return; for (let i = n; i < MOST; i++) this.at.setXYZW(i, 0, 0, 0, 0); this.at.needsUpdate = this.to.needsUpdate = true;
  }
}
