/**
 * The sun tower. It grows with him: what one sees is always the same grand top (ledge, drum, sky above it) and below it the storey that carries it. When the picture climbs (`height`), the next storey slides out of the ledge like a telescope and lifts the top;
 * so the sky and the black sun stay free behind his head in every act, and yet it is one tower with storeys whose ledges lie at PLACE.h - 3.2.
 * All in tower coordinates; the group turns by -orbit. Four or five draw calls: foot, storeys (up to three), top, crown (last act), roof (when he has left it).
 */
import { Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, type BufferGeometry } from 'three';
import { clamp, ease } from '../../comun/fx/glsl.ts';
import { PLACE } from '../tuning.ts';
import { u, type Lights } from './light.ts';
import { thick } from './plate.ts';
import type { Staging } from './staging.ts';
import { INK, K, solid } from './tower-paint.ts';
import { Round } from './tower-kit.ts';

/** How far under his middle he stands on the ledge. */ export const LEDGE = 3.2;
const BAYS = 10, WALL = thick(6.65), DRUM = thick(5.8), LONG = 8.3, TOPS = PLACE.h.map((h) => h - LEDGE);
/** Bays with the great sun; the others have windows above and two deep arches below. */ const SUNS = [0, 3, 5, 8];
/** Every storey has its suns elsewhere. */ const TURN = [0, 1, -1, 2].map((n) => n * 2 * Math.PI / BAYS);
const chance = (i: number) => (i * 0.61803) % 1;

/** The wall of one storey; its upper edge, the ledge on which he holds, is at 0. */
function storey(long: number, lean?: (h: number) => number): BufferGeometry {
  const w = new Round(WALL, 0.9, lean), B = w.around / BAYS; w.wall(-long, 0, 0.42, 0.42, INK.stone); let n = 0;
  // the ledge: a broad golden cornice on small stone teeth
  w.ring([[0, -1.12], [0.16, -1.06], [0.16, -0.92], [0.3, -0.84]], INK.pale, K.SLAB); w.ring([[0.3, -0.84], [0.3, -0.62], [0.52, -0.52]], INK.rich, K.GOLD, { shade: 0 }); w.ring([[0.52, -0.52], [0.52, -0.40], [0.86, -0.32], [0.86, -0.06], [0.78, 0], [-1.0, 0]], INK.gold, K.GOLD, { low: INK.bronze });
  const teeth = 70; for (let i = 0; i < teeth; i++) { const a = (i + 0.5) / teeth * w.around; w.box(a - 0.17, a + 0.17, -0.64, -0.42, 0.3, 0.66, INK.gold, K.GOLD, { shade: 0, top: false }); }
  w.ring([[0, -3.42], [0.16, -3.36], [0.24, -3.26], [0.24, -3.1], [0.1, -3.02], [0, -3.0]], INK.gold, K.GOLD, { low: INK.bronze }); w.ring([[0, -6.98], [0.2, -6.9], [0.3, -6.8], [0.3, -6.58], [0.12, -6.5], [0, -6.48]], INK.gold, K.GOLD, { low: INK.bronze });
  for (let b = 0; b < BAYS; b++) {
    const m = b * B, l = m - B / 2;
    // a buttress on the edge of each bay: two steps, golden caps, a spire before the ledge
    w.chance = 0; w.box(l - 0.66, l + 0.66, -long, -3.3, 0, 0.82, INK.stone, K.STONE); w.box(l - 0.78, l + 0.78, -3.42, -3.08, 0, 0.98, INK.gold, K.GOLD); w.box(l - 0.5, l + 0.5, -3.08, -1.34, 0, 0.74, INK.stone, K.STONE); w.box(l - 0.62, l + 0.62, -1.46, -1.14, 0, 1.02, INK.gold, K.GOLD);
    w.box(l - 0.36, l + 0.36, -1.14, -0.36, 0.3, 1.16, INK.pale, K.SLAB, { shade: 0 }); w.box(l - 0.46, l + 0.46, -0.44, -0.24, 0.3, 1.28, INK.gold, K.GOLD, { shade: 0 }); w.cone(l, 0.86, -0.24, 1.15, 0.31, 0, 6, INK.gold, K.GOLD, 0.083);
    if (SUNS.includes(b)) { w.sun(m, -3.02, 0.62, 2.02); w.chance = chance(n++); w.arch(m, -8.2, 1.5, 1.42, K.ARCH, { frame: 0.2 }); for (const s of [-1, 1]) { w.chance = chance(n++); w.arch(m + s * 1.55, -6.36, 0.5, 1.15, K.PANE, { frame: 0.1, c: INK.rich, k: K.GOLD }); } continue; }
    for (const s of [-1, 0, 1]) { w.chance = chance(n++); w.arch(m + s * 1.12, -2.72, 0.52, 1.28, K.PANE, { frame: 0.13, spill: 0.9 }); }
    for (const s of [-1, 1]) { w.chance = chance(n++); w.arch(m + s * 0.93, -6.3, 1.36, 2.62, K.ARCH, { n: 8, frame: 0.2, deep: 0.24, spill: 0.55 }); }
  }
  return w.done();
}
/** Drawn back above the ledge: his body lies round it. 0 = the ledge. */
function top(): BufferGeometry {
  const w = new Round(DRUM, 0.9), T = 5.5, N = 20, B = w.around / N; w.wall(-0.2, T, 0.45, 0.45, INK.stone); w.shade(-1e4, 1e4, -0.4, 1.5, 0.8); let n = 50;
  w.ring([[0, 0], [0.34, 0], [0.34, 0.26], [0.16, 0.4], [0, 0.42]], INK.dark, K.SLAB); w.ring([[0, 2.72], [0.12, 2.76], [0.2, 2.86], [0.2, 3.0], [0, 3.06]], INK.gold, K.GOLD, { low: INK.bronze });
  w.ring([[0, T - 0.95], [0.14, T - 0.9], [0.14, T - 0.74], [0.36, T - 0.62]], INK.pale, K.SLAB); w.ring([[0.36, T - 0.62], [0.36, T - 0.46], [0.6, T - 0.36], [0.6, T - 0.06], [0.52, T], [-0.5, T]], INK.gold, K.GOLD, { low: INK.bronze });
  for (let b = 0; b < N; b++) { const a = b * B, l = a - B / 2; w.chance = chance(n++); w.arch(a, 3.22, 0.6, 1.12, K.PANE, { frame: 0.13 }); w.arch(a, 0.5, 1.02, 1.9, K.ARCH, { frame: 0.13, sill: null, spill: 0.2 }); w.chance = 0; w.box(l - 0.2, l + 0.2, 0.3, T - 0.95, 0, 0.2, INK.stone, K.SLAB);
    // a low wreath of golden points
    if (b % 2) w.cone(a, 0.2, T, T + 0.62, 0.2, 0, 4, INK.gold, K.GOLD, 0.125); else { w.box(a - 0.62, a + 0.62, T, T + 0.32, -0.25, 0.32, INK.stone, K.SLAB, { shade: 0 }); } }
  return w.done();
}
/** Only for the last act: great spires and small suns that rise from the rim. Foot at 0, over the drum. */
function crown(): BufferGeometry {
  const w = new Round(DRUM, 0.9), N = 10, B = w.around / N; for (let b = 0; b < N; b++) { const a = b * B; w.box(a - 0.3, a + 0.3, 0, 0.62, -0.2, 0.46, INK.pale, K.SLAB, { shade: 0 }); w.box(a - 0.4, a + 0.4, 0.62, 0.8, -0.3, 0.56, INK.gold, K.GOLD, { shade: 0 }); w.cone(a, 0.13, 0.8, 2.5, 0.34, 0, 6, INK.gold, K.GOLD, 0.083); w.cone(a, 0.13, 0.98, 1.1, 0.42, 0.3, 6, INK.rich, K.GOLD, 0.083); } return w.done();
}

/** The floor on which he rears: a broad golden rim, great spires at the sides and behind, a sun before the rim. It looks always the same way, so that nothing stands before him. Foot at 0, over the drum. */
function roof(): BufferGeometry {
  const w = new Round(DRUM, 0.8), D = w.around / 360; w.ring([[0.2, -0.5], [0.7, -0.36], [1.05, -0.24], [1.05, 0.1]], INK.rich, K.GOLD, { low: INK.bronze }); w.ring([[1.05, 0.1], [1.2, 0.16], [1.2, 0.36], [1.02, 0.42], [0.5, 0.42]], INK.gold, K.GOLD, { low: INK.bronze }); w.ring([[0.5, 0.42], [-6.9, 0.42]], INK.dark, K.SLAB, { shade: 0 });
  for (let i = 0; i < 72; i += 2) { const a = i * 5 * D; w.box(a - 0.2, a + 0.2, -0.24, 0.1, 1.0, 1.16, INK.gold, K.GOLD, { shade: 0, top: false }); }
  const spire = (deg: number, d: number, k: number, tall: number) => { const a = deg * D; w.box(a - 0.55 * k, a + 0.55 * k, 0.3, 1.3 * k, d - 0.55 * k, d + 0.55 * k, INK.pale, K.SLAB, { shade: 0 }); w.box(a - 0.7 * k, a + 0.7 * k, 1.3 * k, 1.56 * k, d - 0.7 * k, d + 0.7 * k, INK.gold, K.GOLD, { shade: 0 }); w.cone(a, d, 1.56 * k, tall * 0.5, 0.44 * k, 0.3 * k, 6, INK.stone, K.SLAB, 0.083); w.cone(a, d, tall * 0.5, tall * 0.5 + 0.22, 0.46 * k, 0.4 * k, 6, INK.rich, K.GOLD, 0.083); w.cone(a, d, tall * 0.5 + 0.22, tall, 0.38 * k, 0, 6, INK.gold, K.GOLD, 0.083); };
  for (const s of [-1, 1]) { spire(s * 52, 0.35, 0.72, 3.0); spire(s * 78, 0.2, 1, 5.2); spire(s * 112, 0, 0.8, 4.0); spire(s * 146, -0.2, 1.05, 6.0); } spire(180, -0.2, 0.8, 4.6);
  for (const s of [-1, 1]) for (const g of [14, 24, 34]) { const a = s * g * D; w.box(a - 0.3, a + 0.3, 0.36, 0.72, 0.55, 1.1, INK.pale, K.SLAB, { shade: 0 }); w.cone(a, 0.82, 0.72, 1.35, 0.2, 0, 4, INK.gold, K.GOLD, 0.125); }
  w.sun(0, -0.3, 1.22, 1.5, 24, 16); return w.done();
}

export class Tower {
  readonly root = new Group(); private readonly storeys: InstancedMesh; private readonly foot: InstancedBufferAttribute; private readonly topM: Mesh; private readonly crownM: Mesh; private readonly roofM: Mesh; private readonly grow = u(0); private readonly m = new Matrix4(); private was = NaN; private forced = false;
  constructor(l: Lights) {
    const plain = solid(l), base = new Mesh(storey(13, (h) => 0.055 * Math.max(0, -h - 3.4) ** 1.35), plain), g = storey(LONG); this.foot = new InstancedBufferAttribute(new Float32Array(3 * 4), 4); g.setAttribute('who', this.foot); base.position.y = TOPS[0];
    this.storeys = new InstancedMesh(g, solid(l, { foot: true, more: { uGrow: this.grow } }), 3); this.topM = new Mesh(top(), plain); this.crownM = new Mesh(crown(), plain); this.roofM = new Mesh(roof(), plain); for (const x of [this.topM, this.storeys, base, this.crownM, this.roofM]) { x.frustumCulled = false; x.castShadow = x.receiveShadow = false; this.root.add(x); }
  }
  update(orbit: number, height: number, dt: number, s: Staging) {
    const r = this.root; r.rotation.y = -orbit * Math.PI / 180; r.position.set(s.x, s.y - height, s.z); const at = height + PLACE.under - LEDGE, speed = dt > 0 && !Number.isNaN(this.was) ? Math.abs(height - this.was) / dt : 0; this.was = height; this.grow.value = clamp(speed / 5);
    this.topM.position.y = at; // the roof comes when he has left the tower: spires and sun grow out of the rim, the small ones of the last act make room
    const f = ease(s.free * 1.6 - 0.2), k = ease((height - 21) / 4.4) * (1 - f); this.roofM.visible = f > 0.01 || this.forced; this.roofM.position.y = at + 5.5; this.roofM.rotation.y = orbit * Math.PI / 180; this.roofM.scale.y = Math.max(0.01, f); this.crownM.visible = k > 0.01 || this.forced; this.crownM.position.y = at + 5.5; this.crownM.scale.set(1, Math.max(0.01, k), 1);
    let n = 0; for (let i = 1; i < 4; i++) { const from = TOPS[i - 1], to = Math.min(TOPS[i], at); if (to < from + 0.02 && !this.forced || TOPS[i] < height - 9.5 - LONG) continue; this.m.makeRotationY(TURN[i]).setPosition(0, to, 0); this.storeys.setMatrixAt(n, this.m); this.foot.setXYZW(n, from - height + s.y, i * 0.37, 0, 0); n++; }
    this.storeys.count = n; this.storeys.visible = n > 0; this.storeys.instanceMatrix.needsUpdate = this.foot.needsUpdate = true;
  }
  reset() { this.was = NaN; }
  warm(on: boolean) { this.forced = on; }
}
