/**
 * The place of the duels (docs/GARZI.md, blender/garzi_arena.py): a round court over storm clouds, four gates under a scorpion's tail, the boss beyond them.
 *
 * HOW IT KEEPS UP WITH A FIGHT THAT WANDERS (measured, 20 games: yaw turns up to 360 degrees in a round; the rules pull the fight back to the origin at 1-4 units/s all the time)
 *   court  the floor. Goes along with that pull, so that nobody's feet slide; comes back under the fight while they move fast anyway.
 *   wheel  walls, gates, clouds, far islands: four equal quarters round the court; it turns slowly (never more than 45 degrees) until a gate is behind the guard.
 *   ride   between two rounds: the gate opens, the round stone under the fighters lifts off with them, through the gate and the light into the next court (RIDE).
 * Everything behind the fighters has painted light and haze of its own (uniforms, one Look per round, blended); only the floor and the fighters use the lights.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DataTexture, DirectionalLight, DoubleSide, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Material, Matrix4, Mesh, MeshLambertMaterial, MirroredRepeatWrapping, PlaneGeometry, RepeatWrapping, RGBAFormat, RingGeometry, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, type Camera, type IUniform, type Object3D,
} from 'three';
import { clamp01, damp, ease, loadModel, srgb, type Model } from '../../joc/art/load.ts';
import type { GuardsArena } from '../look.ts';
import type { GuardsEvent, GuardsView } from '../types.ts';

const RAD = Math.PI / 180, QUARTER = Math.PI / 2, RG = 18.6, FLOOR = 15.62, DAIS = 7, HALF = 3.7, BOSS = 45;
/** Seconds of the ride: turning towards the gate; under way; in the light of the gate (here one court becomes the next); there. */
const RIDE = { turn: 0.42, off: 0.26, light: 1.14, end: 2.05 } as const;
type Round = 0 | 1 | 2 | 3;

/** What a round looks like. Colours as on the screen; numbers = strength. */
interface Look {
  /** Sky: how much of the painting's own colours is replaced; clouds dark, clouds light, the break. */ grade: number; low: Color; high: Color; sun: Color;
  /** Air before far things; light on stone from above, from below, from the court. */ haze: Color; up: Color; down: Color; front: Color;
  stone: Color; panel: Color; banner: Color; floor: Color; inlay: Color; mist: Color;
  key: Color; rim: Color; sky: Color; ground: Color; keyK: number; rimK: number; skyK: number;
  lamp: number; /** sky straight ahead: darker and greyer, so that warm things of the fight stand out */ hush: number; fire: number; crack: number; wet: number; /** gates, 0..1 */ open: number; /** the one who waits */ boss: number; eyes: number; /** seconds between two flashes, 0 = none */ storm: number;
}
const S = srgb, L = (o: Record<keyof Look, string | number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? S(v) : v])) as unknown as Look;
const LOOKS: readonly Look[] = [
  L({ grade: 0.12, low: '#2A2A58', high: '#8D7AB4', sun: '#FFB45C', haze: '#6E5F92', up: '#9C96D0', down: '#4C4064', front: '#C99A74', stone: '#FFFFFF', panel: '#5C5470', banner: '#1F6B52', floor: '#9A92A6', inlay: '#B58248', mist: '#E9B58C',
    key: '#FFE6C4', rim: '#FFB255', sky: '#A9A6E6', ground: '#5A4A60', keyK: 2.5, rimK: 2.7, skyK: 0.85, lamp: 0.8, hush: 1, fire: 0, crack: 0, wet: 0.35, open: 0, boss: 0, eyes: 0, storm: 0 }),
  L({ grade: 0.5, low: '#3A2450', high: '#A8748E', sun: '#FF9440', haze: '#7A5470', up: '#A88CB4', down: '#5C3A48', front: '#D88A58', stone: '#FFF0E4', panel: '#6E3444', banner: '#7A2A3C', floor: '#837D88', inlay: '#AE763E', mist: '#D9986E',
    key: '#FFDCB4', rim: '#FF9A40', sky: '#B09CCC', ground: '#6A4444', keyK: 2.5, rimK: 2.9, skyK: 0.8, lamp: 1, hush: 0.25, fire: 1, crack: 1, wet: 0.1, open: 0, boss: 0, eyes: 0, storm: 0 }),
  L({ grade: 0.86, low: '#141C44', high: '#5A6CB2', sun: '#E8B27A', haze: '#3C4A84', up: '#7C90DA', down: '#2C3058', front: '#8088B4', stone: '#E6EAFF', panel: '#4A4680', banner: '#5A2C92', floor: '#8488A2', inlay: '#B88A4A', mist: '#8A92CC',
    key: '#DCE2FF', rim: '#C4B2FF', sky: '#90A4EE', ground: '#3C3E64', keyK: 2.4, rimK: 2.6, skyK: 0.85, lamp: 1.05, hush: 0, fire: 0, crack: 0.12, wet: 0.7, open: 0.6, boss: 0.95, eyes: 0.5, storm: 7 }),
  L({ grade: 0.95, low: '#0C1434', high: '#3E5AA0', sun: '#8FD8FF', haze: '#263C70', up: '#6484D0', down: '#1E2448', front: '#6C7CB0', stone: '#DCE8FF', panel: '#2E3C70', banner: '#7A2440', floor: '#747C98', inlay: '#D09A44', mist: '#7FAED6',
    key: '#DDEBFF', rim: '#9CDCFF', sky: '#7C98EC', ground: '#33385C', keyK: 2.4, rimK: 2.8, skyK: 0.8, lamp: 1, hush: 0.2, fire: 0.5, crack: 0.25, wet: 0.9, open: 1, boss: 1, eyes: 1, storm: 4.5 }),
];

const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/** The smallest turn that brings one of the four gates to a. */
const toGate = (a: number) => a - Math.round(a / QUARTER) * QUARTER;

/** Tileable: R broad noise, G fine noise, B patches, A distance to the nearest crack between irregular stones. */
function noiseTexture() {
  const N = 512, out = new Uint8Array(N * N * 4), layer = (seed: number, w0: number, oct: number, at: number) => {
    const r = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, amp *= 0.5) {
      const w = w0 << o, rnd = dice(seed + o * 17), g = Float32Array.from({ length: w * w }, rnd); sum += amp;
      for (let y = 0; y < N; y++) { const fy = y / N * w, y0 = fy | 0, b = fy - y0, v = b * b * (3 - 2 * b), a0 = y0 * w, a1 = (y0 + 1) % w * w; for (let x = 0; x < N; x++) { const fx = x / N * w, x0 = fx | 0, a = fx - x0, u = a * a * (3 - 2 * a), x1 = (x0 + 1) % w; r[y * N + x] += amp * ((g[a0 + x0] * (1 - u) + g[a0 + x1] * u) * (1 - v) + (g[a1 + x0] * (1 - u) + g[a1 + x1] * u) * v); } }
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + at] = clamp01((r[i] / sum - 0.5) * 1.7 + 0.5) * 255; return r;
  };
  const broad = layer(11, 5, 5, 0); layer(23, 24, 4, 1); layer(37, 4, 4, 2);
  const G = 5, rnd = dice(71), px = Float32Array.from({ length: G * G }, () => 0.15 + 0.7 * rnd()), py = Float32Array.from({ length: G * G }, () => 0.15 + 0.7 * rnd());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const w = (broad[y * N + x] - 1) * 0.35, X = x / N * G + w, Y = y / N * G - w, cx = Math.floor(X), cy = Math.floor(Y); let a = 9, b = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = ((cy + j + G) % G) * G + (cx + i + G) % G, dx = cx + i + px[k] - X, dy = cy + j + py[k] - Y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    out[(y * N + x) * 4 + 3] = clamp01((b - a) * 2.2) * 255;
  }
  const t = new DataTexture(out, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Two billowing clouds side by side: red = light, alpha = shape (as in src/act/art/arena.ts). */
function puffTexture() {
  const W = 512, H = 160, e = document.createElement('canvas'), c = e.getContext('2d')!, rnd = dice(53); e.width = W; e.height = H;
  for (const x0 of [128, 384]) for (let i = 0; i < 46; i++) {
    const k = i / 46, a = (rnd() - 0.5) * 2, x = x0 + a * (74 + 22 * k), r = (15 + rnd() * 17) * (1.15 - 0.55 * Math.abs(a)), y = 118 - (1 - a * a) * 62 * (1 - k) * (0.55 + 0.45 * rnd()) - r * 0.25, l = 105 + 60 * (1 - k) + rnd() * 25;
    const g = c.createRadialGradient(x, y - r * 0.42, r * 0.1, x, y, r); g.addColorStop(0, `rgba(${l + 78},0,0,1)`); g.addColorStop(0.5, `rgba(${l + 34},0,0,1)`); g.addColorStop(0.82, `rgba(${l + 2},0,0,.95)`); g.addColorStop(1, `rgba(${l - 8},0,0,0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.globalCompositeOperation = 'destination-in'; const f = c.createLinearGradient(0, 78, 0, 146); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(0, 0, W, H); return new CanvasTexture(e);
}
/** Signs of the four rounds, white on nothing: lantern over a lance, hammer, clef, the scorpion's sting. */
function signs() {
  const e = document.createElement('canvas'), c = e.getContext('2d')!; e.width = 1024; e.height = 256; c.strokeStyle = c.fillStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
  const at = (i: number, f: () => void) => { c.save(); c.translate(i * 256 + 128, 128); f(); c.restore(); }, path = (d: string, w = 0) => { const p = new Path2D(d); if (w) { c.lineWidth = w; c.stroke(p); } else c.fill(p); };
  at(0, () => {
    path('M-92 100L70 -62', 15); path('M112 -112L96 -54L76 -68L62 -88Z');
    // a clear rim round the lantern, so that the lance passes behind it
    const roof = 'M0 -98L68 -42H-68Z', body = 'M-54 -36H54L40 62H-40Z', foot = 'M-50 64H50V84H-50Z';
    c.globalCompositeOperation = 'destination-out'; for (const d of [roof, body, foot]) { path(d, 26); path(d); } c.globalCompositeOperation = 'source-over';
    for (const d of [roof, body, foot]) path(d); path(roof, 8); c.beginPath(); c.arc(0, -100, 11, 0, 7); c.fill();
    c.globalCompositeOperation = 'destination-out'; path('M-37 -22H37L28 48H-28Z'); c.globalCompositeOperation = 'source-over';
    path('M2 -20C6 0 25 10 23 27C21 42 11 48 0 48C-13 48 -23 40 -22 26C-21 14 -13 10 -11 0C-6 6 -5 10 -3 14C2 6 5 -6 2 -20Z');
  });
  at(1, () => { path('M-74 -84H74L88 -66V-24L74 -8H-74L-88 -24V-66Z'); path('M-13 4H13V96H-13Z'); });
  at(2, () => path('M2 34C-22 34 -22 4 4 2C36 0 44 46 6 54C-44 60 -52 4 -16 -22C16 -46 34 -66 24 -92C12 -112 -8 -84 -4 -56L14 72C18 102 -20 106 -24 84', 15));
  at(3, () => { path('M-58 84C-92 20 -70 -62 -6 -78C34 -86 62 -62 58 -34', 26); path('M36 -40L82 -44L48 22Z'); });
  const t = new CanvasTexture(e); t.anisotropy = 4; return t;
}

/** Everything of a node in one geometry; `kind` says what it is made of: 0 stone, 1 bronze, 2 takes the colour of the round, 3 light. */
function melt(m: Model, name: string) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], kind: number[] = [], KIND: Record<string, number> = { metal: 1, gloss: 2, glow: 3 };
  m.part(name).traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, a = g.attributes;
    for (let i = 0; i < a.position.count; i++) { pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); kind.push(k); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 1)); g.computeBoundingSphere(); return g;
}

/** Colour of the air towards a direction (of the wheel): brighter towards every gate, because the light leads there. */
const AIR = `
  uniform vec3 uHaze, uSun, uMist; uniform float uVeil; uniform vec2 uTurn, uMid;
  float toGates(vec2 d) { d = vec2(d.x * uTurn.y - d.y * uTurn.x, d.x * uTurn.x + d.y * uTurn.y); float c = d.x * d.x - d.y * d.y, s = 2. * d.x * d.y; float k = .5 + .5 * (c * c - s * s); return k * k; }
  vec3 air(vec3 v) { return uHaze * .78 + uSun * .20 * toGates(normalize(v.xz)); }
  vec3 veil(vec3 c, float far) { return mix(c, uMist, uVeil * smoothstep(4., 15., far)); }`;
const OUT = '\n#include <colorspace_fragment>\n';

const make = async (): Promise<GuardsArena> => {
  const base = import.meta.env.BASE_URL, [near, far, sky] = await Promise.all([loadModel('garzi/arena'), loadModel('garzi/arena_far'), new TextureLoader().loadAsync(`${base}img/joc/garzi_sky.webp`).catch(() => null)]);
  const root = new Group(), court = new Group(), wheel = new Group(), rnd = dice(97), now: Look = { ...LOOKS[0] }; root.name = 'garzi_arena'; root.add(court, wheel);
  for (const k in now) if ((now[k as 'low'] as Color).isColor) now[k as 'low'] = now[k as 'low'].clone();
  const u = {
    uT: { value: 0 }, uNoise: { value: noiseTexture() } as IUniform, uWind: { value: 0 }, uGust: { value: 0 }, uFlap: { value: 0 }, uVeil: { value: 0 }, uGate: { value: 0 }, uTurn: { value: new Vector2(0, 1) }, uMid: { value: new Vector2() }, uCourt: { value: new Vector4(0, 0, 0, 1) },
    uHaze: { value: now.haze }, uSun: { value: now.sun }, uMist: { value: now.mist }, uLow: { value: now.low }, uHigh: { value: now.high }, uGrade: { value: 0 }, uUp: { value: now.up }, uDown: { value: now.down }, uFront: { value: now.front }, uStone: { value: now.stone }, uPanel: { value: now.panel }, uBanner: { value: now.banner }, uInlay: { value: now.inlay },
    uLamp: { value: 1 }, uHush: { value: 0 }, uFire: { value: 0 }, uCrack: { value: 0 }, uWet: { value: 0 }, uOpen: { value: 0 }, uFlash: { value: 0 }, uBolt: { value: 0 }, uSeed: { value: 0 }, uCheer: { value: 0 }, uSign: { value: 0 }, uSky: { value: 0 },
    /** The stone that rides: x, z, radius of the hole it leaves in the court (0 = none), its light. */ uDais: { value: new Vector4(0, 0, 0, 0) },
    /** Blows on the floor, in the court's own coordinates: x, z, age, size. */ uHits: { value: [0, 1, 2].map(() => new Vector4(0, 0, 99, 1)) }, uPulse: { value: new Vector4(0, 0, 99, 0) }, uFeet: { value: [0, 1, 2].map(() => new Vector4(0, 0, 0, 1)) },
    uBoss: { value: 0 }, uEyes: { value: 0 }, uBlast: { value: new Vector4(0, 0, 99, 1) }, uCalm: { value: new Vector2() },
  };
  const own = (...n: (keyof typeof u)[]) => Object.fromEntries(n.map((k) => [k, u[k]])), AIRS = ['uHaze', 'uSun', 'uMist', 'uVeil', 'uTurn', 'uMid'] as const;
  const put = <T extends Mesh>(o: T, to: Group, order = 0) => { o.renderOrder = order; o.castShadow = o.receiveShadow = false; to.add(o); return o; };

  // ───────────── the floor: one flat disc; stones, joints, bronze, cracks and wetness are drawn in its own coordinates
  const floorMat = (dais: boolean) => {
    const m = new MeshLambertMaterial({ color: '#ffffff' });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, own(...AIRS, 'uNoise', 'uT', 'uInlay', 'uCrack', 'uWet', 'uOpen', 'uDais', 'uHits', 'uPulse', 'uFeet', 'uLamp', 'uFlash', 'uCourt'));
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec2 vP;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz; vP = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vAt; varying vec2 vP; uniform sampler2D uNoise; uniform float uT, uCrack, uWet, uOpen, uLamp, uFlash; uniform vec3 uInlay; uniform vec4 uDais, uHits[3], uPulse, uFeet[3], uCourt; ${AIR}
          float h2(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); }
          float shine_, joint_, metal_;`)
        .replace('#include <color_fragment>', `
          float off = distance(vAt.xz, uDais.xy); ${dais ? 'if (off > uDais.z) discard;' : 'if (off < uDais.z) discard;'}
          float rho = length(vP), ang = atan(vP.x, vP.y), px = max(length(dFdx(vP)), length(dFdy(vP))), thin = 1. / (1. + px * 14.);
          vec4 n1 = texture2D(uNoise, vP * .055), n2 = texture2D(uNoise, vP.yx * .23);
          // rows of stones; between them bands of bronze
          float r0 = 0., r1 = 1.55, many = 1.;
          if (rho > 14.) { r0 = 14.; r1 = 15.75; many = 40.; } else if (rho > 12.2) { r0 = 12.2; r1 = 14.; many = 32.; } else if (rho > 10.3) { r0 = 10.3; r1 = 12.2; many = 32.; } else if (rho > 9.9) { r0 = 9.9; r1 = 10.3; many = 16.; }
          else if (rho > 8.2) { r0 = 8.2; r1 = 9.9; many = 24.; } else if (rho > 6.6) { r0 = 6.6; r1 = 8.2; many = 24.; } else if (rho > 5.1) { r0 = 5.1; r1 = 6.6; many = 16.; } else if (rho > 4.5) { r0 = 4.5; r1 = 5.1; many = 12.; }
          else if (rho > 3.1) { r0 = 3.1; r1 = 4.5; many = 12.; } else if (rho > 1.75) { r0 = 1.75; r1 = 3.1; many = 8.; } else if (rho > 1.55) { r0 = 1.55; r1 = 1.75; many = 1.; }
          float band = (r0 == 4.5 || r0 == 9.9 || r0 == 1.55) ? 1. : 0., turn_ = ang / 6.28318 * many + fract(r0 * 3.7) * step(band, .5), cell = floor(turn_), across = (fract(turn_) - .5) * 6.28318 / many * rho, wide = 3.14159 / many * rho;
          float dr = min(rho - r0, r1 - rho), da = many > 1.5 ? wide - abs(across) : 9., gap = .028 + .012 * n2.g, d = min(dr, da);
          float tone = h2(vec2(cell + (cell < 0. ? many : 0.), r0));
          joint_ = 1. - smoothstep(gap, gap + .02 + px * 1.3, d); joint_ *= thin;
          // worn edges catch the light on one side and lose it on the other
          vec2 out2 = vP / max(rho, .01), side2 = vec2(out2.y, -out2.x), edge = dr < da ? out2 * (rho - r0 < r1 - rho ? -1. : 1.) : side2 * sign(across);
          float slope = dot(edge, normalize(vec2(-.6, .8))) * (1. - smoothstep(gap + .02, gap + .11, d)) * (1. - joint_) * thin;
          vec3 stone = vec3(.235, .222, .27) * (.86 + .30 * tone) * (.89 + .23 * n1.r) * (.91 + .18 * n2.g); stone = mix(stone, stone * vec3(1.12, 1.04, .94), step(.72, tone));
          vec3 bronze = uInlay * (.42 + .30 * n1.g + .16 * n2.r); metal_ = band * (1. - joint_);
          // eight spokes in the outer part, bolts around the big ring
          float spoke = abs(fract(ang / .785398 + .5) - .5) * .785398 * rho, sp = (1. - smoothstep(.10, .10 + px * 1.5, spoke)) * step(10.3, rho); metal_ = max(metal_, sp);
          vec3 c = mix(stone, bronze, metal_); c *= 1. + slope * (.55 + .5 * metal_); c *= 1. - .62 * joint_;
          float ba = (fract(ang / .523599 + .5) - .5) * .523599; vec2 bp = vec2(sin(ba) * rho, cos(ba) * rho - 5.62); float bo = length(bp);
          c *= 1. - .5 * (1. - smoothstep(.21, .34, bo)) * smoothstep(.17, .2, bo); float head = 1. - smoothstep(.19, .19 + px * 1.5, bo); c = mix(c, uInlay * (.50 + .8 * clamp(dot(bp, vec2(-.6, .9)) * 2.4, -.35, .5)), head); metal_ = max(metal_, head);
          // cracks of the round; fresh ones where the hammer fell
          float cr = texture2D(uNoise, vP * .105).a, patch_ = smoothstep(.46, .68, n1.b), cw = .10 * uCrack * patch_ * (1. - .8 * metal_), crack = (1. - smoothstep(cw * .5, cw * .5 + .02 + px * .5, cr)) * smoothstep(.0, .05, cw);
          float lit = smoothstep(cw * .5 + .02, cw * .5 + .05, cr) * (1. - smoothstep(cw * .5 + .05, cw * .5 + .12, cr)) * smoothstep(.0, .05, cw); float fresh = 0.;
          for (int i = 0; i < 3; i++) { vec4 h = uHits[i]; if (h.z > 9.) continue; vec2 q = vP - h.xy; float r = length(q); if (r > h.w) continue;
            float a = atan(q.x, q.y) + (texture2D(uNoise, q * .07 + h.xy * .1).r - .5) * 1.3, n = 9., f = abs(fract(a / 6.28318 * n) - .5) / n * 6.28318 * r, len = h.w * (.55 + .45 * h2(vec2(floor(a / 6.28318 * n), h.x)));
            float grow = min(1., h.z * 9.), w = .055 * (1. - r / (len * grow + .01)); float k = (1. - smoothstep(w, w + .015 + px, f)) * step(0., w); float dent = 1. - smoothstep(.25, .75, r);
            float old = 1. - smoothstep(4., 9., h.z); crack = max(crack, max(k, dent * .45) * old); fresh += exp(-h.z * 3.) * (1. - smoothstep(0., h.w, r)); }
          c *= 1. + .35 * lit * uCrack; c *= 1. - .64 * crack;
          float wet = smoothstep(.50, .70, n1.b * .6 + n2.r * .4) * uWet; c *= 1. - .25 * wet;
          // calmer and darker towards the wall; soft dark under every pair of feet
          c *= mix(1.08, .74, smoothstep(5., 14., rho)); float foot = 1.;
          for (int i = 0; i < 3; i++) { vec4 f = uFeet[i]; float q = length(vAt.xz - f.xy) / f.w; foot *= 1. - f.z * smoothstep(1., .1, q); } c *= foot;
          diffuseColor.rgb *= c; shine_ = (.20 + .9 * wet + .8 * metal_) * (1. - joint_) * (1. - crack) * foot;`)
        .replace('#include <emissivemap_fragment>', `
          vec3 v = vAt - cameraPosition; float dist = length(v); v /= dist; float graze = 1. + v.y; graze *= graze; vec2 vd = normalize(v.xz), ground = vAt.xz - uMid; float rg = length(ground), gates = toGates(ground / max(rg, .01));
          totalEmissiveRadiance += (air(v) * .9 + uSun * .55 * pow(toGates(vd), 4.)) * graze * shine_ * (.35 + .9 * n2.g) * (1. + uFlash) * .85;
          // the light that falls through an open gate; the lanterns on the wall
          totalEmissiveRadiance += diffuseColor.rgb * uSun * gates * gates * smoothstep(7., 15.6, rg) * (.5 + 2.6 * uOpen);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.88, .40, .12) * uLamp * smoothstep(11.5, 15.6, rg) * (1. - gates) * 1.1 + vec3(.6, .55, .5) * fresh * .10;
          float ring = length(vP - uPulse.xy) - uPulse.z * 16.; totalEmissiveRadiance += vec3(.27, .90, 1.) * uPulse.w * exp(-ring * ring * 1.6) * (.10 + 1.3 * metal_ + .5 * joint_);
          float rim = (uDais.z - off) ; ${dais ? 'totalEmissiveRadiance += vec3(.27, .90, 1.) * uDais.w * (exp(-rim * rim * 90.) * 1.8 + .22 * exp(-rim * 1.6) + .22 * metal_);' : 'totalEmissiveRadiance += vec3(.27, .90, 1.) * uDais.w * step(.01, uDais.z) * .5 * exp(rim * 2.2);'}`)
        // haze, and the light in which one court becomes the next
        .replace('#include <colorspace_fragment>', `float away = smoothstep(9., 34., dist) * .42; gl_FragColor.rgb = mix(gl_FragColor.rgb, air(v), away); ${dais ? '' : 'gl_FragColor.rgb = veil(gl_FragColor.rgb, off + 6.);'}\n#include <colorspace_fragment>`).replace('#include <fog_fragment>', '');
    };
    m.customProgramCacheKey = () => `garzi-floor-${dais}`; m.fog = false; return m;
  };
  const floor = put(new Mesh(new CircleGeometry(FLOOR, 72).rotateX(-Math.PI / 2), floorMat(false)), court), stone = put(new Mesh(new CircleGeometry(DAIS + 0.05, 48).rotateX(-Math.PI / 2), floorMat(true)), root); floor.receiveShadow = stone.receiveShadow = true; floor.position.y = -0.006; stone.frustumCulled = floor.frustumCulled = false; stone.position.y = -9;

  // ───────────── walls, gates, islands: painted light
  const VERT = (extra = '') => `attribute float kind; varying vec3 vC, vN, vW; varying float vK; uniform float uT; ${extra ? 'uniform float uCheer; attribute vec4 who; uniform vec2 uCalm;' : ''}
    void main() { mat4 m = modelMatrix; vec3 p = position;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vC = color; vK = kind; ${extra} vN = normalize(mat3(m) * normal); vec4 w = m * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const painted = (o: { from: number; to: number; most: number; crowd?: boolean }) => new ShaderMaterial({
    uniforms: own(...AIRS, 'uT', 'uUp', 'uDown', 'uFront', 'uStone', 'uPanel', 'uLamp', 'uFlash', 'uCheer', 'uNoise', 'uCalm'), vertexColors: true,
    vertexShader: VERT(o.crowd ? `float hop = abs(sin(uT * (5.5 + 2.5 * who.x) + who.y * 6.28)), up = uCheer * (.35 + .65 * who.z); p.y *= 1. + .12 * up * (hop - .5) + .03 * sin(uT * 2. + who.y * 40.); p.x += p.y * .25 * up * sin(uT * 7. + who.y * 30.); p.y += up * hop * .42; if (kind > 1.5 && kind < 2.5) vC *= mix(vec3(.42, .36, .52), vec3(.66, .42, .34), who.w);` : ''),
    fragmentShader: `${AIR} uniform vec3 uUp, uDown, uFront, uStone, uPanel; uniform float uLamp, uFlash; uniform sampler2D uNoise; varying vec3 vC, vN, vW; varying float vK;
      void main() { vec3 v = vW - cameraPosition; float d = length(v); vec3 e = v / d, n = normalize(vN), a = air(v), c = vC; vec2 in2 = normalize(uMid - vW.xz + .001);
        if (vK > 2.5) c *= vec3(.76, .43, .23) * uLamp * ${o.crowd ? '.72' : '.90'}; else {
          float metal = step(.5, vK) * step(vK, 1.5), panel = step(1.5, vK); c *= mix(uStone, uPanel, ${o.crowd ? '0.' : 'panel'});
          vec2 q = abs(n.y) > .7 ? vW.xz : vec2(vW.x + vW.z, vW.y); vec4 t = texture2D(uNoise, q * .11); c *= .80 + .40 * t.r * (.7 + .6 * t.g);
          vec3 light = mix(uDown, uUp, n.y * .5 + .5) * .72 + uFront * .85 * max(0., dot(n, normalize(vec3(in2.x, .55, in2.y)))) + vec3(.6, .65, 1.) * uFlash * max(0., .2 - dot(n.xz, in2)) * .8;
          float back = max(0., dot(n, normalize(vec3(-in2.x, .9, -in2.y)))), edge = 1. - max(0., -dot(n, e)); light += uSun * (back * back * .75 + edge * edge * edge * .55 * smoothstep(-.4, .6, n.y));
          vec3 r = reflect(e, n); light += metal * (uSun * .9 * pow(max(0., dot(r, normalize(vec3(-in2.x, .55, -in2.y)))), 6.) + uFront * .9 * pow(max(0., dot(r, normalize(vec3(in2.x, .8, in2.y)))), 5.));
          c *= light;
        }
        float haze = smoothstep(${o.from.toFixed(1)}, ${o.to.toFixed(1)}, d) * ${o.most.toFixed(2)}, foot = 1. - smoothstep(-5., .4, vW.y); haze = max(haze * (vK > 2.5 ? .45 : 1.), foot * .9);
        gl_FragColor = vec4(veil(mix(c, a, haze), d), 1.); ${OUT} }`,
  });
  const wall = painted({ from: 12, to: 46, most: 0.5 }), distant = painted({ from: 20, to: 84, most: 0.86 }), people = painted({ from: 12, to: 46, most: 0.42, crowd: true });
  const gate = melt(near, 'gate'), leafR = melt(near, 'door_R'), leafL = melt(near, 'door_L'), rail = melt(near, 'rail'), leaves: { o: Object3D; s: -1 | 1; q: number }[] = [];
  for (let q = 0; q < 4; q++) {
    const g = new Group(); g.rotation.y = q * QUARTER; wheel.add(g); put(new Mesh(gate, wall), g); const e = put(new Mesh(rail, wall), g); e.rotation.y = QUARTER / 2;
    for (const s of [-1, 1] as const) { const o = put(new Mesh(s > 0 ? leafR : leafL, wall), g); o.position.set(s * HALF, 0, -RG); leaves.push({ o, s, q }); }
  }
  const mat = new Matrix4(), v0 = new Vector3(), v1 = new Vector3(), one = new Vector3(1, 1, 1), here = (deg: number, r: number, y: number, out = v0) => out.set(Math.sin(deg * RAD) * r, y, Math.cos(deg * RAD) * r);
  /** Many of one, each at an angle of the wheel and turned towards its middle. */
  const many = (g: BufferGeometry, m: Material, list: readonly (readonly [deg: number, r: number, y: number, size: number])[], order = 0) => {
    const o = put(new InstancedMesh(g, m, list.length), wheel, order); o.frustumCulled = false; list.forEach(([a, r, y, s], i) => o.setMatrixAt(i, mat.makeRotationY((a + 180) * RAD).scale(one.setScalar(s)).setPosition(here(a, r, y)))); return o;
  };
  const MILLS = [[152, 52, 1.5, 1.25], [241, 60, 4, 1.35], [28, 56, 3, 1.3], [331, 50, 0.5, 1.1]] as const, TOWNS = [[207, 58, 0, 1.15], [298, 54, 1.5, 1.05], [62, 62, 2.5, 1.2], [118, 57, 0.5, 1.1]] as const;
  many(melt(far, 'mill'), distant, MILLS); many(melt(far, 'town'), distant, TOWNS);
  const HUB = new Vector3(1.9, 6.6, 0.95), rotors = many(melt(far, 'rotor'), distant, MILLS), hubs = MILLS.map(([a, r, y, s]) => ({ m: new Matrix4().makeRotationY((a + 180) * RAD).scale(new Vector3(s, s, s)).setPosition(here(a, r, y)) })), spin = new Matrix4();
  // the crowd sits on the wall between the lanterns
  const seats: (readonly [number, number, number, number])[] = []; for (let q = 0; q < 4; q++) for (const a0 of [155.6, 183.4]) for (let i = 0; i < 5; i++) seats.push([q * 90 + 45 + a0 + 4.5 * i + 1.6 * (rnd() - 0.5) + 0.8, 18.3, 1.18, 1.25 + 0.4 * rnd()]);
  const bug = melt(near, 'bug'); bug.setAttribute('who', new InstancedBufferAttribute(new Float32Array(Array.from({ length: seats.length * 4 }, rnd)), 4)); many(bug, people, seats);

  // ───────────── banners on the pillars: they breathe; the special makes them stream
  const flags = new InstancedMesh(new PlaneGeometry(1.5, 3.1, 4, 8).translate(0, -1.55, 0), new ShaderMaterial({
    uniforms: { ...own(...AIRS, 'uT', 'uGust', 'uFlap', 'uBanner', 'uSign', 'uUp', 'uFront'), uMap: { value: signs() } }, side: DoubleSide,
    vertexShader: `uniform float uFlap, uGust; varying vec2 vU; varying vec3 vW; varying float vS; void main() { vU = uv; vec3 p = position; float k = -p.y / 3.1, f = uFlap + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z, w = sin(f - k * 4.2) * (.10 + .26 * uGust) + sin(f * 1.7 - k * 7. + p.x) * .05; p.z += k * (w + .75 * uGust); p.x += k * .10 * sin(f * .6); p.y += k * k * .55 * uGust; vS = cos(f - k * 4.2) * (.16 + .3 * uGust);
      vec4 q = modelMatrix * instanceMatrix * vec4(p, 1.); vW = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
    fragmentShader: `${AIR} uniform sampler2D uMap; uniform vec3 uBanner, uUp, uFront; uniform float uSign; varying vec2 vU; varying vec3 vW; varying float vS;
      void main() { float x = abs(vU.x - .5) * 2., tip = vU.y - .17 * x; if (tip < 0.) discard; vec3 c = uBanner, gold = vec3(.86, .52, .16); float hem = max(smoothstep(.80, .84, x), max(1. - smoothstep(.035, .05, tip), smoothstep(.93, .95, vU.y))) * (1. - smoothstep(.93, .96, x));
        vec2 s = vec2((vU.x - .5) * 1.12 + .5, (vU.y - .61) * 2.3 + .5); float sign_ = 0.; if (s.x > .02 && s.x < .98 && s.y > .02 && s.y < .98) sign_ = texture2D(uMap, vec2((s.x + uSign) * .25, s.y)).a;
        c = mix(c, gold, max(hem, sign_)); c *= (uUp * .55 + uFront * .75) * (1. + vS) + uSun * .12; vec3 v = vW - cameraPosition; float d = length(v); gl_FragColor = vec4(veil(mix(c, air(v), smoothstep(12., 46., d) * .5), d), 1.); ${OUT} }`,
  }), 8); flags.frustumCulled = false; put(flags, wheel);
  for (let q = 0; q < 4; q++) for (const s of [0, 1]) flags.setMatrixAt(q * 2 + s, mat.makeRotationY(q * QUARTER).multiply(spin.makeTranslation((s ? 1 : -1) * (HALF + 1.35), 4.42, -RG + 1.36)));

  // ───────────── the sky: a painting of half a turn, twice; every gate has a break of light beside it
  const COLS = 48, ROWS = [-50, -24, -14, -8, -3, 2, 7, 12, 17, 23, 32, 50, 88], TOP = 22.5, LOW = -13.5, sp: number[] = [], su: number[] = [], si: number[] = [];
  ROWS.forEach((e, j) => { for (let i = 0; i <= COLS; i++) { const a = i / COLS * 360; here(a, Math.cos(e * RAD) * 125, Math.sin(e * RAD) * 125); sp.push(v0.x, v0.y + 2, v0.z); su.push(0.25 - a / 180, (e - LOW) / (TOP - LOW)); if (i < COLS && j < ROWS.length - 1) { const q = j * (COLS + 1) + i; si.push(q, q + 1, q + COLS + 1, q + 1, q + COLS + 2, q + COLS + 1); } } });
  const dome = new BufferGeometry(); dome.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); dome.setAttribute('uv', new BufferAttribute(new Float32Array(su), 2)); dome.setIndex(si);
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = RepeatWrapping; sky.wrapT = MirroredRepeatWrapping; sky.anisotropy = 2; }
  put(new Mesh(dome, new ShaderMaterial({
    uniforms: { ...own(...AIRS, 'uLow', 'uHigh', 'uGrade', 'uFlash', 'uT', 'uSky', 'uSeed', 'uHush'), uMap: { value: sky } }, side: DoubleSide, depthWrite: false, defines: sky ? { SKY: 1 } : {},
    vertexShader: 'varying vec2 vU; varying vec3 vD; void main() { vU = uv; vD = (modelMatrix * vec4(position - vec3(0., 2., 0.), 0.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `${AIR} uniform vec3 uLow, uHigh; uniform float uGrade, uFlash, uT, uSky, uSeed, uHush; uniform sampler2D uMap; varying vec2 vU; varying vec3 vD;
      void main() { vec3 c = uHaze, d = normalize(vD);
        #ifdef SKY
          vec2 w = vU + vec2(uSky, 0.); float up = smoothstep(.42, .7, w.y), low = 1. - smoothstep(.1, .34, w.y); w.x += (up + low) * .003 * sin(uT * .09 + w.y * 6.); w.y += (up + low) * .006 * sin(uT * .17 + w.x * 40.);
          c = texture2D(uMap, w).rgb; float lum = dot(c, vec3(.3, .5, .2)), warm = smoothstep(.02, .30, c.r - c.b);
          vec3 cool = mix(uLow, uHigh, smoothstep(.01, .34, lum)), gold = mix(cool, uSun * (.30 + 1.05 * smoothstep(.12, .75, lum)), .9); c = mix(c, mix(cool, gold, warm), uGrade);
          float f = max(0., dot(d, normalize(vec3(sin(uSeed), .16, cos(uSeed))))); f *= f; f *= f; f *= f; f *= f; f *= f; c += vec3(.45, .50, 1.) * uFlash * f * (.10 + 3. * lum);
        #endif
        c = mix(c, uLow * .8, smoothstep(.34, .8, d.y)); c = mix(c, air(d), .30 * exp(-abs(d.y + .02) * 14.));
        vec2 ahead = normalize(-vec2(viewMatrix[0][2], viewMatrix[2][2])); float h = uHush * smoothstep(.72, .97, dot(normalize(d.xz), ahead));
        c = mix(c, dot(c, vec3(.3, .5, .2)) * vec3(.90, .88, 1.20), .42 * h) * (1. - .30 * h); gl_FragColor = vec4(veil(c, 99.), 1.); ${OUT} }`,
  })), wheel, -10).frustumCulled = false;
  put(new Mesh(new RingGeometry(17, 128, 48, 5).rotateX(-Math.PI / 2).translate(0, -6.5, 0), new ShaderMaterial({
    uniforms: own(...AIRS, 'uNoise', 'uWind', 'uLow', 'uFlash'), transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; varying float vR; void main() { vR = length(position.xz); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = min(gl_Position.z, gl_Position.w * .99998); }',
    fragmentShader: `${AIR} uniform sampler2D uNoise; uniform float uWind, uFlash; uniform vec3 uLow; varying vec3 vW; varying float vR;
      void main() { vec2 p = vW.xz; float h = texture2D(uNoise, p * .0105 + vec2(uWind * .0105, uWind * .003)).r * .65 + texture2D(uNoise, p * .027 + vec2(uWind * .035, uWind * .008)).r * .35;
        vec3 v = vW - cameraPosition, c = mix(uLow, air(v) * 1.35 + .02, smoothstep(.25, .8, h)) * (1. + .5 * uFlash * h); gl_FragColor = vec4(veil(c, 99.), (1. - smoothstep(60., 124., vR)) * smoothstep(.12, .4, h + .2)); ${OUT} }`,
  })), wheel, -9).frustumCulled = false;

  // ───────────── the one who waits, behind the gate in view
  const boss = put(new Mesh(melt(far, 'boss'), new ShaderMaterial({
    uniforms: own(...AIRS, 'uT', 'uBoss', 'uEyes', 'uLow', 'uHigh', 'uFlash'), vertexColors: true, transparent: true,
    vertexShader: `attribute float kind; uniform float uT, uBoss; varying vec3 vN, vW, vC; varying float vK, vY; void main() { vec3 p = position; float b = smoothstep(3., 9., p.y) * step(p.z, -.2), claw = smoothstep(3.4, 6.2, abs(p.x)) * step(.5, p.z); p.x += b * .55 * sin(uT * .7) + b * b * .25 * sin(uT * 1.3); p.y += .10 * sin(uT * 1.1) * step(1., p.y) + claw * .28 * sin(uT * .9 + sign(p.x)); vK = kind; vC = color; vY = p.y; vN = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${AIR} uniform float uBoss, uEyes, uT, uFlash; uniform vec3 uLow, uHigh; varying vec3 vN, vW, vC; varying float vK, vY;
      void main() { vec3 v = vW - cameraPosition, e = normalize(v), n = normalize(vN); float rim = 1. - max(0., -dot(n, e)); vec3 c = uLow * (.62 + .4 * max(0., n.y)) + uHigh * .07 * (n.y * .5 + .5) + uSun * (.24 * rim * rim * smoothstep(-.2, .7, n.y) + .6 * uFlash * rim * rim);
        c = mix(c, air(v), .04 + .5 * (1. - smoothstep(-.5, 3.4, vY))); float a = uBoss * smoothstep(-1., 2.4, vY); if (vK > 2.5) { c = vC * (.35 + .95 * uEyes); a = uBoss * min(1., uEyes * 2.); } gl_FragColor = vec4(veil(c, 99.), a); ${OUT} }`,
  })), wheel, -5); boss.frustumCulled = false;
  // light that stands in an open gate
  const glow = new InstancedMesh(new PlaneGeometry(HALF * 2 + 3, 9).translate(0, 4.3, 0), new ShaderMaterial({
    uniforms: own('uSun', 'uOpen', 'uGate', 'uT'), transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uSun; uniform float uOpen, uGate, uT; varying vec2 vU; void main() { vec2 p = vec2((vU.x - .5) * 2., vU.y); float k = max(0., 1. - length(vec2(p.x * 1.05, p.y * 1.02))); k *= k; float ray = .8 + .2 * sin(p.x * 14. + uT * .4); gl_FragColor = vec4(uSun * k * ray * (.09 * uOpen + .42 * uGate), 1.); ${OUT} }`,
  }), 4); glow.frustumCulled = false; put(glow, wheel, 3); for (let q = 0; q < 4; q++) glow.setMatrixAt(q, mat.makeRotationY(q * QUARTER).multiply(spin.makeTranslation(0, 0, -RG + 0.9)));

  /** Many small quads in one draw call: `seed` (4 numbers each) decides everything in the vertex shader. */
  const RIGHT = 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);';
  const swarm = (n: number, vertex: string, fragment: string, uniforms: Record<string, IUniform>, order: number, add: boolean, to: Group = wheel, seeds?: number[]) => {
    const g = new InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(seeds ?? Array.from({ length: n * 4 }, rnd)), 4));
    const o = put(new Mesh(g, new ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: DoubleSide, ...(add ? { blending: AdditiveBlending } : {}), vertexShader: `attribute vec4 seed; varying vec2 vQ; varying float vA; varying vec3 vV;\n${vertex}`, fragmentShader: `varying vec2 vQ; varying float vA; varying vec3 vV;\n${fragment}` })), to, order); o.frustumCulled = false; return o;
  };
  // clouds around the walls, never nearer than those
  swarm(44, `uniform float uWind; void main() { ${RIGHT} float a = seed.x * 6.28318 + uWind * .006 * (1. + seed.w), r = 25. + 46. * seed.y * seed.y, s = 7. + 9. * seed.z, side = step(.5, seed.z); vec3 c = (modelMatrix * vec4(sin(a) * r, 0., cos(a) * r, 1.)).xyz; c.y = -.9 - r * .035 + 1.5 * seed.w - s * .05; vQ = position.xy * vec2(sign(seed.w - .5) * .25, .5) + vec2(.25 + .5 * side, .5);
      vA = .55 + .35 * seed.w; vec3 w = c + rt * position.x * s + vec3(0., position.y * s * .32, 0.); vV = w - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  `${AIR} uniform sampler2D uPuff; uniform vec3 uLow; void main() { vec4 p = texture2D(uPuff, vQ); vec3 a = air(vV); gl_FragColor = vec4(veil(mix(mix(uLow, a, .45), a * 1.7 + .04, smoothstep(.2, .95, p.r)), 99.), p.a * vA); ${OUT} }`, { ...own(...AIRS, 'uWind', 'uLow'), uPuff: { value: puffTexture() } }, 1, false);
  // halos of the lanterns: posts of the wall, tops of the pillars
  const POSTS: number[][] = [], LAMPS: number[] = []; for (let q = 0; q < 4; q++) { for (const a of [152.2, 180, 207.8]) { here(q * 90 + 45 + a, 18.3, 2.07); POSTS.push([v0.x, v0.y, v0.z]); LAMPS.push(v0.x, v0.y, v0.z, 1); } const t = q * QUARTER; for (const s of [-1, 1]) { v0.set(s * (HALF + 1.35), 6.6, -RG + 0.5).applyAxisAngle(v1.set(0, 1, 0), t); LAMPS.push(v0.x, v0.y, v0.z, 1.2); } }
  swarm(LAMPS.length / 4, `uniform float uLamp, uVeil; void main() { ${RIGHT} vec3 c = (modelMatrix * vec4(seed.xyz, 1.)).xyz; vQ = position.xy; vV = c; vA = .23 * uLamp * (1. - uVeil) * smoothstep(3., 9., distance(c, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(c + normalize(cameraPosition - c) * .7 + (rt * position.x + up * position.y) * 1.5 * seed.w, 1.); }`,
    `void main() { float k = max(0., 1. - length(vQ)); gl_FragColor = vec4(.90, .36, .08, vA * k * k); ${OUT} }`, own('uLamp', 'uVeil'), 4, true, wheel, LAMPS);
  // fires in the bowls
  swarm(12, `uniform float uFire, uT; void main() { ${RIGHT} vec3 c = (modelMatrix * vec4(seed.xyz, 1.)).xyz + vec3(0., .72, 0.); vQ = position.xy; vV = vec3(seed.w * 9.); vA = uFire; float h = position.y * .5 + .5; gl_Position = projectionMatrix * viewMatrix * vec4(c + rt * position.x * .52 * uFire + vec3(0., h * 1.55 * uFire, 0.) + rt * h * h * .12 * sin(uT * 3. + seed.w * 9.), 1.); }`,
    `uniform sampler2D uNoise; uniform float uT, uVeil; void main() { float h = vQ.y * .5 + .5, n = texture2D(uNoise, vec2(vQ.x * .10 + vV.x, h * .16 - uT * .30)).g, w = .85 * sqrt(max(0., h + .06)) * (1. - h) * 1.9, k = 1. - smoothstep(w * .35, w, abs(vQ.x + (n - .5) * .7 * h)); k *= smoothstep(.15, .55, n + .62 - h * .75) * vA;
      vec3 c = mix(vec3(.80, .09, .01), vec3(.95, .40, .06), smoothstep(.25, .95, k * (1.25 - h))); gl_FragColor = vec4(c, k * (1. - uVeil)); ${OUT} }`, own('uFire', 'uT', 'uNoise', 'uVeil'), 5, true, wheel, POSTS.flatMap((p, i) => [...p, hash(i)]));
  // sparks rise from the fires; without fire golden dust floats
  swarm(56, `uniform float uT, uFire; void main() { ${RIGHT} float life = 3.5 + 3. * seed.x, k = fract(uT / life + seed.y), a = seed.z * 6.28318, r = mix(8. + 9. * seed.w, 17.2, step(.35, uFire) * step(.25, seed.x)); if (r > 17.) a = (floor(seed.z * 12.) * 30. + mod(floor(seed.z * 12.), 3.) * 0.) * .0174533; vQ = position.xy; vV = vec3(0.);
      vec3 c = (modelMatrix * vec4(sin(a) * r, .6 + (3. + 3. * uFire) * k, cos(a) * r, 1.)).xyz + (.4 + k) * sin(uT * vec3(1.1, 0., 1.5) + seed.xyz * 40.); vA = smoothstep(0., .1, k) * (1. - smoothstep(.55, 1., k)) * (.35 + .5 * uFire) * smoothstep(5., 9., distance(c, cameraPosition)); float s = .03 + .03 * seed.w; gl_Position = projectionMatrix * viewMatrix * vec4(c + (rt * position.x + up * position.y) * s, 1.); }`,
  `uniform float uVeil; void main() { float r = 1. - length(vQ); if (r <= 0.) discard; gl_FragColor = vec4(1., .58, .24, vA * (1. - uVeil) * min(1., r * 2.)); ${OUT} }`, own('uT', 'uFire', 'uVeil'), 6, true);
  // dust and chips where the hammer falls, and when the riding stone sets down
  swarm(34, `uniform vec4 uBlast; void main() { ${RIGHT} float t = uBlast.z / (.55 + .45 * seed.w), a = seed.x * 6.28318, o = 1. - exp(-t * 3.2); vQ = position.xy; vV = vec3(seed.w); vec3 c = vec3(uBlast.x, .10, uBlast.y) + vec3(sin(a), 0., cos(a)) * uBlast.w * (.35 + o * (.8 + .7 * seed.y)); c.y += (.15 + .55 * seed.z) * o; vA = (1. - smoothstep(.2, 1., t)) * step(t, 1.); float s = (.16 + .34 * o) * (.6 + .6 * seed.w) * step(t, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(c + (rt * position.x + up * position.y) * s, 1.); }`,
    `uniform vec3 uUp, uFront; void main() { float k = max(0., 1. - length(vQ)); gl_FragColor = vec4((uUp + uFront) * .42, vA * .5 * k); ${OUT} }`, own('uBlast', 'uUp', 'uFront'), 2, false, root);
  // far lightning beside the gate in view
  const B = 11, bp = new Float32Array((B + 1) * 6), bi: number[] = []; for (let i = 0; i <= B; i++) for (const s of [0, 1]) { bp[(i * 2 + s) * 3] = i / B; bp[(i * 2 + s) * 3 + 1] = s * 2 - 1; if (i < B && !s) bi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  const strikeGeo = new BufferGeometry(); strikeGeo.setAttribute('position', new BufferAttribute(bp, 3)); strikeGeo.setIndex(bi);
  put(new Mesh(strikeGeo, new ShaderMaterial({
    uniforms: own('uBolt', 'uSeed', 'uMid'), transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: `uniform float uSeed, uBolt; uniform vec2 uMid; varying float vX; float h1(float n) { return fract(sin(n * 12.9898 + uSeed * 7.) * 43758.5453) - .5; } void main() { ${RIGHT} float k = position.x, i = floor(k * ${B}. + .5); vX = position.y; vec3 a = vec3(uMid.x + sin(uSeed) * 82., 27. - 27. * k, uMid.y + cos(uSeed) * 82.) + rt * (h1(i) * 5. + h1(3.) * 14. * k) ; a.y += h1(i + 40.) * 2.; if (uBolt < .02) a.y = -500.; gl_Position = projectionMatrix * viewMatrix * vec4(a + rt * position.y * mix(.75, .22, k), 1.); }`,
    fragmentShader: `uniform float uBolt; varying float vX; void main() { float x = 1. - abs(vX); gl_FragColor = vec4(mix(vec3(.50, .45, 1.), vec3(1.), pow(x, 4.)), uBolt * (x * x * .45 + pow(x, 6.))); ${OUT} }`,
  })), root, -8).frustumCulled = false;

  // ───────────── lights: one key with the only shadow, from behind the player; a rim from beyond the guard; the sky
  const key = new DirectionalLight('#fff', 2.4), rim = new DirectionalLight('#fff', 2.5), hemi = new HemisphereLight('#fff', '#444', 0.8); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 2.5; root.add(key, key.target, rim, rim.target, hemi);
  let reach = 0; const cast = (h: number) => { if (h === reach) return; reach = h; Object.assign(key.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 1, far: 34 }); key.shadow.camera.updateProjectionMatrix(); };

  // ───────────── life
  let clock = 20, shown: Round = 0, fresh = true, last = { hx: 0, hz: 0, time: 0 }, light = 0, behind = 0, open = 0, openV = 0, wants = 0, cheer = 0, gust = 0, blow = 0, flashAt = 3, flash = 0, bolt = 0, step = 0, turn = 0, spinV = 0, face = 0, waits = 0, eyes = 0, bossGate = 0, wonK = 0, angle = 0;
  const C = new Vector2(), ride = { t: -1, from: 0 as Round, x: 0, z: 0, dir: 0, start: 0, need: 0, cx: 0, cz: 0, courtYaw: 0, wheelYaw: 0, swapped: false, landed: false }, view = new Vector3();
  const blend = (a: Look, b: Look, k: number) => { for (const n in now) { const x = a[n as 'low'], y = b[n as 'low']; if ((x as Color).isColor) now[n as 'low'].copy(x).lerp(y, k); else (now as unknown as Record<string, number>)[n] = (x as unknown as number) + ((y as unknown as number) - (x as unknown as number)) * k; } };
  const settle = (r: Round) => { shown = r; ride.t = -1; blend(LOOKS[r], LOOKS[r], 0); open = wants = LOOKS[r].open; openV = 0; u.uSign.value = r; u.uCrack.value = LOOKS[r].crack; u.uDais.value.set(0, 0, 0, 0); stone.position.y = -9; u.uVeil.value = u.uGate.value = 0; behind = 0; waits = LOOKS[r].boss; eyes = LOOKS[r].eyes; };
  const focus = (v: GuardsView) => { for (const g of v.guards) if (g.id === v.focus) return g; return v.guards[0]; };
  const begin = (v: GuardsView) => {
    ride.t = 0; ride.from = v.round; ride.swapped = ride.landed = false; const h = v.hero; ride.dir = h.yaw; ride.x = h.x + Math.sin(h.yaw) * 3.4; ride.z = h.z + Math.cos(h.yaw) * 3.4; ride.cx = C.x; ride.cz = C.y; ride.courtYaw = angle; ride.wheelYaw = turn;
    ride.need = toGate(h.yaw - Math.PI - turn); wants = 1; openV = 2.5; u.uPulse.value.set(0, 0, 0, 0);
  };
  const local = (x: number, z: number, out: Vector4) => { const dx = x - C.x, dz = z - C.y, s = Math.sin(angle), c = Math.cos(angle); out.x = dx * c - dz * s; out.y = dx * s + dz * c; };
  let hitN = 0;
  const crash = (x: number, z: number, size: number) => { const h = u.uHits.value[hitN++ % 3]; local(x, z, h); h.z = 0; h.w = size; u.uBlast.value.set(x, z, 0, size * 0.42); };

  const arena: GuardsArena = {
    root,
    reset() { fresh = true; for (const h of u.uHits.value) h.z = 99; u.uBlast.value.z = u.uPulse.value.z = 99; cheer = gust = flash = bolt = wonK = 0; },
    onEvent(e: GuardsEvent, v: GuardsView) {
      switch (e.type) {
        case 'round': if (ride.t < 0 && e.index !== shown) fresh = true; break;
        case 'beaten': cheer = 1.25; if (v.guards.every((g) => g.act === 'beaten' || g.id === e.id)) { if (v.round < 3) begin(v); else { wants = 1; wonK = 1; } } break;
        case 'plate': cheer = Math.max(cheer, 0.9); break;
        case 'evade': if (e.perfect) cheer = Math.max(cheer, 0.4); break;
        case 'won': cheer = 1.4; wonK = 1; local(v.hero.x, v.hero.z, u.uPulse.value); u.uPulse.value.z = 0; u.uPulse.value.w = 0.9; break;
        case 'special': gust = 1; cheer = Math.max(cheer, 0.8); local(v.hero.x, v.hero.z, u.uPulse.value); u.uPulse.value.z = 0; u.uPulse.value.w = 1; break;
        case 'strike': { if (e.blow !== 'slam' && e.blow !== 'quake') break; const g = v.guards.find((x) => x.id === e.id); if (!g) break; const h = v.hero, a = e.blow === 'slam' ? Math.max(1, Math.hypot(h.x - g.x, h.z - g.z) - 0.35) : 0.8; crash(g.x + Math.sin(g.yaw) * a, g.z + Math.cos(g.yaw) * a, e.blow === 'slam' ? 2.1 : 2.6); gust = Math.max(gust, 0.3); break; }
        case 'hit': if (e.by === 'friend' || e.by === 'special') cheer = Math.max(cheer, 1); break;
      }
    },
    update(v, camera: Camera, dt) {
      const live = v.state === 'paused' ? 0 : dt, h = v.hero, g = focus(v), gx = g?.x ?? h.x + Math.sin(h.yaw) * 3, gz = g?.z ?? h.z + Math.cos(h.yaw) * 3, mx = (h.x + gx) / 2, mz = (h.z + gz) / 2; clock += dt;
      if (fresh || Math.hypot(h.x - last.hx, h.z - last.hz) > 6) {
        if (fresh) { const f = 3.4; C.set(h.x + Math.sin(h.yaw) * f, h.z + Math.cos(h.yaw) * f); turn = angle = h.yaw - Math.PI; face = h.yaw; spinV = 0; } else { C.x += h.x - last.hx; C.y += h.z - last.hz; }
        if (fresh) settle(v.round); fresh = false; last.hx = h.x; last.hz = h.z; last.time = v.time;
      }
      // the pull of the rules (Guards.settle in sim.ts): what it takes from the fighters, the court gives too
      const dT = Math.min(0.1, Math.max(0, v.time - last.time)), out = Math.hypot(mx, mz), pull = out > 0.8 ? Math.min(out - 0.8, (0.6 + out * 0.7) * dT) / out : 0, sx = mx * pull, sz = mz * pull; last.time = v.time;
      const speed = live > 0 ? Math.hypot(h.x - last.hx + sx, h.z - last.hz + sz) / live : 0; last.hx = h.x; last.hz = h.z; blow = damp(blow, clamp01((speed - 1.2) / 5), 10, live);

      if (ride.t >= 0) {
        // ───── the ride
        const R = ride, t = R.t += live; R.x -= sx; R.z -= sz; R.cx -= sx; R.cz -= sz; const F = v0.set(Math.sin(R.dir), 0, Math.cos(R.dir)), k = ease(t / RIDE.turn), a = R.need * k, dx = R.cx - R.x, dz = R.cz - R.z, s = Math.sin(a), c = Math.cos(a);
        if (t < RIDE.light) {
          // the old court turns about the stone until the gate is ahead, moves in line with it, then flies past
          const m = Math.max(0, t - RIDE.off) / (RIDE.light - RIDE.off), px = dx * c + dz * s, pz = -dx * s + dz * c, along = px * F.x + pz * F.z, side = px * -F.z + pz * F.x, S_ = (RG + along + 1.5) * m * m, line = side * (1 - k);
          C.set(R.x + F.x * (along - S_) - F.z * line, R.z + F.z * (along - S_) + F.x * line); turn = R.wheelYaw + a; angle = R.courtYaw + a;
        } else {
          if (!R.swapped) { R.swapped = true; shown = (R.from + 1) as Round; const n = LOOKS[shown]; open = wants = n.open; openV = 0; u.uSign.value = shown; u.uCrack.value = n.crack; u.uSky.value += 0.5; for (const q of u.uHits.value) q.z = 99; waits = 0; }
          const m = clamp01((t - RIDE.light) / (RIDE.end - RIDE.light)), o = 1 - m; C.set(R.x + F.x * (RG - 3) * o * o * o, R.z + F.z * (RG - 3) * o * o * o); turn = angle = R.dir - Math.PI;
          if (m > 0.93 && !R.landed) { R.landed = true; u.uBlast.value.set(R.x, R.z, 0, DAIS * 0.72); u.uPulse.value.set(0, 0, 0.3, 0.55); cheer = Math.max(cheer, 0.7); }
        }
        const near1 = 1 - Math.min(1, Math.abs(t - RIDE.light) / 0.36); u.uVeil.value = ease(near1 * 1.25); u.uGate.value = R.swapped ? 0 : u.uVeil.value; blend(LOOKS[R.from], LOOKS[Math.min(3, R.from + 1)], ease((t - 0.45) / 1.25)); now.crack = u.uCrack.value;
        const lift = ease(t / 0.18) * (1 - ease((t - RIDE.end + 0.1) / 0.4)); u.uDais.value.set(R.x, R.z, DAIS * ease(t / 0.2), lift); stone.position.set(R.x, 0, R.z); stone.rotation.y = R.swapped ? angle : R.dir - Math.PI;
        if (t > RIDE.end + 0.3) { R.t = -1; u.uDais.value.set(0, 0, 0, 0); stone.position.y = -9; }
      } else {
        C.x -= sx; C.y -= sz;
        // back under the fight, hidden in their own quick steps; only when it is far off without waiting for one
        const dx = mx - C.x, dz = mz - C.y, d = Math.hypot(dx, dz), rate = Math.min(d, (blow * 5.5 * clamp01(d / 1.2) + Math.max(0, d - 3.2) * 2.5) * live); if (d > 0.01) { C.x += dx / d * rate; C.y += dz / d * rate; }
        const e = toGate(h.yaw - Math.PI - turn), goal = Math.abs(e) > 9 * RAD ? Math.sign(e) * Math.min(9 * RAD, (Math.abs(e) - 7 * RAD) * 0.6) : 0; spinV = damp(spinV, goal, 1.6, live); turn += spinV * live;
      }
      court.position.set(C.x, 0, C.y); court.rotation.y = angle; wheel.position.set(C.x, 0, C.y); wheel.rotation.y = turn; u.uMid.value.copy(C); u.uTurn.value.set(Math.sin(turn), Math.cos(turn));

      // gates: heavy, on a spring
      openV += ((wants - open) * 46 - openV * 7.5) * live; open += openV * live; if (open > 1.04) { open = 1.04; openV *= -0.25; } if (open < 0) { open = 0; openV = 0; } behind = ride.t >= 0 && ride.swapped ? 1 : damp(behind, 0, 3, live); for (const l of leaves) l.o.rotation.y = -l.s * (l.q === 2 ? Math.max(open, behind) : open) * 104 * RAD;
      // moods
      cheer = damp(cheer, 0, 1.1, dt); gust = damp(gust, 0, 1.5, dt); wonK = damp(wonK, 0, 0.6, dt); u.uCheer.value = clamp01(cheer); u.uGust.value = gust; u.uT.value = clock; u.uWind.value += dt * (2.2 + 3 * gust); u.uFlap.value += dt * (2.1 + 9 * gust);
      for (const q of u.uHits.value) q.z += live; u.uBlast.value.z += live; u.uPulse.value.z += live; if (u.uPulse.value.z > 1.6) u.uPulse.value.w = 0; else u.uPulse.value.w *= Math.exp(-live * 1.2);
      u.uGrade.value = now.grade; u.uWet.value = now.wet; u.uFire.value = now.fire * (0.94 + 0.06 * Math.sin(clock * 9)); u.uHush.value = now.hush; u.uLamp.value = now.lamp * (1 + 0.05 * Math.sin(clock * 5.3) + 0.03 * Math.sin(clock * 11.7)) * (1 + 0.35 * gust); u.uOpen.value = clamp01(open) * (1 + wonK);
      // lightning: rare, never two at once
      if (now.storm > 1 && clock > flashAt && ride.t < 0) { step++; flash = 0.55 + 0.35 * hash(step); bolt = 1; flashAt = clock + now.storm * (0.75 + 0.5 * hash(step + 9)); camera.getWorldDirection(view); u.uSeed.value = Math.atan2(view.x, view.z) + (hash(step + 3) < 0.5 ? -1 : 1) * (0.16 + 0.3 * hash(step + 5)); }
      flash = damp(flash, 0, 3.4, dt); bolt = damp(bolt, 0, 5, dt); u.uFlash.value = flash * (0.8 + 0.2 * Math.sin(clock * 60)); u.uBolt.value = bolt;
      // the one who waits: behind the gate that is in view; changes his place only when nobody looks
      camera.getWorldDirection(view); const at = Math.round((Math.atan2(view.x, view.z) - Math.PI - turn) / QUARTER), away = Math.abs(wrap(Math.atan2(view.x, view.z) - Math.PI - turn - bossGate * QUARTER)); if (at !== bossGate && (away > 62 * RAD || waits < 0.02)) { bossGate = at; waits = 0; }
      waits = damp(waits, ride.t >= 0 && !ride.swapped ? 0 : LOOKS[shown].boss, ride.t >= 0 && !ride.swapped ? 7 : 2.2, dt); eyes = damp(eyes, LOOKS[shown].eyes * (cheer > 0.5 ? 1.35 : 1), 3, dt); const blink = clock % 5.3 < 0.14 ? 0.1 : 1; u.uBoss.value = waits; u.uEyes.value = eyes * blink * (0.92 + 0.08 * Math.sin(clock * 2.1));
      const bossA = bossGate * QUARTER, creep = BOSS + 0.8 * Math.sin(clock * 0.31); boss.position.set(-Math.sin(bossA) * creep, waits < 0.01 ? -60 : -0.9, -Math.cos(bossA) * creep); boss.rotation.y = bossA; boss.scale.setScalar(0.84);
      // soft dark under the feet
      const feet = u.uFeet.value; feet[0].set(h.x, h.z, 0.5 * (1 - 0.6 * clamp01(h.y)), 0.75 + 0.3 * h.y); for (let i = 0; i < 2; i++) { const q = v.guards[i]; if (q) feet[i + 1].set(q.x, q.z, q.act === 'beaten' ? Math.max(0, 0.5 - q.since * 0.5) : 0.5, q.kind === 'hammer' ? 1.7 : 1.35); else feet[i + 1].z = 0; }
      light += dt; for (let i = 0; i < hubs.length; i++) rotors.setMatrixAt(i, mat.copy(hubs[i].m).multiply(spin.makeRotationZ(-light * (0.7 + 0.13 * i) - i).setPosition(HUB))); rotors.instanceMatrix.needsUpdate = true;

      // lights follow the fight and the eye
      face += wrap(h.yaw - face) * (1 - Math.exp(-3.5 * dt)); const two = v.guards.length > 1, S2 = Math.sin(face), C2 = Math.cos(face), size = shown === 2 ? 7.6 : two ? 6.6 : 5.6; cast(size); const tex = size * 2 / 1536 * 8, lx = Math.round((mx + S2 * 0.4) / tex) * tex, lz = Math.round((mz + C2 * 0.4) / tex) * tex;
      key.target.position.set(lx, 0.6, lz); key.position.set(lx - S2 * 5.5 + C2 * 5.5, 12.5, lz - C2 * 5.5 - S2 * 5.5); rim.target.position.set(lx, 1, lz); rim.position.set(lx + S2 * 11 + C2 * 6, 7, lz + C2 * 11 - S2 * 6);
      key.color.copy(now.key); rim.color.copy(now.rim); hemi.color.copy(now.sky); hemi.groundColor.copy(now.ground); key.intensity = now.keyK; rim.intensity = now.rimK * (1 + 0.6 * flash + 0.8 * u.uVeil.value); hemi.intensity = now.skyK * (1 + 0.6 * flash + 0.5 * u.uVeil.value); (floor.material as MeshLambertMaterial).color.copy(now.floor).multiplyScalar(1.32); (stone.material as MeshLambertMaterial).color.copy((floor.material as MeshLambertMaterial).color);
    },
  };
  return arena;
};
export default make;
