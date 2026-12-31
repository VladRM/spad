/**
 * The road of the third part: the back of the dragon. Rows of great crimson plates that lie over each other, golden bands with rivets, a row of spikes on both sides; it streams by under the hero, who runs on the spot. It ends between the shoulders of the true dragon (dragon.ts, way 'road'), under a golden collar.
 * What stands on it: spikes across (jump), a taut chain over them (duck). Over his head hangs the cage with the sun; chains lead from it down to both sides; the last one is stretched before the hero. `free`: it bursts, the bars fly, the sun goes up.
 */
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, ease, lerp } from '../../comun/fx/glsl.ts';
import { Halos } from '../../solar/view/fx/blast.ts';
import { TIME } from '../tuning.ts';
import type { DawnView } from '../types.ts';
import { Thieves } from './thieves.ts';

/** Length of a row; every so many rows a band; rows before and behind; half its width. */
const ROW = 2.1, BAND = 4, ROWS = 26, BEHIND = 5, HALF = 6.4, LINKS = 260, BITS = 34;
const top = (x: number) => -0.035 * x * x - 0.0011 * x * x * x * x;
const M = new Matrix4(), Q = new Quaternion(), Q2 = new Quaternion(), P = new Vector3(), S = new Vector3(), A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), Z = new Vector3(0, 0, 1), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
/** One row of plates: its near edge stands up and has a lip, its far edge goes under the next. Seams are dark, every plate is a little different. */
function row(shift: number) {
  const xs: number[] = []; for (let c = -4; c <= 4; c++) for (const d of [-0.5, -0.46, -0.41, -0.2, 0.0, 0.2, 0.41, 0.46]) { const x = (c - shift + d) * 2.15; if (Math.abs(x) <= HALF) xs.push(x); } xs.unshift(-HALF); xs.push(HALF);
  const n = xs.length - 1, p: number[] = [], c: number[] = [], idx: number[] = [], base = new Color('#6A0E22'), dark = new Color('#200614'), lit = new Color('#B02A3C'), k = new Color(); const ring: readonly (readonly [number, number, number])[] = [[0.0, -0.12, 0], [0.0, 0.13, 0.25], [0.07, 0.2, 1], [0.2, 0.19, 0.75], [ROW * 0.98, 0.03, 0.5], [ROW * 1.12, -0.05, 0]];
  for (let i = 0; i <= n; i++) { const x = xs[i]!, cell = x / 2.15 + shift, f = Math.abs(cell - Math.round(cell)), seam = clamp((f - 0.42) / 0.05), tone = 0.9 + 0.2 * (Math.abs(Math.sin(Math.floor(cell + 0.5) * 12.9 + shift * 5)) % 1); for (const [z, y, l] of ring) { p.push(x, top(x) + y - 0.1 * seam, z + 0.16 * (0.5 - f) ); k.copy(dark).lerp(l > 0.8 ? lit : base, Math.min(1, l * 1.5)).multiplyScalar(tone).lerp(dark, 0.85 * seam); c.push(k.r, k.g, k.b); } }
  const m = ring.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
/** The golden band across, with rivets. */
function band() {
  const n = 36, p: number[] = [], idx: number[] = [], ring = [[-0.02, 0.05], [0.0, 0.34], [0.08, 0.4], [0.5, 0.4], [0.58, 0.34], [0.6, 0.05]] as const; for (let i = 0; i <= n; i++) { const x = lerp(-HALF, HALF, i / n); for (const [z, y] of ring) p.push(x, top(x) + y, z); } const m = ring.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); const all = [flat]; for (const x of [-4.6, -2.4, 2.4, 4.6]) { const s = new SphereGeometry(0.2, 10, 6).toNonIndexed(); s.deleteAttribute('uv'); s.scale(1, 0.6, 1).translate(x, top(x) + 0.42, 0.29); all.push(s); } return mergeGeometries(all)!;
}
/** A bent spike, its foot at 0, `out` leans it. */
const fang = (h: number, r: number, lean: number) => { const g = new ConeGeometry(r, h, 5, 5).translate(0, h / 2, 0), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setZ(i, p.getZ(i) * 1.5 + lean * y * y * h); } const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat; };

export class Back {
  readonly root = new Group(); /** where his shoulders begin; where the cage hangs; the point of the last chain that is struck */ readonly end = new Vector3(0, 0, 24); readonly cage = new Vector3(); readonly last = new Vector3(0.1, 2.0, 1.9); readonly sun = new Vector3(); /** 0..1: how free it is */ free = 0;
  private readonly rows: InstancedMesh[]; private readonly bands: InstancedMesh; private readonly spikes: InstancedMesh; private readonly teeth: InstancedMesh; private readonly links: InstancedMesh; private readonly bars: InstancedMesh; private readonly core: Mesh; private readonly halos = new Halos(12); private readonly collar: Mesh; private n = 0;
  constructor() {
    const skin = new MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.62, envMapIntensity: 0.5 }), gold = new MeshStandardMaterial({ color: '#E9A23A', metalness: 0.6, roughness: 0.3, emissive: new Color('#6A3400'), emissiveIntensity: 0.4 }), hot = new MeshStandardMaterial({ color: '#FFC24A', metalness: 0.5, roughness: 0.28, emissive: new Color('#B06000'), emissiveIntensity: 0.7 });
    const many = (g: BufferGeometry, m: MeshStandardMaterial, k: number) => { const o = new InstancedMesh(g, m, k); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.root.add(o); return o; };
    this.rows = [many(row(0), skin, ROWS), many(row(0.5), skin, ROWS)]; this.bands = many(band(), gold, 10); this.spikes = many(fang(1.7, 0.42, -0.35), gold, ROWS * 2); this.teeth = many(fang(1.15, 0.3, -0.25), hot, 40); this.links = many(new TorusGeometry(0.17, 0.062, 7, 14).scale(1, 1.45, 1) as BufferGeometry, hot, LINKS); this.links.receiveShadow = false;
    this.bars = many(new TorusGeometry(1, 0.055, 6, 14, Math.PI / 5) as BufferGeometry, hot, BITS + 6); this.core = new Mesh(new SphereGeometry(1, 28, 20), new MeshBasicMaterial({ color: new Color(1.6, 1.25, 0.62), toneMapped: false })); this.collar = new Mesh(new TorusGeometry(3.4, 0.42, 8, 30, Math.PI).scale(1.25, 0.42, 1.2), gold); this.collar.castShadow = true; this.root.add(this.core, this.collar, this.halos.mesh); this.root.visible = false;
  }
  reset() { this.free = 0; }
  private link(a: Vector3, b: Vector3, sag: number, size = 1, gap = 1) { const len = a.distanceTo(b), n = Math.min(LINKS - this.n, Math.ceil(len / (0.38 * size))); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; P.lerpVectors(a, b, k); P.y -= sag * 4 * k * (1 - k); D.subVectors(b, a); D.y -= sag * 4 * (1 - 2 * k); D.normalize(); Q.setFromUnitVectors(Y, D).multiply(Q2.setFromAxisAngle(Y, i % 2 ? Math.PI / 2 : 0)); if (gap < 1 && k > gap) continue; this.links.setMatrixAt(this.n++, M.compose(P, Q, S.setScalar(size))); } }
  /** seat: the place of his shoulders comes nearer with the way run. */
  update(v: DawnView, t: number, _dt: number) {
    const on = v.part === 2; this.root.visible = on; if (!on) return; const run = v.run, done = clamp(v.chains / 6), over = v.scene === 'last' || v.scene === 'sun' || v.scene === 'friend', e = this.end; e.z = lerp(30, 13.5, over ? 1 : done * 0.8); this.shown += (e.z - this.shown) * Math.min(1, _dt * 1.2); if (Math.abs(this.shown - e.z) > 20) this.shown = e.z; e.z = this.shown;
    // ── plates, bands, spikes
    const first = Math.floor(run / ROW) - BEHIND, n = [0, 0]; let nb = 0, ns = 0; for (let i = first; i < first + ROWS; i++) { const z = i * ROW - run, odd = ((i % 2) + 2) % 2, show = z < e.z + 1.5; const drop = 0; if (show) { M.makeTranslation(0, drop, z); this.rows[odd]!.setMatrixAt(n[odd]!++, M); if (((i % BAND) + BAND) % BAND === 0 && nb < 10) this.bands.setMatrixAt(nb++, M.makeTranslation(0, 0.02, z + 0.7)); if (odd) for (const s of [-1, 1]) { P.set(s * 4.35, top(4.35), z + 0.9); Q.setFromAxisAngle(Z, -s * 0.5); this.spikes.setMatrixAt(ns++, M.compose(P, Q, S.set(1, 1 + 0.18 * Math.sin(i * 2.3), 1))); } } }
    this.rows.forEach((o, i) => { o.count = n[i]!; o.instanceMatrix.needsUpdate = true; }); this.bands.count = nb; this.bands.instanceMatrix.needsUpdate = true; this.spikes.count = ns; this.spikes.instanceMatrix.needsUpdate = true; this.collar.position.set(0, -0.35, e.z + 0.2);
    // ── the cage over his neck
    const f = v.scene === 'sun' ? v.sceneSince : v.scene === 'friend' || v.state === 'won' ? 9 : 0, burst = v.scene === 'sun' || v.scene === 'friend' || v.state === 'won', c = this.cage.set(0, 7.4 + 0.12 * Math.sin(t * 1.3), e.z + 7), big = 2.7; this.free = burst ? ease(f / 1.6) : 0;
    let nl = 0; for (let i = 0; i < BITS; i++) { const mer = i < 20; if (mer) { const a = Math.floor(i / 5) * Math.PI / 4, u = (i % 5) * Math.PI / 5; Q.setFromAxisAngle(Y, a + 0.2 * t); Q.multiply(Q2.setFromAxisAngle(Z, u * 2)); if (i % 5 >= 5) continue; } else { const u = (i - 20) % 10; Q.setFromAxisAngle(X, Math.PI / 2).multiply(Q2.setFromAxisAngle(Z, u * Math.PI / 5)); }
      P.copy(c); S.setScalar(big); if (burst) { A.set(Math.sin(i * 7.7), 0.2 + 0.7 * Math.sin(i * 3.1), -0.35 + 0.8 * Math.cos(i * 5.3)); const g = Math.min(f, 6); P.addScaledVector(A, 7.5 * g); P.y -= 3.2 * g * g; Q.premultiply(Q2.setFromAxisAngle(A.normalize(), g * 4)); if (g > 3.5) S.setScalar(0); } this.bars.setMatrixAt(nl++, M.compose(P, Q, S)); } this.bars.count = nl; this.bars.instanceMatrix.needsUpdate = true;
    // ── the sun
    const up = this.free, s = this.sun.set(lerp(c.x, 0, up), lerp(c.y, 13.5, up) + 0.2 * Math.sin(t), lerp(c.z, 58, ease(f / 2.6))); this.core.position.copy(s); this.core.scale.setScalar(lerp(1.35, 5.5, ease(f / 2.6)) * (1 + 0.02 * Math.sin(t * 7))); this.halos.begin(); this.halos.add(s, lerp(5.5, 34, ease(f / 2)), 0.75 + 0.25 * up, 0.75); this.halos.add(s, lerp(3, 15, ease(f / 2)), 0.9, 1);
    // ── chains: from the cage to both sides, those of the thieves, the last one
    this.n = 0; if (!burst) for (const x of [-1, 1]) { const gone = v.chains >= (x < 0 ? 3 : 5); if (gone) continue; A.set(c.x + x * 2.2, c.y - 0.8, c.z); B.set(x * 5.2, 0.6, Math.min(e.z - 3, 12)); this.link(A, B, 1.2, 1.5); }
    let nt = 0; if (!over) for (const o of v.thieves) {
      const z = o.left * TIME.speed + 1.5; if (z < -7 || z > 44) continue; const cut = o.act === 'hit' || o.act === 'free', side = -o.side; Thieves.place(o, t, C);
      if (o.ask === 'up') { for (let i = 0; i < 9 && nt < 39; i++) { const x = (i - 4) * 0.72; this.teeth.setMatrixAt(nt++, M.compose(P.set(x, top(x) + 0.1, z), Q.identity(), S.set(1, 0.72 + 0.2 * Math.cos(i * Math.PI), 1))); } if (!cut) { A.set(side * 5, 0.8, z + 5); B.copy(C); B.y -= 1.15; this.link(B, A, 0.5, 0.9); A.set(side * -5, 0.8, z + 6); this.link(B, A, 0.7, 0.9); } }
      else { for (const x of [-3.5, 3.5]) if (nt < 38) this.teeth.setMatrixAt(nt++, M.compose(P.set(x, top(x), z), Q.identity(), S.set(1.7, 1.9, 1.7))); if (!cut) { for (const y of [1.5, 1.92]) { A.set(-3.5, y, z); B.set(3.5, y, z); this.link(A, B, 0.04, 1.15); } } else { const g = Math.min(1, o.since / 0.35); for (const x of [-3.5, 3.5]) { A.set(x, 1.7, z); B.set(x * (0.45 + 0.4 * g), 1.6 - 1.3 * g, z - 0.4 * g); this.link(A, B, 0.1, 1.15); } } } }
    if (v.scene === 'last') { const k = ease(v.sceneSince / 0.7), sh = 0.03 * Math.sin(t * 23); A.set(-5.2, 0.9, 5); B.set(-0.1, lerp(4, 2.05, k) + sh, 1.9); this.link(A, B, 0.25, 2.1); A.set(5.2, 0.9, 5); this.link(B, A, 0.25, 2.1); A.set(c.x, c.y - big, c.z); this.link(B, A, -0.4, 2.1); this.halos.add(B, 1.3 + 0.25 * Math.sin(t * 6), 0.7 * k, 0.9); }
    else if (burst && f < 1.4) for (const x of [-1, 1]) { A.set(x * 5.2, 0.9, 5); B.set(x * (0.6 + 3 * f), 2.05 + 3 * f - 6 * f * f, 1.9 + 2 * f); this.link(A, B, 0.6, 2.1); }
    this.teeth.count = nt; this.teeth.instanceMatrix.needsUpdate = true; this.links.count = this.n; this.links.instanceMatrix.needsUpdate = true; this.halos.end();
  }
  private shown = 30;
}

/** Before that: the cage hangs over him like a balloon on a chain, so that everybody sees from the first moment what this is about. */
export class Balloon {
  readonly root = new Group(); readonly at = new Vector3(0, 14, 40); private readonly v = new Vector3(); private readonly bars: InstancedMesh; private readonly links: InstancedMesh; private readonly core: Mesh; private readonly halos = new Halos(3); private first = true;
  constructor() {
    const hot = new MeshStandardMaterial({ color: '#FFC24A', metalness: 0.5, roughness: 0.28, emissive: new Color('#B06000'), emissiveIntensity: 0.7 }); this.bars = new InstancedMesh(new TorusGeometry(1.75, 0.13, 6, 26) as BufferGeometry, hot, 5); this.links = new InstancedMesh(new TorusGeometry(0.24, 0.09, 6, 12).scale(1, 1.45, 1) as BufferGeometry, hot, 40); this.core = new Mesh(new SphereGeometry(1.15, 24, 16), new MeshBasicMaterial({ color: new Color(1.6, 1.25, 0.62), toneMapped: false })); for (const o of [this.bars, this.links]) o.frustumCulled = false; this.root.add(this.bars, this.links, this.core, this.halos.mesh);
  }
  reset() { this.first = true; this.v.set(0, 0, 0); }
  /** hook: where the chain is fixed on him; away: +1 he flies towards +z. */
  update(on: boolean, hook: Vector3, t: number, dt: number) {
    this.root.visible = on; if (!on) return; A.set(hook.x, hook.y + 6.5, hook.z + 3.5); if (this.first || this.at.distanceTo(A) > 40) { this.at.copy(A); this.first = false; } const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; for (let i = 0; i < n; i++) { this.v.addScaledVector(D.subVectors(A, this.at), 26 * h).multiplyScalar(Math.exp(-5.5 * h)); this.at.addScaledVector(this.v, h); } D.subVectors(this.at, hook); if (D.length() > 11) this.at.copy(hook).addScaledVector(D.normalize(), 11);
    D.subVectors(this.at, hook).normalize(); Q2.setFromUnitVectors(Y, D); for (let i = 0; i < 5; i++) { if (i < 4) Q.copy(Q2).multiply(QA.setFromAxisAngle(Y, i * Math.PI / 4 + t * 0.4)); else Q.copy(Q2).multiply(QA.setFromAxisAngle(X, Math.PI / 2)); this.bars.setMatrixAt(i, M.compose(this.at, Q, S.setScalar(1))); } this.bars.instanceMatrix.needsUpdate = true; this.core.position.copy(this.at);
    B.copy(this.at).addScaledVector(D, -1.8); const len = B.distanceTo(hook), k = Math.min(40, Math.ceil(len / 0.55)); for (let i = 0; i < k; i++) { P.lerpVectors(hook, B, (i + 0.5) / k); this.links.setMatrixAt(i, M.compose(P, Q.copy(Q2).multiply(QA.setFromAxisAngle(Y, i % 2 ? Math.PI / 2 : 0)), S.setScalar(1))); } this.links.count = k; this.links.instanceMatrix.needsUpdate = true; this.halos.begin(); this.halos.add(this.at, 5.5, 0.8, 0.8); this.halos.end();
  }
}
const QA = new Quaternion();
