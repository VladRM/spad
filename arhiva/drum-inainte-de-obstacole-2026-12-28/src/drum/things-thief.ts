/** The little thief: a round flying robot with two big eyes and a stolen lantern in his arms. Everything he feels is in his eyes, his propeller and how he hangs in the air. */
import * as THREE from 'three';
import { type Bits, type Brush, clamp, Ink, LIGHT, mix, PALE, rnd, smooth, V, VIOLET, WHITE, type P3 } from './things-ink.ts';
import { join, part, solid } from './things-solid.ts';
import { ROAD, type Lamp, type Thing } from './types.ts';

const SHELL = '#F2ECF7', PLUM = '#7D4CA8', DARK = '#3A2A5E', PINK = '#E59BD3', R = 0.5;
type Mood = NonNullable<Thing['mood']>;
/** What he does by himself after a blow (checks the lantern and shakes his fist; flies into a lamp post) or after one that never came. */
type Antic = 'check' | 'post' | 'laugh';
/** Two eyes and a mouth on a dark visor, drawn by numbers. */
function face() {
  const g = new THREE.SphereGeometry(R * 1.025, 28, 16, Math.PI / 2 - 1.02, 2.04, Math.PI / 2 - 0.68, 1.36); g.rotateY(0);
  const m = new THREE.ShaderMaterial({ uniforms: { look: { value: new THREE.Vector2() }, lid: { value: 0 }, joy: { value: 0 }, star: { value: 0 }, sly: { value: 0 }, mouth: { value: 0 }, turn: { value: 0 }, wide: { value: 1 } }, transparent: true, polygonOffset: true, polygonOffsetFactor: -1,
    vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec2 look; uniform float lid, joy, star, sly, mouth, turn, wide; varying vec2 q;
      float on(float d) { float w = fwidth(d) * .8; return 1. - smoothstep(-w, w, d); }
      void main() {
        vec2 p = vec2(q.x * 1.5, q.y); vec2 b = abs(p) - vec2(.98, .5); float v = length(max(b, 0.)) + min(max(b.x, b.y), 0.) - .46; float a = on(v); if (a < .01) discard;
        vec3 c = mix(vec3(.028, .016, .075), vec3(.16, .1, .3), on(abs(v + .03) - .03)); vec3 white = vec3(.97, .95, 1.);
        for (int i = 0; i < 2; i++) {
          float s = i == 0 ? -1. : 1.; vec2 e = p - vec2(s * .6, .14); e.y /= wide; float ball = length(e / vec2(.5, .58)) - 1.;
          float top = mix(.62, -.5, lid) + sly * e.x * s * .55; float open = on(ball * .5) * on(e.y - top);
          vec2 u = e - look * vec2(.17, .16); float pupil = on(length(u / vec2(.27, .33)) - 1.), light = on(length(u - vec2(-.09, .13)) - .095) + on(length(u - vec2(.1, -.12)) - .045);
          vec3 eye = mix(mix(white, vec3(.05, .02, .13), pupil), vec3(1.), min(1., light)); vec3 n = mix(c, eye, open); n = mix(n, vec3(.52, .36, .8), on(abs(e.y - top) - .035) * on(ball * .5) * step(.05, lid + sly));
          vec2 h = e + vec2(0., .22); float arch = on(abs(length(h / vec2(.42, .5)) - 1.) * .42 - .085) * step(0., h.y); n = mix(n, mix(c, white, arch), joy);
          float an = atan(e.y, e.x) + turn * s, k = cos(an * 5.) * .5 + .5; float st = on(length(e) - mix(.2, .52, k * k)); n = mix(n, mix(c, white, st), star);
          c = n; }
        // mouth: -1 smile .. 1 open, out of breath
        vec2 m = p - vec2(0., -.6); float smile = on(abs(length((m - vec2(0., .2)) / vec2(.32, .3)) - 1.) * .3 - .05) * step(m.y, .1) , o = on(length(m / vec2(.2, .17 + .06 * mouth)) - 1.);
        c = mouth > .3 ? mix(c, vec3(.9, .5, .75), o) : mix(c, white, smile);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }` });
  return new THREE.Mesh(g, m);
}
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m);
const P = V(), Q = V(), W = V();

export class Thief {
  readonly root = new THREE.Group(); private readonly tilt = new THREE.Group(); private readonly head = new THREE.Group(); private readonly prop: THREE.Mesh; private readonly face = face(); private readonly arms: THREE.Mesh[] = []; private readonly lantern: THREE.Mesh;
  private readonly skin = solid(false, false); private mood: Mood = 'flee'; private t = 0; private clock = 0; private yaw = 0; private turn = 0; private lastX = 0; private sway = 0; private spun = 0; private drop = 0; private vy = 0; private opened = false; private readonly down = V(); private blink = 2; private stars = 0; private antic: Antic | null = null; private at = 0; private sore = false; private post: P3 | null = null; private bonked = false; /** he is drawn larger from afar: his eyes must be seen */ private big = 2.5;
  /** Set once, at the moment the lantern opens. */ burst: P3 | null = null;
  /** Middle of the lantern now. */ readonly light = V();
  constructor() {
    const sph = (r: number, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b), cyl = (a: number, b: number, h: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
    this.head.add(mesh(join([part(sph(R, 28, 20), SHELL), part(new THREE.TorusGeometry(R * 0.985, 0.045, 8, 36), PLUM, [0, -0.2, 0], [Math.PI / 2, 0, 0], [0.92, 0.92, 1]), part(cyl(0.15, 0.15, 0.1), PLUM, [R * 0.98, 0.02, 0], [0, 0, Math.PI / 2]), part(cyl(0.15, 0.15, 0.1), PLUM, [-R * 0.98, 0.02, 0], [0, 0, Math.PI / 2]), part(sph(0.08, 10, 8), PINK, [R * 1.08, 0.02, 0]), part(sph(0.08, 10, 8), PINK, [-R * 1.08, 0.02, 0]),
      part(cyl(0.12, 0.17, 0.12), PLUM, [0, R * 0.98, 0]), part(cyl(0.03, 0.03, 0.2, 8), DARK, [0, R + 0.13, 0]), part(new THREE.BoxGeometry(0.3, 0.05, 0.02), PINK, [0, -0.1, -R * 0.99]), part(new THREE.BoxGeometry(0.3, 0.05, 0.02), PINK, [0, 0, -R * 1.0]), part(new THREE.BoxGeometry(0.3, 0.05, 0.02), PINK, [0, 0.1, -R * 0.99])]), this.skin), this.face);
    const wing = (s: number) => part(new THREE.BoxGeometry(0.52, 0.025, 0.15), PINK, [s * 0.3, 0, 0], [s * 0.35, 0, 0]); this.prop = mesh(join([wing(1), wing(-1), part(sph(0.075, 10, 8), PLUM, [0, 0.02, 0])]), this.skin); this.prop.position.y = R + 0.24; this.head.add(this.prop);
    const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.2, -0.16, 0.05), V(0.2, -0.42, 0.12), V(0.0, -0.58, 0.16)]);
    for (const s of [1, -1]) { const g = join([part(new THREE.TubeGeometry(curve, 10, 0.055, 7), DARK), part(sph(0.1, 10, 8), SHELL, [-0.02, -0.6, 0.17])]); if (s < 0) { g.scale(-1, 1, 1); const i = Array.from({ length: g.getAttribute('position').count }, (_, k) => (k % 3 === 1 ? k + 1 : k % 3 === 2 ? k - 1 : k)); g.setIndex(i); } const m = mesh(g, this.skin); m.position.set(s * 0.36, -0.26, 0); this.arms.push(m); this.tilt.add(m); }
    const bar = (a: number) => part(cyl(0.02, 0.02, 0.46, 6), DARK, [Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24]);
    this.lantern = mesh(join([part(cyl(0.12, 0.3, 0.13, 8), DARK, [0, 0.29, 0]), part(cyl(0.3, 0.26, 0.09, 8), DARK, [0, -0.27, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => bar(i / 6 * Math.PI * 2 + 0.5)), part(new THREE.TorusGeometry(0.09, 0.02, 6, 14), DARK, [0, 0.43, 0])]), this.skin); this.skin.uniforms.low.value = 0.35;
    this.tilt.add(this.head, this.lantern); this.root.add(this.tilt); this.root.visible = false;
  }
  hide() { this.root.visible = false; }
  start(t: Thing) { this.mood = t.mood ?? 'flee'; this.t = this.clock = 0; this.lastX = t.x; this.sway = 0; this.opened = false; this.burst = null; this.root.visible = true; this.vy = 0; this.drop = 0; this.down.set(t.x, t.y, t.z); this.yaw = Math.PI; this.stars = 0; this.antic = null; this.sore = false; }

  /** He is down and has nothing left to do here. */ get gone() { return this.mood === 'down' && this.t > 4.5; }
  update(t: Thing, hero: P3, pace: number, lamps: readonly Lamp[], ink: Brush, bits: Bits, dt: number) {
    const mood = t.mood ?? (t.state === 'cut' ? 'hurt' : 'flee'); if (mood !== this.mood) {
      if (mood === 'hurt') this.sore = true; if (mood === 'flee' && (this.sore || this.mood === 'tired')) { this.antic = !this.sore ? 'laugh' : t.hp === 1 ? 'post' : 'check'; this.at = 0; this.sore = this.bonked = false; this.post = null; if (this.antic === 'post') { let d = 9; for (const l of lamps) { const w = Math.abs(l.z - (Math.min(t.z, hero.z + 13) + pace * 0.9)); if (w < d) { d = w; this.post = V(-l.side * (ROAD / 2 + 0.6), 2.5, l.z); } } if (!this.post) this.antic = 'check'; } } if (mood === 'tired' || mood === 'hurt' || mood === 'down') this.antic = null;
      this.mood = mood; this.t = 0; if (mood === 'hurt') this.spun = 0; if (mood === 'down') { this.down.set(t.x, t.y, t.z); this.vy = 3; } }
    this.t += dt; this.clock += dt; if (this.mood !== 'down') this.big += (mix(1.4, 2.5, clamp((t.z - hero.z - 4) / 16)) - this.big) * Math.min(1, dt * 6); const lift = (this.big - 1.4) * 0.8, s = this.t, c = this.clock, u = this.face.material.uniforms, H = this.root; this.burst = null; const speed = dt > 0 ? clamp((t.x - this.lastX) / dt, -6, 6) : 0; this.lastX = t.x; this.sway += (speed - this.sway) * Math.min(1, dt * 7);
    let bob = Math.sin(c * 3.4) * 0.1, yaw = Math.PI, body = 0, tx = 0, tz = this.sway * 0.09, squash = 1, lid = 0, joy = 0, star = 0, sly = 0, mouth = 0, wide = 1, rate = 30, lx = 0, ly = 0, throwing = 0, sink = 0, held = 0, fist = 0, stuck = 0, headX = 0; this.at += dt; const n = this.at;
    this.blink -= dt; if (this.blink < -0.13) this.blink = rnd(1.4, 3.4); if (this.blink < 0) lid = 1;
    if (this.antic && mood === 'flee') {
      if (this.antic === 'laugh') {
        joy = 1; lid = 0; mouth = 0.65 + 0.35 * Math.sin(c * 30); bob += Math.abs(Math.sin(n * 13)) * 0.3; squash = 1 + 0.13 * Math.sin(n * 26); tz += Math.sin(n * 6.5) * 0.35; tx = -0.25; if (n > 1.5) this.antic = null;
      } else if (this.antic === 'check') {
        if (n < 1.15) { held = smooth(n / 0.25); lid = 0; wide = 1.2; ly = -0.9; lx = Math.sin(n * 11) * 0.5; headX = 0.4; tz += Math.sin(n * 22) * 0.05; mouth = n < 0.7 ? 0.5 : 0; if (n > 0.75) { joy = 1; mouth = 0; } }
        else { fist = 1; sly = 1; lid = 0.28; mouth = 0.6 + 0.4 * Math.sin(c * 24); tx = -0.2; bob += Math.abs(Math.sin(n * 12)) * 0.16; tz += Math.sin(n * 12) * 0.08; } if (n > 2.5) this.antic = null;
      } else {
        // he looks back at us, so he does not see the post
        if (n < 0.9) { sly = 0.6; joy = n < 0.55 ? 1 : 0; if (n > 0.55) wide = 1.15; mouth = 0.5; stuck = smooth(n / 0.85); }
        else if (n < 1.6) { stuck = 1; star = 1; rate = 2; mouth = 0.9; squash = 1 + 0.45 * Math.exp(-(n - 0.9) * 5) * Math.cos((n - 0.9) * 26); tz = 0.35 * Math.sign(this.post!.x); sink = (n - 0.9) * 0.55; if (!this.bonked) { this.bonked = true; P.copy(this.post!); bits.burst('star', P, 8, [WHITE, PINK, PALE], 4, W.set(0, 1.5, pace * 0.4), 0.22, 0.8, 6); bits.burst('spark', P, 10, [WHITE, PALE], 6, null, 0.09, 0.4); } }
        else { stuck = 1 - smooth((n - 1.6) / 0.6); tz += Math.sin(n * 26) * 0.3 * (1 - clamp((n - 1.6) / 0.7)); lid = 0.3; sly = 0.8; } if (n > 2.6) this.antic = null;
      }
    } else if (mood === 'flee') {
      // looks where he flies, then back over his shoulder, and laughs
      const p = c % 4.2; yaw = p < 0.75 ? 0.35 : Math.PI + (p < 2.4 ? 0.5 : -0.35); tx = 0.24; sly = 0.55; lx = clamp((hero.x - t.x) * -0.25, -1, 1) + (p > 0.75 ? (p < 2.4 ? 0.5 : -0.4) : 0);
      if (p > 1.6 && p < 2.9) { joy = 1; lid = 0; bob += Math.abs(Math.sin((p - 1.6) * 14)) * 0.14; squash = 1 + 0.09 * Math.sin((p - 1.6) * 28); tz += Math.sin((p - 1.6) * 14) * 0.13; mouth = 0.5 + 0.5 * Math.sin(c * 28); }
    } else if (mood === 'throw') {
      const k = clamp(s / 0.45); yaw = Math.PI; sly = 1; throwing = s < 0.2 ? smooth(s / 0.2) : 1 - smooth((s - 0.2) / 0.16) * 1.9; if (s > 0.55) throwing = mix(-0.9, 0, smooth((s - 0.55) / 0.3)); tx = -0.3 * Math.sin(k * Math.PI); squash = 1 + 0.12 * Math.sin(k * Math.PI * 2);
      if (s > 0.6 && s < 1.5) { joy = 1; mouth = 0.6; bob += Math.abs(Math.sin(s * 14)) * 0.12; }
    } else if (mood === 'tired') {
      const pant = Math.sin(c * 10); rate = 7 + 5 * Math.sin(c * 5); sink = 0.22 * smooth(s / 0.4) + Math.max(0, Math.sin(c * 2.3)) * 0.1; squash = 1 + pant * 0.07; bob += 1.1 * smooth(s / 0.5); lid = Math.max(lid, 0.5 + 0.06 * pant); mouth = 0.75 + pant * 0.25; ly = -0.35; tz += Math.sin(c * 2.1) * 0.16; tx = 0.2;
      if (dt > 0 && Math.random() < dt * 7) { const o = Math.random() < 0.5 ? -1 : 1; P.set(H.position.x + o * 0.6, H.position.y + 0.55, H.position.z - 0.1); bits.one('drop', P, W.set(o * rnd(0.6, 1.4), rnd(1.4, 2.4), 6), '#CFE0FF', 0.12, 0.8, 7, 0.4); }
    } else {
      star = 1; rate = 3; mouth = 0.8; this.spun += dt; const k = clamp(s / 0.75); body = 0; tz = mood === 'hurt' ? (1 - (1 - k) ** 2) * Math.PI * 4 : Math.sin(c * 5) * 0.2; tx = Math.sin(s * 8) * 0.4 * (1 - k); squash = 1 + 0.25 * Math.sin(s * 22) * Math.exp(-s * 5);
      if (mood === 'hurt') bob += Math.sin(k * Math.PI) * 0.5; else { tz = (1 - (1 - k) ** 2) * Math.PI * 2 + Math.sin(c * 6) * 0.12; if (s > 1.7) { star = 0; joy = 1; mouth = 0; rate = 12; } }
      this.stars += dt; if (s < 1.2) for (let i = 0; i < 4; i++) { const a = c * 5 + i * Math.PI / 2; P.set(H.position.x + Math.cos(a) * 0.95, H.position.y + 0.95 + Math.sin(a * 2) * 0.06, H.position.z + Math.sin(a) * 0.5); ink.spot(Ink.star, P, 0.17, WHITE, 1, c * 6, 0, 1); }
    }
    this.skin.uniforms.flash.value = (mood === 'hurt' || mood === 'down') && s < 0.12 ? 1 - s / 0.12 : 0;
    this.yaw += (yaw - this.yaw) * Math.min(1, dt * 11); this.turn += (body - this.turn) * Math.min(1, dt * 8);
    if (mood === 'down') { this.vy -= 9 * dt; this.down.y += this.vy * dt; this.down.z = Math.max(this.down.z, s < 1.7 ? hero.z + 2.4 : -1e9) + pace * (s < 1.7 ? 1.12 : 0.4) * dt; this.down.x += ((this.down.x < 0 ? -2.9 : 2.9) - this.down.x) * Math.min(1, dt * 2); if (this.down.y < 0.72 * this.big) { this.down.y = 0.72 * this.big; this.vy = s < 1.5 ? Math.abs(this.vy) * 0.6 : 0; } H.position.set(this.down.x, this.down.y, this.down.z); bob = 0; } else H.position.set(t.x, t.y + lift + bob - sink, t.z); if (stuck > 0 && this.post) H.position.lerp(P.copy(this.post).setX(this.post.x - Math.sign(this.post.x) * 0.35 * this.big).setY(this.post.y + 0.35 - sink), stuck); H.scale.setScalar(this.big);
    this.tilt.rotation.set(tx, this.turn, tz); this.tilt.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash)); this.head.rotation.set(mood === 'tired' ? 0.12 : headX, this.yaw, 0); this.prop.rotation.y += rate * dt;
    // the face looks along its own +z; its x runs to the right of the picture when he looks at us
    (u.look.value as THREE.Vector2).set(clamp(lx, -1, 1), ly); u.lid.value = lid; u.joy.value = joy; u.star.value = star; u.sly.value = sly * (1 - joy); u.mouth.value = mouth; u.turn.value = c * 4; u.wide.value = wide;
    // arms: round the lantern; one swings when he throws
    const gone = mood === 'down', wave = Math.sin(c * 16) * 0.25; this.arms.forEach((a, i) => { a.rotation.set(gone ? -1.9 + wave * (i ? 1 : -1) : (i ? -1 : 1) * held * 0.7, 0, gone ? (i ? -0.7 : 0.7) : i ? 0 : throwing * 2.3 + fist * (2.45 + 0.4 * Math.sin(c * 26))); });
    // the lantern
    this.lantern.position.set(0, -0.8 + held * 0.16, 0.14 - held * 0.5); this.lantern.scale.setScalar(1); this.lantern.visible = true; this.lantern.rotation.set(0, c * 0.4, -tz * 0.3); H.updateMatrixWorld(true); this.light.setFromMatrixPosition(this.lantern.matrixWorld);
    let power = mood === 'tired' ? 0.8 : 1;
    if (gone) {
      const k = clamp(s / 0.7), L = this.light.set(this.down.x * (1 - k), mix(1.2, 2.9, 1 - (1 - k) ** 2), Math.max(this.down.z, hero.z + mix(2.6, 7, k))); this.drop = L.y; power = 1 + k * 2.2;
      if (this.opened) this.lantern.visible = false; else { H.worldToLocal(P.copy(L)); this.tilt.worldToLocal(P.copy(L)); this.lantern.position.copy(P); this.lantern.rotation.set(0, c * (4 + k * 14), 0); this.lantern.scale.setScalar(1 + 0.25 * k + 0.06 * Math.sin(s * 60) * k); if (k >= 1) { this.opened = true; this.burst = L; } }
    }
    if (!this.opened) {
      const L = this.light, z = Math.floor(c * 17), tint = gone ? LIGHT : PALE; ink.spot(Ink.glow, L, 1.15 * power, gone ? LIGHT : VIOLET, 0.6); ink.spot(Ink.glow, L, 0.46 * Math.sqrt(power), tint, 1, 1);
      for (let i = 0; i < 2; i++) ink.bolt(P.set(L.x + hash3(z, i) * 0.22, L.y - 0.24, L.z), Q.set(L.x + hash3(z, i + 5) * 0.22, L.y + 0.26, L.z), 5, 0.3, 0.035, z + i * 9, WHITE, tint);
    }
    // the blades are too fast to see
    if (rate > 15) { P.set(0, 0, 0).applyMatrix4(this.prop.matrixWorld); Q.setFromMatrixColumn(this.prop.matrixWorld, 0).setLength(0.85); W.setFromMatrixColumn(this.prop.matrixWorld, 2).setLength(0.85); ink.quad(Ink.ring, P, Q, W, PINK, 0.35, 0.22, 0, 0.4); }
  }
}
const hash3 = (a: number, b: number) => { const s = Math.sin(a * 91.7 + b * 47.3) * 9871.3; return (s - Math.floor(s)) * 2 - 1; };
