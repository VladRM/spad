/**
 * The shadow bats and the trails behind everything that flies at him.
 *   Bats    real little figures of flat faces, all in one draw call: torn wings that beat, thin rims of violet and ember so that they stand out from night and stone, two burning eyes. They look where they fly, but always half towards the eye. In the light they burn blue from the edges inwards.
 *   Trails  one band for each flying thing, with a soft halo at its head; ember = it comes for him, violet = it wants the light on the Dragon.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, IcosahedronGeometry, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3, type IUniform } from 'three';
import { GLSL, light } from '../../comun/fx/glsl.ts';
import { LIGHTS, type Lights } from '../art/light.ts';
import { many, quad, SHADOW } from './foes-lib.ts';

/** `look`: x = 0 body, 1 skin of the wing, 2 bone, 3 eye; y = 1 at the edge that is seen .. 0 inside (skin); z = how far out on the wing. */
function bat() {
  const p: number[] = [], look: number[] = [], tri = (kind: number, a: number[], b: number[], c: number[], e = [0, 0, 0]) => { [a, b, c].forEach((q, i) => { p.push(...q); look.push(kind, e[i], Math.min(1, Math.max(0, (Math.abs(q[0]) - 0.1) / 0.95)) * (kind === 1 || kind === 2 ? Math.sign(q[0]) : 0)); }); };
  for (const s of [-1, 1]) {
    const V = (x: number, y: number, z = 0) => [x * s, y, z], W = V(0.46, 0.44, 0.03), rim = [V(1.1, 0.26, -0.04), V(0.86, 0.02), V(0.88, -0.30, -0.02), V(0.60, -0.05), V(0.48, -0.40, -0.02), V(0.29, -0.09), V(0.08, -0.20)]; for (let i = 0; i + 1 < rim.length; i++) tri(1, W, rim[i], rim[i + 1], [0, 1, 1]); tri(1, W, rim[6], V(0.08, 0.13), [0, 1, 0]);
    const bone = (a: number[], b: number[], w: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), x = -dy / l * w, y = dx / l * w, z = 0.035; tri(2, [a[0] + x, a[1] + y, a[2] + z], [a[0] - x, a[1] - y, a[2] + z], [b[0], b[1], b[2] + z]); }; bone(V(0.06, 0.12), W, 0.06); bone(W, V(0.06, 0.12), 0.05); bone(W, rim[0], 0.05); bone(W, rim[2], 0.032); bone(W, rim[4], 0.032); tri(2, V(0.42, 0.42, 0.03), V(0.52, 0.42, 0.03), V(0.47, 0.60, 0.05));
    tri(0, V(0.03, 0.25, 0.14), V(0.15, 0.17, 0.14), V(0.15, 0.44, 0.10)); tri(0, V(0.15, 0.17, 0.14), V(0.10, 0.2, 0.04), V(0.15, 0.44, 0.10)); tri(3, V(0.02, 0.10, 0.31), V(0.18, 0.21, 0.28), V(0.10, 0.04, 0.31));
  }
  const ball = (r: number, sx: number, sy: number, sz: number, y: number, z: number) => { const q = new IcosahedronGeometry(r, 0).attributes.position; for (let i = 0; i < q.count; i += 3) tri(0, ...([0, 1, 2].map((k) => [q.getX(i + k) * sx, q.getY(i + k) * sy + y, q.getZ(i + k) * sz + z]) as [number[], number[], number[]])); }; ball(0.17, 0.95, 1.35, 0.95, -0.06, 0); ball(0.17, 1.05, 0.9, 0.95, 0.13, 0.12);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('look', new BufferAttribute(new Float32Array(look), 3)); return g;
}
const TURN = `vec3 turned(vec3 p, vec4 q) { return p + 2. * cross(q.xyz, cross(q.xyz, p) + q.w * p); }`, M = new Matrix4(), Q = new Quaternion(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
/** Looks along `way`, half towards the eye; `bank` radians. */
export function facing(way: Vector3, bank: number, toEye: number) { Z.copy(way); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1); Z.normalize(); Z.z += toEye; Z.normalize(); X.set(0, 1, 0).cross(Z); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z); return Q.setFromRotationMatrix(M).multiply(R.setFromAxisAngle(FRONT, bank)); }
const R = new Quaternion(), FRONT = new Vector3(0, 0, 1);

export class Bats {
  readonly mesh: Mesh; private readonly pool; private n = 0;
  constructor(l: Lights, readonly most: number) {
    this.pool = many(bat(), most, { at: 4, turn: 4, how: 4 });
    // at: place, half span. how: beat of the wings, 0..1 burnt by light, seed, 1 = comes for him
    this.mesh = new Mesh(this.pool.g, new ShaderMaterial({ side: DoubleSide, toneMapped: false, uniforms: l.u, vertexShader: `${TURN} attribute vec3 look; attribute vec4 at, turn, how; varying vec3 w, lk; varying vec4 h; varying vec2 on;
      void main() { vec3 p = position; float o = abs(look.z), s = sign(look.z), f = sin(how.x), lag = sin(how.x - 1.1 * o); if (o > 0.) { float a = (.18 + .85 * mix(f, lag, .5)) * (.35 + .65 * o) * s, c = cos(a), d = sin(a); p.x -= .08 * s; p.xy = mat2(c, d, -d, c) * p.xy; p.x += .08 * s; p.z -= .30 * o * max(0., -cos(how.x)); } else p.y -= .07 * f;
        p *= at.w * (1. - .25 * how.y); on = position.xy; w = at.xyz + turned(p, turn); lk = look; h = how; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: `${GLSL}${SHADOW}${LIGHTS} varying vec3 w, lk; varying vec4 h; varying vec2 on;
      void main() {
        vec3 n = normalize(cross(dFdx(w), dFdy(w))); float up = .5 + .5 * n.y, o = abs(lk.z), e = lk.y; vec3 rim = mix(vec3(.70, .38, 1.), mix(EMBER, HOT, .25), h.w * smoothstep(.05, .5, o)), c;
        if (lk.x > 2.5) c = mix(HOT, vec3(1., .95, .8), .4);
        else if (lk.x > 1.5) c = mix(PLUM * 1.1, rim, .45);
        else if (lk.x > .5) { c = mix(INK * .8, PLUM * .85, smoothstep(.15, .95, e) * .8 + .10 * up); float a = fwidth(e); c = mix(c, rim, smoothstep(.87 - a, .87 + a, e)); }
        else { float f = pow(1. - abs(n.z), 1.5); c = mix(INK * 2.2, PLUM * 1.5, up * .8) + VIOLET * .6 * f; }
        c += min(beamOn(w, n), vec3(3.)) * .10;
        if (h.y > 0. && lk.x < 2.5) { float b = h.y * 1.5 - .8 * ns(on * 5. + h.z) - .55 * (1. - max(e, o)); c = mix(c, BLUE, smoothstep(-.25, .0, b)); c = mix(c, ICE, smoothstep(-.05, .12, b)); c = mix(c, vec3(1.), smoothstep(.25, .5, b)); }
        gl_FragColor = vec4(c, 1.); }` })); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(p: Vector3, half: number, turn: Quaternion, beat: number, burnt: number, seed: number, hunts: boolean) { if (this.n >= this.most) return; const i = this.n++, { at, turn: q, how } = this.pool.of; at.setXYZW(i, p.x, p.y, p.z, half); q.setXYZW(i, turn.x, turn.y, turn.z, turn.w); how.setXYZW(i, beat, burnt, seed, hunts ? 1 : 0); }
  end() { this.pool.send(this.n); this.mesh.visible = this.n > 0; }
}

/** The dark splinters of the rain: long crystals with burning edges. */
function splinter() { const p: number[] = [], b: number[] = [], S = 4, ring = Array.from({ length: S }, (_, i) => { const a = (i / S) * Math.PI * 2 + 0.4, r = i % 2 ? 0.21 : 0.16; return [Math.cos(a) * r, Math.sin(a) * r, 0.25]; }), tip = [0, 0, 1], end = [0, 0, -0.75]; for (let i = 0; i < S; i++) { const c = ring[i], d = ring[(i + 1) % S]; p.push(...tip, ...c, ...d, ...end, ...d, ...c); b.push(1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('b', new BufferAttribute(new Float32Array(b), 3)); return g; }
export class Splinters {
  readonly mesh: Mesh; private readonly pool; private n = 0;
  constructor(l: Lights, readonly most: number) {
    this.pool = many(splinter(), most, { at: 4, turn: 4 });
    this.mesh = new Mesh(this.pool.g, new ShaderMaterial({ side: DoubleSide, toneMapped: false, uniforms: l.u, vertexShader: `${TURN} attribute vec3 b; attribute vec4 at, turn; varying vec3 w, bb; varying float ahead; void main() { ahead = position.z; bb = b; w = at.xyz + turned(position * at.w, turn); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: `${GLSL}${SHADOW}${LIGHTS} varying vec3 w, bb; varying float ahead;
      void main() { vec3 n = normalize(cross(dFdx(w), dFdy(w))), a = fwidth(bb), e3 = smoothstep(vec3(.09) + a, vec3(.09) - a * .2, bb); float e = max(e3.x * .4, max(e3.y, e3.z)); vec3 c = mix(INK, VIOLET * .85, smoothstep(-.25, .75, n.x * .7 + n.y * .7)); c = mix(c, EMBER, smoothstep(.30, .80, ahead)); c = mix(c, EMBER, e); c = mix(c, HOT, max(e * .55, smoothstep(.60, .95, ahead))); c += min(beamOn(w, n), vec3(3.)) * .06; gl_FragColor = vec4(c, 1.); }` })); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(p: Vector3, size: number, turn: Quaternion) { if (this.n >= this.most) return; const i = this.n++, { at, turn: q } = this.pool.of; at.setXYZW(i, p.x, p.y, p.z, size); q.setXYZW(i, turn.x, turn.y, turn.z, turn.w); }
  end() { this.pool.send(this.n); this.mesh.visible = this.n > 0; }
}

export class Trails {
  readonly mesh: Mesh; private readonly pool; private n = 0;
  constructor(time: IUniform<number>, readonly most: number) {
    this.pool = many(quad(), most, { a: 4, b: 4, how: 4 });
    // a: head, half width. b: end, halo. how: 1 ember .. 0 violet, strength, seed
    this.mesh = new Mesh(this.pool.g, light({ time }, `${SHADOW} attribute vec4 a, b, how; varying vec2 q; varying vec4 h; varying float L, H;
      void main() { vec4 m = viewMatrix * vec4(a.xyz, 1.), n = viewMatrix * vec4(b.xyz, 1.); vec2 e = n.xy / -n.z - m.xy / -m.z; float l = length(e); e = l > 1e-4 ? e / l : vec2(0., 1.); L = max(.01, distance(a.xyz, b.xyz)); H = b.w; float w = max(a.w, H), x = mix(-H, L, position.x * .5 + .5); vec4 c = mix(m, n, clamp(x / L, 0., 1.)); c.xy += e * min(x, 0.) + vec2(-e.y, e.x) * position.y * w; q = vec2(x, position.y * w); h = vec4(how.xyz, a.w); c.z -= .12; gl_Position = projectionMatrix * c; }`, `${SHADOW}
      uniform float time; varying vec2 q; varying vec4 h; varying float L, H;
      void main() { vec4 o = vec4(0.); float k = clamp(q.x / L, 0., 1.), r = length(q) / H, run = q.x * 2.2 - time * 7. + h.z, w = h.w * (1. - k) * (.75 + .5 * ns(vec2(run, h.z))), y = abs(q.y + h.w * .5 * (ns(vec2(run * .7, h.z + 9.)) - .5) * k), in_ = smoothstep(H * .15, H * .40, q.x);
        over(o, INK, .28 * exp(-r * r * 3.) * smoothstep(1., .5, r)); add(o, mix(VIOLET, EMBER, h.x * .6), .60 * exp(-r * 2.6) * smoothstep(1., .5, r)); over(o, INK, .75 * in_ * smoothstep(w * 1.5, w * .5, y) * (1. - k)); vec3 c = mix(VIOLET, EMBER, h.x); over(o, c, .8 * in_ * smoothstep(w * .62, w * .30, y) * (1. - k) * (.35 + .65 * h.x)); over(o, HOT, .9 * h.x * in_ * smoothstep(w * .26, w * .06, y) * (1. - k) * (1. - k)); gl_FragColor = o * h.y; }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  /** From p back to p - way. */
  put(p: Vector3, way: Vector3, wide: number, halo: number, ember: number, k: number, seed: number) { if (this.n >= this.most || k < 0.01) return; const i = this.n++, { a, b, how } = this.pool.of; a.setXYZW(i, p.x, p.y, p.z, wide); b.setXYZW(i, p.x - way.x, p.y - way.y, p.z - way.z, halo); how.setXYZW(i, ember, k, seed, 0); }
  end() { this.pool.send(this.n); this.mesh.visible = this.n > 0; }
}
