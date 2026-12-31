/**
 * The long bridge over the clouds that leads to the dragon's terrace, at sunset (contract: RoadTown in ../look.ts; models: blender/pod_town.py and those of the platform, blender/solar_*.py, duel_far.py).
 *   town-look.ts light of each stretch, shared uniforms   town-paint.ts stone, bronze, glass   town-floor.ts the polished road   town-sky.ts dome, clouds, falls, halos, embers
 * It has no end: what stands at a place is a number made of the place, and the same place always looks the same; a few models, each drawn many times, are laid anew when he has come one field further (CELL).
 *   stretches  0 the open bridge: arches and obelisks pass   1 the sun city: halls, towers, golden gates and water close on both sides, bridges overhead   2 the great bridge: huge pylons with cables, storm, red sky
 *   light      a lamp set free lights its glass and a pool on the floor, and wakes the light in the channel beside it, which runs on to the next lamp; a cut sends a wave through both channels ahead of him (as SURGE in level 4)
 *   the goal   gate and terrace stand where they are from the very first moment; what is further than PIN is drawn at PIN as much smaller as it would look: true perspective, it only grows because he comes nearer
 * Measures others rely on (those of level 4, recruit-kit.ts WALL): top of the wall of a mini-arena 1.22, its middle 7.5 from the centre, its ends beside the road at x 4.05, z 6.3 from the centre (flat blocks 1.16 wide). Lamps outside it at 71 and 133 degrees.
 */
import { STRETCH, townUniforms } from './town-look.ts';
import { AdditiveBlending, CircleGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4, type Camera, type DataTexture, type InstancedMesh, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp01, damp, ease, lerp, loadModel, srgb } from '../../comun/load.ts';
import { hash, Herd, LONG, SHARP } from '../../drum-nou/art/town-paint.ts';
import { towards } from '../../solar/art/arena-look.ts';
import type { RoadTown } from '../look.ts';
import { ARENA, ROAD, type Lamp, type RoadEvent, type RoadView } from '../types.ts';
import type { Theft } from '../view/cameo.ts';
import { floorMaterial } from './town-floor.ts';
import { COURT, makeGaps } from './town-gap.ts';
import { melt, stone, SWAP } from './town-paint.ts';
import { fallHerd, farClouds, Halos, makeDome, makeEmbers, NearClouds } from './town-sky.ts';

const HALF = ROAD / 2, /** middle of the balustrade */ RAIL = HALF + 0.7, PIECE = 2.75, POST = 5.5, CELL = 11, /** the glass of a lamp */ BULB_Y = 2.86, WALL = 7.5, /** where the rail meets the wall */ MOUTH = 6.35, AHEAD = 112, FAR = 116, /** the towers of the city, the islands; full lamps */ TOWN = 84, SEA = 158, NEAR = 26;
/** Units behind him that are laid while he runs / while the camera looks round. */
const BACK = 14, ROUND = 44;
/** Gate and terrace: middle of the terrace behind the gate; drawn no further than this. */
const TERRACE = 28.5, PIN = 165;
/** Metres that remember their light: from -40 on. */
const M0 = 40, METRES = 1600, /** units/s of the light in the channel from a lamp; how far it runs */ RUN = 24, REACH = 8.5;
/** The wave of a cut: units/s, how far before the hero. */
const SURGE = { speed: 30, reach: 22 };
const LAMPS_AT = [71, 133].flatMap((a) => [a, -a]).map((a) => a * Math.PI / 180);
const UP = new Vector3(0, 1, 0), WHITE = new Color(1, 1, 1), COOL = srgb('#8EA0FF');
/** Lips from which something falls, in the axes of each piece: x, y, z, width, depth, gold. Far pieces: as on the platform (src/solar/art/arena-world.ts). */
type Lip = readonly [number, number, number, number, number, 0 | 1];
const LIPS: Record<string, readonly Lip[]> = {
  city1: [[0, 1.16, 0.5, 5.2, 17, 1]], city2: [[0, 7.4, -3.9, 3.2, 6.6, 0], [0, 0.86, -0.9, 5, 16, 0]],
  citadel: [[0, 6.18, 9.9, 6.2, 18, 1], [-17, 1.9, 8.6, 2.2, 14, 0], [18.4, 2.4, 8.2, 2.4, 14, 0]], falls: [[0, 12.2, 4.3, 4.8, 22, 0], [-12.2, 9.7, 5.3, 2.9, 19, 0], [12.4, 10.6, 4.7, 3.3, 20, 0], [21.8, 7.2, 7.3, 1.7, 16, 0]],
  hall: [[0, 2.35, 4.5, 4.2, 15, 1], [-11, -1.1, 7.2, 1.5, 11, 0]], dishes: [[4, 0.2, 5.4, 1.6, 12, 0]], towers: [[1.4, 0.1, 4.1, 1.3, 12, 0]],
};
/** Islands beside the bridge, one after the other on each side: piece, how far aside, size. */
const ISLES: readonly (readonly [string, number, number, number])[] = [['dishes', 44, 1.25, -4.5], ['falls', 60, 1.05, -7], ['towers', 36, 1.2, -5], ['arches', 74, 1.2, -5], ['hall', 58, 1.25, -5], ['towers', 50, 1.6, -5], ['dishes', 66, 1.6, -6], ['arches', 60, 1.1, -5], ['citadel', 74, 1, -6.5], ['towers', 44, 1.4, -5]];
const ISLE = 33;

const make = async (): Promise<RoadTown> => {
  const s = townUniforms(), { u, now } = s; const [near, far, old, plat, dome] = await Promise.all([loadModel('pod/town'), loadModel('solar_far'), loadModel('duel_far'), loadModel('solar_arena'), makeDome(s as never)]);
  const root = new Group(); root.name = 'pod_town'; root.userData.env = 0.5;
  const put = <T extends Object3D>(o: T, to: Object3D = root) => { o.frustumCulled = o.castShadow = o.receiveShadow = false; to.add(o); return o; };

  // ───────────── what is drawn many times
  const bridge = stone(s, { NEAR: 1, WAKE: 1 }, [88, 122]), pillar = stone(s, { NEAR: 1, WAKE: 1, POST: 1 }, [88, 122]), built = stone(s, { NEAR: 1 }, [84, 124]), towers = stone(s, { NEAR: 1 }, [54, 86], 1), simple = stone(s, { NEAR: 1 }, [54, 86], -1), isle = stone(s, {}, [112, 160]), glass = stone(s, { LAMP: 1, NEAR: 1, WAKE: 1 }, [88, 122]), herds: Herd[] = [];
  const herd = (name: string, most: number, m: Material, from = near) => { const h = new Herd(melt(from, name), m, most); herds.push(h); put(h.mesh); return h; };
  const rails = herd('rail', 110, bridge), posts = herd('post', 60, pillar), lampHerd = herd('lamp', 16, glass), lampFar = herd('lamp_far', 44, glass), obelisks = herd('obelisk', 26, built), arches = herd('arch', 6, built), overs = herd('overbridge', 6, built), pylons = herd('pylon', 5, built), KINDS = 6, city = Array.from({ length: KINDS }, (_, i) => herd(`city${i}`, 5, towers)), cityFar = Array.from({ length: KINDS }, (_, i) => herd(`city${i}_far`, 6, simple));
  const isles = new Map(['citadel', 'falls', 'hall', 'dishes', 'towers', 'arches'].map((n) => [n, herd(n, 7, isle, far.has(n) ? far : old)] as const)), falls = fallHerd(s, 60); herds.push(falls); put(falls.mesh); const laid = herds.filter((h) => h !== lampHerd && h !== lampFar);

  // ───────────── the road, a mini-arena
  const floor = floorMaterial(s), ground = put(new Mesh(mergeGeometries([new PlaneGeometry(6.7, 60, 1, 1).rotateX(-Math.PI / 2), new PlaneGeometry(6.7, 230, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 145)])!, floor)), round = new Group(), plaza = put(new Mesh(new CircleGeometry(7.3, 56).rotateX(-Math.PI / 2), floor), round); put(round); ground.receiveShadow = plaza.receiveShadow = true;
  const gaps = makeGaps(s, floor); put(gaps.root);
  const ring = put(new Mesh(melt(near, 'ring', true), stone(s, { NEAR: 1, WAKE: 1 })), round); ring.name = 'ring';

  // ───────────── the goal: gate, terrace; `away` is moved and made smaller as long as it is far
  const goal = put(new Group()), gate = put(new Group(), goal), solid = stone(s, { NEAR: 1 }), plain = stone(s, {}); gate.rotation.y = Math.PI; put(new Mesh(melt(near, 'gate', true), solid), gate);
  const leaves = ([1, -1] as const).map((k) => { const o = put(new Mesh(melt(near, k > 0 ? 'door_R' : 'door_L', true), solid), gate); o.position.x = k * 3.95; return { o, k }; });
  const terrace = put(new Group(), goal); terrace.position.z = TERRACE; put(new Mesh(melt(near, 'crown', true), plain), terrace); const points = put(new Mesh(melt(near, 'points', true), plain), terrace), petals = put(new Mesh(melt(plat, 'petals', true), plain), terrace), rail = put(new Mesh(melt(plat, 'rail', true), plain), terrace); petals.rotation.y = rail.rotation.y = Math.PI / 4;
  const SHINE = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  // light that stands in the open gate, and behind it a morning over the terrace
  const glory = put(new Mesh(new PlaneGeometry(7.9, 8), new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, vertexShader: SHINE,
    fragmentShader: 'uniform vec2 uGate; uniform float uT; uniform sampler2D uGrain; varying vec2 vP; void main() { vec2 p = vP; if (p.y > 0. && length(p) > 3.95) discard; float o = uGate.y, r = length(p * vec2(1., .92)), a = atan(p.x, p.y), ray = texture2D(uGrain, vec2(a * .5 + uT * .010, .31)).r * texture2D(uGrain, vec2(a * .9 - uT * .013, .72)).g * 2.4; vec3 c = mix(vec3(1., .93, .70), vec3(1., .62, .22), smoothstep(.2, 3.2, r)); float shut = 1. - smoothstep(.55, 1., o), k = o * (.62 * exp(-r * r * .16) + .42 * ray * smoothstep(5., 1., r)) * mix(1., 1.45, shut); gl_FragColor = vec4(c, min(.92, k) * (.55 + .45 * smoothstep(-4., -2., p.y)));\n#include <colorspace_fragment>\n}' })), goal); glory.position.set(0, 4, 0.9); glory.rotation.y = Math.PI; glory.renderOrder = 3;
  const beam = put(new Mesh(new PlaneGeometry(26, 20), new ShaderMaterial({ uniforms: { ...u }, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: SHINE,
    fragmentShader: 'uniform vec2 uGate; uniform float uT; uniform sampler2D uGrain; varying vec2 vP; void main() { float r = length(vP * vec2(.8, 1.)), a = atan(vP.x, vP.y), k = max(0., 1. - r / 9.5), ray = texture2D(uGrain, vec2(a * .7 + uT * .008, .2)).r; gl_FragColor = vec4(vec3(1., .68, .32) * uGate.y * smoothstep(3., 9., uGate.x - 2.6 - cameraPosition.z) * k * k * (.08 + .24 * ray), 1.);\n#include <colorspace_fragment>\n}' })), goal); beam.position.set(0, 4.2, -2.6); beam.renderOrder = 5;

  // ───────────── sky and air
  const clouds = put(farClouds(s)), passing = new NearClouds(s), halos = new Halos(s, 90), embers = makeEmbers(s); put(dome); dome.renderOrder = 0.5; put(passing.mesh); passing.mesh.renderOrder = 2.1; put(halos.mesh); put(embers); clouds.renderOrder = 2;
  // the dome last of all that is solid: behind the towers nothing is painted twice
  { const m = dome.material as ShaderMaterial; m.depthTest = true; m.vertexShader = m.vertexShader.replace('gl_Position.z = 0.;', 'gl_Position.z = gl_Position.w * .99999;'); }

  // ───────────── lights for hero, things and guards
  const key = new DirectionalLight(WHITE, 3), fill = new DirectionalLight(WHITE, 2), rim = new DirectionalLight(WHITE, 2), sky = new HemisphereLight(WHITE, WHITE, 0.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -5.5, right: 5.5, top: 10, bottom: -4.5, near: 1, far: 40 }); root.add(key, key.target, fill, fill.target, rim, rim.target, sky);

  // ───────────── what it remembers; nothing is made anew per picture
  const m = new Matrix4(), m2 = new Matrix4(), q = new Quaternion(), p = new Vector3(), size = new Vector3(), haze = new Color(), arenas = [NaN, NaN, NaN], rest = [0, 0, 0], grown = [0, 0, 0], sharp = new Float32Array(SHARP * 2), wash = new Float32Array(LONG * 2), woke = new Float32Array(METRES * 2), want = new Uint8Array(METRES * 2), kept = new Uint8Array(METRES);
  const /** seconds since a lamp got light, -1 = dark; its flare; what it shows; seconds it waits for its ball of light, -1 = it does not; rising by itself */ age: number[] = [], pop: number[] = [], shown: number[] = [], waits: number[] = [], rises: number[] = [];
  const surges = Array.from({ length: 4 }, () => ({ on: false, from: 0, reach: 0, age: 0 })), waves = u.uWaves.value as Vector2[], arenaU = u.uArena.value as Vector4, gateU = u.uGate.value as Vector2, hero = u.uHero.value as Vector3, sunAt = u.uSunAt.value as Vector3, sunDir = u.uSunDir.value as Vector3, front = u.uFrontDir.value as Vector3;
  let lamps: readonly Lamp[] = [], seen: readonly Lamp[] | null = null, clock = 0, fresh = true, warm = 3, laidAt = NaN, laidBack = 0, open = 0, won = 0, endAt = NaN, endRest = 0, endShown = NaN, night = 9, face = 0, city1 = 0, flare = 0, theft: Theft | null = null, wasZ = NaN;

  /** Half the width of what is free at z: the road, or the round place. */
  const wide = (z: number, road: number, more: number) => { let x = road; for (let i = 0; i < 3; i++) { const d = Math.abs(z - arenas[i]), r = ARENA + more; if (grown[i] > 0 && d < r) x = Math.max(x, Math.sqrt(r * r - d * d)); } return x; };
  const inArena = (z: number, r: number) => { for (let i = 0; i < 3; i++) if (grown[i] > 0 && Math.abs(z - arenas[i]) < r) return true; return false; };
  const partAt = (z: number) => z < arenas[0] + 9 ? 0 : z < arenas[1] + 12 ? 1 : 2;
  const stand = (x: number, y: number, z: number, side: number, k = 1, long = 1) => m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, -side * Math.PI / 2), size.set(k * long, k, k));
  const pour = (name: string, own: number) => { for (const [x, y, z, w, deep, gold] of LIPS[name] ?? []) falls.add(m2.makeTranslation(x, y, z).premultiply(m), w, deep, gold, own); };
  const lampNear = (z: number, side: number, r: number) => { for (let i = 0; i < lamps.length; i++) if (-lamps[i].side === side && Math.abs(lamps[i].z - z) < r) return true; return false; };

  const layout = (z: number, back: number, end: number) => {
    for (const h of laid) h.begin(); const lo = z - back, hi = z + AHEAD, stop = end + 13;
    for (const side of [-1, 1]) {
      // the balustrade: pieces are cut where a round place begins
      for (let i = Math.floor(lo / PIECE); i * PIECE < hi; i++) {
        let a = i * PIECE, b = Math.min(a + PIECE, stop); for (let j = 0; j < 3; j++) if (grown[j] > 0) { const c = arenas[j]; if (b > c - MOUTH && a < c - MOUTH) b = c - MOUTH; else if (a < c + MOUTH && b > c + MOUTH) a = c + MOUTH; else if (a >= c - MOUTH && b <= c + MOUTH) b = a; }
        for (const [e, f] of gaps.cuts(end)) { if (a < e && b > e) b = e; else if (a < f && b > f) a = f; else if (a >= e && b <= f) b = a; }
        if (Math.abs((a + b) / 2 - end) < 1.4) continue; if (b - a > 0.05) { stand(side * RAIL, 0, (a + b) / 2, side, 1, (b - a) / PIECE); rails.add(m, 0, hash(i), 0, 0); }
      }
      // the ends at a hole, and the balustrade of the terrace
      for (const [e, f] of gaps.cuts(end)) for (const at of f === end + 1.4 ? [e - 0.3] : [e - 0.3, f + 0.3]) if (at > lo && at < hi && !lampNear(at, side, 1.2)) { stand(side * RAIL, 0, at, side); posts.add(m, 0, hash(at), 0, 0); }
      if (gaps.court < hi && end < 1e8) { const long = end + 4.4 - gaps.court, n = Math.max(1, Math.round(long / PIECE)), k = long / n; for (let i = 0; i < n; i++) { stand(side * (COURT - 0.4), 0, gaps.court + (i + 0.5) * k, side, 1, k / PIECE); rails.add(m, 0, hash(i + 0.6), 0, 0); } for (const at of [gaps.court + 0.4, gaps.court + long * 0.5]) { stand(side * (COURT - 0.4), 0, at, side); posts.add(m, 0, hash(at), 0, 0); } }
      for (let i = Math.floor(lo / POST); i * POST < hi; i++) { const at = i * POST; if (at > stop || Math.abs(at - end) < 3 || inArena(at, MOUTH + 1) || gaps.hole(at, 0.3) || at > gaps.court - 0.3 && at < end || lampNear(at, side, 1.2)) continue; stand(side * RAIL, 0, at, side); posts.add(m, 0, hash(i + 0.3), 0, 0); }
    }
    for (let c = Math.floor(lo / CELL); c * CELL < hi + 12; c++) {
      const at = (c + 0.5) * CELL, part = partAt(at), clear = !inArena(at, 13.5) && at < end - 15 && !gaps.hole(at, 5) && at < gaps.court; if (at < -30 && part !== 0) continue;
      if (part === 0) { if (clear && ((c % 4) + 4) % 4 === 2) { m.makeTranslation(0, 0, at); arches.add(m, 0, hash(c), 0, 0); } else if (clear && ((c % 4) + 4) % 4 !== 1) for (const side of [-1, 1]) { stand(side * 5.1, 0, at, side); obelisks.add(m, 0, hash(c), 0, 0); } }
      else if (part === 1) {
        if (at > end - 16) continue; if (at < z + TOWN && (back > BACK || at > z - 10.5)) for (const side of [-1, 1]) { const i = c * 2 + (side > 0 ? 1 : 0), k = (((c * 2 + (side > 0 ? 3 : 0) + Math.floor(c / 5)) % KINDS) + KINDS) % KINDS, x = Math.max(wide(at - 4, 6.4, 2.8), wide(at, 6.4, 2.8), wide(at + 4, 6.4, 2.8)) + 0.8 * hash(i); stand(side * x, -0.5 * hash(i + 0.5), at, side, 0.92 + 0.16 * hash(i + 0.2)); const d = Math.abs(at - z); if (d < SWAP[1] + PIECE) city[k].add(m, 0, hash(i), 0, 0); if (d > SWAP[0]) cityFar[k].add(m, 0, hash(i), 0, 0); pour(`city${k}`, hash(i)); }
        if (clear && ((c % 4) + 4) % 4 === 1) { m.makeTranslation(0, 0.6, at + CELL / 2); overs.add(m, 0, hash(c), 0, 0); }
      } else if (clear && ((c % 5) + 5) % 5 === 3) { m.makeTranslation(0, 0, at); pylons.add(m, 0, hash(c), 0, 0); }
    }
    // islands in the clouds; beside the city they stand further away
    for (let c = Math.floor((z - back) / ISLE); c * ISLE < z + SEA; c++) for (const side of [-1, 1]) {
      const at = (c + (side > 0 ? 0.5 : 0)) * ISLE, [name, x, k, y] = ISLES[(((c * 3 + (side > 0 ? 4 : 0)) % ISLES.length) + ISLES.length) % ISLES.length], d = hash(c * 2 + side + 77), aside = x + 8 * d + (partAt(at) === 1 ? 12 : 0); if (Math.abs(at - end - TERRACE) < 46 && aside < 62) continue; if (partAt(at) === 1 && ((c % 2) + 2) % 2) continue;
      m.compose(p.set(side * aside, y - 1.5 * d, at), q.setFromAxisAngle(UP, Math.atan2(-side, name === 'arches' ? -0.2 : -0.75)), size.setScalar(k)); isles.get(name)!.add(m, 0, d, 0, 0); pour(name, d);
    }
    for (const h of laid) h.end(warm > 0);
  };

  const spot = (l: Lamp, out: Vector3) => out.set(-l.side * RAIL, BULB_Y, l.z);
  // ───────────── the light is on its way (view/fx/comets.ts): a lamp waits for the ball that flies to it. Only the picture waits, the rules have counted it already.
  let balls: Mesh | null = null, askAt = 0; const LATEST = 1.6;
  const flying = (l: Lamp): boolean => {
    if (!balls && askAt < 3 && root.parent) { askAt++; root.parent.traverse((o) => { const g = (o as Mesh).geometry; if (g?.attributes.way && g.attributes.to && g.attributes.c1) balls = o as Mesh; }); } if (!balls) return false;
    const { to, way } = balls.geometry.attributes, t = (balls.material as ShaderMaterial).uniforms.time?.value as number | undefined; if (t === undefined) return false; for (let i = 0; i < way.count; i++) if (Math.abs(to.getZ(i) - l.z) < 0.05 && to.getX(i) * -l.side > 0 && way.getX(i) + way.getY(i) + way.getW(i) - 0.02 > t) return true; return false;
  };
  /** What a lamp shows: its light, or before the theft all of it. */
  const shows = (l: Lamp, z: number) => town.bright ? 1 : night > 3 || !theft ? l.lit : Math.max(l.lit, 1 - ease((night - theft.dark(l.z - z)) / 0.22));
  const surge = (from: number, reach: number) => { let o = surges[0]; for (const x of surges) if (!x.on) { o = x; break; } else if (x.age > o.age) o = x; o.on = true; o.from = from; o.reach = reach; o.age = 0; };

  const town: RoadTown = {
    root, haze, fog: { near: 45, far: 250 }, bright: false, get open() { return open; },
    bulb(index, out) { const l = lamps[index]; if (!l) return false; spot(l, out); return Math.abs(l.z - hero.z) < 88; },
    reset() { fresh = true; woke.fill(0); kept.fill(0); age.length = pop.length = shown.length = waits.length = rises.length = 0; seen = null; rest.fill(0); grown.fill(0); arenas.fill(NaN); endAt = endShown = laidAt = wasZ = NaN; endRest = open = won = flare = 0; night = 9; for (const x of surges) x.on = false; for (const w of waves) w.set(0, 0); },
    onEvent(e: RoadEvent, v: RoadView) {
      switch (e.type) {
        case 'lamp': if (!town.bright && v.at === 'run' && !(shown[e.index] > 0.5)) waits[e.index] = 0; break;
        case 'part': if (e.index === 0 && v.at === 'run' && v.stats.seconds < 1 && v.hero.z < 3) night = 0; break;
        case 'cut': if (e.kind !== 'dragon') surge(v.hero.z - 2, 2 + SURGE.reach * (e.kind === 'puff' ? 1 : (e.nth / e.of) ** 0.7)); else surge(v.hero.z - 2, 40); break;
        case 'hit': if (e.special) flare = 1; else flare = Math.max(flare, 0.4); break;
        case 'beaten': flare = 1; break;
        case 'retry': won = 0; break;
      }
    },
    update(v, camera: Camera, dt) {
      const h = v.hero, z = h.z, dT = v.state === 'paused' ? 0 : dt; clock += dT; lamps = v.lamps; theft = night < 3 ? root.userData.theft as Theft | null ?? null : null; u.uT.value = clock; hero.set(h.x, h.y, z); if (seen !== v.lamps) { const n = night; if (seen) town.reset(); if (n < 0.2) night = n; seen = v.lamps; } night += dT; if (Math.abs(z - wasZ) > 30) fresh = true; wasZ = z; const quick = fresh || warm > 0;
      const dim = bridge.uniforms.worldDim; u.uDim.value = dim ? dim.value : 1;

      // ───── places: what still moves is not shown
      let grow = gaps.place(v.gaps); for (let i = 0; i < 3; i++) { const a = v.arenas[i]; rest[i] = Math.abs(a - arenas[i]) < 0.001 ? rest[i] + 1 : 0; if (!rest[i]) grow = true; arenas[i] = a; const was = grown[i]; grown[i] = rest[i] < 2 ? 0 : quick || a - z > FAR ? 1 : Math.min(1, was + dT * 1.6); if ((was > 0) !== (grown[i] > 0)) grow = true; }
      endRest = v.end === endAt ? endRest + 1 : 0; endAt = v.end; if (endRest === 2) grow = true; endShown = quick || Number.isNaN(endShown) || Math.abs(endShown - v.end) < 0.02 ? v.end : damp(endShown, v.end, 1.6, dT);
      const back = v.at === 'run' && !town.bright ? BACK : ROUND, first = Math.floor(z / PIECE); if (first !== laidAt || back !== laidBack || grow || warm > 0) { laidAt = first; laidBack = back; layout(z, back, endRest > 1 ? v.end : 1e9); }

      // ───── lamps
      sharp.fill(0); wash.fill(0); halos.begin(); lampHerd.begin(); lampFar.begin(); want.fill(town.bright || (v.part === 2 && (v.at === 'gate' || v.state === 'won')) ? 1 : 0); const lo = z - back - 6, hi = z + AHEAD, victory = v.at === 'cheer' || v.at === 'gate' || v.state === 'won';
      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i]; if (waits[i] >= 0) { const w = waits[i] += dt; if (flying(l) ? w > LATEST : w > 0.05) { waits[i] = -1; rises[i] = 0; } }
        const k = waits[i] >= 0 ? 0 : rises[i] === undefined ? shows(l, z) : Math.min(shows(l, z), rises[i] = Math.min(1, rises[i] + dT * 7)); if (shown[i] === undefined) { shown[i] = k; age[i] = k > 0.5 ? 9 : -1; pop[i] = 0; }
        if (k > 0.02 && age[i] < 0) { age[i] = 0; pop[i] = 1; } else if (k <= 0.02) age[i] = -1; if (age[i] >= 0) age[i] += dT; shown[i] = k; pop[i] = pop[i] > 0.002 ? pop[i] * Math.exp(-dT * 3.2) : 0; if (l.z < lo || l.z > hi) continue;
        const side = -l.side, c = side > 0 ? 1 : 0, light = k * (1 + 0.5 * pop[i]); stand(side * RAIL, 0, l.z, side); (Math.abs(l.z - z) < NEAR ? lampHerd : lampFar).add(m, k, hash(i), 0, 0); if (light < 0.01) continue;
        const s0 = Math.floor(l.z * SHARP / LONG); for (let j = s0 - 4; j <= s0 + 5; j++) { const e = (j + 0.5) * LONG / SHARP - l.z; sharp[(((j % SHARP) + SHARP) % SHARP) * 2 + c] += light * Math.exp(-e * e * 5); }
        const w0 = Math.floor(l.z); for (let j = w0 - 7; j <= w0 + 8; j++) { const e = j + 0.5 - l.z; wash[(((j % LONG) + LONG) % LONG) * 2 + c] += light * Math.exp(-e * e / 6); } halos.add(side * RAIL, BULB_Y, l.z, 1.6 + 0.6 * pop[i], light * 0.62, 0);
        // the light runs on in the channel
        const r = Math.min(REACH, age[i] * RUN); for (let j = Math.max(-M0, Math.ceil(l.z - r)); j <= Math.min(METRES - M0 - 1, l.z + r); j++) want[(j + M0) * 2 + c] = 1;
      }
      // the wave of a cut
      for (let i = 0; i < 4; i++) { const o = surges[i]; if (!o.on) { waves[i].y = 0; continue; } o.age += dT; const run = o.age * SURGE.speed; if (run > o.reach + 9) { o.on = false; waves[i].y = 0; continue; } for (let j = Math.max(0, Math.floor(o.from) + M0); j < Math.min(METRES, o.from + Math.min(run, o.reach) + M0); j++) kept[j] = 1; waves[i].set(o.from + run, 0.9 * clamp01(1 - (run - o.reach) / 9)); }
      const g = (u.uGlow.value as DataTexture).image.data as Uint8Array, from = Math.max(-M0, Math.floor(lo)), to = Math.min(METRES - M0 - 1, Math.ceil(hi));
      for (let c = 0; c < 2; c++) for (let j = from; j <= to; j++) { const n = (j + M0) * 2 + c, w = want[n] || kept[j + M0] ? 1 : 0, k = woke[n] = quick ? w : w ? Math.min(1, woke[n] + dT * 7) : Math.max(0, woke[n] - dT * 3); g[(((j % LONG) + LONG) % LONG) * 4 + 2 + c] = k * 255; }
      for (let i = 0; i < LONG; i++) { g[i * 4] = Math.min(255, wash[i * 2] * 127); g[i * 4 + 1] = Math.min(255, wash[i * 2 + 1] * 127); } (u.uGlow.value as DataTexture).needsUpdate = true;
      const sh = (u.uLamps.value as DataTexture).image.data as Uint8Array; for (let i = 0; i < SHARP; i++) { sh[i * 4] = Math.min(255, sharp[i * 2] * 200); sh[i * 4 + 1] = Math.min(255, sharp[i * 2 + 1] * 200); } (u.uLamps.value as DataTexture).needsUpdate = true;

      // ───── the mini-arena in sight; never two at once
      let next = -1; for (let i = 0; i < 3; i++) if (grown[i] > 0 && arenas[i] > z - (back === BACK ? 24 : 70) && (next < 0 || arenas[i] < arenas[next])) next = i; if (v.at === 'gate' || (v.state === 'won' && v.part === 2)) next = 2;
      const done = next >= 0 && (town.bright || next < v.part || (next === v.part && victory)); won = done ? Math.min(3, won + dT) : 0; if (done && quick) won = 3; const c0 = next >= 0 ? arenas[next] : -300; round.visible = warm > 0 || (next >= 0 && c0 - z < FAR); const up = next >= 0 ? ease(grown[next]) : 1; round.position.set(0, -9 * (1 - up) - 34 * clamp01((c0 - z - 88) / 34) ** 2, c0); arenaU.set(c0, next >= 0 && up > 0.98 && c0 - z < 92 ? 1 : 0, clamp01(won * 1.6), v.at === 'fight' ? 1 : 0); flare = damp(flare, 0, 2.2, dT);
      if (round.visible) for (let i = 0; i < 4; i++) { const a = LAMPS_AT[i], x = Math.sin(a) * (WALL + 0.95), zz = c0 + Math.cos(a) * (WALL + 0.95), k = clamp01((won - 0.12 * i) * 4); m.compose(p.set(x, round.position.y + 0.12, zz), q.setFromAxisAngle(UP, a + Math.PI / 2), size.set(1, 1, 1)); lampHerd.add(m, k, 0.2 * i, 0, 0); halos.add(x, BULB_Y + 0.12, zz, 1.2 + 0.5 * flare, k * (0.6 + 0.4 * flare), 0); }
      lampHerd.end(warm > 0); lampFar.end(warm > 0);

      // ───── the goal
      if (v.at === 'gate' || (v.state === 'won' && v.part === 2)) open = Math.min(1, open + dT * 0.62); const o = ease(open), swing = o + 0.05 * Math.sin(Math.min(1, open * 1.15) * Math.PI) * o; for (const l of leaves) l.o.rotation.y = -l.k * swing * 1.86;
      { const off = endShown - camera.position.z, k = Math.min(1, PIN / Math.max(1, off)); goal.position.set(camera.position.x * (1 - k), camera.position.y * (1 - k), camera.position.z + off * k); goal.scale.setScalar(k); goal.visible = warm > 0 || off > -60; gateU.set(k < 1 || endRest < 2 ? 9999 : v.end, o); }
      const close = v.end - z < 120; petals.visible = rail.visible = warm > 0 || close; points.visible = warm > 0 || !close; glory.visible = beam.visible = warm > 0 || (o > 0.002 && camera.position.z < v.end - 1); beam.visible = warm > 0 || (glory.visible && camera.position.z < v.end - 5.6); /* it has no depth: never over a camera that looks back */ if (glory.visible) halos.add(0, 5, v.end + 0.5, 7, 0.28 * o, 1);
      if (goal.scale.x === 1) halos.add(0, 12.9, v.end - 1, 3.4, 0.5, 1); halos.end();

      // ───── light and air
      const at = town.bright ? 0 : v.at === 'gate' || v.state === 'won' && v.part === 2 ? 3 : v.part; towards(now, STRETCH[at], quick ? 1 : 1 - Math.exp(-dT * 0.9)); city1 = quick ? (partAt(z + 10) === 1 ? 1 : 0) : damp(city1, partAt(z + 10) === 1 ? 1 : 0, 1.4, dT); u.uCity.value = city1; u.uStorm.value = clamp01(now.embers * 1.6 - 0.6);
      u.uHaze.value = now.haze; u.uDisc.value = now.disc; u.uLamp.value = now.lamp; u.uStars.value = now.stars; u.uWet.value = now.wet; u.uSunK.value = now.gleam; u.uVeinK.value = 1; u.uEmbers.value = now.embers; u.uEdge.value = 0; haze.copy(now.low).lerp(now.mid, 0.55);
      // the sun stands a little to the right of the road, so that its long light does not lie under what comes
      sunAt.set(-0.21, now.high, 1).normalize(); sunDir.set(-0.34, 0.80 + now.high, 0.72).normalize(); face += Math.atan2(Math.sin(h.yaw - face), Math.cos(h.yaw - face)) * (1 - Math.exp(-4 * dt)); const f1 = Math.sin(face), f2 = Math.cos(face), lz = Math.round((z + 0.6) * 50) / 50; front.set(-f1 * 0.72 + f2 * 0.40, 0.62, -f2 * 0.72 - f1 * 0.40).normalize();
      key.target.position.set(h.x * 0.6, 0.4, lz); key.position.set(h.x * 0.6, 0.4, lz).addScaledVector(sunDir, 20); key.color.copy(now.sun).lerp(WHITE, 0.25); key.intensity = now.sunK * 0.9; fill.target.position.set(h.x, 1, z); fill.position.set(h.x, 1, z).addScaledVector(front, 14); fill.color.copy(now.front).lerp(WHITE, 0.6); fill.intensity = now.fillK * 1.15;
      rim.target.position.set(h.x, 1, z); rim.position.set(h.x + f1 * 12 - f2 * 6, 7, z + f2 * 12 + f1 * 6); rim.color.copy(now.sun).lerp(COOL, 0.25); rim.intensity = now.rimK * 1.1 + 1.4 * o; sky.color.copy(now.up).lerp(WHITE, 0.25); sky.groundColor.copy(now.down); sky.intensity = now.skyK;
      // ground, clouds
      gaps.update(z, v.end, dT, warm > 0); ground.position.z = Math.round(z / 22) * 22; clouds.visible = true; passing.update(z); fresh = false; if (warm > 0) warm--;
    },
  };
  return town;
};
export default make;
