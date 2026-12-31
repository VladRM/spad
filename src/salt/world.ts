/** The bridge of the trial: the evening, the balustrade, the lamps and the gate of the bridge to the dragon (src/pod/art), cut by three gaps. New here: ends of the bridge, mill, log, timber, rings, rubble. */
import { STRETCH, townUniforms, feel } from '../pod/art/town-look.ts';
import { BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Path, PlaneGeometry, Quaternion, RepeatWrapping, ShaderMaterial, Shape, SphereGeometry, SRGBColorSpace, Vector3, type Camera, type Material, type Object3D } from 'three';
import { clamp01, ease, loadModel } from '../comun/load.ts';
import { hash, Herd } from '../drum-nou/art/town-paint.ts';
import { floorMaterial } from '../pod/art/town-floor.ts';
import { melt, stone } from '../pod/art/town-paint.ts';
import { farClouds, Halos, makeDome, makeEmbers, NearClouds } from '../pod/art/town-sky.ts';
import { SKY, towards } from '../solar/art/arena-look.ts';
import { makeRings } from './show/ring.ts';
import type { Gap, WalkView } from './walk.ts';

const RAIL = 3.9, PIECE = 2.75, POST = 5.5, HALF = 4.3, WHITE = new Color(1, 1, 1), COOL = new Color('#8EA0FF'), UP = new Vector3(0, 1, 0);
/** Water of the canal lies so deep. */
const WATER = -1.5;

function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; }
const wall = () => painted(512, 512, (g) => { g.fillStyle = '#4b4152'; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 8; r++) for (let i = -1; i < 5; i++) { const n = hash(r * 7 + ((i + 5) % 5) * 3.3), l = 40 + 13 * n, x = i * 102.4 + (r % 2) * 51; for (const dx of i < 0 || i > 3 ? [0, 512, -512] : [0]) { g.fillStyle = `hsl(${270 + 40 * n} 9% ${l}%)`; g.fillRect(x + dx + 3, r * 64 + 3, 96, 58); g.fillStyle = '#ffffff16'; g.fillRect(x + dx + 3, r * 64 + 3, 96, 6); } } });
const wood = () => painted(256, 256, (g) => { g.fillStyle = '#8a5a34'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 3 ? '45,24,12' : '214,150,92'},${0.1 + 0.2 * hash(i)})`; g.fillRect(0, hash(i + 0.4) * 256, 256, 1 + 4 * hash(i + 0.7)); } });

export async function makeWorld(v0: Pick<WalkView, 'gaps' | 'bars' | 'end'>) {
  const s = townUniforms(), { u, now } = s, [near, far, old, dome] = await Promise.all([loadModel('pod/town'), loadModel('solar_far'), loadModel('duel_far'), makeDome(s as never)]), root = new Group(), { gaps, end } = v0;
  const put = <T extends Object3D>(o: T, to: Object3D = root) => { o.frustumCulled = o.castShadow = o.receiveShadow = false; to.add(o); return o; };
  /** Ordinary material in the air of this evening. */
  const airy = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => { const m = new MeshStandardMaterial(o); m.onBeforeCompile = (x) => { Object.assign(x.uniforms, u); x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAir;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w_ = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw_ = instanceMatrix * w_;\n#endif\nvAir = (modelMatrix * w_).xyz; }'); x.fragmentShader = x.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAir;\n${SKY}`).replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = inAir(gl_FragColor.rgb, vAir);\n#include <colorspace_fragment>'); }; m.customProgramCacheKey = () => 'salt-air'; return m; };
  const brick = wall(); brick.repeat.set(0.22, 0.22); const grain = wood(), rock = airy({ map: brick, roughness: 0.9 }), plain = airy({ color: '#4d4358', roughness: 0.92 }), plank = airy({ map: grain, roughness: 0.75 }), gold = airy({ color: '#d99a3c', roughness: 0.38, metalness: 0.7 }), cloth = airy({ color: '#e9d9bd', roughness: 0.95, side: DoubleSide });

  // ───────────── the road in pieces, balustrade and lamps
  const parts: [number, number][] = []; { let from = -30; for (const g of gaps) { parts.push([from, g.edge]); from = g.far; } parts.push([from, end + 40]); }
  const bridge = stone(s, { NEAR: 1, WAKE: 1 }), pillar = stone(s, { NEAR: 1, WAKE: 1, POST: 1 }), glass = stone(s, { LAMP: 1, NEAR: 1, WAKE: 1 }), isle = stone(s, {}), floor = floorMaterial(s), m = new Matrix4(), q = new Quaternion(), p = new Vector3(), size = new Vector3();
  const herd = (from: typeof near, name: string, most: number, mat: Material) => { const h = new Herd(melt(from, name), mat, most); put(h.mesh); return h; };
  const rails = herd(near, 'rail', 260, bridge), posts = herd(near, 'post', 130, pillar), lamps = herd(near, 'lamp', 60, glass), bulbs: Vector3[] = [], stand = (x: number, z: number, side: number, long = 1) => m.compose(p.set(x, 0, z), q.setFromAxisAngle(UP, -side * Math.PI / 2), size.set(long, 1, 1));
  for (const [a, b] of parts) {
    const g = put(new Mesh(new PlaneGeometry(6.7, b - a).rotateX(-Math.PI / 2).translate(0, 0, (a + b) / 2), floor)); g.receiveShadow = true;
    const deck = put(new Mesh(new BoxGeometry(HALF * 2, 1.3, b - a - 0.1).translate(0, -0.68, (a + b) / 2), plain)); deck.receiveShadow = false;
    for (const side of [-1, 1]) {
      const n = Math.max(1, Math.round((b - a) / PIECE)), long = (b - a) / n; for (let i = 0; i < n; i++) { stand(side * RAIL, a + (i + 0.5) * long, side, long / PIECE); rails.add(m, 0, hash(a + i), 0, 0); }
      // lamps on both sides of every gap, then every 22 units; posts between them
      const k = Math.max(1, Math.round((b - a) / POST)); for (let i = 0; i <= k; i++) { const z = Math.min(b - 0.35, Math.max(a + 0.35, a + (b - a) * i / k)); stand(side * RAIL, z, side); if (i === 0 || i === k || (i % 4 === 2 && i < k - 2)) { lamps.add(m, 1, hash(z), 0, 0); bulbs.push(new Vector3(side * RAIL, 2.86, z)); } else posts.add(m, 0, hash(z), 0, 0); }
    }
  }
  for (const h of [rails, posts, lamps]) h.end();

  // ───────────── ends of the bridge: a pier with an arch, and what broke off
  const front = new Shape([[-HALF, -34], [HALF, -34], [HALF, -0.05], [-HALF, -0.05]].map(([x, y]) => new Vector3(x, y, 0) as never)), hole = new Path(); hole.moveTo(-2.5, -33); hole.lineTo(-2.5, -5.4); hole.absarc(0, -5.4, 2.5, Math.PI, 0, true); hole.lineTo(2.5, -33); front.holes.push(hole);
  const pier = new ExtrudeGeometry(front, { depth: 4.5, bevelEnabled: false }), cornice = new BoxGeometry(HALF * 2 + 0.5, 0.45, 0.5), teeth: { at: Vector3; size: Vector3; turn: number }[] = [];
  for (const g of gaps) for (const [z, dir] of [[g.edge, -1], [g.far, 1]] as const) {
    put(new Mesh(pier, rock)).position.set(0, 0, dir < 0 ? z - 4.45 : z - 0.05); if (g.kind !== 'bridge') { const c = put(new Mesh(cornice, plain)); c.position.set(0, -0.3, z + dir * -0.12); }
    else for (let i = 0; i < 17; i++) { const r = hash(i * 3.1 + z), w = 0.45 + 0.5 * hash(i + z), x = -HALF + (i + 0.5) / 17 * HALF * 2, out = 0.25 + 1.15 * r * r * (Math.abs(x) > 3 ? 1.5 : 0.8); teeth.push({ at: new Vector3(x, -0.36 - 0.5 * hash(i + 9 + z), z - dir * out * 0.42), size: new Vector3(w, 0.55 + 0.9 * hash(i + 4), out), turn: (r - 0.5) * 0.5 }); }
  }
  const box = new BoxGeometry(1, 1, 1), broken = put(new InstancedMesh(box, plain, teeth.length)); teeth.forEach((t, i) => broken.setMatrixAt(i, m.compose(t.at, q.setFromAxisAngle(UP, t.turn), t.size)));

  // ───────────── the canal with the mill that lies in it; ruins in the moat
  const mill = new Group(), canal = gaps[1], moat = gaps[2], mid = (canal.edge + canal.far) / 2, wide = canal.far - canal.edge; put(mill).position.set(0, WATER + 0.12, mid);
  const water = put(new Mesh(new PlaneGeometry(46, wide).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec3 w; uniform float uT; uniform sampler2D uGrain; ${SKY} void main() { vec2 p = w.xz * .045; float a = texture2D(uGrain, p + vec2(uT * .012, uT * .004)).r, b = texture2D(uGrain, p * 2.7 - vec2(uT * .019, 0.)).r; vec3 e = normalize(w - cameraPosition), n = normalize(vec3((a - .5) * .5, 1., (b - .5) * .5)), r = reflect(e, n); r.y = abs(r.y) + .02; float f = .16 + .84 * pow(1. - max(0., -dot(e, n)), 3.); vec3 c = mix(vec3(.035, .07, .16), skyCol(normalize(r)), f * .8); c += vec3(1., .75, .5) * smoothstep(.66, .80, a * .6 + b * .5) * .28; gl_FragColor = vec4(inAir(c, w), 1.);\n#include <colorspace_fragment>\n}` }))); water.position.set(0, WATER, mid);
  for (const side of [-1, 1]) for (const [z, d] of [[canal.edge - 1.5, 3], [canal.far + 1.5, 3]]) { const b = put(new Mesh(new BoxGeometry(18.4, 9, d), rock)); b.position.set(side * 13.6, -4.75, z); const top = put(new Mesh(new BoxGeometry(18.6, 0.35, d + 0.3), plain)); top.position.set(side * 13.6, -0.2, z); }
  for (const side of [-1, 1]) { const b = put(new Mesh(new BoxGeometry(1.2, 8, wide), plain)); b.position.set(side * 22.6, -4.4, mid); }
  for (let i = 0; i < 4; i++) { const arm = new Group(); arm.rotation.y = Math.PI / 4 + i * Math.PI / 2; const beam = put(new Mesh(new BoxGeometry(8.6, 0.24, 0.34), plank), arm); beam.position.x = 4.3; for (let j = 0; j < 7; j++) put(new Mesh(new BoxGeometry(0.16, 0.16, 2.1), plank), arm).position.set(2 + j * 1.05, 0.04, 0.95); for (const z of [1.98]) put(new Mesh(new BoxGeometry(6.6, 0.18, 0.2), plank), arm).position.set(5.2, 0.04, z); for (let j = 0; j < 6; j++) { if (hash(i * 7 + j) > 0.68) continue; const c = put(new Mesh(new BoxGeometry(0.98, 0.05, 1.72 * (0.6 + 0.4 * hash(j + i))), cloth), arm); c.position.set(2.5 + j * 1.05, 0.15, 0.98); } mill.add(arm); }
  { const hub = put(new Mesh(new CylinderGeometry(1.15, 1.35, 0.6, 20), gold), mill); hub.position.y = 0.15; put(new Mesh(new SphereGeometry(0.6, 20, 12), gold), mill).position.y = 0.45; }
  for (const [x, z, h, w] of [[-7.5, 5, -4.2, 2.6], [8, 9, -3.4, 2.4], [-9.5, 14, -5, 3], [3.4, 6.2, -6.5, 1.8], [-2.6, 11.8, -6, 2.1]]) { const b = put(new Mesh(new BoxGeometry(w, 26, w), rock)); b.position.set(x, h - 13, moat.edge + z); b.rotation.y = z; put(new Mesh(new BoxGeometry(w + 0.4, 0.4, w + 0.4), plain)).position.set(x, h, moat.edge + z); }

  // ───────────── gate, islands, sky
  const goal = put(new Group()), solid = stone(s, { NEAR: 1 }), gate = put(new Mesh(melt(near, 'gate', true), solid), goal); gate.rotation.y = Math.PI; goal.position.z = end + 9; const leaves = ([1, -1] as const).map((k) => { const o = put(new Mesh(melt(near, k > 0 ? 'door_R' : 'door_L', true), solid)); const hinge = new Group(); hinge.rotation.y = Math.PI; hinge.add(o); goal.add(hinge); o.position.x = k * 3.95; return { o, k }; });
  const isles = new Map(['citadel', 'falls', 'hall', 'towers', 'arches', 'great'].map((n) => [n, herd(far.has(n) ? far : old, n, 5, isle)] as const)); for (const h of isles.values()) h.begin();
  // name, aside (+ = left on the screen), along, height, size
  for (const [n, x, z, y, k] of [['citadel', 64, 150, -7, 1], ['arches', 46, 40, -6, 1.1], ['towers', -44, 70, -6, 1.3], ['falls', -62, 170, -8, 1.05], ['hall', 48, 95, -6, 1.2], ['towers', 40, 205, -6, 1.4], ['arches', -52, 125, -6, 1.2], ['hall', -50, 235, -6, 1.2], ['citadel', 58, 330, -7, 1.1], ['towers', -40, 300, -5, 1.4], ['falls', 66, 265, -8, 1], ['arches', 44, 285, -5, 1.2], ['hall', -60, 375, -6, 1.4], ['towers', 42, 390, -5, 1.6], ['citadel', -70, 440, -8, 1.2], ['falls', 60, 450, -8, 1.2]] as const) { m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, Math.atan2(-Math.sign(x), -0.75)), size.setScalar(k)); isles.get(n)!.add(m, 0, hash(z), 0, 0); } for (const h of isles.values()) h.end();
  const clouds = put(farClouds(s)), passing = new NearClouds(s), halos = new Halos(s, 90), embers = makeEmbers(s); put(dome); dome.renderOrder = 0.5; put(passing.mesh); passing.mesh.renderOrder = 2.1; put(halos.mesh); put(embers); clouds.renderOrder = 2; { const d = dome.material as ShaderMaterial; d.depthTest = true; d.vertexShader = d.vertexShader.replace('gl_Position.z = 0.;', 'gl_Position.z = gl_Position.w * .99999;'); }
  // under the hero there is nothing but cloud
  const key = new DirectionalLight(WHITE, 3), fill = new DirectionalLight(WHITE, 2), rim = new DirectionalLight(WHITE, 2), sky = new HemisphereLight(WHITE, WHITE, 0.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -6, right: 6, top: 12, bottom: -5, near: 1, far: 44 }); root.add(key, key.target, fill, fill.target, rim, rim.target, sky);

  // ───────────── what he meets
  const bars = v0.bars.map((b) => {
    const o = put(new Group()); o.position.z = b.z; const add = (g: BoxGeometry | CylinderGeometry, mat: Material, x: number, y: number, z = 0) => { const e = new Mesh(g, mat); e.position.set(x, y, z); e.castShadow = true; o.add(e); return e; };
    if (b.kind === 'log') { add(new CylinderGeometry(0.31, 0.34, 6.5, 14).rotateZ(Math.PI / 2), plank, 0, 0.32); for (const x of [-2.3, 0, 2.3]) add(new CylinderGeometry(0.36, 0.36, 0.2, 14).rotateZ(Math.PI / 2), gold, x, 0.32); }
    else { add(new BoxGeometry(7.4, 0.5, 0.5), plank, 0, 1.72); for (const x of [-1.9, 1.9]) add(new BoxGeometry(0.26, 0.58, 0.58), gold, x, 1.72); for (const x of [-3.5, 3.5]) { add(new BoxGeometry(0.42, 2.3, 0.42), plank, x, 1.15); add(new BoxGeometry(0.6, 0.2, 0.6), gold, x, 2.32); } }
    return o;
  });
  const rings = gaps.map((g: Gap) => { const r = makeRings(g); root.add(r.root); return r; });

  const hero = u.uHero.value as Vector3, sunAt = u.uSunAt.value as Vector3, sunDir = u.uSunDir.value as Vector3, frontAt = u.uFrontDir.value as Vector3, feet = feel.uFeet.value; let clock = 0, first = true, open = 0;
  return {
    root, dome, reset() { open = 0; first = true; },
    /** t: clock of the game; dt real seconds */
    update(v: WalkView, t: number, dt: number, tip: { hilt: Vector3; tip: Vector3 }, _camera: Camera) {
      const h = v.hero, l = v.leap; clock += dt * Math.max(0.25, v.pace); u.uT.value = clock; hero.set(0, Math.max(0, h.y), h.z); const look = STRETCH[v.gap === 0 ? 1 : v.gap === 1 ? 1 : 2]; towards(now, look, first ? 1 : 1 - Math.exp(-dt * 0.25)); first = false;
      u.uHaze.value = now.haze; u.uDisc.value = now.disc; u.uLamp.value = now.lamp; u.uStars.value = now.stars; u.uWet.value = now.wet; u.uSunK.value = now.gleam; u.uEmbers.value = now.embers;
      sunAt.set(-0.21, now.high, 1).normalize(); sunDir.set(-0.34, 0.8 + now.high, 0.72).normalize(); frontAt.set(0.4, 0.62, -0.72).normalize(); const z = Math.round((h.z + 0.6) * 50) / 50;
      key.target.position.set(0, 0.4, z); key.position.set(0, 0.4, z).addScaledVector(sunDir, 20); key.color.copy(now.sun).lerp(WHITE, 0.25); key.intensity = now.sunK * 0.9; fill.target.position.set(0, 1, z); fill.position.set(0, 1, z).addScaledVector(frontAt, 14); fill.color.copy(now.front).lerp(WHITE, 0.6); fill.intensity = now.fillK * 1.15; rim.target.position.set(0, 1, z); rim.position.set(-6, 7, z + 12); rim.color.copy(now.sun).lerp(COOL, 0.25); rim.intensity = now.rimK * 1.1; sky.color.copy(now.up).lerp(WHITE, 0.25); sky.groundColor.copy(now.down); sky.intensity = now.skyK;
      feel.uHilt.value.copy(tip.hilt); feel.uTip.value.copy(tip.tip); feel.uBladeK.value = 0.6 + 0.8 * l.light; const air = 1 / (1 + 1.2 * Math.abs(h.y)); feet[0].set(0, h.z, 0.72 + 0.25 * Math.max(0, h.y), 0.55 * air); feet[1].set(0, h.z, 0.36, 0.75 * air);
      passing.update(h.z); halos.begin(); for (const b of bulbs) if (b.z > h.z - 12 && b.z < h.z + 95) halos.add(b.x, b.y, b.z, 1.6, 0.6, 0); halos.end();
      mill.rotation.y = 0.1 * Math.sin(clock * 0.21); mill.position.y = WATER + 0.12 + 0.05 * Math.sin(clock * 0.9);
      if (v.state === 'won') open = Math.min(1, open + dt * 0.5); for (const d of leaves) d.o.rotation.y = -d.k * ease(open) * 1.8;
      v.bars.forEach((b, i) => { const o = bars[i]; o.visible = b.z > h.z - 9 && b.z < h.z + 120; if (b.state === 'hit' && b.kind === 'log') { o.position.z = Math.min(o.position.z + dt * 7, b.z + 3); o.position.y = Math.max(-1, o.position.y - dt * 1.4); } else { o.position.z = b.z; o.position.y = 0; } });
      rings.forEach((r, i) => r.update(i === v.gap ? l : null, h.z, clock, i < v.gap));
    },
  };
}
export type World = Awaited<ReturnType<typeof makeWorld>>;
