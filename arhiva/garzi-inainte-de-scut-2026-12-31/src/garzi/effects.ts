/** Light and splinters: signs on the floor, sword trails, sparks, rings, flying plates. They live on the clock of the player (dt), not of the fight. */
import * as THREE from 'three';
import { GOLD, LIGHT } from './figures.ts';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const flat = (o: Partial<THREE.ShaderMaterialParameters>) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });

// ───────────────────────── where a blow will pass
/** A band whose uv.x runs along the way of the blow. at(k, side) = point. */
function strip(n: number, at: (k: number, s: 0 | 1) => [number, number, number]) {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) for (const s of [0, 1] as const) { pos.push(...at(i / n, s)); uv.push(i / n, s); }
  for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); return g;
}
export type SignShape = 'floor' | 'band' | 'lane' | 'disc';
const WIDE = 1.25;
const SHAPES: Record<SignShape, () => THREE.BufferGeometry> = {
  // from +x round to -x, the hero stands at (0, 0, 1)
  floor: () => strip(40, (k, s) => { const a = WIDE * (1 - 2 * k), r = s ? 1.2 : 0.8; return [Math.sin(a) * r, 0, Math.cos(a) * r]; }),
  band: () => strip(40, (k, s) => { const a = WIDE * (1 - 2 * k); return [Math.sin(a) * 0.92, s, Math.cos(a) * 0.92]; }),
  lane: () => strip(1, (k, s) => [s - 0.5, 0, k]),
  disc: () => strip(64, (k, s) => [Math.sin(k * Math.PI * 2) * s, 0, Math.cos(k * Math.PI * 2) * s]),
};
export class Sign {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(shape: SignShape) {
    this.mesh = new THREE.Mesh(SHAPES[shape](), flat({
      uniforms: { fill: { value: 0 }, alpha: { value: 0 }, hot: { value: 0 }, gold: { value: new THREE.Color(GOLD) }, radial: { value: shape === 'disc' ? 1 : 0 }, soft: { value: shape === 'band' ? 1 : 0 } }, depthTest: shape !== 'band', polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float fill, alpha, hot, radial, soft; uniform vec3 gold; varying vec2 q;
        void main() { float x = mix(q.x, q.y, radial), e = mix(min(q.y, 1. - q.y), 1. - q.y, radial), w = fwidth(x) * 1.5;
          float on = 1. - smoothstep(fill - w, fill + w, x), rim = 1. - smoothstep(.05, .09, e), edge = on * smoothstep(fill - .09, fill, x);
          vec3 c = mix(gold, vec3(1.), max(edge * .8, hot)); float a = max(mix(.2, mix(.8, .55, soft), on), max(rim * .95, edge));
          gl_FragColor = vec4(c, a * alpha);
 #include <colorspace_fragment>
 }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = shape === 'band' ? 6 : 2;
  }
  set(fill: number, alpha: number, hot: number) { const u = this.mesh.material.uniforms; this.mesh.visible = alpha > 0.01; u.fill.value = fill; u.alpha.value = alpha; u.hot.value = hot; }
}

// ───────────────────────── the way of a blade: a piece of a ring in any plane, exact at any frame rate
export class Trail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(color: string) {
    this.mesh = new THREE.Mesh(strip(48, (k, s) => [k, s, 0]), flat({
      blending: THREE.AdditiveBlending,
      uniforms: { mid: { value: new THREE.Vector3() }, f: { value: new THREE.Vector3() }, w: { value: new THREE.Vector3() }, head: { value: 0 }, len: { value: 1 }, r0: { value: 0.5 }, r1: { value: 1.5 }, alpha: { value: 0 }, tint: { value: new THREE.Color(color) }, both: { value: 0 } },
      vertexShader: 'uniform vec3 mid, f, w; uniform float head, len, r0, r1, both; varying vec2 q; void main() { q = uv; float a = head - (1. - uv.x) * len, thin = mix(1., sin(uv.x * 3.1416), both), r = mix(mix(r1, r0, thin), r1, uv.y); gl_Position = projectionMatrix * viewMatrix * vec4(mid + (f * cos(a) + w * sin(a)) * r, 1.); }',
      fragmentShader: 'uniform vec3 tint; uniform float alpha, both; varying vec2 q; void main() { float k = mix(q.x * q.x, sin(q.x * 3.1416), both), o = smoothstep(0., 1., q.y); gl_FragColor = vec4(mix(tint, vec3(1.), pow(o, 3.) * .9 * k), alpha * k * (.18 + .82 * o * o));\n#include <colorspace_fragment>\n }',
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 7;
  }
  set(mid: THREE.Vector3, f: THREE.Vector3, w: THREE.Vector3, head: number, len: number, r0: number, r1: number, alpha: number, both = 0) {
    const u = this.mesh.material.uniforms; this.mesh.visible = alpha > 0.01 && len > 0.02; u.mid.value.copy(mid); u.f.value.copy(f); u.w.value.copy(w); u.head.value = head; u.len.value = len; u.r0.value = r0; u.r1.value = r1; u.alpha.value = alpha; u.both.value = both;
  }
  hide() { this.mesh.visible = false; }
}

// ───────────────────────── short-lived things
interface Bit { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; size: number; long: number; drop: number }
const COUNT = 420, UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), COL = new THREE.Color();
interface Pop { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; age: number; life: number; a: number; b: number; alpha: number; kind: 'ring' | 'star' | 'line' | 'wave'; turn: number }
interface Scrap { mesh: THREE.Mesh; v: THREE.Vector3; spin: THREE.Vector3; age: number }

export class Effects {
  readonly root = new THREE.Group();
  private readonly bits: Bit[] = []; private next = 0; private readonly sparks: THREE.InstancedMesh;
  private pops: Pop[] = []; private scraps: Scrap[] = [];
  readonly star: THREE.BufferGeometry; private readonly line: THREE.BufferGeometry; private readonly ring = new THREE.RingGeometry(0.84, 1, 48); private readonly wave = new THREE.RingGeometry(0.88, 1, 64).rotateX(-Math.PI / 2);
  constructor() {
    this.sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#fff' }), COUNT); this.sparks.frustumCulled = false; this.root.add(this.sparks);
    for (let i = 0; i < COUNT; i++) { this.bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, life: 0, size: 0, long: 1, drop: 9 }); this.sparks.setMatrixAt(i, M.makeScale(0, 0, 0)); this.sparks.setColorAt(i, COL.set('#fff')); }
    const s = new THREE.Shape(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, r = i % 2 ? 0.3 : i % 4 ? 0.62 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } this.star = new THREE.ShapeGeometry(s);
    const l = new THREE.Shape(); l.moveTo(-1, 0); l.lineTo(0, 0.045); l.lineTo(1, 0); l.lineTo(0, -0.045); this.line = new THREE.ShapeGeometry(l);
  }
  /** n splinters from p, mostly along `way` (null = all round). */
  burst(p: THREE.Vector3, n: number, color: string | string[], way: THREE.Vector3 | null, speed = 6, size = 0.05, life = 0.5, drop = 11) {
    const list = Array.isArray(color) ? color : [color];
    for (let i = 0; i < n; i++) {
      const j = this.next; this.next = (this.next + 1) % COUNT; const b = this.bits[j]; b.p.copy(p); b.v.set(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize().multiplyScalar(way ? 0.75 : 1); if (way) b.v.add(way);
      b.v.multiplyScalar(speed * rnd(0.35, 1.15)); b.age = 0; b.life = life * rnd(0.6, 1.2); b.size = size * rnd(0.6, 1.4); b.long = drop > 3 ? 0.055 : 0; b.drop = drop; this.sparks.setColorAt(j, COL.set(list[i % list.length]));
    }
    if (this.sparks.instanceColor) this.sparks.instanceColor.needsUpdate = true;
  }
  private pop(kind: Pop['kind'], g: THREE.BufferGeometry, p: THREE.Vector3, color: string, a: number, b: number, life: number, alpha = 1, turn = 0) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: kind === 'wave', side: THREE.DoubleSide, fog: false })); m.position.copy(p); m.renderOrder = kind === 'star' ? 9 : 8; m.scale.setScalar(a); this.root.add(m); this.pops.push({ mesh: m, age: 0, life, a, b, alpha, kind, turn });
  }
  hitStar(p: THREE.Vector3, color: string, size: number) { this.pop('star', this.star, p, color, size * 1.35, size * 0.9, 0.13, 1, rnd(0, 3)); this.pop('star', this.star, p, '#FFFFFF', size, size * 0.45, 0.1, 1, rnd(0, 3)); }
  ringAt(p: THREE.Vector3, color: string, from: number, to: number, life: number, alpha = 0.9) { this.pop('ring', this.ring, p, color, from, to, life, alpha); }
  floorRing(x: number, z: number, color: string, from: number, to: number, life: number, alpha = 0.95) { this.pop('wave', this.wave, V.set(x, 0.05, z), color, from, to, life, alpha); }
  /** A cut through him, across the screen. */
  slit(p: THREE.Vector3, degrees: number, long: number, color = '#FFFFFF') { this.pop('line', this.line, p, color, long, long * 1.5, 0.2, 1, degrees * Math.PI / 180); }
  scrap(src: THREE.Mesh, way: THREE.Vector3) {
    const m = new THREE.Mesh(src.geometry, (src.material as THREE.MeshStandardMaterial).clone()); (m.material as THREE.MeshStandardMaterial).emissive.set('#000'); (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide; src.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.castShadow = true; this.root.add(m);
    this.scraps.push({ mesh: m, v: way.clone().multiplyScalar(rnd(2, 3.4)).add(V.set(rnd(-2.4, 2.4), rnd(4.4, 6), rnd(-1, 1))), spin: new THREE.Vector3(rnd(-14, 14), rnd(-14, 14), rnd(-14, 14)), age: 0 });
  }
  update(dt: number, cam: THREE.Camera) {
    for (let i = 0; i < COUNT; i++) {
      const b = this.bits[i]; if (b.life <= 0) continue; b.age += dt;
      if (b.age >= b.life) { b.life = 0; this.sparks.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
      b.v.y -= b.drop * dt; b.v.multiplyScalar(Math.exp(-dt * 2.2)); b.p.addScaledVector(b.v, dt); if (b.p.y < 0.03) { b.p.y = 0.03; b.v.y = Math.abs(b.v.y) * 0.4; }
      const l = b.v.length(), s = b.size * (1 - (b.age / b.life) ** 2); Q.setFromUnitVectors(UP, V.copy(b.v).divideScalar(l || 1)); this.sparks.setMatrixAt(i, M.compose(b.p, Q, S.set(s, s + l * b.long * (1 - b.age / b.life), s)));
    }
    this.sparks.instanceMatrix.needsUpdate = true;
    this.pops = this.pops.filter((p) => {
      p.age += dt; const k = p.age / p.life; if (k >= 1) { this.root.remove(p.mesh); p.mesh.material.dispose(); return false; }
      const e = 1 - (1 - k) ** 3, s = p.a + (p.b - p.a) * e; if (p.kind !== 'wave') { p.mesh.quaternion.copy(cam.quaternion); p.mesh.rotateZ(p.turn); }
      if (p.kind === 'line') p.mesh.scale.set(s, s * (1 - k), 1); else p.mesh.scale.setScalar(s); p.mesh.material.opacity = p.alpha * (1 - k * k); return true;
    });
    this.scraps = this.scraps.filter((s) => {
      s.age += dt; if (s.age > 2.2) { this.root.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); return false; }
      s.v.y -= 13 * dt; s.mesh.position.addScaledVector(s.v, dt); s.mesh.rotateX(s.spin.x * dt); s.mesh.rotateY(s.spin.y * dt); s.mesh.rotateZ(s.spin.z * dt);
      if (s.mesh.position.y < 0.15 && s.v.y < 0) { s.mesh.position.y = 0.15; s.v.y *= -0.45; s.v.x *= 0.6; s.v.z *= 0.6; s.spin.multiplyScalar(0.45); } if (s.age > 1.8) s.mesh.scale.multiplyScalar(Math.exp(-dt * 9)); return true;
    });
  }
  clear() {
    for (let i = 0; i < COUNT; i++) { this.bits[i].life = 0; this.sparks.setMatrixAt(i, M.makeScale(0, 0, 0)); } this.sparks.instanceMatrix.needsUpdate = true;
    for (const p of this.pops) { this.root.remove(p.mesh); p.mesh.material.dispose(); } for (const s of this.scraps) { this.root.remove(s.mesh); (s.mesh.material as THREE.Material).dispose(); } this.pops = []; this.scraps = [];
  }
}
export { GOLD, LIGHT };
