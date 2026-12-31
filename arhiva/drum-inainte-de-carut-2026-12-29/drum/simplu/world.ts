/** The dark road and the sleeping town: a handful of instanced meshes. The light of a lamp runs on into the windows near it. */
import * as THREE from 'three';
import { clamp, LIGHT, mix, smooth } from '../../garzi/figures.ts';
import { ARENA, ROAD, type Lamp, type RoadView } from './types.ts';

/** Steady chance: the same place of the world always looks the same. */
export const dice = (n: number) => { const x = Math.sin(n * 91.345 + 47.853) * 47453.5453; return x - Math.floor(x); };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), D = new THREE.Color();
const DARKW = new THREE.Color('#1D2349'), LIT = [new THREE.Color('#FFF4E4'), new THREE.Color('#C6F8FF'), new THREE.Color('#FFE9DF')], BULB = new THREE.Color('#5A6096'), BLUE = new THREE.Color(LIGHT);
/** Night -> freed: top of the sky, horizon, light from above, light from below. */
const SKY = [['#1A2050', '#343B7C'], ['#464E98', '#B98BB4'], ['#8E9BE0', '#E2D6EE'], ['#3E4684', '#7C6E9E']].map((p) => p.map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color]);
const ROWS = 64, STEP = 1.3, /** a house every so many metres; as many at once; most lamps */ CELL = 6.6, HOUSES = 36, LAMPS = 200;
const TORCH = [-2.35, -1.7, -1.1, -0.68, 0.68, 1.1, 1.7, 2.35], FANS = [{ a: -0.86, color: '#F2F4FF', size: 1.1 }, { a: 0.62, color: '#BFE9D8', size: 0.95 }, { a: 0.8, color: '#E4CDF7', size: 1.2 }], TURN = new THREE.Quaternion(), ROLL = new THREE.Quaternion(), FRONT = new THREE.Vector3(0, 0, 1);
interface Win { z: number; side: number; k: number; late: number; tint: number }

export class World {
  readonly root = new THREE.Group(); private readonly arena = new THREE.Group(); private readonly door = new THREE.Group();
  private readonly hemi = new THREE.HemisphereLight('#8E9BE0', '#3E4684', 2.3); private readonly moon = new THREE.DirectionalLight('#CFDCFF', 1.7); private readonly sky: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly fog = new THREE.Fog('#464E98', 26, 88);
  private readonly slabs: THREE.InstancedMesh; private readonly ground: THREE.Mesh; private readonly road: THREE.Mesh; private readonly kerbs: THREE.InstancedMesh; private readonly rush: THREE.InstancedMesh; private row = NaN;
  private walls!: THREE.InstancedMesh; private roofs!: THREE.InstancedMesh; private posts!: THREE.InstancedMesh; private hats!: THREE.InstancedMesh; private bulbs!: THREE.InstancedMesh; private halos!: THREE.InstancedMesh; private pools!: THREE.InstancedMesh; private windows!: THREE.InstancedMesh; private wins: Win[] = []; private readonly memory = new Map<number, Win>(); private pop: number[] = []; private lamps: readonly Lamp[] = [];
  private arenas: number[] = [NaN, NaN, NaN]; private grown = [0, 0, 0]; private rest = [0, 0, 0]; private endAt = NaN; private endRest = 0; private laid = NaN; private fresh = true;
  private doors: THREE.Group[] = []; private beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null; private glow = 0; private fast = 0;
  private readonly edge = new THREE.MeshBasicMaterial({ color: '#B9A8F0' }); private readonly halo = new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }); private torches!: THREE.InstancedMesh; private fans: THREE.InstancedMesh[] = []; private won = 0; private hop = 0; private night = 9; private now: number[] = []; private gone = new Set<number>(); private inside: THREE.Group[] = [];
  /** The menu: every light is on. */ bright = false; /** Places from which the light has just been taken. */ taken: THREE.Vector3[] = [];
  /** Doors of the last gate, 0 shut .. 1 open. */ open = 0;

  constructor(scene: THREE.Scene) {
    scene.fog = this.fog; scene.add(this.root, this.hemi, this.moon, this.moon.target); this.build();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(190, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 top, low; varying vec3 p; float h(vec2 v) { return fract(sin(dot(v, vec2(12.98, 78.23))) * 43758.5); }
        void main() { vec3 d = normalize(p); float y = max(0., d.y); vec3 c = mix(low, top, smoothstep(0., .42, y)); vec2 g = vec2(atan(d.x, d.z) * 40., d.y * 60.), i = floor(g); float s = step(.965, h(i)) * smoothstep(.34, .06, length(fract(g) - .5)); c += s * smoothstep(.1, .3, y) * .75;
          float m = distance(d, normalize(vec3(.34, .3, 1.))); c = mix(c, vec3(.93, .94, 1.), smoothstep(.052, .048, m)); c += vec3(.3, .33, .5) * exp(-m * 9.) * .6; gl_FragColor = vec4(c, 1.);
 #include <colorspace_fragment>
 }` })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.root.add(this.sky);
    const std = (color: string, rough = 0.95) => new THREE.MeshStandardMaterial({ color, roughness: rough });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 260).rotateX(-Math.PI / 2), std('#2E3568')); this.road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD, 260).rotateX(-Math.PI / 2).translate(0, 0.012, 0), std('#3F4880'));
    // stones of the road, running past: a band of rows that goes with the hero
    this.slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 1), std('#FFFFFF'), ROWS * 4); this.kerbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.2, STEP * 1.86), std('#FFFFFF'), ROWS); this.rush = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 1), new THREE.MeshBasicMaterial({ color: '#DCE6FF', transparent: true, opacity: 0, depthWrite: false, fog: false }), 46);
    for (const m of [this.slabs, this.kerbs, this.rush]) { m.frustumCulled = false; this.root.add(m); } this.root.add(this.ground, this.road);
  }

  /** Half the free width at a place: the road, or the round of a mini-arena (`grown` 0..1: the town steps aside for one that has just got its place). */
  private wide(z: number, road: number, more: number) { let x = road; this.arenas.forEach((a, i) => { const d = Math.abs(z - a), r = ARENA + more, k = this.grown[i]; if (k > 0 && d < r) x = Math.max(x, mix(road, Math.sqrt(r * r - d * d), smooth(k))); }); return x; }
  /** Meshes with room for all that can be seen at once; layout() puts the town into them. */
  private build() {
    const b = this.root, std = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; b.add(o); return o; };
    this.walls = inst(new THREE.BoxGeometry(1, 1, 1), std('#FFFFFF'), HOUSES * 2); this.roofs = inst(new THREE.ConeGeometry(0.76, 1, 4).rotateY(Math.PI / 4), std('#4A3F7E'), HOUSES * 2); this.windows = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), HOUSES * 25); for (let i = 0; i < HOUSES * 25; i++) this.windows.setColorAt(i, DARKW);
    const soft = (fade: string, o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: BLUE } }, vertexShader: 'varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `uniform vec3 c; varying vec2 q; void main() { float d = length(q); gl_FragColor = vec4(c, ${fade});\n#include <colorspace_fragment>\n }`, ...o });
    this.posts = inst(new THREE.CylinderGeometry(0.05, 0.09, 3.3, 7).translate(0, 1.65, 0), std('#7D88C8'), LAMPS); this.hats = inst(new THREE.ConeGeometry(0.34, 0.26, 8).translate(0, 3.72, 0), std('#7D88C8'), LAMPS); this.bulbs = inst(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), LAMPS);
    this.halos = inst(new THREE.PlaneGeometry(1, 1), soft('pow(max(0., 1. - d), 2.4) * .8', { side: THREE.DoubleSide }), LAMPS); this.pools = inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), soft('smoothstep(1., 0., d) * .34', { polygonOffset: true, polygonOffsetFactor: -1 }), LAMPS);
    // one mini-arena (never two in sight): a round place with rings and a wall to jump from
    const g = this.arena; b.add(g); const disc = new THREE.Mesh(new THREE.CircleGeometry(ARENA, 56).rotateX(-Math.PI / 2), std('#5E69AA')); disc.position.y = 0.06; g.add(disc);
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.965, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#98A4E4' }), 2); [2.4, 4.7].forEach((r, j) => rings.setMatrixAt(j, M.compose(P.set(0, 0.075, 0), Q.identity(), S.set(r, 1, r))));
    const blocks: THREE.Matrix4[] = []; for (let j = 0; j < 40; j++) { const a = (j + 0.5) / 40 * Math.PI * 2, x = Math.sin(a) * (ARENA + 0.45); if (Math.abs(x) < ROAD / 2 + 0.2) continue; const hi = 1.25 + 0.35 * dice(j); blocks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, hi / 2, Math.cos(a) * (ARENA + 0.45)), new THREE.Quaternion().setFromAxisAngle(UP, a), new THREE.Vector3(1.12, hi, 0.7))); }
    const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#8C97D6'), blocks.length); blocks.forEach((m, i) => wall.setMatrixAt(i, m)); wall.frustumCulled = rings.frustumCulled = false; g.add(rings, wall);
    // the edge shines, torches on the wall wait for the light, three small ones came to watch
    const rim = new THREE.Mesh(new THREE.RingGeometry(ARENA - 0.42, ARENA - 0.2, 72).rotateX(-Math.PI / 2), this.edge), glow = new THREE.Mesh(new THREE.RingGeometry(ARENA - 1.5, ARENA, 72).rotateX(-Math.PI / 2), this.halo); rim.position.y = 0.09; glow.position.y = 0.085; g.add(rim, glow);
    const many = (geo: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; g.add(o); return o; }, poles = many(new THREE.CylinderGeometry(0.06, 0.09, 1.5, 6), std('#A3ADE6'), TORCH.length); this.torches = many(new THREE.SphereGeometry(0.24, 12, 9), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), TORCH.length); TORCH.forEach((a, i) => { poles.setMatrixAt(i, M.makeTranslation(Math.sin(a) * (ARENA + 0.95), 1.9, Math.cos(a) * (ARENA + 0.95))); this.torches.setColorAt(i, BULB); });
    this.fans = [many(new THREE.SphereGeometry(0.4, 14, 11), std('#FFFFFF'), FANS.length), many(new THREE.SphereGeometry(0.34, 12, 9).scale(1, 0.72, 0.5).translate(0, 0.05, -0.24), new THREE.MeshBasicMaterial({ color: '#1B2145' }), FANS.length), many(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: '#DFFBFF' }), FANS.length * 2), many(new THREE.CapsuleGeometry(0.06, 0.24, 3, 6), std('#C9D3EA'), FANS.length * 2)]; FANS.forEach((f, i) => this.fans[0].setColorAt(i, C.set(f.color)));
    this.gate(b, std);
  }
  /** A house is a number: the same one always looks the same, so the town needs no memory but its light. */
  private layout(first: number, end: number) {
    let n = 0, w = 0; this.wins.length = 0; const window = (px: number, py: number, pz: number, turn: number, id: number, side: number) => { const key = id * 32 + (this.wins.length - w); this.windows.setMatrixAt(this.wins.length, M.compose(P.set(px, py, pz), Q.setFromAxisAngle(UP, turn), S.set(0.72, 0.95, 1))); let one = this.memory.get(key); if (!one) this.memory.set(key, one = { z: 0, side: -side, k: 0, late: dice(key + 3), tint: Math.floor(dice(key + 9) * 3) }); one.z = pz; this.paint(this.wins.length, one); this.wins.push(one); };
    const house = (x: number, z: number, deep: number, hi: number, long: number, c: number, roof: number, seed: number) => { this.walls.setMatrixAt(n, M.compose(P.set(x, hi / 2, z), Q.identity(), S.set(deep, hi, long))); this.walls.setColorAt(n, C.set('#4B5597').lerp(D.set('#6A5C9E'), clamp(c)).multiplyScalar(c < 0 ? 0.62 : 0.85 + 0.3 * dice(seed))); this.roofs.setMatrixAt(n++, M.compose(P.set(x, hi + roof / 2, z), Q.identity(), S.set(roof ? deep * 1.02 : 0, roof, roof ? long * 1.02 : 0))); };
    for (let h = 0; h < HOUSES / 2; h++) for (const side of [-1, 1]) {
      const cell = first + h, i = cell * 2 + (side > 0 ? 1 : 0) + 700, long = mix(4.2, 5.9, dice(i)), z = cell * CELL + long / 2, hi = mix(3.6, 8.8, dice(i + 0.3) ** 1.3), deep = mix(4, 6, dice(i + 0.6)); if (z + long / 2 > end - 2) continue;
      const free = (q: number) => this.wide(q, ROAD / 2 + 1.5, 1.9), x = side * (Math.max(free(z - long / 2), free(z), free(z + long / 2)) + deep / 2 + dice(i + 0.8) * 0.5), floors = Math.floor((hi - 0.9) / 1.5), across = Math.floor(long / 1.6); w = this.wins.length;
      house(x, z, deep, hi, long, dice(i + 0.4), dice(i + 0.5) > 0.35 ? 1.3 + dice(i) * 1.1 : 0, i);
      for (let f = 0; f < floors; f++) { for (let q = 0; q < across; q++) window(x - side * (deep / 2 + 0.03), 1.55 + f * 1.5, z + long * ((q + 0.5) / across - 0.5), -side * Math.PI / 2, i, side); for (let q = 0; q < 2; q++) window(x + (q - 0.5) * deep * 0.46, 1.55 + f * 1.5, z - long / 2 - 0.03, Math.PI, i, side); }
      // a taller row behind, only an outline
      house(side * (18 + 8 * dice(i + 0.2)), z, 6, 6 + 9 * dice(i + 0.7), 7, -0.4, dice(i + 0.1) > 0.6 ? 2 : 0, i);
    }
    this.walls.count = this.roofs.count = n; this.windows.count = this.wins.length; for (const m of [this.walls, this.roofs, this.windows]) m.instanceMatrix.needsUpdate = true; this.walls.instanceColor!.needsUpdate = this.windows.instanceColor!.needsUpdate = true;
  }
  private paint(i: number, w: Win) { this.windows.setColorAt(i, C.copy(DARKW).lerp(LIT[w.tint], smooth(w.k) * (0.72 + 0.28 * w.late)).addScalar(0.25 * Math.sin(w.k * Math.PI))); }
  /** The small ones on the wall: they sway, jump at every blow, and cannot stop jumping when it is won. */
  private watch(v: RoadView, dt: number) {
    const win = v.at === 'cheer' || v.at === 'gate' || v.state === 'won' ? 1 : 0; this.won = win ? Math.min(1.6, this.won + dt) : 0; this.hop = Math.max(0, this.hop - dt * 1.7);
    TORCH.forEach((a, i) => { const k = clamp((this.won - i * 0.09) * 4); this.torches.setMatrixAt(i, M.compose(P.set(Math.sin(a) * (ARENA + 0.95), 2.75, Math.cos(a) * (ARENA + 0.95)), Q.identity(), S.setScalar(1 + 0.6 * Math.sin(k * Math.PI) + 0.25 * k))); this.torches.setColorAt(i, C.copy(BULB).lerp(D.set('#D6FBFF'), k)); }); this.torches.instanceMatrix.needsUpdate = this.torches.instanceColor!.needsUpdate = true;
    this.edge.color.set('#B9A8F0').lerp(BLUE, clamp(this.won * 2)); this.halo.opacity = 0.1 + 0.05 * Math.sin(v.time * 3) + 0.3 * clamp(this.won * 2);
    FANS.forEach((f, i) => { const jump = Math.abs(Math.sin(v.time * (win ? 7 : 9) + i * 1.3)) * (win ? 0.55 : 0.4 * this.hop), y = 1.86 + jump + 0.03 * Math.sin(v.time * 3 + i * 2), x = Math.sin(f.a) * (ARENA + 0.4), z = Math.cos(f.a) * (ARENA + 0.4), up = win || this.hop > 0.2 ? 1 : 0; TURN.setFromAxisAngle(UP, f.a + 0.12 * Math.sin(v.time * 1.7 + i)); const one = (m: THREE.InstancedMesh, n: number, ox: number, oy: number, oz: number, roll = 0) => { P.set(ox, oy, oz).applyQuaternion(TURN); P.x += x; P.y += y; P.z += z; Q.copy(TURN); if (roll) Q.multiply(ROLL.setFromAxisAngle(FRONT, roll)); m.setMatrixAt(n, M.compose(P, Q, S.setScalar(f.size))); }; one(this.fans[0], i, 0, 0, 0); one(this.fans[1], i, 0, 0, 0); for (const s of [0, 1]) { const e = s ? 1 : -1; one(this.fans[2], i * 2 + s, e * 0.13, 0.06, -0.4); one(this.fans[3], i * 2 + s, e * 0.44, up ? 0.3 : -0.1, -0.05, e * (up ? -0.5 : 0.6)); } }); for (const m of this.fans) m.instanceMatrix.needsUpdate = true;
  }
  /** A blow was struck: the small ones jump. */ cheer() { this.hop = 1; }
  /** The story without a word: the light goes out from here to the end of the road. */
  dusk() { this.night = 0; this.gone.clear(); }
  /** What a lamp shows: its light, or before the theft all of it. */
  private shows(l: Lamp, z: number) { return this.bright ? 1 : this.night > 3 ? l.lit : Math.max(l.lit, 1 - smooth((this.night - 0.25 - (l.z - z + 12) / 52) / 0.22)); }
  private gate(b: THREE.Group, std: (c: string) => THREE.MeshStandardMaterial) {
    const g = this.door; b.add(g); const stone = std('#5C5599'), dark = std('#2C2B5E'), iron = std('#8E97D2'); this.doors = [];
    const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, zz: number, to: THREE.Object3D = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, zz); to.add(o); return o; };
    for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(1.75, 2, 10, 10), stone, s * 5.1, 5, 0.6); put(new THREE.ConeGeometry(2.3, 3, 10), dark, s * 5.1, 11.5, 0.6); put(new THREE.BoxGeometry(16, 7, 1.6), stone, s * 14.5, 3.5, 0.8);
      const d = new THREE.Group(); d.position.set(s * 3.3, 0, 0); g.add(d); this.doors.push(d); put(new THREE.BoxGeometry(3.28, 6.2, 0.3), dark, -s * 1.64, 3.1, 0, d); for (const y of [1.1, 3.1, 5.1]) put(new THREE.BoxGeometry(3.1, 0.22, 0.36), iron, -s * 1.64, y, 0, d); put(new THREE.TorusGeometry(0.34, 0.07, 6, 18), iron, -s * 0.55, 2.7, -0.25, d); }
    put(new THREE.BoxGeometry(8.6, 1.9, 1.7), stone, 0, 7.1, 0.6);
    // what waits behind it: only light
    const light = new THREE.PlaneGeometry(6.6, 6.2, 1, 6).rotateY(Math.PI), at = light.attributes.position, tint: number[] = []; for (let i = 0; i < at.count; i++) { C.set('#F4FEFF').lerp(D.set('#7FD3F2'), clamp((at.getY(i) + 1.6) / 4.7)); tint.push(C.r, C.g, C.b); } light.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); put(light, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), 0, 3.1, 3.4);
    // ... and three shapes in it: lance, hammer, bow (not there while the doors are shut)
    const yard = new THREE.Group(); g.add(yard); this.inside = [yard]; yard.add(g.children[g.children.length - 2]);
    const black = new THREE.MeshBasicMaterial({ color: '#2A3A7C', fog: false }), who = (x: number, tall: number, wide: number) => { put(new THREE.CapsuleGeometry(wide, tall * 0.42, 4, 10), black, x, tall * 0.62, 3, yard); put(new THREE.SphereGeometry(wide * 0.62, 10, 8), black, x, tall * 0.98, 3, yard); for (const s of [-1, 1]) put(new THREE.BoxGeometry(wide * 0.6, tall * 0.5, 0.2), black, x + s * wide * 0.55, tall * 0.22, 3, yard); };
    who(1.75, 1.9, 0.27); put(new THREE.BoxGeometry(0.08, 3, 0.08), black, 2.35, 1.6, 3, yard); put(new THREE.ConeGeometry(0.16, 0.55, 4), black, 2.35, 3.3, 3, yard); who(0, 2.35, 0.55); put(new THREE.BoxGeometry(0.12, 1.9, 0.1), black, 0.85, 2.2, 3, yard); put(new THREE.BoxGeometry(1, 0.62, 0.2), black, 0.85, 3.2, 3, yard); who(-1.75, 1.85, 0.24); put(new THREE.TorusGeometry(0.95, 0.06, 6, 20, Math.PI).rotateZ(Math.PI / 2), black, -2.15, 1.4, 3, yard);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LIGHT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.set(0, 0.1, -4.5); g.add(beam); this.beam = beam;
  }
  /** Where the bulb of a lamp is. */
  private place(l: Lamp, to: THREE.Vector3) { return to.set(-l.side * this.wide(l.z, ROAD / 2 + 0.55, 1.1), 3.45, l.z); }
  bulb(index: number) { const l = this.lamps[index]; return l ? this.place(l, new THREE.Vector3()) : null; }
  flare(index: number) { this.pop[index] = 1; }

  update(v: RoadView, dt: number, cam: THREE.Camera) {
    this.lamps = v.lamps;
    const z = v.hero.z, base = Math.floor(z / (STEP * 2)) * 2;
    this.sky.position.set(cam.position.x, 0, cam.position.z); this.ground.position.z = this.road.position.z = z + 60; this.moon.target.position.set(0, 0, z); this.moon.position.set(-7, 12, z - 8);
    if (base !== this.row) { this.row = base; let n = 0; for (let r = 0; r < ROWS; r++) { const row = base + r - 8, zz = row * STEP; let x = -ROAD / 2 + 0.24; for (let j = 0; j < 4; j++) { const w = (ROAD - 0.48) / 4 * (0.86 + 0.28 * dice(row * 4 + j)), to = j === 3 ? ROAD / 2 - 0.24 : Math.min(ROAD / 2 - 0.24, x + w); this.slabs.setMatrixAt(n, M.compose(P.set((x + to) / 2, 0.02, zz + (j % 2) * 0.12), Q.identity(), S.set(Math.max(0.05, to - x - 0.09), 1, STEP - 0.12))); this.slabs.setColorAt(n++, C.set(row % 2 ? '#5A659F' : '#4E588F').multiplyScalar(0.92 + 0.16 * dice(row * 7 + j))); x = to; }
        if (r % 2 === 0) for (const s of [0, 1]) { const inside = this.arenas.some((a) => Math.abs(zz + STEP / 2 - a) < ARENA - 0.6); this.kerbs.setMatrixAt(r + s, M.compose(P.set((s ? 1 : -1) * (ROAD / 2 + 0.12), 0.08, zz + STEP / 2), Q.identity(), S.setScalar(inside ? 0 : 1))); this.kerbs.setColorAt(r + s, C.set((row / 2) % 2 ? '#C3CCF4' : '#98A3DC')); } }
      for (const m of [this.slabs, this.kerbs]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; } }
    // a mini-arena or a gate that still moves has no place yet: it is not shown
    let grow = false; v.arenas.forEach((a, i) => { this.rest[i] = Math.abs(a - this.arenas[i]) < 0.001 ? this.rest[i] + 1 : 0; this.arenas[i] = a; const was = this.grown[i], to = this.rest[i] > 1 ? 1 : 0; this.grown[i] = !to ? 0 : this.fresh ? 1 : Math.min(1, was + dt * 1.6); grow ||= was !== this.grown[i]; }); this.endRest = v.end === this.endAt ? this.endRest + 1 : 0; this.endAt = v.end; if (this.rest[0] > 2) this.fresh = false;
    const back = v.state === 'won' ? 96 : 24, first = Math.floor((z - back) / CELL); if (first !== this.laid || grow) { this.laid = first; this.layout(first, this.endRest > 1 ? v.end : 1e9); }
    const next = this.arenas.findIndex((a, i) => this.grown[i] > 0 && a > z - 30); this.arena.visible = next >= 0 && this.arenas[next] < z + 100; if (next >= 0) { this.arena.position.z = this.arenas[next]; this.arena.scale.setScalar(Math.max(0.01, smooth(this.grown[next]))); }
    this.door.visible = this.endRest > 1 && v.end < z + 100; this.door.position.z = v.end;
    // lamps, and how light it is round here
    this.taken = []; this.night += dt; if (this.arena.visible) this.watch(v, dt); let sum = 0, all = 0; const L = this.lamps, many = Math.min(LAMPS, L.length); for (let i = 0; i < many; i++) { const l = L[i], near = Math.exp(-(((l.z - z - 8) / 20) ** 2)); const now = this.shows(l, z); this.now[i] = now; if (this.night <= 3 && now < 0.5 && l.lit < 0.5 && !this.gone.has(i) && l.z > z - 6) { this.gone.add(i); if (this.taken.length < 14) this.taken.push(this.place(l, new THREE.Vector3())); } sum += now * near; all += near; const pop = this.pop[i] = Math.max(0, (this.pop[i] ?? 0) - dt * 2.6), k = now + pop * 0.8; this.place(l, P);
      this.posts.setMatrixAt(i, M.makeTranslation(P.x, 0, P.z)); this.hats.setMatrixAt(i, M); this.bulbs.setMatrixAt(i, M.compose(P, Q.identity(), S.setScalar(1 + pop * 1.2))); this.bulbs.setColorAt(i, C.copy(BULB).lerp(BLUE, clamp(now * 1.4)).lerp(D.set('#FFFFFF'), clamp(now) * 0.55)); this.halos.setMatrixAt(i, M.compose(P, Q.identity(), S.setScalar(Math.max(0.001, k * 3.4)))); this.pools.setMatrixAt(i, M.compose(P.set(P.x * 0.72, 0.09, P.z), Q.identity(), S.set(Math.max(0.001, k * 7.5), 1, Math.max(0.001, k * 7.5)))); }
    for (const m of [this.posts, this.hats, this.bulbs, this.halos, this.pools]) { m.count = many; m.instanceMatrix.needsUpdate = true; } if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
    // windows wake up one after another behind the lamp of their side
    const wholeTown = v.part === 2 && (v.at === 'gate' || v.state === 'won'); let woke = false; for (let i = 0; i < this.wins.length; i++) { const w = this.wins[i], to = wholeTown || this.lit(w.z, w.side) > 0.15 + w.late * 0.7 ? 1 : 0; if (w.k === to) continue; w.k = to > w.k ? Math.min(1, w.k + dt * 3.4) : Math.max(0, w.k - dt * 2); woke = true; this.paint(i, w); } if (woke) this.windows.instanceColor!.needsUpdate = true;
    const s = v.stats, whole = s.lightOf ? s.light / s.lightOf : 0; this.glow += (clamp((all ? sum / all : 0) * 0.62 + whole * 0.5) - this.glow) * (1 - Math.exp(-dt * 1.6)); const k = smooth(this.glow), u = this.sky.material.uniforms;
    (u.top.value as THREE.Color).lerpColors(SKY[0][0], SKY[0][1], k); (u.low.value as THREE.Color).lerpColors(SKY[1][0], SKY[1][1], k * 0.85); this.fog.color.copy(u.low.value); this.hemi.color.lerpColors(SKY[2][0], SKY[2][1], k); this.hemi.groundColor.lerpColors(SKY[3][0], SKY[3][1], k); this.hemi.intensity = 2.3 + 0.7 * k;
    // air that rushes past
    this.fast += (clamp((v.hero.speed - 4) / 5) * (v.at === 'run' ? 1 : 0) * (1 - v.hero.stumble) - this.fast) * (1 - Math.exp(-dt * 5)); (this.rush.material as THREE.MeshBasicMaterial).opacity = 0.42 * this.fast; this.rush.visible = this.fast > 0.03;
    if (this.rush.visible) { for (let i = 0; i < 46; i++) { const a = dice(i) * Math.PI * 1.15 - 0.24, r = 3.4 + 3 * dice(i + 0.5), run = 34, zz = z - 4 + ((dice(i + 0.2) * run - z * (1.25 + 0.4 * dice(i + 0.7))) % run + run) % run; this.rush.setMatrixAt(i, M.compose(P.set(Math.cos(a) * r, 0.6 + Math.sin(a) * r * 0.8, zz), Q.identity(), S.set(1, 1, 1.4 + 1.8 * this.fast))); } this.rush.instanceMatrix.needsUpdate = true; }
    for (const g of this.inside) g.visible = this.open > 0; this.doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * smooth(this.open) * 1.75; }); if (this.beam) { this.beam.scale.set(mix(0.5, 6.4, smooth(this.open)), 1, 9); this.beam.material.opacity = 0.5 * smooth(this.open); }
  }
  /** Light of the lamps of one side at a place, 0..1. */
  private lit(z: number, side: number) { let best = 0; for (let i = 0; i < this.lamps.length; i++) { const l = this.lamps[i], d = Math.abs(l.z - z); if (d < 11) best = Math.max(best, (this.now[i] ?? 0) * (l.side === side ? 1 : 0.75) * (1 - d / 16)); } return best; }
  reset() { this.pop.length = 0; this.open = this.won = this.hop = 0; this.night = 9; this.fresh = true; this.memory.clear(); this.laid = NaN; this.rest.fill(0); }
}
