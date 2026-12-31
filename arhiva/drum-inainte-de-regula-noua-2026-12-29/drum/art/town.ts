/**
 * The old mountain town on the road to the guards (contract: RoadTown in ../look.ts; models: blender/drum_town.py; paint: town-paint.ts).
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
import { clamp01, damp, ease, lerp, loadModel, srgb } from '../../joc/art/load.ts';
import type { RoadTown } from '../look.ts';
import type { Theft } from '../view/cameo.ts';
import { ARENA, ROAD, type Lamp, type RoadEvent, type RoadView } from '../types.ts';
import { groundMaterial } from './town-road.ts';
import { AIR, blank, hash, Herd, LAMPS, LONG, melt, noiseTexture, OUT, paint, SHARP, strip } from './town-paint.ts';

const HALF = ROAD / 2, /** a house every so many units; so many ahead, behind (looking back at the end) */ CELL = 6.6, AHEAD = 14, BACK = 2, BACKWON = 15, /** full models up to here */ NEAR = 21, FAR = 92;
const /** middle of the light; foot of the lamp; front of the houses */ BULB = HALF + 0.24, FOOT = BULB + 0.62, FRONT = HALF + 2, BULB_Y = 3.46, WALL = 7.5, RG = 18.6;
const TORCH = [-2.35, -1.7, -1.1, -0.68, 0.68, 1.1, 1.7, 2.35], FANS = [{ a: 0.88, size: 1.15 }, { a: -0.83, size: 1.2 }, { a: -0.98, size: 0.95 }];
/** Metres that remember their windows: from -40 on. */
const M0 = 40, METRES = 1400, WAVE = 22;
/** The wave: units/s; how far before the hero it runs (he needs three seconds for that: then the street is dark again for the next one); how fast a window wakes, 1/s. */
const SURGE = { speed: 28, reach: 21, wake: 2.5 };
const UP = new Vector3(0, 1, 0), FWD = new Vector3(0, 0, 1);
const S = srgb, two = (a: string, b: string, c: string) => [S(a), S(b), S(c)] as const;
/** Storm; the same street with its lamps lit; dawn. */
const MOOD = {
  haze: two('#352F61', '#403B75', '#BE98BE'), up: two('#686BB6', '#787AC4', '#BBABDD'), down: two('#383060', '#44396C', '#775F8A'), key: two('#50558F', '#5C609C', '#C095AE'), sky: two('#8288D8', '#989EE6', '#D8C4EA'), ground: two('#453C74', '#544880', '#86709A'), sun: two('#8A6AA8', '#A07CB0', '#FFC4B4'),
};
/** Wet strip light on the road, far things. */
interface Wisp { x: number; y: number; z: number; age: number; from: number }

/** More neighbours at the windows than the paint has by itself; they pop up from below when their light comes on. And the fronts take a little more of the warm light. */
const peopled = (m: ShaderMaterial) => {
  for (const [a, b] of [['who < .13 && d', 'who < .30 && d'], ['(q - vec2(.47, .0))', '(q - vec2(.47, -.9 * (1. - t) * (1. - t)))'], ['WARM * home * (.12 + .34 *', 'WARM * home * (.20 + .48 *']]) { if (!m.fragmentShader.includes(a)) console.warn(`town: the paint has no "${a}"`); m.fragmentShader = m.fragmentShader.replace(a, b); }
  return m;
};

const make = async (): Promise<RoadTown> => {
  const base = import.meta.env.BASE_URL, img = (n: string) => new TextureLoader().loadAsync(`${base}img/joc/${n}.webp`).then((t) => { t.colorSpace = SRGBColorSpace; t.wrapS = MirroredRepeatWrapping; t.wrapT = MirroredRepeatWrapping; t.generateMipmaps = false; t.minFilter = LinearFilter; return t; }).catch(() => blank());
  const [near, far, court, isles, storm, dawnSky] = await Promise.all([loadModel('drum/town'), loadModel('drum/town_far'), loadModel('garzi/arena'), loadModel('garzi/arena_far'), img('drum_storm'), img('drum_dawn')]);
  const root = new Group(); root.name = 'drum_town'; const haze = new Color(), lampsTex = strip(SHARP, true), glowTex = strip(LONG, false), sharp = new Float32Array(SHARP * 2), wash = new Float32Array(LONG * 2);
  const u = {
    uT: { value: 0 }, uWind: { value: 0 }, uHaze: { value: haze }, uSun: { value: new Color() }, uFog: { value: new Vector2(16, 90) }, uDawn: { value: 0 }, /** mist at the end of the street, 0..1 (calm() in the paint) */ uCalm: { value: 0 }, /** share of the whole town that is free for good */ uShare: { value: 0 }, uUp: { value: new Color() }, uDown: { value: new Color() }, uKey: { value: new Color() }, uFlash: { value: 0 },
    uLamps: { value: lampsTex }, uGlow: { value: glowTex }, uNoise: { value: noiseTexture() }, /** z of the mini-arena in sight, how far it is there, light of the victory, the ring breathes */ uArena: { value: new Vector4(-999, 0, 0, 0) }, uWon: { value: 0 },
    uTorch: { value: new Array<number>(9).fill(0) }, uFan: { value: [0, 0, 0] }, uFanLook: { value: [0, 0, 0] }, uOpen: { value: 0 }, uGateZ: { value: 9999 }, uGateK: { value: 0 }, uHero: { value: new Vector3() },
    uRoof: { value: [S('#3C7C74'), S('#8A4458'), S('#54619C'), S('#2F6A72')] }, uWall: { value: [S('#9A8AA4'), S('#B09490'), S('#8890B4'), S('#A79BB6')] },
  };
  const put = <T extends Object3D>(o: T, to: Object3D = root, order = 0) => { o.renderOrder = order; o.frustumCulled = o.castShadow = o.receiveShadow = false; to.add(o); return o; };

  // ───────────── the street
  const homes = { value: 0 }, house = peopled(paint('house', { ...u, uShare: homes })), herds: Herd[] = [], herd = (name: string, most: number, m: Material = house) => { const h = new Herd(melt(near, name), m, most); herds.push(h); put(h.mesh); return h; };
  const full = Array.from({ length: 8 }, (_, i) => herd(`house${i}`, 24)), plain = Array.from({ length: 8 }, (_, i) => herd(`house${i}_far`, 40));
  const fences = herd('fence', 90), barrels = herd('barrels', 24), planters = herd('planter', 24), bottles = herd('bottles', 16), bollards = herd('bollard', 80), garlands = herd('garland', 14), washings = herd('washing', 14), sails = herd('sail', 12), laid = herds.slice();
  const lampPaint = paint('lamp', u), lampNear = herd('lamp', 24, lampPaint), lampFar = herd('lamp_far', 60, lampPaint);
  // kerbs: two long stones, cut by the paint
  const kerb = new BufferGeometry(); { const p: number[] = [], n: number[] = [], prof = [[HALF, 0], [HALF, 0.1], [HALF + 0.07, 0.16], [HALF + 0.42, 0.16], [HALF + 0.42, 0]], nor = [[-1, 0], [-0.7, 0.7], [0, 1], [1, 0]]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = prof[i], b = prof[i + 1], q = [[a, -110], [a, 140], [b, 140], [a, -110], [b, 140], [b, -110]] as const; for (const [c, z] of s > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]) { p.push(s * c[0], c[1], z); n.push(s * nor[i][0], nor[i][1], 0); } } const many = p.length / 3; kerb.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); kerb.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); kerb.setAttribute('color', new BufferAttribute(new Float32Array(p.length).fill(1), 3)); kerb.setAttribute('kind', new BufferAttribute(new Float32Array(many), 1)); }
  const kerbs = put(new Mesh(kerb, paint('kerb', u))), ground = put(new Mesh(new PlaneGeometry(80, 250).rotateX(-Math.PI / 2), groundMaterial(u) as MeshLambertMaterial)); ground.receiveShadow = true;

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

  // ───────────── far away: the mountain with the fortress, islands with mills, the sky
  const away = put(new Group()), distant = paint('far', u), mountain = put(new Mesh(melt(far, 'citadel'), distant), away); mountain.rotation.y = Math.PI;
  const MILLS = [[11, 112, 25, 1.1], [-15, 104, 20, 1.25], [27, 96, 23, 1.2]] as const, TOWNS = [[-26, 118, 30, 1.2], [38, 90, 27, 1]] as const, mills = new Herd(melt(isles, 'mill', true), distant, 3), rotors = new Herd(melt(isles, 'rotor', true), distant, 3), towns = new Herd(melt(isles, 'town', true), distant, 2); for (const h of [mills, rotors, towns]) put(h.mesh, away);
  const sky = put(new Mesh(new SphereGeometry(190, 40, 24), new ShaderMaterial({
    uniforms: { ...u, uStorm: { value: storm }, uMorn: { value: dawnSky }, uFl: { value: new Vector3() } }, side: DoubleSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `${AIR} uniform sampler2D uStorm, uMorn; uniform float uT, uFlash; uniform vec3 uFl; varying vec3 vD; void main() { vec3 d = normalize(vD); float az = atan(-d.x, d.z) / 1.5708, el = degrees(asin(clamp(d.y, -1., 1.))); vec2 q = vec2(az + .5, (el + 7.) / 58.);
      float up = smoothstep(.12, .5, q.y); q += vec2(sin(uT * .05 + q.y * 5.), sin(uT * .07 + q.x * 7.)) * .006 * up; vec3 a = texture2D(uStorm, q).rgb, b = texture2D(uMorn, q).rgb; float lum = dot(a, vec3(.3, .5, .2));
      // the storm opens from the horizon upwards, thin places first
      float m = smoothstep(0., .55, uDawn * 1.55 - q.y * .62 + lum * 1.1 - .12) * smoothstep(0., .12, uDawn); vec3 c = mix(a * 1.12, b * mix(.50, .82, uDawn), m);
      float f = max(0., dot(d, uFl)); f *= f; f *= f; f *= f; c += vec3(.42, .38, .85) * uFlash * f * (.05 + 2.4 * lum) * (1. - m); c = mix(c, air(d), 1. - smoothstep(-2.5, 5.5, el)); c = calm(c, d * 90.); gl_FragColor = vec4(c, 1.); ${OUT} }`,
  })), root, -10), flashAt = (sky.material as ShaderMaterial).uniforms.uFl.value as Vector3;

  // ───────────── light in the air: round every lamp and torch, the light that is stolen, small sparks where it has come back
  const HALOS = 96, haloAt = new InstancedBufferAttribute(new Float32Array(HALOS * 4), 4), haloHow = new InstancedBufferAttribute(new Float32Array(HALOS * 2), 2), quad = () => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); return g; }, haloGeo = quad(); haloGeo.setAttribute('at', haloAt); haloGeo.setAttribute('how', haloHow);
  const RIGHT = 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);';
  put(new Mesh(haloGeo, new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 at; attribute vec2 how; varying vec2 vQ; varying float vA, vH; uniform vec2 uFog; void main() { ${RIGHT} vQ = position.xy; vH = how.y; vec3 to = cameraPosition - at.xyz; float d = length(to); vA = how.x * (1. - .85 * smoothstep(uFog.x, uFog.y, d)) * smoothstep(1.5, 5., d); gl_Position = projectionMatrix * viewMatrix * vec4(at.xyz + to / d * .5 + (rt * position.x + up * position.y) * at.w, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vA, vH; void main() { float r = length(vQ), k = max(0., 1. - r); k = k * k * (.55 + .8 * k * k); float star = max(0., 1. - abs(vQ.x) * 14. * (.3 + r)) * max(0., 1. - abs(vQ.y)) + max(0., 1. - abs(vQ.y) * 14. * (.3 + r)) * max(0., 1. - abs(vQ.x)); gl_FragColor = vec4(vec3(.36, .80, 1.) * vA * (k + star * star * .10 * (1. - r) * (1. + vH * 6.)), 1.); ${OUT} }` })), root, 4);
  const SPARKS = 54, sparkGeo = quad(); sparkGeo.instanceCount = SPARKS; sparkGeo.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: SPARKS * 4 }, (_, i) => hash(i * 1.7 + 3)), 4));
  put(new Mesh(sparkGeo, new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 seed; uniform float uT; uniform vec3 uHero; uniform sampler2D uGlow; varying vec2 vQ; varying float vA; varying vec3 vC; void main() { ${RIGHT} vQ = position.xy; float z = mod(seed.x * 44. - uHero.z, 44.) - 6. + uHero.z, s = seed.y < .5 ? -1. : 1., life = fract(uT * (.05 + .07 * seed.z) + seed.w); vec3 p = vec3(s * (3. + 2.4 * seed.z), .3 + 4.6 * life, z) + .35 * sin(uT * vec3(.9, .5, .7) + seed.xyz * 40.); vec4 g = texture2D(uGlow, vec2(z / ${LONG}., .5)); float l = s < 0. ? g.r * 2. + g.b * .5 : g.g * 2. + g.a * .5;
      vC = seed.w < .5 ? vec3(.45, .88, 1.) : vec3(1., .74, .52); vA = min(1., l) * sin(3.14159 * life) * smoothstep(2.5, 6., distance(p, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(p + (rt * position.x + up * position.y) * (.035 + .03 * seed.z), 1.); }`,
    fragmentShader: `varying vec2 vQ; varying float vA; varying vec3 vC; void main() { float k = max(0., 1. - length(vQ)); gl_FragColor = vec4(vC * vA * min(1., k * 2.2) * .9, 1.); ${OUT} }` })), root, 5);

  // ───────────── lights for hero, things and road: one key with the only shadow, a rim from ahead, the sky
  const key = new DirectionalLight('#fff', 2.2), rim = new DirectionalLight('#fff', 1.6), hemi = new HemisphereLight('#fff', '#444', 1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6.5, bottom: -5, near: 1, far: 30 }); root.add(key, key.target, rim, rim.target, hemi);

  // ───────────── what the town remembers
  const m = new Matrix4(), m2 = new Matrix4(), q = new Quaternion(), roll = new Quaternion(), p = new Vector3(), scale = new Vector3(), hubs: { m: Matrix4; f: number }[] = Array.from({ length: 12 }, () => ({ m: new Matrix4(), f: 0 })); let hubN = 0;
  const arenas = [NaN, NaN, NaN], rest = [0, 0, 0], grown = [0, 0, 0]; let endAt = NaN, endRest = 0, endK = 0, laidAt = NaN, laidBack = 0, fresh = true, warm = 3;
  const woke = new Float32Array(METRES * 2), /** seconds since a lamp got light, -1 = dark; its flare; what it shows */ age: number[] = [], pop: number[] = [], shown: number[] = [], wisps: Wisp[] = [], gone = new Set<number>(), /** the waves on their way; metres they have reached; what they gave each lamp */ waves: { from: number; reach: number; age: number }[] = [], kept = new Uint8Array(METRES), given: number[] = []; let lamps: readonly Lamp[] = [], seen: readonly Lamp[] | null = null;
  let clock = 0, night = 9, glow = 0, dawn = 0, flash = 0, flashIn = 4, won = 0, open = 0, hop = 0, joy = 0, fear = 0, look = 0, step = 0, face = 0;
  const wide = (z: number, road: number, more: number) => { let x = road; for (let i = 0; i < 3; i++) { const d = Math.abs(z - arenas[i]), r = ARENA + more, k = grown[i]; if (k > 0 && d < r) x = Math.max(x, lerp(road, Math.sqrt(r * r - d * d), ease(k))); } return x; };
  const inArena = (z: number, r: number) => { for (let i = 0; i < 3; i++) if (grown[i] > 0 && Math.abs(z - arenas[i]) < r) return true; return false; };
  const partAt = (z: number) => z < arenas[0] ? 0 : z < arenas[1] ? 1 : 2;
  const stand = (x: number, y: number, z: number, side: number, sx = 1, sy = 1, sz = 1) => m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, -side * Math.PI / 2), scale.set(sx, sy, sz));
  const lampNearby = (z: number, side: number, r: number) => { for (let i = 0; i < lamps.length; i++) if (-lamps[i].side === side && Math.abs(lamps[i].z - z) < r) return true; return false; };

  /** Puts everything into its place: houses `first` .. first + many. */
  const layout = (first: number, many: number, hero: number, end: number) => {
    for (const h of laid) h.begin(); hubN = 0;
    for (let c = first; c < first + many; c++) for (const side of [-1, 1]) {
      const i = c * 2 + (side > 0 ? 1 : 0) + 700, z = (c + 0.5) * CELL, part = partAt(z), d = hash(i), d2 = hash(i + 0.37), close = Math.abs(z - hero) < NEAR || (z > hero && z - hero < NEAR + 4); if (z + CELL / 2 > end - 3.4) continue;
      let kind = (((c + (side > 0 ? 2 : 0) + Math.floor(c / 4)) % 4) + 4) % 4, back = 0, bare = part === 0 && d2 < 0.1, roof = d, wall = d2;
      if (part === 1) { const k = (((c + (side > 0 ? 2 : 0)) % 4) + 4) % 4; kind = k === 0 ? 4 : k === 1 ? 5 : k === 2 ? (d < 0.5 ? 3 : 2) : 5; bare = k === 3; roof = d < 0.7 ? 0.1 * d : 0.9; }
      if (part === 2) { const k = (((c + (side > 0 ? 1 : 0)) % 4) + 4) % 4; bare = k === 1; kind = k === 0 ? 6 : k === 2 ? 7 : d < 0.5 ? 5 : 6; back = 2.4; roof = kind === 7 ? 0.36 : 0.62 + 0.38 * d; wall = 0.6 + 0.4 * d2; }
      const from = FRONT + back, x = Math.max(wide(z - 3, from, 2.1), wide(z, from, 2.1), wide(z + 3, from, 2.1)) + (part === 2 ? 0 : 0.35 * d2);
      if (!bare) { const tall = part === 0 ? 0.9 + 0.26 * hash(i + 0.7) : 0.95 + 0.14 * d; stand(side * x, 0, z, side, 1, tall, 1); (close ? full : plain)[kind].add(m, hash(i + 0.11), roof, wall, 0); if (kind === 4 && hubN < hubs.length) { hubs[hubN].m.compose(p.set(side * (x + 2.4), 6.6 * tall, z - 2.05), q.setFromAxisAngle(UP, Math.PI), scale.setScalar(1.05)); hubs[hubN++].f = d * 9; } }
      // a second row, only as an outline
      if (part === 0 || (part === 1 && d < 0.6 && !bare) || (part === 2 && d2 < 0.35)) { const s2 = 1.1 + 0.35 * hash(i + 0.9); stand(side * (x + 7.6 + 2.5 * d2), -0.3, z + 2 * (d - 0.5), side, s2, s2, s2); plain[part === 2 ? 6 : part === 1 ? 5 : (kind + 1) % 4].add(m, hash(i + 0.53), hash(i + 0.21), d, 1); }
      // balustrades: along the whole avenue, and where the mill quarter looks out into the valley
      if ((part === 2 || (bare && part === 1)) && z - hero < 70) for (const o of [-1.65, 1.65]) if (!inArena(z + o, ARENA + 2.4)) { stand(side * (HALF + 1.62), 0, z + o, side); fences.add(m, hash(i + o), 0.5, 0.5, 0.25); }
      if (z - hero > 62) continue;
      // things at the edge, so that one feels how fast he runs
      if (!inArena(z, ARENA + 3.2)) {
        const zz = z + 3.0 * (hash(i + 0.6) - 0.5), px = side * (HALF + 1.42), e = hash(i + 0.83); if (part < 2 && !(bare && part === 1) && !lampNearby(zz, side, 1.3)) { stand(px, 0, zz, side, 1, 1, 1); if (e < 0.34) barrels.add(m, d, d, d); else if (e < 0.66) planters.add(m, d, d, d); else if (part === 0 && e < 0.86) bottles.add(m, d, d, d, 0.25); }
        if (part === 2 && e < 0.4) { stand(side * (HALF + 3), 0, z, side, 1.2, 1.3, 1.2); planters.add(m, d, d, d); }
        if (part < 2 && z - hero < 48) for (const o of [-1.65, 1.65]) { stand(side * (HALF + 0.72), 0, z + o, side); bollards.add(m); }
      }
      if (side > 0 && !inArena(z, ARENA + 3) && z < end - 14) { const a = q.setFromAxisAngle(UP, (d - 0.5) * 0.24); /* high: never across the face of a moth */ m.compose(p.set(0, (part < 2 ? 1.2 : 0.3) + 0.5 * d2, z + 1), a, scale.setScalar(1)); if (part === 0 && c % 3 === 0) garlands.add(m, d, 0, 0, 0.25); else if ((part === 1 && c % 3 === 0) || (part === 0 && c % 6 === 1)) washings.add(m, d); else if (part === 2 && c % 4 === 0) { m.compose(p.set(0, 0.5, z), a, scale.set(1.0, 1, 1)); garlands.add(m, d, 0, 0, 0.25); } }
    }
    for (const h of laid) if (h !== sails) h.end(warm > 0);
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
  let halos = 0; const halo = (x: number, y: number, z: number, size: number, k: number, hot = 0) => { if (halos >= HALOS || k < 0.01) return; haloAt.setXYZW(halos, x, y, z, size); haloHow.setXY(halos++, k, hot); };

  const town: RoadTown = {
    root, haze, fog: { near: 16, far: 90 }, bright: false, get open() { return open; },
    bulb(index, out) { const l = lamps[index]; if (!l) return false; spot(l, out); return Math.abs(l.z - u.uHero.value.z) < FAR; },
    reset() { fresh = true; woke.fill(0); age.length = pop.length = shown.length = wisps.length = waves.length = given.length = 0; kept.fill(0); gone.clear(); seen = null; rest.fill(0); grown.fill(0); arenas.fill(NaN); endRest = endK = open = won = hop = joy = fear = flash = 0; laidAt = NaN; night = 9; floor = -1; },
    onEvent(e: RoadEvent, v: RoadView) {
      switch (e.type) {
        case 'part': if (e.index === 0 && v.at === 'run' && v.stats.seconds < 1 && v.hero.z < 3) { night = 0; gone.clear(); } break;
        case 'cut': if (e.kind === 'web' || e.kind === 'lantern') waves.push({ from: v.hero.z - 2, reach: 2 + SURGE.reach * (e.kind === 'web' ? 1 : (e.nth / e.of) ** 0.7), age: 0 }); break;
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
      endRest = v.end === endAt ? endRest + 1 : 0; endAt = v.end; endK = endRest < 2 ? 0 : fresh || v.end - z > FAR ? 1 : Math.min(1, endK + dT * 1.3); if (endRest === 2) grow = true; if (rest[0] > 2) fresh = false;
      const back = v.state === 'won' && v.part === 2 ? BACKWON : BACK, first = Math.floor(z / CELL); if (first !== laidAt || back !== laidBack || grow || warm > 0) { laidAt = first; laidBack = back; layout(first - back, (back === BACK ? AHEAD : 4) + back, z, endRest > 1 ? v.end : 1e9); }

      // ───── lamps: light, flare, how long they have been shining
      const goal = town.bright ? 1 : freed(v); share = fresh || warm > 0 ? goal : damp(share, goal, 1.1, dT); u.uShare.value = share; homes.value = town.bright ? 1 : clamp01((share - 0.6) / 0.4);
      night += dT; let sum = 0, all = 0; sharp.fill(0); wash.fill(0); halos = 0; lampNear.begin(); lampFar.begin(); const lo = z - (back === BACK ? 24 : 98), hi = z + (back === BACK ? 98 : 24);
      for (let i = waves.length - 1; i >= 0; i--) { const s = waves[i]; s.age += dT; const run = Math.min(s.reach, s.age * SURGE.speed); for (let j = Math.max(0, Math.floor(s.from) + M0); j < Math.min(METRES, s.from + run + M0); j++) kept[j] = 1; if (run >= s.reach) waves.splice(i, 1); }
      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i], gift = given[i] = kept[Math.floor(l.z) + M0] ? Math.min(1, (given[i] ?? 0) + dT * 6) : 0, k = Math.max(shows(l, z), gift), w = Math.exp(-(((l.z - z - 8) / 20) ** 2)); if (shown[i] === undefined) { shown[i] = k; age[i] = k > 0.5 ? 9 : -1; pop[i] = 0; }
        if (k > 0.02 && age[i] < 0) { age[i] = 0; pop[i] = 1; } else if (k <= 0.02) age[i] = -1; if (age[i] >= 0) age[i] += dT;
        if (night < 3 && k < 0.6 && l.lit < 0.5 && !gone.has(i) && l.z > z - 6) { gone.add(i); if (wisps.length < 22) { spot(l, p); wisps.push({ x: p.x, y: p.y, z: p.z, age: 0, from: z }); } }
        shown[i] = k; pop[i] = pop[i] > 0.002 ? pop[i] * Math.exp(-dT * 3.2) : 0; sum += k * w; all += w; if (l.z < lo || l.z > hi) continue;
        const side = -l.side, a = Math.max(0, age[i]), swell = k > 0.02 && a < 0.7 ? Math.sin(a / 0.7 * Math.PI) * 0.35 : 0, stays = 0.62 * clamp01((homes.value * 0.8 - hash(i * 1.7 + 3)) * 12), light = Math.max(stays, k * (1 + swell) + pop[i] * 0.55 * k); spot(l, p); const bx = p.x, c = side > 0 ? 1 : 0;
        if (light > 0.01) {
          const s0 = Math.floor(l.z * SHARP / LONG); for (let j = s0 - 4; j <= s0 + 5; j++) { const e = (j + 0.5) * LONG / SHARP - l.z; sharp[(((j % SHARP) + SHARP) % SHARP) * 2 + c] += light * Math.exp(-e * e * 5); }
          const w0 = Math.floor(l.z); for (let j = w0 - 7; j <= w0 + 8; j++) { const e = j + 0.5 - l.z, n = (((j % LONG) + LONG) % LONG) * 2; wash[n + c] += light * Math.exp(-e * e / 9); wash[n + 1 - c] += 0.14 * light * Math.exp(-e * e / 16); }
          halo(bx, BULB_Y, l.z, 0.85 + 0.5 * k + 1.0 * pop[i], light * 0.46 * Math.min(1, 14 / Math.max(6, Math.abs(l.z - z))) * (1 - 0.45 * dawn), pop[i]);
        }
        const big = Math.abs(l.z - z) < 17, foot = bx + side * 0.62; stand(foot, 0, l.z, side); (big ? lampNear : lampFar).add(m, 0, 0, 0, light);
      }
      lampNear.end(warm > 0); lampFar.end(warm > 0);

      // ───── windows: a lamp wakes its neighbours, the wave everybody
      const whole = town.bright || (v.part === 2 && (v.at === 'gate' || v.state === 'won')), g = glowTex.image.data as Uint8Array, from = Math.max(-M0, Math.floor(lo)), to = Math.min(METRES - M0 - 1, Math.ceil(hi));
      for (let c = 0; c < 2; c++) {
        const side = c ? 1 : -1; for (let j = from; j <= to; j++) wokeWant[(j + M0) * 2 + c] = whole || kept[j + M0] ? 1 : 0;
        if (!whole) for (let i = 0; i < lamps.length; i++) { const l = lamps[i]; if (l.z < lo - 9 || l.z > hi + 9 || shown[i] < 0.25) continue; const own = -l.side === side, reach = Math.min(night < 3 ? (own ? 9.5 : 6.5) : own ? 3.5 : -1, age[i] * WAVE - (own ? 0 : 4)); if (reach < 0) continue; for (let j = Math.max(from, Math.ceil(l.z - reach)); j <= Math.min(to, l.z + reach); j++) wokeWant[(j + M0) * 2 + c] = 1; }
        for (let j = from; j <= to; j++) { const n = (j + M0) * 2 + c, k = woke[n] = warm > 0 || fresh || town.bright ? wokeWant[n] : wokeWant[n] ? Math.min(1, woke[n] + dT * SURGE.wake) : Math.max(0, woke[n] - dT * 4); g[(((j % LONG) + LONG) % LONG) * 4 + 2 + c] = k * 255; }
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
      { /* only while he runs, not at the theft; it lifts before the gate */ const want = town.bright || v.at !== 'run' || night < 3 ? 0 : clamp01((v.end - z - 40) / 25); u.uCalm.value = quick ? want : damp(u.uCalm.value, want, 1.6, dT); }
      sky.position.set(camera.position.x, 0, camera.position.z); away.position.set(0, 0, z); kerbs.position.z = Math.round(z / 13) * 13; ground.position.z = z + 15; const way = clamp01(z / Math.max(1, v.end)); mountain.position.set(-3, -2 - 1.5 * way, 165 - 40 * way); mountain.scale.setScalar(1.5);
      mills.begin(); rotors.begin(); towns.begin();
      MILLS.forEach(([a, r, y, k], i) => { const an = a * Math.PI / 180, bob = Math.sin(clock * 0.35 + i * 2) * 0.5; m.compose(p.set(-Math.sin(an) * r, y + bob, Math.cos(an) * r), q.setFromAxisAngle(UP, Math.PI + an * 0.4), scale.setScalar(k)); mills.add(m); rotors.add(m2.makeRotationZ(-clock * (0.6 + 0.12 * i) - i).setPosition(1.9, 6.6, 0.95).premultiply(m)); });
      TOWNS.forEach(([a, r, y, k], i) => { const an = a * Math.PI / 180; m.compose(p.set(-Math.sin(an) * r, y + Math.sin(clock * 0.3 + i * 3) * 0.5, Math.cos(an) * r), q.setFromAxisAngle(UP, Math.PI + an * 0.4), scale.setScalar(k)); towns.add(m); }); mills.end(); rotors.end(); towns.end();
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
