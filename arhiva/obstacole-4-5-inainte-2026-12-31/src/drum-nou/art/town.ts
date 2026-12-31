/**
 * The old mountain town on the road to the guards (contract: RoadTown in ../look.ts; models: blender/drum_town2.py; paint: town-paint.ts, town-coat.ts; sky and mist: town-air.ts).
 * It has no end: a house is a number, and the same number always looks the same. What is remembered is only light: how far the windows of every metre have woken up.
 *   street   houses, lamps, fences, things at the edge: a few models, each drawn many times; laid anew when the hero has come one house further
 *   light    a lamp that is set free throws a pool, wakes the windows next to it and shines again in the wet stones; a lantern lit or a web cut sends a wave
 *            down both sides of the street: house after house, lamp after lamp (SURGE). Until then the houses ahead are dark, that is what makes it a gift
 *   parts    0 street of the glass-makers, 1 mill quarter, 2 the avenue to the gate: other houses, other things between them, the same few models
 * A mini-arena or a gate that still changes its place is not shown; when it has come to rest, the town steps aside for it.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, MeshLambertMaterial, MirroredRepeatWrapping, PlaneGeometry, Quaternion,
  ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, type Camera, type Material, type Object3D,
} from 'three';
import { clamp01, damp, ease, lerp, loadModel, srgb } from '../../comun/load.ts';
import type { RoadTown } from '../look.ts';
import type { Theft } from '../view/cameo.ts';
import { ARENA, ROAD, type Lamp, type RoadEvent, type RoadView } from '../types.ts';
import { groundMaterial } from './town-road.ts';
import { Mist, skyMaterial } from './town-air.ts';
import { makeGaps, noGaps } from './town-gap.ts';
import { blank, hash, Herd, LONG, melt, noiseTexture, OUT, paint, SHARP, strip } from './town-paint.ts';

const HALF = ROAD / 2, /** a house every so many units; so many ahead, behind (looking back at the end) */ CELL = 6.6, AHEAD = 14, BACK = 2, BACKWON = 15, /** full models up to here */ NEAR = 30, FAR = 92;
const /** middle of the light; foot of the lamp; front of the houses */ BULB = HALF + 0.24, FOOT = BULB + 0.62, FRONT = HALF + 2, BULB_Y = 3.46, WALL = 7.5, RG = 18.6;
const TORCH = [-2.35, -1.7, -1.1, -0.68, 0.68, 1.1, 1.7, 2.35], FANS = [{ a: 0.88, size: 1.15 }, { a: -0.83, size: 1.2 }, { a: -0.98, size: 0.95 }];
/** Metres that remember their windows: from -40 on. */
const M0 = 40, METRES = 1400, WAVE = 22;
/** The wave: units/s; how far before the hero it runs (he needs three seconds for that: then the street is dark again for the next one); how fast a window wakes, 1/s. */
const SURGE = { speed: 28, reach: 21, wake: 2.5 };
/** Where the smoke comes out, in the house's own place (blender/drum_town2.py). */
const CHIMNEY: Record<number, readonly [number, number, number] | undefined> = { 0: [1.9, 11.1, -2.6], 1: [-1.9, 9.1, -3], 2: [2.3, 7, -2.9], 3: [1.2, 9.2, -3.1], 8: [0.2, 10.1, -3] };
const UP = new Vector3(0, 1, 0), FWD = new Vector3(0, 0, 1);
const S = srgb, two = (a: string, b: string, c: string) => [S(a), S(b), S(c)] as const;
/** Storm; the same street with its lamps lit; dawn. */
const MOOD = {
  haze: two('#4A3C7C', '#54468C', '#C8968F'), up: two('#8E8ABC', '#938EBE', '#C2ACC8'), down: two('#5E4E78', '#63527C', '#80647C'), key: two('#7C7EB2', '#7E80B2', '#D09CA0'), sky: two('#8288D8', '#989EE6', '#D8C4EA'), ground: two('#453C74', '#544880', '#86709A'), sun: two('#8A6AA8', '#A07CB0', '#FFC4B4'),
};
/** Wet strip light on the road, far things. */
interface Wisp { x: number; y: number; z: number; age: number; from: number }

const make = async (): Promise<RoadTown> => {
  const base = import.meta.env.BASE_URL, img = (n: string) => new TextureLoader().loadAsync(`${base}img/joc/${n}.webp`).then((t) => { t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = MirroredRepeatWrapping; t.generateMipmaps = false; t.minFilter = LinearFilter; return t; }).catch(() => blank());
  const [near, far, court, storm, dawnSky] = await Promise.all([loadModel('drum/town2'), loadModel('drum/town_far'), loadModel('garzi/arena'), img('drum_storm'), img('drum_dawn')]);
  const root = new Group(); root.name = 'drum_town'; const haze = new Color(), lampsTex = strip(SHARP, true), glowTex = strip(LONG, false), sharp = new Float32Array(SHARP * 2), wash = new Float32Array(LONG * 2);
  const u = {
    uT: { value: 0 }, uWind: { value: 0 }, uHaze: { value: haze }, uSun: { value: new Color() }, uFog: { value: new Vector2(16, 90) }, uDawn: { value: 0 }, /** mist at the end of the street, 0..1 (calm() in the paint) */ uCalm: { value: 0 }, /** share of the whole town that is free for good */ uShare: { value: 0 }, uUp: { value: new Color() }, uDown: { value: new Color() }, uKey: { value: new Color() }, uFlash: { value: 0 },
    uLamps: { value: lampsTex }, uGlow: { value: glowTex }, uNoise: { value: noiseTexture() }, /** z of the mini-arena in sight, how far it is there, light of the victory, the ring breathes */ uArena: { value: new Vector4(-999, 0, 0, 0) }, uWon: { value: 0 },
    uTorch: { value: new Array<number>(9).fill(0) }, uFan: { value: [0, 0, 0] }, uFanLook: { value: [0, 0, 0] }, uOpen: { value: 0 }, uGateZ: { value: 9999 }, uGateK: { value: 0 }, /** where the road is broken (town-gap.ts) */ uGaps: noGaps(), uHero: { value: new Vector3() },
    /** four roofs and four walls for each part: glass-makers (night blue, wine, mauve stone), mills (clay, straw, warm plaster), avenue (pale stone, royal roofs) */
    uRoof: { value: ['#2F8C94', '#A5405A', '#5C5292', '#3F6488', '#BE5A38', '#B88430', '#5A9058', '#A2465C', '#3E6CB2', '#8C3E56', '#2C7F96', '#5560AC'].map(S) }, uWall: { value: ['#7D7078', '#8A736F', '#706A7C', '#827682', '#A28870', '#94766E', '#A49274', '#877A82', '#A5907E', '#8B7F90', '#7C86A2', '#A3857F'].map(S) },
  };
  const put = <T extends Object3D>(o: T, to: Object3D = root, order = 0) => { o.renderOrder = order; o.frustumCulled = o.castShadow = o.receiveShadow = false; to.add(o); return o; };

  // ───────────── the street
  const homes = { value: 0 }, house = paint('house', { ...u, uShare: homes }, { side: DoubleSide }), herds: Herd[] = [], herd = (name: string, most: number, m: Material = house) => { const h = new Herd(melt(near, name), m, most); herds.push(h); put(h.mesh); return h; };
  const full = Array.from({ length: 10 }, (_, i) => herd(`house${i}`, 24)), plain = Array.from({ length: 10 }, (_, i) => herd(`house${i}_far`, 40));
  const fences = herd('fence', 90), barrels = herd('barrels', 24), planters = herd('planter', 24), bottles = herd('bottles', 16), bollards = herd('bollard', 80), garlands = herd('garland', 14), washings = herd('washing', 14), sails = herd('sail', 12), buntings = herd('bunting', 14), bridges = herd('bridge', 6), laid = herds.slice();
  const lampPaint = paint('lamp', u), lampNear = herd('lamp', 24, lampPaint), lampFar = herd('lamp_far', 60, lampPaint), mist = new Mist(u); put(mist.mesh, root, 2);
  // kerbs: two long stones, cut by the paint
  const kerb = new BufferGeometry(); { const p: number[] = [], n: number[] = [], prof = [[HALF, 0], [HALF, 0.1], [HALF + 0.07, 0.16], [HALF + 0.42, 0.16], [HALF + 0.42, 0]], nor = [[-1, 0], [-0.7, 0.7], [0, 1], [1, 0]]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = prof[i], b = prof[i + 1], q = [[a, -110], [a, 140], [b, 140], [a, -110], [b, 140], [b, -110]] as const; for (const [c, z] of s > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]) { p.push(s * c[0], c[1], z); n.push(s * nor[i][0], nor[i][1], 0); } } const many = p.length / 3; kerb.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); kerb.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); kerb.setAttribute('color', new BufferAttribute(new Float32Array(p.length).fill(1), 3)); kerb.setAttribute('kind', new BufferAttribute(new Float32Array(many), 1)); }
  const kerbs = put(new Mesh(kerb, paint('kerb', u))), ground = put(new Mesh(new PlaneGeometry(80, 250).rotateX(-Math.PI / 2), groundMaterial(u) as MeshLambertMaterial)); ground.receiveShadow = true;

  const gaps = makeGaps(u); put(gaps.root);

  // ───────────── a mini-arena; never two in sight
  const arena = put(new Group()), ring = put(new Mesh(melt(near, 'ring'), paint('ring', u)), arena), fanPaint = paint('fan', u), fans = new Herd(melt(near, 'fan'), fanPaint, 3), arms = new Herd(melt(near, 'fan_arm'), fanPaint, 6); put(fans.mesh, arena); put(arms.mesh, arena); ring.name = 'ring';

  // ───────────── the gate of the guards' arena, seen from outside
  const gate = put(new Group()), stone = paint('gate', u), turned = put(new Group(), gate); turned.rotation.y = Math.PI; put(new Mesh(melt(court, 'gate', true), stone), turned); turned.position.z = -RG;
  const leaves = ([1, -1] as const).map((s) => { const o = put(new Mesh(melt(court, s > 0 ? 'door_R' : 'door_L', true), stone), turned); o.position.set(s * 3.7, 0, -RG); return { o, s }; });
  const towers = put(new Mesh(melt(far, 'bastion'), house), gate); towers.rotation.y = Math.PI;
  const inside = put(new Group(), gate), glory = put(new Mesh(new PlaneGeometry(34, 20).translate(0, 8.5, 0), new ShaderMaterial({
    uniforms: { ...u }, side: DoubleSide, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOpen, uT; uniform sampler2D uNoise; varying vec2 vP; void main() { vec2 p = vP - vec2(0., 2.6); float r = length(p * vec2(.8, 1.)), a = atan(p.x, p.y), ray = texture2D(uNoise, vec2(a * .9 + uT * .004, .3)).g * texture2D(uNoise, vec2(a * 1.7 - uT * .006, .7)).r; vec3 c = mix(vec3(1., .74, .60), vec3(.74, .32, .52), smoothstep(1.5, 6., r)); c += vec3(1., .72, .62) * ray * smoothstep(9., 1.5, r) * .45; c = mix(c * .86, vec3(1., .95, .88), smoothstep(2.9, 2.6, r) * .9);
      float cloud = texture2D(uNoise, vP * .045 + vec2(uT * .004, 0.)).r; c = mix(c, vec3(.55, .36, .60) * (.75 + .5 * cloud), smoothstep(1.3, -.6, vP.y + (cloud - .5) * 2.2) * .9); gl_FragColor = vec4(c, max(smoothstep(8.5, 2.6, r), smoothstep(1.4, .2, vP.y) * smoothstep(15., 5., abs(vP.x)) * .9) * min(1., uOpen * 4.)); ${OUT} }`,
  })), inside, 1); glory.position.z = 11;
  const trio = put(new Mesh(melt(far, 'trio', true), new ShaderMaterial({
    uniforms: { ...u }, vertexColors: true, vertexShader: `attribute float kind; uniform float uT; varying float vK; varying vec3 vN, vW, vC; void main() { vec3 p = position; float i = floor((p.x + 3.2) / 2.15); p.y += .035 * sin(uT * 2.1 + i * 2.) * smoothstep(.3, 1.4, p.y); p.x += .05 * sin(uT * 1.3 + i * 1.7) * smoothstep(1., 3., p.y); vK = kind; vC = color; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uOpen, uT; varying float vK; varying vec3 vN, vW, vC; void main() { vec3 e = normalize(vW - cameraPosition), n = normalize(vN); float rim = 1. - max(0., -dot(e, n)); vec3 c = vec3(.050, .024, .095) * (1. + .5 * n.y) + vec3(1., .46, .42) * rim * rim * rim * .55; c = mix(c, vec3(.50, .26, .42), .28 * smoothstep(1.6, .2, vW.y)); if (vK > 2.5) c = vec3(1., .60, .30) * (fract(uT * .27 + floor(vC.r * 32. + .5) * .31) > .965 ? .15 : 1.); gl_FragColor = vec4(c, 1.); ${OUT} }`,
  })), inside); trio.rotation.y = Math.PI; trio.position.set(0, 0.35, 6.6); trio.scale.setScalar(1.25);
  const beam = put(new Mesh(new PlaneGeometry(9.4, 8.6).translate(0, 4.1, 0), new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: 'varying vec2 vP; void main() { vP = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOpen, uT; varying vec2 vP; void main() { vec2 p = vec2((vP.x - .5) * 2., vP.y); float k = max(0., 1. - length(vec2(p.x, p.y * .95))); gl_FragColor = vec4(vec3(1., .72, .66) * k * k * .15 * uOpen * (.85 + .15 * sin(p.x * 12. + uT * .5)), 1.); ${OUT} }` })), gate, 3); beam.position.z = -0.9;

  // ───────────── far away: the mountain with the fortress, the sky with the silhouette of the city
  const away = put(new Group()), distant = paint('far', u), mountain = put(new Mesh(melt(far, 'citadel'), distant), away); mountain.rotation.y = Math.PI;
  const sky = put(new Mesh(new SphereGeometry(190, 40, 24), skyMaterial(u, storm, dawnSky)), root, 9), /* last of what is solid: behind the houses nothing is painted twice */ flashAt = (sky.material as ShaderMaterial).uniforms.uFl.value as Vector3;

  // ───────────── light in the air: round every lamp and torch, and the light that is stolen; it leaves the heart of the lamp alone, or the glass would drown in white
  const HALOS = 96, haloAt = new InstancedBufferAttribute(new Float32Array(HALOS * 4), 4), haloHow = new InstancedBufferAttribute(new Float32Array(HALOS * 2), 2), quad = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); return g; }, haloGeo = quad(); haloGeo.setAttribute('at', haloAt); haloGeo.setAttribute('how', haloHow);
  const RIGHT = 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);';
  put(new Mesh(haloGeo, new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 at; attribute vec2 how; varying vec2 vQ; varying float vA, vH; uniform vec2 uFog; void main() { ${RIGHT} vQ = position.xy; vH = how.y; vec3 to = cameraPosition - at.xyz; float d = length(to); vA = how.x * (1. - .85 * smoothstep(uFog.x, uFog.y, d)) * mix(.62, 1., smoothstep(3., 10., d)); gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + to / d * .5 + (rt * position.x + up * position.y) * at.w, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vH; void main() { float r = length(vQ), k = max(0., 1. - r); k = k * k * .55 * mix(.22, 1., smoothstep(.04, .42, r)); float star = max(0., 1. - abs(vQ.x) * 14. * (.3 + r)) * max(0., 1. - abs(vQ.y)) + max(0., 1. - abs(vQ.y) * 14. * (.3 + r)) * max(0., 1. - abs(vQ.x)); gl_FragColor = vec4(vec3(.36, .80, 1.) * vA * (k + star * star * .10 * (1. - r) * (1. + vH * 6.)), 1.); ${OUT} }` })), root, 4);


  // ───────────── lights for hero, things and road: one key with the only shadow, a rim from ahead, the sky
  const key = new DirectionalLight('#fff', 2.2), rim = new DirectionalLight('#fff', 1.6), hemi = new HemisphereLight('#fff', '#444', 1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6.5, bottom: -5, near: 1, far: 30 }); root.add(key, key.target, rim, rim.target, hemi);

  // ───────────── what the town remembers
  const m = new Matrix4(), m2 = new Matrix4(), q = new Quaternion(), roll = new Quaternion(), p = new Vector3(), scale = new Vector3(), hubs: { m: Matrix4; f: number }[] = Array.from({ length: 12 }, () => ({ m: new Matrix4(), f: 0 })); let hubN = 0;
  const arenas = [NaN, NaN, NaN], rest = [0, 0, 0], grown = [0, 0, 0]; let endAt = NaN, endRest = 0, endK = 0, laidAt = NaN, laidBack = 0, fresh = true, warm = 3;
  const woke = new Float32Array(METRES * 2), /** seconds since a lamp got light, -1 = dark; its flare; what it shows */ age: number[] = [], pop: number[] = [], shown: number[] = [], wisps: Wisp[] = [], gone = new Set<number>(), /** the waves on their way; metres they have reached; what they gave each lamp */ waves: { from: number; reach: number; age: number; waits: number; at: number }[] = [], kept = new Uint8Array(METRES), given: number[] = []; let lamps: readonly Lamp[] = [], seen: readonly Lamp[] | null = null;
  let clock = 0, night = 9, glow = 0, dawn = 0, flash = 0, flashIn = 4, won = 0, open = 0, hop = 0, joy = 0, fear = 0, look = 0, step = 0, face = 0;
  const wide = (z: number, road: number, more: number) => { let x = road; for (let i = 0; i < 3; i++) { const d = Math.abs(z - arenas[i]), r = ARENA + more, k = grown[i]; if (k > 0 && d < r) x = Math.max(x, lerp(road, Math.sqrt(r * r - d * d), ease(k))); } return x; };
  const chimneys: { x: number; y: number; z: number; own: number }[] = Array.from({ length: 10 }, () => ({ x: 0, y: 0, z: 0, own: 0 })); let smokes = 0;
  const inArena = (z: number, r: number) => { for (let i = 0; i < 3; i++) if (grown[i] > 0 && Math.abs(z - arenas[i]) < r) return true; return false; };
  const partAt = (z: number) => z < arenas[0] ? 0 : z < arenas[1] ? 1 : 2;
  const stand = (x: number, y: number, z: number, side: number, sx = 1, sy = 1, sz = 1) => m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, -side * Math.PI / 2), scale.set(sx, sy, sz));
  const lampNearby = (z: number, side: number, r: number) => { for (let i = 0; i < lamps.length; i++) if (-lamps[i].side === side && Math.abs(lamps[i].z - z) < r) return true; return false; };

  /** Puts everything into its place: houses `first` .. first + many. */
  const layout = (first: number, many: number, hero: number, end: number) => {
    for (const h of laid) h.begin(); hubN = smokes = 0;
    for (let c = first; c < first + many; c++) for (const side of [-1, 1]) {
      const i = c * 2 + (side > 0 ? 1 : 0) + 700, z = (c + 0.5) * CELL, part = partAt(z), d = hash(i), d2 = hash(i + 0.37), close = Math.abs(z - hero) < NEAR || (z > hero && z - hero < NEAR + 4); if (z + CELL / 2 > end - 3.4 || gaps.hole(z, CELL / 2 + 1.4) === 2) continue;
      // which house: never the one before it, the one across or the last but one; mirrored it is another one
      const pick = (many: number) => (((c * 3 + (side > 0 ? 2 : 0) + Math.floor(c / many) * 2) % many) + many) % many, turned2 = hash(i + 0.77) < 0.5 ? -1 : 1; let kind = [0, 1, 8, 2, 3][pick(5)], back = 0, bare = part === 0 && d2 < 0.06, roof = hash(i + 0.31), wall = hash(i + 0.43);
      if (part === 1) { const k = pick(6); kind = [4, 5, 8, 2, 5, 3][k]; bare = k === 4; }
      if (part === 2) { const k = pick(5); kind = [6, 7, 9, 6, 7][k]; bare = k === 3; back = 2.4; }
      if (kind === 5) roof = roof < 0.5 ? 0.1 : 0.9; /* the barrel roof in clay or wine: straw turns grey in this light */
      if (part === 2) roof = kind === 6 ? 0.1 : kind === 9 ? 0.6 : roof < 0.35 ? 0.35 : 0.9;   // blue domes, here and there a red one
      wall = part + 0.02 + 0.96 * wall;
      const from = FRONT + back, x = Math.max(wide(z - 3, from, 2.1), wide(z, from, 2.1), wide(z + 3, from, 2.1)) + (part === 2 ? 0 : 0.35 * d2);
      if (!bare) { const tall = part === 0 ? 0.9 + 0.26 * hash(i + 0.7) : 0.95 + 0.14 * d; stand(side * x, 0, z, side, turned2, tall, 1); (close ? full : plain)[kind].add(m, hash(i + 0.11), roof, wall, 0); const top = CHIMNEY[kind]; if (top && z - hero < 62 && z > hero && smokes < chimneys.length && d < 0.7) { const s = chimneys[smokes++]; s.x = side * (x - top[2]); s.y = top[1] * tall; s.z = z - side * top[0] * turned2 * -1; s.own = d; } if (kind === 4 && hubN < hubs.length) { hubs[hubN].m.compose(p.set(side * (x + 2.4), 6.6 * tall, z - 2.05), q.setFromAxisAngle(UP, Math.PI), scale.setScalar(1.05)); hubs[hubN++].f = d * 9; } }
      // a second row, only as an outline
      if (part === 0 || part === 1 || (part === 2 && d2 < 0.6)) { const s2 = 1.1 + 0.35 * hash(i + 0.9); stand(side * (x + 7.6 + 2.5 * d2), -0.3, z + 2 * (d - 0.5), side, s2, s2, s2); plain[part === 2 ? (d < 0.5 ? 9 : 6) : part === 1 ? (d < 0.5 ? 2 : 8) : [1, 2, 8, 0][Math.floor(d * 3.99)]].add(m, hash(i + 0.53), hash(i + 0.21), part + 0.9 * d, 1); }
      // balustrades: along the whole avenue, and where the mill quarter looks out into the valley
      if ((part === 2 || (bare && part === 1)) && z - hero < 70) for (const o of [-1.65, 1.65]) if (!inArena(z + o, ARENA + 2.4) && !gaps.hole(z + o, 1.8)) { stand(side * (HALF + 1.62), 0, z + o, side); fences.add(m, hash(i + o), 0.5, 2.5, 2); }
      if (z - hero > 62) continue;
      // things at the edge, so that one feels how fast he runs
      if (!inArena(z, ARENA + 3.2) && !gaps.hole(z, CELL / 2 + 0.4)) {
        const zz = z + 3.0 * (hash(i + 0.6) - 0.5), px = side * (HALF + 1.42), e = hash(i + 0.83); if (part < 2 && !(bare && part === 1) && !lampNearby(zz, side, 1.3)) { stand(px, 0, zz, side, 1, 1, 1); if (e < 0.34) barrels.add(m, d, d, d); else if (e < 0.66) planters.add(m, d, d, d); else if (part === 0 && e < 0.86) bottles.add(m, d, d, d, 0.25); }
        if (part === 2 && e < 0.4) { stand(side * (HALF + 3), 0, z, side, 1.2, 1.3, 1.2); planters.add(m, d, d, d); }
        if (part < 2 && z - hero < 48) for (const o of [-1.65, 1.65]) if (!lampNearby(z + o, side, 1.25)) { stand(side * (HALF + 0.72), 0, z + o, side); bollards.add(m); }
      }
      if (!inArena(z, ARENA + 3) && z < end - 14) {
        const n = ((c % 12) + 12) % 12;
        if (side > 0 && part < 2 && n === 7 && !inArena(z, ARENA + 9) && !gaps.hole(z, 11)) { m.compose(p.set(0, 0.9, z), q.identity(), scale.setScalar(1)); bridges.add(m, d, hash(i + 0.31), part + 0.5); }
        // laundry, flags and lights hang along the fronts, from house to house: across the street they would lie on the faces of those who come flying
        const k = (n + (side > 0 ? 0 : 5)) % 12, s = 0.62; m.compose(p.set(side * (from - 0.75), (part < 2 ? 1.35 : 1.9) + 0.4 * d2, z + CELL / 2), q.setFromAxisAngle(UP, side * (Math.PI / 2 - 0.12)), scale.setScalar(s));
        if (part === 0 ? k % 4 === 1 : part === 2 && k === 8) garlands.add(m, d); else if (part === 0 ? k === 3 : part === 1 && k % 3 === 0) washings.add(m, d); else if (part === 0 ? k === 10 : part === 1 ? k % 6 === 4 : k === 2) buntings.add(m, d);
      }
    }
    for (const h of laid) if (h !== sails) h.end(warm > 0);
    // smoke, and mist in the gaps behind the first row
    mist.begin(); for (let i = 0; i < smokes; i++) for (let j = 0; j < 4; j++) { const s = chimneys[i]; mist.add(s.x, s.y, s.z, 0.85, 1, 0.42, s.own + j * 0.13, s.own + j / 4); }
    for (let c = Math.floor(hero / 13); c < hero / 13 + 6; c++) for (const side of [-1, 1]) { const o = hash(c * 2 + (side > 0 ? 1 : 0) + 900), z = c * 13 + 9 * o; if (!inArena(z, ARENA + 4)) mist.add(side * (partAt(z) === 2 ? 11.5 : 10.5 + 2 * o), 1.6 + 1.6 * o, z, 5.5 + 2 * o, 0, partAt(z) === 2 ? 0.20 : 0.34, o); } mist.end();
  };

  /** The thief himself is seen at it (view/cameo.ts): the light flies into his lantern, the dark follows him. */ let theft: Theft | null = null;
  /** What a lamp shows: its light, or before the theft all of it. */
  const shows = (l: Lamp, z: number) => town.bright ? 1 : night > 3 ? l.lit : Math.max(l.lit, 1 - ease((night - (theft ? theft.dark(l.z - z) : 0.25 + (l.z - z + 12) / 52)) / 0.22));
  const spot = (l: Lamp, out: Vector3) => out.set(-l.side * wide(l.z, BULB, 1.9), BULB_Y, l.z);
  /** Freed light stays: 0..1 of the town. The road to the thief is worth two thirds (a third for each part), the thief the rest; who begins later finds the earlier parts lit. */
  let floor = -1, ran = 0, stolen = 0, had = 0, share = 0; const FULL = [0, 0.33, 0.64];
  const freed = (v: RoadView) => {
    const st = v.stats; if (floor < 0 || st.light < had) { floor = FULL[v.at === 'fight' && v.part < 2 ? v.part + 1 : v.part]; ran = stolen = 0; had = 0; }
    if (v.part === 2) stolen += st.light - had; else ran += st.light - had; had = st.light;
    const road = lerp(floor, FULL[2], clamp01(ran / Math.max(1, st.lightOf - 3))); return v.part === 2 && (v.at === 'cheer' || v.at === 'gate' || v.state === 'won') ? 1 : lerp(road, 0.95, clamp01(stolen / 3));
  };
  // ───────────── the light is on its way (view/fx/comets.ts): a lamp waits for the ball that flies to it, the wave begins where it lands. Only the picture waits, the rules have counted it already.
  /** seconds a lamp has waited, -1 = it does not; a lamp whose ball has come rises by itself */ const waits: number[] = [], rises: number[] = []; let balls: Mesh | null = null, askAt = 0;
  const LATEST = 1.6, flying = (l: Lamp): number => {
    if (!balls && askAt < 3 && root.parent) { askAt++; root.parent.traverse((o) => { const g = (o as Mesh).geometry; if (g?.attributes.way && g.attributes.to && g.attributes.c1) balls = o as Mesh; }); } if (!balls) return -1;
    const { to, way } = balls.geometry.attributes, now = (balls.material as ShaderMaterial).uniforms.time.value as number; for (let i = 0; i < way.count; i++) if (Math.abs(to.getZ(i) - l.z) < 0.05 && to.getX(i) * -l.side > 0 && way.getX(i) + way.getY(i) + way.getW(i) - 0.02 > now) return i; return -1;
  };
  const landed = (i: number, l: Lamp) => { waits[i] = -1; rises[i] = 0; for (const w of waves) if (w.waits > 0.15) { w.waits = -1; w.at = Math.max(w.from, Math.min(w.from + w.reach, l.z)); } };
  let halos = 0; const halo = (x: number, y: number, z: number, size: number, k: number, hot = 0) => { if (halos >= HALOS || k < 0.01) return; haloAt.setXYZW(halos, x, y, z, size); haloHow.setXY(halos++, k, hot); };

  const town: RoadTown = {
    root, haze, fog: { near: 16, far: 90 }, bright: false, get open() { return open; },
    bulb(index, out) { const l = lamps[index]; if (!l) return false; spot(l, out); return Math.abs(l.z - u.uHero.value.z) < FAR; },
    reset() { fresh = true; woke.fill(0); waits.length = rises.length = age.length = pop.length = shown.length = wisps.length = waves.length = given.length = 0; kept.fill(0); gone.clear(); seen = null; rest.fill(0); grown.fill(0); arenas.fill(NaN); endRest = endK = open = won = hop = joy = fear = flash = 0; laidAt = NaN; night = 9; floor = -1; },
    onEvent(e: RoadEvent, v: RoadView) {
      switch (e.type) {
        case 'lamp': if (!town.bright && v.at === 'run' && night > 3 && !(shown[e.index] > 0.5)) waits[e.index] = 0; break;
        case 'part': if (e.index === 0 && v.at === 'run' && v.stats.seconds < 1 && v.hero.z < 3) { night = 0; gone.clear(); } break;
        case 'cut': if (e.kind !== 'thief') waves.push({ from: v.hero.z - 2, reach: 2 + SURGE.reach * (e.kind === 'spider' ? 1 : (e.nth / e.of) ** 0.7), age: 0, waits: 0, at: v.hero.z }); break;
        case 'warn': fear = 1; break;
        case 'evade': if (v.at === 'fight') { fear = 0; hop = Math.max(hop, e.perfect ? 1 : 0.6); } break;
        case 'hurt': fear = 1.6; hop = 0; break;
        case 'hit': fear = 0; hop = e.special ? 1.5 : 1.1; break;
        case 'enter': look = 1; hop = Math.max(hop, 0.35); break;
        case 'beaten': fear = 0; hop = 1.6; joy = Math.max(joy, 1.2); break;
        case 'special': hop = 1.3; break;
        case 'retry': fear = 0; won = 0; waves.length = given.length = 0; kept.fill(0); break;
      }
    },
    update(v, camera: Camera, dt) {
      const h = v.hero, z = h.z, dT = v.state === 'paused' ? 0 : dt; clock += dt; lamps = v.lamps; { const had = theft; theft = night < 3 ? root.userData.theft as Theft | null ?? null : null; if (had && !theft) wisps.length = 0; } u.uT.value = clock; u.uWind.value += dt * 1.9; u.uHero.value.set(h.x, h.y, z);
      if (seen !== v.lamps) { const n = night; if (seen) town.reset(); if (n < 0.2) night = n; seen = v.lamps; }

      // ───── places: what still moves is not shown; what has come to rest grows out of the mist
      let grow = false; for (let i = 0; i < 3; i++) { const a = v.arenas[i]; rest[i] = Math.abs(a - arenas[i]) < 0.001 ? rest[i] + 1 : 0; if (!rest[i]) grow = true; arenas[i] = a; const was = grown[i]; grown[i] = rest[i] < 2 ? 0 : fresh || a - z > FAR ? 1 : Math.min(1, was + dT * 1.6); if (was !== grown[i]) grow = true; }
      if (gaps.place(v.gaps)) grow = true;
      endRest = v.end === endAt ? endRest + 1 : 0; endAt = v.end; endK = endRest < 2 ? 0 : fresh || v.end - z > FAR ? 1 : Math.min(1, endK + dT * 1.3); if (endRest === 2) grow = true; if (rest[0] > 2) fresh = false;
      const back = v.state === 'won' && v.part === 2 ? BACKWON : BACK, first = Math.floor(z / CELL); if (first !== laidAt || back !== laidBack || grow || warm > 0) { laidAt = first; laidBack = back; layout(first - back, (back === BACK ? AHEAD : 4) + back, z, endRest > 1 ? v.end : 1e9); }

      // ───── lamps: light, flare, how long they have been shining
      const goal = town.bright ? 1 : freed(v); share = fresh || warm > 0 ? goal : damp(share, goal, 1.1, dT); u.uShare.value = share; homes.value = town.bright ? 1 : clamp01((share - 0.6) / 0.4);
      night += dT; let sum = 0, all = 0; sharp.fill(0); wash.fill(0); halos = 0; lampNear.begin(); lampFar.begin(); const lo = z - (back === BACK ? 24 : 98), hi = z + (back === BACK ? 98 : 24);
      for (let i = waves.length - 1; i >= 0; i--) { const s = waves[i]; if (s.waits >= 0) { if ((s.waits += dT) < 0.75) continue; s.waits = -1; } s.age += dT; const run = s.age * SURGE.speed, a = Math.max(s.from, s.at - run), b = Math.min(s.from + s.reach, s.at + run); for (let j = Math.max(0, Math.floor(a) + M0); j < Math.min(METRES, b + M0); j++) kept[j] = 1; if (run >= s.reach) waves.splice(i, 1); }
      for (let i = 0; i < lamps.length; i++) if (waits[i] >= 0) { const w = waits[i] += dt, f = flying(lamps[i]); if (f < 0 ? w > 0.05 : w > LATEST) landed(i, lamps[i]); }
      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i], gift = given[i] = kept[Math.floor(l.z) + M0] ? Math.min(1, (given[i] ?? 0) + dT * 6) : 0, own = waits[i] >= 0 ? 0 : rises[i] === undefined ? shows(l, z) : Math.min(shows(l, z), rises[i] = Math.min(1, rises[i] + dT * 7)), k = Math.max(own, gift), w = Math.exp(-(((l.z - z - 8) / 20) ** 2)); if (shown[i] === undefined) { shown[i] = k; age[i] = k > 0.5 ? 9 : -1; pop[i] = 0; }
        if (k > 0.02 && age[i] < 0) { age[i] = 0; pop[i] = 1; } else if (k <= 0.02) age[i] = -1; if (age[i] >= 0) age[i] += dT;
        if (night < 3 && k < 0.6 && l.lit < 0.5 && !gone.has(i) && l.z > z - 6) { gone.add(i); if (wisps.length < 22) { spot(l, p); wisps.push({ x: p.x, y: p.y, z: p.z, age: 0, from: z }); } }
        shown[i] = k; pop[i] = pop[i] > 0.002 ? pop[i] * Math.exp(-dT * 3.2) : 0; sum += k * w; all += w; if (l.z < lo || l.z > hi) continue;
        const side = -l.side, a = Math.max(0, age[i]), swell = k > 0.02 && a < 0.7 ? Math.sin(a / 0.7 * Math.PI) * 0.35 : 0, stays = 0.62 * clamp01((homes.value * 0.8 - hash(i * 1.7 + 3)) * 12), light = Math.max(stays, k * (1 + swell) + pop[i] * 0.55 * k); spot(l, p); const bx = p.x, c = side > 0 ? 1 : 0;
        if (light > 0.01) {
          const s0 = Math.floor(l.z * SHARP / LONG); for (let j = s0 - 4; j <= s0 + 5; j++) { const e = (j + 0.5) * LONG / SHARP - l.z; sharp[(((j % SHARP) + SHARP) % SHARP) * 2 + c] += light * Math.exp(-e * e * 5); }
          const w0 = Math.floor(l.z); for (let j = w0 - 7; j <= w0 + 8; j++) { const e = j + 0.5 - l.z, n = (((j % LONG) + LONG) % LONG) * 2; wash[n + c] += light * Math.exp(-e * e / 9); wash[n + 1 - c] += 0.14 * light * Math.exp(-e * e / 16); }
          halo(bx, BULB_Y, l.z, 0.95 + 0.25 * k + 0.7 * pop[i], light * 0.42 * Math.min(1, 14 / Math.max(6, Math.abs(l.z - z))) * (1 - 0.45 * dawn), pop[i]);
        }
        const big = Math.abs(l.z - z) < 17, foot = bx + side * 0.62; stand(foot, 0, l.z, side); (big ? lampNear : lampFar).add(m, 0, 0, 0, light);
      }
      lampNear.end(warm > 0); lampFar.end(warm > 0);

      // ───── windows: a lamp wakes its neighbours, the wave everybody
      const whole = town.bright || (v.part === 2 && (v.at === 'gate' || v.state === 'won')), g = glowTex.image.data as Uint8Array, from = Math.max(-M0, Math.floor(lo)), to = Math.min(METRES - M0 - 1, Math.ceil(hi));
      for (let c = 0; c < 2; c++) {
        const side = c ? 1 : -1; for (let j = from; j <= to; j++) wokeWant[(j + M0) * 2 + c] = whole || kept[j + M0] ? 1 : 0;
        if (!whole) for (let i = 0; i < lamps.length; i++) { const l = lamps[i]; if (l.z < lo - 9 || l.z > hi + 9 || shown[i] < 0.25) continue; const own = -l.side === side, reach = Math.min(night < 3 ? (own ? 9.5 : 6.5) : own ? 3.5 : -1, age[i] * WAVE - (own ? 0 : 4)); if (reach < 0) continue; for (let j = Math.max(from, Math.ceil(l.z - reach)); j <= Math.min(to, l.z + reach); j++) wokeWant[(j + M0) * 2 + c] = 1; }
        for (let j = from; j <= to; j++) { const n = (j + M0) * 2 + c, k = woke[n] = warm > 0 || fresh || town.bright ? wokeWant[n] : wokeWant[n] ? Math.min(1, woke[n] + dT * (woke[n] < 0.9 ? SURGE.wake : 0.036)) : Math.max(0, woke[n] - dT * 4); g[(((j % LONG) + LONG) % LONG) * 4 + 2 + c] = k * 255; }
      }
      for (let i = 0; i < LONG; i++) { g[i * 4] = Math.min(255, wash[i * 2] * 127); g[i * 4 + 1] = Math.min(255, wash[i * 2 + 1] * 127); } glowTex.needsUpdate = true;
      const s = lampsTex.image.data as Uint8Array; for (let i = 0; i < SHARP; i++) { s[i * 4] = Math.min(255, sharp[i * 2] * 127); s[i * 4 + 1] = Math.min(255, sharp[i * 2 + 1] * 127); } lampsTex.needsUpdate = true;

      // ───── the mini-arena in sight, and those who watch
      const victory = v.at === 'cheer' || v.at === 'gate' || v.state === 'won'; let next = -1; for (let i = 0; i < 3; i++) if (grown[i] > 0 && arenas[i] > z - 26 && (next < 0 || arenas[i] < arenas[next])) next = i;
      if (back !== BACK) next = 2; const done = next >= 0 && (next < v.part || (next === v.part && victory)); won = done ? Math.min(3, won + dT) : 0; arena.visible = warm > 0 || (next >= 0 && arenas[next] - z < FAR + 6); arena.position.z = next >= 0 ? arenas[next] : -300; const up = next >= 0 ? ease(grown[next]) : 1; arena.scale.set(1, Math.max(0.01, up), 1); arena.position.y = -1.5 * (1 - up);
      u.uArena.value.set(next >= 0 ? arenas[next] : -999, up, clamp01(won * 2.2), v.at === 'fight' ? 1 : 0); u.uWon.value = 0; for (let i = 0; i < 8; i++) { const t = (won - 0.1 - Math.abs(3.5 - i) * 0.09) * 3.2, on = t <= 0 ? 0 : t >= 1 ? 1 : ease(t), kick = t > 0 && t < 2.4 ? Math.sin(t / 2.4 * Math.PI) * 0.6 : 0; u.uTorch.value[i + 1] = on * (1 + kick); u.uWon.value += on * (1 + 0.6 * kick) / 8; if (on > 0 && arena.visible) halo(Math.sin(TORCH[i]) * WALL, 3.55, arena.position.z + Math.cos(TORCH[i]) * WALL, 1.5 + kick, on * 0.6, kick); }
      hop = Math.max(0, hop - dT * 1.5); joy = Math.max(0, joy - dT); fear = Math.max(0, fear - dT * (v.at === 'fight' ? 0.45 : 2)); look = damp(look, 0, 0.8, dT);
      if (arena.visible) {
        fans.begin(); arms.begin(); const glad = won > 0.15 || joy > 0;
        for (let i = 0; i < 3; i++) {
          const f = FANS[i], b = clock + i * 1.37, scared = !glad && fear > 0.1 && hop < 0.2, beat = Math.abs(Math.sin(b * (glad ? 6.6 : 8.5))), jump = glad ? beat * 0.5 : beat * 0.34 * Math.min(1, hop), shake = scared ? Math.sin(b * 38) * 0.02 : 0, x = Math.sin(f.a) * WALL + shake, zz = Math.cos(f.a) * WALL, squash = scared ? 0.86 : 1 + 0.05 * Math.sin(b * 2.6) + 0.10 * (jump > 0.02 ? jump * 2 - 0.4 : 0);
          // he looks at the hero, now and then at his neighbour
          const aim = Math.atan2(h.x - x, z - arena.position.z - zz), idle = 0.25 * Math.sin(b * 0.9) * (scared ? 0 : 1); let turn = Math.atan2(Math.sin(aim - f.a - Math.PI), Math.cos(aim - f.a - Math.PI)); turn = f.a + Math.PI + Math.max(-0.7, Math.min(0.7, turn)) + idle;
          q.setFromAxisAngle(UP, turn).multiply(roll.setFromAxisAngle(FWD, 0.07 * Math.sin(b * (glad ? 6.6 : 1.8)))); m.compose(p.set(x, 1.24 + jump, zz), q, scale.set(f.size * (2 - squash), f.size * squash, f.size * (2 - squash))); fans.add(m, i, i);
          u.uFan.value[i] = glad || hop > 0.35 ? 1 : scared ? -1 : 0; u.uFanLook.value[i] = Math.sin(b * 0.7);
          for (const a of [-1, 1]) { const lift = glad || hop > 0.2 ? 2.5 + 0.35 * Math.sin(b * 13 + a) : scared ? -2.35 + 0.1 * Math.sin(b * 30) : 0.35 + 0.12 * Math.sin(b * 2 + a); m2.compose(p.set(a * (scared ? 0.42 : 0.47), scared ? 0.42 : 0.52, scared ? 0.26 : 0), roll.setFromAxisAngle(FWD, a * lift), scale.setScalar(1.1)); arms.add(m2.premultiply(m), i, i); }
        }
        fans.end(); arms.end();
      }

      // ───── the gate
      if (v.at === 'gate' || (v.state === 'won' && v.part === 2)) open = Math.min(1, open + dT * 0.62); gate.visible = warm > 0 || (endK > 0 && v.end - z < FAR + 8 && v.end > z - 30); const rise = ease(endK); gate.position.set(0, warm > 0 ? -400 : -11 * (1 - rise), v.end);
      const o = ease(open), swing = o + 0.05 * Math.sin(Math.min(1, open * 1.15) * Math.PI) * o; for (const l of leaves) l.o.rotation.y = -l.s * swing * 1.82; inside.visible = warm > 0 || open > 0.002; beam.visible = warm > 0 || (inside.visible && camera.position.z < v.end - 2); u.uOpen.value = o; u.uGateZ.value = gate.visible ? v.end : 9999;

      // ───── the thief of light: every flame flies off to the end of the road
      for (let i = wisps.length - 1; i >= 0; i--) { const w = wisps[i], k = (w.age += dT) / (theft ? 0.5 : 1.25); if (k >= 1) { wisps[i] = wisps[wisps.length - 1]; wisps.pop(); continue; } for (let j = 0; j < 3; j++) { const t = k - j * 0.035; if (t < 0) break; const e = t * t; if (theft) { halo(lerp(w.x, theft.at.x, e), lerp(w.y, theft.at.y, e) + Math.sin(t * Math.PI) * 1.5, lerp(w.z, theft.at.z, e), 0.5 - 0.1 * j - 0.15 * e, 0.95 * (1 - j * 0.28), 0.4); continue; } halo(w.x * (1 - e), w.y + Math.sin(t * Math.PI) * 2.6 + 5 * e, w.z + (w.from + 105 - w.z) * e, 0.62 - 0.14 * j + e * 1.4, 0.95 * (1 - j * 0.28) * (1 - 0.6 * e), 0.4); } }
      if (theft) halo(theft.at.x, theft.at.y, theft.at.z, 1.2 + 0.1 * Math.sin(night * 40), 0.6 * theft.full, 0.5);
      haloGeo.instanceCount = Math.max(1, halos); if (!halos) haloHow.setXY(0, 0, 0); haloAt.needsUpdate = haloHow.needsUpdate = true;

      // ───── air, dawn, lightning far away
      const aimed = town.bright ? 0.5 : night < 3 ? 0.16 * (1 - ease((night - 0.5) / 1.4)) : 0.6 * share ** 1.5 + 0.04 * v.part + (v.at === 'gate' || v.state === 'won' && v.part === 2 ? 0.33 : 0), quick = fresh || warm > 0;
      dawn = quick ? aimed : damp(dawn, aimed, 0.7, dT); glow = quick ? sum / Math.max(0.001, all) : damp(glow, sum / Math.max(0.001, all), 1.8, dT); const day = clamp01(dawn), near1 = clamp01(glow + 0.25 * share);
      for (const n in MOOD) mood[n as 'haze'].copy(MOOD[n as 'haze'][0]).lerp(MOOD[n as 'haze'][1], near1).lerp(MOOD[n as 'haze'][2], day * 0.8);
      haze.copy(mood.haze); u.uSun.value.copy(mood.sun); u.uUp.value.copy(mood.up); u.uDown.value.copy(mood.down); u.uKey.value.copy(mood.key); u.uDawn.value = day;
      if ((flashIn -= dT) < 0) { step++; flashIn = 5 + 5 * hash(step); flash = 0.8 * (1 - day); const a = (hash(step + 4) - 0.5) * 1.3, e = 0.16 + 0.25 * hash(step + 8); flashAt.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); } flash = damp(flash, 0, 3.2, dT); u.uFlash.value = flash;
      { /* only while he runs, not at the theft; it lifts before the gate */ const want = town.bright || v.at !== 'run' || night < 3 ? 0 : clamp01((v.end - z - 40) / 25) * (1 - gaps.clear); u.uCalm.value = quick ? want : damp(u.uCalm.value, want, 1.6, dT); }
      gaps.update(z, dT, warm > 0);
      { /* clearer air on the avenue */ const clear = v.part === 2 ? 30 : 16; u.uFog.value.x = quick ? clear : damp(u.uFog.value.x, clear, 0.8, dT); }
      sky.position.set(camera.position.x, 0, camera.position.z); away.position.set(0, 0, z); kerbs.position.z = Math.round(z / 13) * 13; ground.position.z = z + 15; const way = clamp01(z / Math.max(1, v.end)); mountain.position.set(-3, -2 - 1.5 * way, 165 - 40 * way); mountain.scale.setScalar(1.5);
      sails.begin(); for (let i = 0; i < hubN; i++) sails.add(m.copy(hubs[i].m).multiply(m2.makeRotationZ(clock * (0.55 + 0.1 * (hubs[i].f % 3)) + hubs[i].f)), 0.3); sails.end(warm > 0);

      // ───── lights: they go with the hero; brighter where the lamps shine
      face += Math.atan2(Math.sin(h.yaw - face), Math.cos(h.yaw - face)) * (1 - Math.exp(-4 * dt)); const f1 = Math.sin(face), f2 = Math.cos(face), lz = Math.round((z + 0.8) * 50) / 50; key.target.position.set(h.x * 0.6, 0.4, lz); key.position.set(h.x * 0.6 - f1 * 5 + f2 * 4.6, 12, lz - f2 * 5 - f1 * 4.6); rim.target.position.set(h.x, 1, z); rim.position.set(h.x + f1 * 10 - f2 * 5, 6, z + f2 * 10 + f1 * 5);
      hemi.color.copy(mood.sky); hemi.groundColor.copy(mood.ground); key.color.set('#E4E4FF').lerp(warmth, 0.7 * day); rim.color.set('#A9D8FF').lerp(warmth, day); hemi.intensity = 0.95 + 0.35 * near1 + 0.35 * day; key.intensity = 1.75 + 0.55 * near1 + 0.3 * day; rim.intensity = 1.5 + 1.1 * near1 + 1.1 * o;
      if (warm > 0) warm--;
    },
  };
  const wokeWant = new Uint8Array(METRES * 2), warmth = new Color('#FFD9CC'), mood = Object.fromEntries(Object.keys(MOOD).map((k) => [k, new Color()])) as Record<keyof typeof MOOD, Color>;
  return town;
};
export default make;
