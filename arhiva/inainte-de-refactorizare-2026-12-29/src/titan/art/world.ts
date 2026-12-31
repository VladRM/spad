/**
 * The walking giant, its three plates and the storm it walks through (blender/titan_world.py). Everything that is far or belongs to the giant has its own cheap light and haze
 * (`armour`); only the floor of the plates is lit by the scene and takes shadows. Repeated pieces are instanced and laid every frame, those out of sight are left out.
 *   s      place along the back, counted from the first plate towards the head; the plates sit at s = 0, 24, 48 and `at` is the plate under the hero, so z = -(s - at);
 *   tilt   the plate turns exactly by view.tilt; the rings of the back follow later and less, the shoulders lead (view.coming), the leg on the low side sinks into the clouds;
 *   walk   feet stand in the clouds and are pushed back by the stride, swing forward, stamp; left lands at stride 0, right at 0.5 (learnt from `footfall` if it is otherwise);
 *   tail   hangs over the picture from behind; a `tail` threat takes its tip: drawn back during warn, then threat.x, lower edge threat.y;
 *   lurch  a sneeze: the head goes back, everything bucks, the old plate falls away below, 24 units of the back rush by, the next plate comes up. At 1 all is at rest.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DoubleSide, DynamicDrawUsage, Euler, Frustum, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh,
  MeshLambertMaterial, MirroredRepeatWrapping, PlaneGeometry, Quaternion, RepeatWrapping, RGBAFormat, ShaderMaterial, Sphere, SRGBColorSpace, TextureLoader, Vector3, Vector4, type IUniform, type Material, type Object3D,
} from 'three';
import { bump, clamp01, damp, ease, lerp, loadModel, springy, srgb, type Model } from '../../joc/art/load.ts';
import { CAM, PLATE } from '../frame.ts';
import type { Side, TitanEvent, TitanView, TitanWorld } from '../types.ts';

const RAD = Math.PI / 180, TAU = Math.PI * 2, STEP = 24, SPEED = 4.6, SEA = -12.5, HAZE = '#50558C';
/** From the plate to the neck, part by part: the head comes nearer. */
const NECK = 106, HEAD = 11, CLAW = 8;
const RINGS = 9, RING0 = 20, RING = 8, PAIRS = [-14, 34, 82], TAIL = 13;
const SUN_AT = 199, SUN = new Vector3(Math.sin(SUN_AT * RAD), 0.25, Math.cos(SUN_AT * RAD)).normalize(), KEY = new Vector3(0.5, 0.85, 0.28).normalize();
/** Big fans of the second plate: place, normal, radius (FANS in the Blender script), and the two wells. */
const FANS = [[10.9, -1.35, -7, 0.36, 1, 0, 2.15], [-10.9, -1.35, -7, -0.36, 1, 0, 2.15], [0, -0.75, -15.2, 0, 1, 0.22, 2.9], [4.5, -0.36, -6.35, 0, 1, 0, 1.75], [-4.5, -0.36, -6.35, 0, 1, 0, 1.75]];
/** Islands: kind, x, height of the turf, size, where they start on their way. Hubs of the windmills in island units: x, y, z, blade. */
const ISLES = [[0, -62, -3, 11, 0.66], [1, 68, -4, 11, 0.5], [0, 104, -1, 14, 0.74], [1, -98, 0, 13, 0.8], [0, 78, -4, 9, 0.12], [1, -74, -5, 10, 0.24], [0, -132, 2, 16, 0.42], [1, 140, 3, 17, 0.95]], WAY = 300;
const HUBS = [[[0.5, 1.15, 0.08, 0.46], [-0.78, 0.72, -0.07, 0.32]], [[0.42, 0.9, 0.18, 0.4]]];

const v3 = (v: Vector3) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`, col = (hex: string) => { const c = srgb(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Tileable soft noise: R broad, G fine, B patches. */
function noiseTexture() {
  const N = 256, out = new Uint8Array(N * N * 4).fill(255), layer = (seed: number, cells: number, oct: number, ch: number) => {
    const r = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, amp *= 0.5) {
      const w = cells << o, g = Float32Array.from({ length: w * w }, dice(seed + o * 17)); sum += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * w, fy = y / N * w, x0 = fx | 0, y0 = fy | 0, a = fx - x0, b = fy - y0, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), x1 = (x0 + 1) % w, y1 = (y0 + 1) % w;
        r[y * N + x] += amp * ((g[y0 * w + x0] * (1 - u) + g[y0 * w + x1] * u) * (1 - v) + (g[y1 * w + x0] * (1 - u) + g[y1 * w + x1] * u) * v);
      }
    }
    for (let i = 0; i < N * N; i++) out[i * 4 + ch] = clamp01((r[i] / sum - 0.5) * 1.7 + 0.5) * 255;
  };
  layer(11, 5, 5, 0); layer(23, 24, 3, 1); layer(37, 4, 3, 2);
  const t = new DataTexture(out, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Two billowing clouds side by side: red = light, alpha = shape. */
function puffTexture() {
  const W = 512, H = 160, e = document.createElement('canvas'), c = e.getContext('2d')!, rnd = dice(53); e.width = W; e.height = H;
  for (const x0 of [128, 384]) for (let i = 0; i < 46; i++) {
    const k = i / 46, a = (rnd() - 0.5) * 2, x = x0 + a * (74 + 22 * k), r = (15 + rnd() * 17) * (1.15 - 0.55 * Math.abs(a)), y = 118 - (1 - a * a) * 62 * (1 - k) * (0.55 + 0.45 * rnd()) - r * 0.25, l = 105 + 60 * (1 - k) + rnd() * 25;
    const g = c.createRadialGradient(x, y - r * 0.42, r * 0.1, x, y, r); g.addColorStop(0, `rgba(${l + 78},0,0,1)`); g.addColorStop(0.5, `rgba(${l + 34},0,0,1)`); g.addColorStop(0.82, `rgba(${l + 2},0,0,.95)`); g.addColorStop(1, `rgba(${l - 8},0,0,0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.globalCompositeOperation = 'destination-in'; const f = c.createLinearGradient(0, 78, 0, 146); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = f; c.fillRect(0, 0, W, H);
  return new CanvasTexture(e);
}
/** All pieces of a node in one geometry; `lit`: 0 painted, 1 shines, 2 falling water. `skip`: a material that stays on its own. */
function melt(node: Object3D, scale = 1, skip = '') {
  const list = (node as Mesh).isMesh ? [node as Mesh] : (node.children.filter((o) => (o as Mesh).isMesh && o.userData.piece) as Mesh[]), parts = list.filter((m) => (m.material as Material).name !== skip);
  const total = parts.reduce((n, m) => n + m.geometry.attributes.position.count, 0), p = new Float32Array(total * 3), n = new Float32Array(total * 3), c = new Float32Array(total * 3), lit = new Float32Array(total), index: number[] = []; let b = 0;
  for (const m of parts) {
    const g = m.geometry, a = g.attributes, on = (m.material as Material).name === 'glow' ? 1 : 0;
    for (let i = 0; i < a.position.count; i++) { const o = (b + i) * 3; p[o] = a.position.getX(i) * scale; p[o + 1] = a.position.getY(i) * scale; p[o + 2] = a.position.getZ(i) * scale; n[o] = a.normal.getX(i); n[o + 1] = a.normal.getY(i); n[o + 2] = a.normal.getZ(i); c[o] = a.color.getX(i); c[o + 1] = a.color.getY(i); c[o + 2] = a.color.getZ(i); lit[b + i] = on; }
    for (let i = 0; i < g.index!.count; i++) index.push(g.index!.getX(i) + b); b += a.position.count;
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setAttribute('normal', new BufferAttribute(n, 3)); g.setAttribute('color', new BufferAttribute(c, 3)); g.setAttribute('lit', new BufferAttribute(lit, 1)); g.setIndex(index);
  return g;
}
/** Adds strips of falling water (x, top, z, width, height) to an island. */
function pour(g: BufferGeometry, falls: number[][]) {
  const a = g.attributes, old = a.position.count, add = falls.length * 4, idx = [...(g.index!.array as Uint32Array)], out: Record<string, Float32Array> = {};
  for (const k in a) { const s = a[k].itemSize; out[k] = new Float32Array((old + add) * s); out[k].set(a[k].array as Float32Array); }
  falls.forEach(([x, y, z, w, h], i) => { [[-0.5, 0], [0.5, 0], [-0.62, 1], [0.62, 1]].forEach(([u, v], j) => { const q = old + i * 4 + j; out.position.set([x + u * w, y - v * h, z + 0.05 * v], q * 3); out.normal.set([u * 2, v, 1], q * 3); out.color.set([0.8, 0.95, 1], q * 3); out.lit[q] = 2; }); const q = old + i * 4; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); });
  for (const k in out) g.setAttribute(k, new BufferAttribute(out[k], out[k].length / (old + add))); g.setIndex(idx); return g;
}

/** Colour of the air towards a direction, close to the painted horizon there. */
const AIR = `float lobe(vec2 d, vec2 c, float n) { return pow(max(0., dot(d, c)), n); }
  vec3 air(vec3 v) { vec2 d = normalize(v.xz), s = normalize(vec2(${SUN.x.toFixed(3)}, ${SUN.z.toFixed(3)})); return ${col('#4C5290')} + ${col('#8A5A5E')} * lobe(d, s, 9.) + ${col('#5E4430')} * lobe(d, s, 40.); }`;

export default async function makeWorld(): Promise<TitanWorld> {
  const root = new Group(), plate = new Group(), rnd = dice(97); root.add(plate);
  const [plates, giant, sky] = await Promise.all([loadModel('titan/world_plates'), loadModel('titan/world_giant'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/act_sky.webp`).catch(() => null)]);
  const u = {
    uT: { value: 0 }, uWalk: { value: 0 }, uNoise: { value: noiseTexture() } as IUniform, uPuff: { value: puffTexture() } as IUniform, uLamp: { value: 1 }, uFlash: { value: new Vector4(0, 0, 1, 0) }, uDrop: { value: 0 },
    /** Last three steps of the giant: x, z, age in seconds, power. */
    uStep: { value: [new Vector4(0, 0, 99, 0), new Vector4(0, 0, 99, 0), new Vector4(0, 0, 99, 0)] }, uFeet: { value: new Vector3() },
  };
  const own = (...n: (keyof typeof u)[]) => Object.fromEntries(n.map((k) => [k, u[k]]));
  const put = (g: BufferGeometry, m: Material, order = 0, to: Object3D = root) => { const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; to.add(o); return o; };

  // ───────────── armour: painted light (cool from behind the player, gold from the break ahead), wet gleam, haze, feet lost in the clouds
  const skin = (land: boolean) => new ShaderMaterial({
    uniforms: own('uT', 'uNoise', 'uLamp', 'uFlash', 'uDrop'), vertexColors: true, defines: land ? { LAND: 1 } : {},
    vertexShader: `attribute float lit; varying vec3 vC, vN, vW, vP, vO, vS; varying float vL;
      void main() { mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vC = color.rgb; vL = lit; vP = position; mat3 r = mat3(m); vO = normal; vS = position * vec3(length(r[0]), length(r[1]), length(r[2])); vN = lit > 1.5 ? normal : r * (normal / vec3(dot(r[0], r[0]), dot(r[1], r[1]), dot(r[2], r[2]))); vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${AIR} uniform sampler2D uNoise; uniform vec4 uFlash; uniform float uT, uLamp, uDrop; varying vec3 vC, vN, vW, vP, vO, vS; varying float vL;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { vec3 v = vW - cameraPosition; float d = length(v); vec3 e = v / d, a = air(v), c = vC;
        if (vL > 1.5) { float k = texture2D(uNoise, vec2(vP.x * 1.7, vP.y * .35 + uT * .16)).g, x = abs(vN.x); c = mix(${col('#5FA6D8')}, ${col('#E6F8FF')}, smoothstep(.35, .7, k) + .4 * (1. - vN.y)); if (x + k * .35 > 1.1) discard; c = mix(c, a * 1.3, .15 + .45 * vN.y); }
        else if (vL > .5) c *= mix(1., uLamp, .8);
        else {
          vec3 n = normalize(vN); vec4 q = texture2D(uNoise, vP.xz * .31 + vP.y * vec2(.23, .37)); c *= .84 + .32 * q.r; float win = 0.;
          #ifndef LAND
            // big uneven sheets with thin seams and now and then a small lit window, as big as the hero: they tell how big the rest is
            vec3 o = abs(vO); vec2 s = o.y > max(o.x, o.z) ? vS.xz : o.x > o.z ? vS.zy : vS.xy; vec2 size = vec2(5.6, 4.3); s = s / size + .37; vec2 id = floor(s), f = fract(s), e2 = abs(f - .5) * size;
            float px = d * .0013, near = 1. - smoothstep(.10, .30, px), h = h2(id), blue = step(vC.r * 2., vC.b); vec2 t = step(.45, vec2(h2(id + vec2(floor(f.x + .5), .3)), h2(id + vec2(.7, floor(f.y + .5))))), sm = (size * .5 - e2) + (1. - t) * 9.;
            c *= 1. + (h - .5) * .16 * near; c *= 1. - .30 * near * (1. - smoothstep(.02, .04 + px * 1.5, min(sm.x, sm.y)));
            vec2 g2 = abs(vec2(e2.x - 1.1, e2.y)); win = blue * step(.80, fract(h * 7.31)) * step(16., d) * step(o.y, .8) * (1. - smoothstep(.26, .26 + px, g2.x)) * (1. - smoothstep(.17, .17 + px, g2.y)) * min(1., .16 / px);
          #endif
          float back = max(0., dot(n, ${v3(SUN)}) * .85 + .15), rim = 1. - max(0., dot(n, -e)); rim *= rim; rim *= rim;
          vec3 light = mix(vec3(.15, .13, .30), vec3(.46, .48, .80), n.y * .5 + .5) + vec3(.92, .88, .92) * max(0., dot(n, ${v3(KEY)}));
          light += vec3(2.0, 1.05, .42) * back * back + vec3(.5, .5, .9) * uFlash.w * max(0., dot(n, uFlash.xyz));
          c *= light; vec3 g = reflect(e, n); float wet = .45 + .7 * q.r;
          c += (vec3(1., .62, .30) * pow(max(0., dot(g, ${v3(SUN)})), 14.) * .75 + vec3(.55, .62, .95) * pow(max(0., dot(g, ${v3(KEY)})), 22.) * .45) * wet * smoothstep(-.2, .4, n.y + .2) + (a * .30 + vec3(.30, .16, .06) * max(0., dot(n, ${v3(SUN)}) + .4)) * rim * .7; c = mix(c, vec3(1., .66, .20) * uLamp, win);
        }
        float haze = smoothstep(20., 190., d); haze = haze * (vL > .5 ? .55 : .92); float foot = 1. - smoothstep(${(SEA - 1).toFixed(1)}, ${(SEA + 9).toFixed(1)}, vW.y - uDrop + 2.5 * texture2D(uNoise, vW.xz * .02 + uT * .01).r);
        gl_FragColor = vec4(mix(c, a * (1. + .12 * foot), max(haze, foot * .94)), 1.);
        #include <colorspace_fragment>
      }`,
  }), armour = skin(false), land = skin(true);
  // ───────────── the floor: matte, dark, lit by the scene; wet sheen, the warm light of the lamps on the edge
  const deck = new MeshLambertMaterial({ vertexColors: true, color: '#A6AABC' });
  deck.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own('uNoise', 'uLamp', 'uT', 'uFeet'));
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vWo;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = position; vWo = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vWo; uniform sampler2D uNoise; uniform float uLamp, uT; uniform vec3 uFeet; ${AIR}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 n1 = texture2D(uNoise, vAt.xz * .043 + vAt.y * .1), n2 = texture2D(uNoise, vAt.zx * .21); diffuseColor.rgb *= (.88 + .22 * n1.r) * (.95 + .10 * n2.g);
        float under = distance(vAt.xz, uFeet.xz) / (.62 + .22 * uFeet.y), shade = 1. - (.55 - .18 * min(1., uFeet.y)) * smoothstep(1., .25, under) * step(-.5, uFeet.y); diffuseColor.rgb *= shade;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 v = normalize(vWo - cameraPosition); vec2 h = normalize(v.xz); float wet = smoothstep(.42, .66, n1.b), flat1 = 1. + v.y, rip = texture2D(uNoise, vAt.xz * .16 + vec2(uT * .013, -uT * .009)).g; flat1 *= flat1 * flat1;
        diffuseColor.rgb *= 1. - .22 * wet; totalEmissiveRadiance += (air(v) * .55 + vec3(.30, .18, .10) * lobe(h, normalize(vec2(${SUN.x.toFixed(3)}, ${SUN.z.toFixed(3)})), 40.)) * flat1 * (.14 + .26 * wet) * (.75 + .4 * rip) * .6 * shade;
        float side = 7.2 - abs(vAt.x); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.2, .66, .28) * exp(-side * side * 1.6) * uLamp * .8;`);
  };
  deck.customProgramCacheKey = () => 'titan-deck';

  const looks = [0, 1, 2].map((i) => {
    const g = new Group(), node = plates.part(`plate${i}`); put(melt(node, 1, 'deck'), armour, 0, g);
    node.traverse((o) => { const m = o as Mesh; if (m.isMesh && (m.material as Material).name === 'deck') { const f = put(m.geometry, deck, 0, g); f.receiveShadow = true; } });
    const bed = put((plates.part(i === 1 ? 'bed1' : 'bed').getObjectByProperty('isMesh', true) as Mesh).geometry, deck, 0, g); bed.receiveShadow = true; plate.add(g); return g;
  });
  const many = (g: BufferGeometry, n: number, to: Object3D = root, m = armour) => { const o = new InstancedMesh(g, m, n); o.instanceMatrix.setUsage(DynamicDrawUsage); o.frustumCulled = false; o.count = 0; to.add(o); return o; };
  const fans = many(melt(plates.part('fan')), FANS.length, looks[1]);
  const G = (n: string, s = 1) => melt(giant.part(n), s);
  const ringA = many(G('sega'), RINGS), ringB = many(G('segb'), RINGS), humps = many(G('hump'), 6), thighs = many(G('thigh'), 6), shins = many(G('shin'), 6), arms = many(G('arm'), 4), tails = many(G('tail'), TAIL), tip = put(G('tip'), armour), rotors = many(G('rotor'), ISLES.length * 2, root, land);
  const isles = [many(pour(G('isle0'), [[0.12, 0.03, 0.87, 0.34, 1.7], [-0.62, 0.02, 0.76, 0.16, 1.4]]), ISLES.length, root, land), many(pour(G('isle1'), [[-0.2, 0.03, 0.66, 0.3, 1.8]]), ISLES.length, root, land)];
  /** A node of the model with its children, drawn with the giant's shader, turning about its own origin. */
  const piece = (m: Model, n: string, to: Object3D) => { const o = new Group(); o.name = n; put(melt(m.part(n)), armour, 0, o); to.add(o); return o; };
  const head = piece(giant, 'head', root), face = Object.fromEntries(['brow_R', 'brow_L', 'eye_R', 'eye_L', 'lid_R', 'lid_L', 'jaw_R', 'jaw_L'].map((n) => { const o = piece(giant, n, head); o.position.copy(giant.rest(n)); return [n, o]; })) as Record<string, Group>;
  head.scale.setScalar(HEAD); head.rotation.order = 'YXZ';
  const claws = (['L', 'R'] as const).map((s) => { const c = piece(giant, `claw_${s}`, root), t = piece(giant, `thumb_${s}`, c); t.position.copy(giant.rest(`thumb_${s}`)); c.scale.setScalar(CLAW); return { c, t, sg: s === 'R' ? 1 : -1, wag: springy(0, 26, 3.2) }; });

  // ───────────── sky: the painted panorama turned so that the break stands ahead on the left
  const COLS = 40, TOP = 26.5, LOW = -18.5, rows = [-40, -18, -9, -4, 0, 4, 9, 14, 20, 27, 40, 60, 89], sp: number[] = [], suv: number[] = [], si: number[] = [];
  rows.forEach((e, j) => { for (let i = 0; i <= COLS; i++) {
    const a = 180 + 80 - i / COLS * 160, r = Math.cos(e * RAD) * 400; sp.push(Math.sin(a * RAD) * r, Math.sin(e * RAD) * 400 + 3, Math.cos(a * RAD) * r); suv.push(1 - (a - 31) / 360, (e - LOW) / (TOP - LOW));
    if (i < COLS && j < rows.length - 1) { const q = j * (COLS + 1) + i; si.push(q, q + 1, q + COLS + 1, q + 1, q + COLS + 2, q + COLS + 1); }
  } });
  const skyGeo = new BufferGeometry(); skyGeo.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); skyGeo.setAttribute('uv', new BufferAttribute(new Float32Array(suv), 2)); skyGeo.setIndex(si);
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = RepeatWrapping; sky.wrapT = MirroredRepeatWrapping; sky.anisotropy = 2; }
  const dome = put(skyGeo, new ShaderMaterial({
    uniforms: { ...own('uFlash', 'uT'), uSky: { value: sky } }, side: DoubleSide, depthWrite: false, defines: sky ? { SKY: 1 } : {},
    vertexShader: 'varying vec2 vUv; varying vec3 vD; void main() { vUv = uv; vD = position - vec3(0., 3., 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${AIR} uniform sampler2D uSky; uniform vec4 uFlash; uniform float uT; varying vec2 vUv; varying vec3 vD;
      void main() { vec3 d = normalize(vD), c = air(d);
        #ifdef SKY
          vec2 w = vUv; float up = smoothstep(.38, .7, w.y); w.x += up * .0026 * sin(uT * .09 + w.y * 6.); w.y += up * .006 * sin(uT * .17 + w.x * 44.); c = texture2D(uSky, w).rgb;
        #endif
        float sun = max(0., dot(d, ${v3(SUN)})), lum = dot(c, vec3(.33)), f = max(0., dot(d, uFlash.xyz)); c = pow(c, vec3(.90, .95, .88)) * vec3(1.14, 1.02, 1.16) + vec3(.20, .10, .03) * pow(sun, 24.);
        f *= f; f *= f; f *= f; f *= f; f *= f; c += vec3(.55, .55, 1.) * uFlash.w * f * (.04 + 1.7 * lum);
        c = mix(c, air(d), .85 * (1. - smoothstep(.0, .11, d.y))); c = mix(c, ${col('#1E2148')}, smoothstep(.48, .95, d.y));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }), -10);

  // ───────────── the sea of clouds streams towards us; every step of the giant sends a ring through it
  const seaGeo = new PlaneGeometry(520, 420, 1, 1).rotateX(-Math.PI / 2).translate(0, SEA, -190);
  const sea = put(seaGeo, new ShaderMaterial({
    uniforms: own('uNoise', 'uWalk', 'uFlash', 'uStep', 'uT'), depthWrite: false,
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${AIR} uniform sampler2D uNoise; uniform float uWalk, uT; uniform vec4 uFlash, uStep[3]; varying vec3 vW;
      void main() { vec2 p = vec2(vW.x, vW.z - uWalk); vec3 v = vW - cameraPosition; float r = length(v.xz), a = texture2D(uNoise, p * .0062 + uT * .0011).r, b = texture2D(uNoise, p * .019 - uT * .003).r, h = a * .62 + b * .38, ring = 0.;
        for (int i = 0; i < 3; i++) { vec4 s = uStep[i]; float q = (distance(vW.xz, s.xy) - 5. - 17. * s.z) / 3.4; ring += s.w * exp(-q * q) * exp(-s.z * 1.1); }
        vec3 e = air(v), c = mix(${col('#3A3C76')}, e * 1.5 + .06, smoothstep(.26, .74, h)); c += (e + .1) * ring * 1.1; c += vec3(.4, .42, .8) * uFlash.w * .22 * h;
        gl_FragColor = vec4(mix(c, e, smoothstep(70., 300., r)), 1.);
        #include <colorspace_fragment>
      }`,
  }), -9);

  /** Many small quads in one draw call: `seed` (4 numbers each) decides everything in the vertex shader. */
  const swarm = (n: number, vertex: string, fragment: string, uniforms: Record<string, IUniform>, order: number, add: boolean, seeds?: number[], corners?: number[], index?: number[]) => {
    const g = new InstancedBufferGeometry(); g.instanceCount = n; g.setAttribute('position', new BufferAttribute(new Float32Array(corners ?? [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex(index ?? [0, 1, 2, 2, 1, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(seeds ?? Array.from({ length: n * 4 }, rnd)), 4));
    return put(g, new ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: DoubleSide, ...(add ? { blending: AdditiveBlending } : {}), vertexShader: `attribute vec4 seed; varying vec2 vQ; varying float vA; varying vec3 vV;\n${vertex}`, fragmentShader: `varying vec2 vQ; varying float vA; varying vec3 vV;\n${fragment}\n` }), order);
  };
  const RIGHT = 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);', END = '\n#include <colorspace_fragment>\n}';
  const PUFF = `${AIR} uniform sampler2D uPuff; void main() { vec4 p = texture2D(uPuff, vQ); vec3 a = air(vV); gl_FragColor = vec4(mix(a * .62, a * 1.65 + vec3(.07, .06, .10), smoothstep(.2, .95, p.r)), p.a * vA);${END}`;
  // banks of cloud at the height of the knees and below; they part before the back
  swarm(84, `uniform float uWalk, uDrop;
    void main() { ${RIGHT} float side = step(.5, seed.x), far = seed.z, s = mix(12., 34., far) * (.7 + .6 * seed.w), z = mod(seed.y * 260. + uWalk * 1.15, 260.) - 250.; vQ = position.xy * vec2(sign(seed.w - .5) * .25, .5) + vec2(.25 + .5 * step(.5, fract(seed.x * 7.)), .5);
      float x = (side * 2. - 1.) * (24. + 34. * fract(seed.x * 13.) + far * 100.); vec3 c = vec3(x, ${(SEA - 0.5).toFixed(1)} + s * .10 + 4. * fract(seed.w * 5.) + uDrop, z), w = c + rt * position.x * s + vec3(0., position.y * s * .32, 0.); vV = w - cameraPosition;
      vA = smoothstep(-250., -200., z) * (1. - smoothstep(-34., -14., z)) * .92; if (vA < .01) w = vec3(0., -999., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, PUFF, own('uWalk', 'uPuff', 'uDrop'), 2, false);
  // dust and cloud thrown up around a foot that stamps: a low ring and a crown in its middle
  const dustSeeds: number[] = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 26; i++) dustSeeds.push(r, i / 18, rnd(), i < 18 ? 0 : 1);
  const dust = swarm(78, `uniform vec4 uStep[3]; uniform float uDrop;
    void main() { ${RIGHT} vec4 q = seed.x < .5 ? uStep[0] : seed.x < 1.5 ? uStep[1] : uStep[2]; float t = q.z, go = 1. - exp(-2.1 * t), a = seed.y * 6.2832 + seed.z, r = mix(4. + 19. * go, 2. + 5. * go, seed.w) * (.6 + .5 * q.w), s = (3. + 9. * go) * (.7 + .6 * seed.z) * (.5 + .7 * q.w);
      vQ = position.xy * vec2(.25, .5) + vec2(.25 + .5 * step(.5, seed.z), .5); vec3 c = vec3(q.x + sin(a) * r, ${SEA.toFixed(1)} + 1. + uDrop + s * .2 + seed.w * (30. * go * (1. - .45 * go) * (.35 + .8 * seed.z)) * (.25 + q.w), q.y + cos(a) * r * .8);
      vA = smoothstep(0., .08, t) * (1. - smoothstep(.7, 2.4, t)) * min(1., .45 + q.w); vec3 w = c + rt * position.x * s + vec3(0., position.y * s * .55, 0.); vV = w - cameraPosition; if (vA < .01) w.y = -999.; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, PUFF.replace('a * 1.65', 'a * 2.1'), own('uStep', 'uPuff', 'uDrop'), 3, false, dustSeeds);
  // rain: short streaks in a box that travels with the camera, driven against us by the walk
  swarm(360, `uniform float uT;
    void main() { vec3 fall = vec3(-3.4, -23., 6.), size = vec3(28., 16., 26.), at0 = cameraPosition + vec3(0., 0., -12.), c = mod(seed.xyz * size + fall * uT * (.85 + .3 * seed.w) - at0, size) - size * .5 + at0;
      vec3 e = normalize(c - cameraPosition), a = normalize(fall), sd = normalize(cross(a, e)); float l = .34 + .4 * seed.w, d = distance(c, cameraPosition); vQ = position.xy; vV = vec3(0.);
      vA = smoothstep(2., 5., d) * (.12 + .18 * seed.w); vec3 w = c + sd * position.x * (.007 + .0012 * d) + a * position.y * l; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  `void main() { gl_FragColor = vec4(${col('#C6D2FF')}, vA * (1. - abs(vQ.x)) * (.5 - .5 * vQ.y));${END}`, own('uT'), 6, false);
  // sunbeams under the break
  const beam: number[] = []; for (let i = 0; i < 6; i++) { const a = (SUN_AT - 13 + i * 5.2 + 2 * hash(i)) * RAD, r = 190 + 30 * hash(i + 9); beam.push(Math.sin(a) * r, Math.cos(a) * r, 6 + 7 * hash(i + 4), i); }
  swarm(6, `uniform float uT; void main() { ${RIGHT} vec3 foot = vec3(seed.x, -14., seed.y), top = vec3(${(SUN.x * 230).toFixed(1)}, 72., ${(SUN.z * 230).toFixed(1)}) + rt * (seed.w - 2.5) * 5.; float k = position.y * .5 + .5; vQ = position.xy; vV = vec3(k); vA = .15 * (.8 + .2 * sin(uT * .5 + seed.x));
      gl_Position = projectionMatrix * viewMatrix * vec4(mix(foot, top, k) + rt * position.x * seed.z * mix(1.5, .4, k), 1.); }`,
  `void main() { float x = 1. - abs(vQ.x); gl_FragColor = vec4(${col('#FFC98A')}, vA * x * x * (3. - 2. * x) * smoothstep(0., .25, vV.x) * (1. - smoothstep(.6, 1., vV.x)));${END}`, own('uT'), -8, true, beam);
  // gulls: they circle the head and the knees; only their size tells how big the giant is
  swarm(18, `uniform float uT, uDrop; void main() { float w = .22 + .16 * seed.x, a = uT * w * sign(seed.y - .5) + seed.z * 6.2832, r = 9. + 16. * seed.w, g = floor(seed.x * 3.); vec3 m = g < .5 ? vec3(-26., 13., -52.) : g < 1.5 ? vec3(27., 11., -58.) : vec3(4., 21., -84.), c = m + vec3(sin(a) * r, 3. * sin(a * 2. + seed.w * 9.) + uDrop, cos(a) * r * .7);
      vec3 f = normalize(vec3(cos(a), 0., -sin(a) * .7)) * sign(seed.y - .5), sd = vec3(-f.z, 0., f.x); float flap = sin(uT * (5. + 3. * seed.w) + seed.z * 40.) * (.35 + .65 * step(0., sin(uT * .7 + seed.w * 20.))); vQ = vec2(abs(position.x)); vV = vec3(0.); vA = .95;
      gl_Position = projectionMatrix * viewMatrix * vec4(c + (sd * position.x + f * position.z + vec3(0., abs(position.x) * (.25 + .55 * flap), 0.)) * .95, 1.); }`,
  `void main() { gl_FragColor = vec4(mix(${col('#F4F2FF')}, ${col('#6E74A6')}, vQ.x), vA);${END}`, own('uT', 'uDrop'), 1, false, undefined, [0, 0, 0.3, 0, 0, -0.2, 1, 0, -0.25, -1, 0, -0.25], [0, 1, 2, 0, 3, 1]);
  // shadow of the tail on the plate
  const shadow = put(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { uK: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uK; varying vec2 vQ; void main() { float r = length(vQ); gl_FragColor = vec4(.02, .02, .07, uK * (1. - smoothstep(.45, 1., r))); }',
  }), 1, plate); shadow.position.y = 0.012;

  // ───────────── life
  const m4 = new Matrix4(), q4 = new Quaternion(), q2 = new Quaternion(), e4 = new Euler(), P = new Vector3(), S = new Vector3(), A = new Vector3(), B = new Vector3(), D = new Vector3(), H = new Vector3(), K = new Vector3(), F = new Vector3(), N = new Vector3(), UP = new Vector3(0, 1, 0);
  // what the camera saw in the last picture decides what is laid in this one, with a margin for its movement
  const view = new Frustum(), ball = new Sphere(); let known = false;
  dome.onBeforeRender = (_r, _s, cam) => { view.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); known = true; };
  const seen = (x: number, y: number, z: number, r: number) => { if (!known) return true; ball.center.set(x, y, z); ball.radius = r * 1.3 + 3; return view.intersectsSphere(ball); };
  const lay = (o: InstancedMesh, x: number, y: number, z: number, r: number) => { if (o.count < o.instanceMatrix.count && seen(x, y, z, r)) { o.setMatrixAt(o.count, m4); o.count++; } };
  /** Piece that runs along +y from a to b; `len` = its own length, `thick` = its scale across. */
  const bone = (o: InstancedMesh, a: Vector3, b: Vector3, len: number, thick: number, face?: Vector3) => {
    D.subVectors(b, a); const l = D.length(); D.divideScalar(l); q4.setFromUnitVectors(UP, D);
    if (face) { P.set(0, 0, 1).applyQuaternion(q4); N.copy(face).addScaledVector(D, -face.dot(D)).normalize(); q2.setFromUnitVectors(P, N); q4.premultiply(q2); }
    m4.compose(a, q4, S.set(thick, l / len, thick)); lay(o, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, l * 0.7);
  };
  const FACE = new Vector3(0, 0.1, 1), begin = (...l: InstancedMesh[]) => { for (const o of l) o.count = 0; }, done = (...l: InstancedMesh[]) => { for (const o of l) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = true; } };
  const legs = PAIRS.flatMap((s, i) => ([-1, 1] as const).map((sg) => ({ s, i, sg, lift: 0, foot: new Vector3() })));
  const shake = springy(0, 150, 7), quake = springy(0, 60, 4), heave = springy(0, 22, 4), nod = springy(0, 40, 5), flinch = springy(0, 70, 7);
  let under = 0, out = 0, from = 1, fresh = true, clock = 0, walk = 0, t1 = 0, t2 = 0, t3 = 0, lead = 0, phase = 0, stepN = 0, flash = 0, flashAt = 3.5, lamp = 1, dip = 0, spin = 0, yaw = 0.8, pitch = 0, lid = 0.3, angry = 1, blink = 0, blinkAt = 2, look = 0.62, lookAt = 4, side = -1, squint = 0, shut = 0, hot = 0, scale = 3.3, stride = 0;
  const tipAt = new Vector3(), c1 = new Vector3(), c2 = new Vector3(), c3 = new Vector3(), goal = [new Vector3(), new Vector3(), new Vector3(), new Vector3()], tail = [tipAt, c1, c2, c3];
  const bez = (k: number, o: Vector3) => { const j = 1 - k; return o.set(0, 0, 0).addScaledVector(tipAt, j * j * j).addScaledVector(c1, 3 * j * j * k).addScaledVector(c2, 3 * j * k * k).addScaledVector(c3, k * k * k); };
  /** Falling back asleep or turning round: 0 looks at the hero, about 2.7 looks ahead. */
  const glance = (a: number, sec: number) => { look = a; lookAt = clock + sec; };
  const thunder = (k: number) => { stepN++; flash = k; const a = (180 + (hash(stepN) - 0.5) * 90) * RAD, e = (8 + 12 * hash(stepN + 30)) * RAD; u.uFlash.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), k); };
  const stamp = (sd: Side, power: number) => {
    const sg = sd === 'R' ? 1 : -1, leg = legs.find((l) => l.sg === sg && l.s - under > 20)!, s = u.uStep.value, o = s[0].z > s[1].z ? (s[0].z > s[2].z ? s[0] : s[2]) : s[1].z > s[2].z ? s[1] : s[2];
    o.set(leg.foot.x, leg.foot.z, 0, clamp01(0.35 + power * 0.8)); shake.kick(-1.1 - 5 * power); quake.kick(-1.5 - 5 * power); dip = Math.max(dip, 0.25 + power);
    for (const c of claws) c.wag.kick(0.35 + power * (c.sg === sg ? 1.6 : 0.8));
  };

  return {
    root, plate, haze: new Color(HAZE), fog: { near: 26, far: 190 },
    react(e: TitanEvent) {
      switch (e.type) {
        case 'footfall': stamp(e.side, e.power); if (e.power < 0.9) { const want = e.side === 'L' ? 0 : 0.5, off = stride - want; phase = Math.abs(((off + 0.5) % 1 + 1) % 1 - 0.5) > 0.12 ? off : phase; } break;
        case 'part': glance(0.35, 3.2); break;
        case 'lurch': thunder(0.7); break;
        case 'warn': if (e.threat === 'tail' || e.threat === 'wave') { side = e.side === 'R' ? 1 : -1; glance(e.threat === 'tail' ? 0.55 : 0.8, e.seconds + 0.8); } break;
        case 'tilt': if (e.to) { side = e.to > 0 ? 1 : -1; } break;
        case 'mastHit': flinch.kick(1.5 + e.power); shut = 0.25 + 0.12 * e.power; if (e.power >= 2) glance(0.5, 2.2); break;
        case 'mastDead': flinch.kick(7); shut = 0.7; glance(0.3, 3); thunder(0.8); break;
        case 'hurt': squint = 1.4; glance(0.6, 2); break;
        case 'cut': if (e.what === 'mast') { flinch.kick(6); shut = 0.5; } break;
        case 'won': glance(0.15, 9); squint = 3; thunder(0.6); break;
        case 'retry': glance(0.5, 3); break;
      }
    },
    update(v, _t, dt) {
      const k = v.lurch, on = Math.max(dt, 1e-4); clock += dt; stride = v.stride; under = STEP * v.part;
      if (fresh) { t1 = t2 = t3 = v.tilt; lead = v.coming; }
      // ── the sneeze that throws him on to the next plate
      const go = k === null ? 1 : ease((k - 0.2) / 0.62), inhale = k === null ? 0 : ease(k / 0.13) * (1 - ease((k - 0.14) / 0.07)), sneeze = k === null ? 0 : bump((k - 0.14) / 0.3), drop = k === null ? 0 : -15 * Math.pow(bump((k - 0.16) / 0.74), 1.3) + 1.6 * inhale;
      const at = STEP * (v.part - 1 + go) + (v.part === 0 ? STEP * (1 - go) : 0), L = NECK - at;
      const speed = SPEED * (v.state === 'paused' ? 0 : 1); walk += dt * speed * (v.pace || 0) + 0; u.uWalk.value = walk + at; u.uT.value = clock; u.uDrop.value = drop * 0.7;
      t1 = damp(t1, v.tilt, 5, dt); t2 = damp(t2, t1, 3.2, dt); t3 = damp(t3, t2, 2.4, dt); lead = damp(lead, v.coming, 4, dt);
      const sh = shake.to(0, on), qk = quake.to(0, on), fl = flinch.to(0, on), hv = heave.to(0, on), cyc = ((stride - phase) % 1 + 1) % 1, sway = Math.sin(TAU * cyc);
      dip = damp(dip, 0, 3.4, dt); lamp = 1 + 0.06 * Math.sin(clock * 2.1) - dip * 0.42 * (0.5 + 0.5 * Math.sin(clock * 38)) + 0.25 * sneeze; u.uLamp.value = lamp;
      for (const s of u.uStep.value) s.z += dt;
      if (clock > flashAt) { thunder(0.4 + 0.3 * hash(stepN + 5)); flashAt = clock + 5 + 5 * hash(stepN + 70); }
      flash = damp(flash, 0, 2.6, dt); u.uFlash.value.w = flash;

      // ── plates
      plate.rotation.z = -v.tilt; plate.position.y = 0.05 * Math.max(-1.6, Math.min(1.2, sh)) + 0.03 * Math.sin(TAU * 2 * cyc);
      looks.forEach((g, i) => {
        const old = k !== null && i === v.part - 1, now = i === v.part; g.visible = old ? k < 0.62 : now && (k === null || k > 0.12); if (!g.visible) return;
        g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
        if (old) { const f = Math.max(0, k - 0.15) / 0.3; g.position.set(0.6 * f, 1.3 * inhale + 0.05 * Math.sin(clock * 60) * inhale - 13 * f * f, STEP * go * 0.55 + 3 * f); g.rotation.set(0.16 * f, 0, -0.34 * f * f); }
        else if (k !== null) { const up = ease((k - 0.3) / 0.56), z = -STEP * (1 - go), late = clamp01((k - 0.86) / 0.14), ring = 0.55 * Math.sin(late * Math.PI * 2) * (1 - late) * (1 - late); g.position.set(0, -17 * (1 - up) * (1 - 0.35 * go) + ring, z); g.rotation.set(-0.22 * (1 - up) + ring * 0.03, 0, 0.12 * (1 - up)); }
      });
      if (looks[1].visible) {
        begin(fans); spin += dt * 1.0;
        FANS.forEach(([x, y, z, a, b, c, r], i) => { q4.setFromUnitVectors(UP, P.set(a, b, c).normalize()); q2.setFromAxisAngle(UP, spin * (i < 3 ? 2.2 : -4.2) * (i & 1 ? -1 : 1) + i); m4.compose(P.set(x, y, z), q4.multiply(q2), S.set(r, r, r)); fans.setMatrixAt(fans.count++, m4); }); done(fans);
      }

      // ── the back: rings one behind the other, up to the neck
      const line = (d: number) => -2.7 + 5.5 * ease((d - (L - 34)) / 34) + drop * (0.55 + 0.45 * clamp01(d / 60)) + hv + (0.55 * Math.sin(TAU * 2 * cyc - d * 0.055) + 0.10 * qk * Math.cos(d * 0.2)) * clamp01((d - 14) / 30) - 7 * ease((21 - d) / 7) * ease((d + 12) / 8);
      const wide = (d: number) => lerp(1.04, 0.56, ease((d - (L - 52)) / 46)), roll = (d: number) => { const f = clamp01(d / 100); return -lerp(lerp(v.tilt, t1, clamp01(d / 24)), lerp(t2, t3, f), clamp01((d - 20) / 40)) * lerp(1, 0.35, f) + 0.012 * sway * clamp01((d - 14) / 30); };
      begin(ringA, ringB);
      for (let i = -9; i < 11; i++) {
        const d = RING0 + i * RING - at; if (d < -52 || d > L - 6 || k === null && d > -9 && d < 12) continue;      // the plate lies there
        const y = line(d), w = wide(d) * 10; q4.setFromEuler(e4.set(Math.atan2(line(d + 4) - line(d - 4), 8) * 0.8, 0, roll(d))); m4.compose(P.set(1.1 * sway * clamp01((d - 14) / 60) * Math.sin(d * 0.03 + 0.5), y, -d), q4, S.set(w, w * 0.96, 10)); lay(i & 1 ? ringB : ringA, 0, y, -d, 16);
      }
      done(ringA, ringB);

      // ── legs and shoulders
      const wave = v.threats.find((q) => q.kind === 'wave');
      begin(humps, thighs, shins);
      for (const l of legs) {
        const d = l.s - at, y0 = line(d > 0 ? Math.max(d, 21) : Math.min(d, -12)), near = d > 20 && d < 60, ph = ((cyc - (l.sg > 0 ? 0.5 : 0) - 0.07 * (d / 24 - 1.4)) % 1 + 1) % 1;   // 0 = lands
        // stands for 0.62 of the stride and is pushed back, then swings forward high
        const w = clamp01((ph - 0.62) / 0.38), fwd = ph < 0.62 ? 1 - 2 * ph / 0.62 : -1 + 2 * ease(w); let up = ph < 0.62 ? 0 : 9.5 * Math.pow(Math.sin(Math.PI * Math.pow(w, 0.75)), 0.9);
        const mine = wave && near && (wave.side === 'R') === (l.sg > 0);
        if (mine && wave.stage === 'warn') up = Math.max(up * (1 - wave.k), 19 * ease(wave.k / 0.62) * (1 - Math.pow(clamp01((wave.k - 0.84) / 0.16), 2))); else if (mine && wave.stage === 'hit') up = 0;
        l.lift = damp(l.lift, up, mine ? 22 : 14, dt); if (fresh) l.lift = up;
        // the shoulder leads the tilt: the high side comes up, the low side gives way, and its foot sinks
        const high = -l.sg * lerp(lead, t1, 0.35) / PLATE.tilt, part = lerp(1, 0.5, clamp01((d - 34) / 60)), hy = 5.6 * high * part + 0.22 * l.lift + 0.05 * qk;
        H.set(l.sg * 19, y0 - 4.5 + hy, -d - 1); F.set(l.sg * (40.5 + d * 0.09), SEA - 2.5 + l.lift + Math.min(0, high) * 3.2 + drop * 0.5, -d - 13 - fwd * 6.5); l.foot.copy(F).setY(0);
        q4.setFromEuler(e4.set(0.12, 0, -l.sg * (0.34 + 0.05 * high))); m4.compose(P.set(l.sg * 19.5, y0 - 4.2 + hy, -d), q4, S.set(7.8, 8.4, 8.8)); lay(humps, P.x, P.y, P.z, 9);
        A.subVectors(F, H); const c = Math.min(50, A.length()), a1 = 23, b1 = 31, x = (a1 * a1 - b1 * b1 + c * c) / (2 * c), hgt = Math.sqrt(Math.max(4, a1 * a1 - x * x)); A.normalize(); B.set(l.sg * 0.25, 1, 0.1).addScaledVector(A, -(l.sg * 0.25 * A.x + A.y + 0.1 * A.z)).normalize();
        K.copy(H).addScaledVector(A, x).addScaledVector(B, hgt); bone(thighs, H, K, 2.2, 7.6, FACE); bone(shins, K, F, 2.9, 8.2, FACE);
      }
      done(humps, thighs, shins);

      // ── head: looks ahead as it walks, over its shoulder at the hero now and then; blinks, frowns, sneezes
      if (clock > lookAt && k === null) { const n = ++stepN, h = hash(n + 7); if (look > 1.5) { side = h > 0.5 ? 1 : -1; glance(0.55 + 0.5 * hash(n + 3), 4 + 2.5 * h); } else glance(2.75, 2.4 + 2 * h); }
      const face0 = k !== null ? 0.5 : look, rate = Math.abs(yaw - side * face0) > 1.4 ? 1.9 : 2.8; yaw = fresh ? side * face0 : damp(yaw, side * face0, rate, dt); squint = Math.max(0, squint - dt); shut = Math.max(0, shut - dt);
      pitch = damp(pitch, 0.10 + 0.05 * Math.sin(TAU * 2 * cyc) - 0.62 * inhale + 0.75 * sneeze, k === null ? 4 : 13, dt); const nd = nod.to(0, on), hz = -L - 2, hyy = line(L) + 7.6;
      head.position.set(1.6 * sway, hyy + 0.5 * qk * 0.2 + 5 * inhale - 6 * sneeze, hz + 5 * inhale); head.rotation.set(pitch - 0.05 * fl + 0.04 * nd, yaw, -t3 * 0.45 + 0.05 * sway + 0.03 * fl);
      if (clock > blinkAt) { blink = 1; blinkAt = clock + 1.8 + 3.4 * hash(stepN + clock); } blink = Math.max(0, blink - dt * 4.5);
      const close = Math.max(bump(blink) * 1.2, shut > 0 ? 1.15 : 0, Math.min(1, inhale * 1.4 + (k !== null && k < 0.42 ? sneeze * 2 : 0)) * 1.1), ex = Math.max(-0.42, Math.min(0.42, -yaw)), rest = squint > 0 ? 0.74 : 0.42;
      lid = damp(lid, Math.max(rest, close), 22, dt); hot = damp(hot, v.threats.length ? 1 : 0.55, 3, dt); angry = damp(angry, k !== null ? -0.6 : squint > 0 ? 0.2 : hot, 6, dt);
      for (const [n, sg] of [['R', 1], ['L', -1]] as const) {
        face[`eye_${n}`].rotation.set(0.10, ex, 0); face[`lid_${n}`].rotation.set(lid, ex * 0.5, sg * 0.22 * angry); face[`brow_${n}`].rotation.set(0, 0, sg * (0.16 - 0.16 * angry)); face[`brow_${n}`].position.copy(giant.rest(`brow_${n}`)).y += 0.10 * (1 - angry) - 0.06 * Math.min(1, close);
        face[`jaw_${n}`].rotation.set(0.10 * Math.sin(clock * 1.3) + 0.7 * inhale + 0.5 * sneeze, 0, sg * (0.05 + 0.35 * inhale));
      }

      // ── claws swing against the legs
      begin(arms);
      for (const c of claws) {
        const sw = c.sg * sway, wg = c.wag.to(0, on), low = -c.sg * t2 / PLATE.tilt; H.set(c.sg * 9, line(L) + 1.5, -L + 9); K.set(c.sg * (29.5 + 1.5 * sw), line(L) + 15.5 + 4.2 * sw + 3 * low * 0.5 + 7 * inhale - 9 * sneeze + wg, -L + 13 + 8 * sw);
        F.copy(H).lerp(K, 0.55); F.x += c.sg * 3; F.y += 5.5; bone(arms, H, F, 1.6, 8.6, FACE); bone(arms, F, K, 1.6, 8.6, FACE);
        c.c.position.copy(K); c.c.rotation.set(0.12 * sw + 0.05 * wg, c.sg * -0.16, c.sg * (0.06 * sw + 0.05 * wg + 0.35 * inhale)); c.t.rotation.z = c.sg * (0.12 + 0.12 * Math.sin(clock * 0.9 + c.sg) + 0.3 * inhale - 0.2 * sneeze);
      }
      done(arms);

      // ── tail: tip first, then the rings back over our heads
      const sweep = v.threats.find((q) => q.kind === 'tail'), sg = sweep?.side === 'R' ? 1 : -1; let hold = 0, dark = 0;
      goal[0].set(17.5 + 1.8 * Math.sin(clock * 0.55) + 1.5 * sway, 12.2 + 1.2 * Math.sin(clock * 0.8 + 1) + drop * 0.35, -31); goal[1].set(22.5 + 2 * Math.sin(clock * 0.55 - 0.6), 25.5, -38); goal[2].set(35, 31, -12); goal[3].set(20, 17, 24);
      if (sweep && sweep.stage !== 'after') {
        const warn = sweep.stage === 'warn', back = warn ? ease(sweep.k / 0.45) : 1, dive = warn ? ease((sweep.left - 0.02) / 0.34) : 0, y = sweep.y + 1.98;     // dive: 1 = still drawn back, 0 = at the start of the sweep
        hold = warn ? 6.5 + 14 * (1 - dive) : 60; dark = warn ? 0.8 * back : 0.8;
        const tx = lerp(sweep.x, sg * (5.6 + 3 * ease((sweep.k - 0.35) / 0.5)), dive), ty = lerp(y, 5.0 + 1.6 * ease((sweep.k - 0.35) / 0.5), dive), tz = lerp(0, -5.5, dive), lag = warn ? 0 : (sweep.x + sg * 0) * 0.12;
        goal[0].set(tx, ty, tz); goal[1].set(tx + sg * lerp(4.4, 5, dive) - lag, ty + lerp(4.8, 7, dive), tz - 1.5); goal[2].set(sg * 17 + tx * 0.35, 18, 1); goal[3].set(sg * 14, 17, 26);
        shadow.position.x = lerp(sweep.x, sg * 3.6, dive); shadow.position.z = lerp(0, -3.6, dive); shadow.scale.set(lerp(2.6, 4.6, dive), 1, lerp(1.6, 2.9, dive));
      }
      if (hold) { out = sweep!.stage === 'hit' ? 0.5 : 0; from = sg; }
      else if (out > 0) { out -= dt; hold = 9; goal[0].set(-from * 12.5, 8, -4); goal[1].set(-from * 10, 15, -7); goal[2].set(-from * 2, 24, 0); goal[3].set(from * 10, 19, 26); }      // swings through to the far side and up, then goes home high over our heads
      if (hold) for (let i = 0; i < 4; i++) { if (hold >= 60 && i === 0) tail[i].copy(goal[i]); else tail[i].lerp(goal[i], 1 - Math.exp(-(hold >= 60 ? 26 : hold) * dt)); }
      else for (let i = 0; i < 4; i++) { if (fresh) tail[i].copy(goal[i]); else tail[i].lerp(goal[i], 1 - Math.exp(-2.6 * dt)); }
      if (fresh && sweep) for (let i = 0; i < 4; i++) tail[i].copy(goal[i]);
      scale = fresh ? (sweep ? 1.6 : 3.3) : damp(scale, hold ? 1.6 : 3.3, hold ? 5 : 1.6, dt); const sm = shadow.material as ShaderMaterial; sm.uniforms.uK.value = damp(sm.uniforms.uK.value, dark, 9, dt); shadow.visible = sm.uniforms.uK.value > 0.01;
      begin(tails); { let len = 0; bez(0, A); for (let i = 1; i <= 24; i++) { bez(i / 24, B); len += A.distanceTo(B); A.copy(B); }
        let run = 0, next = scale * 1.05, i = 0; bez(0, A); bez(0.04, B); q4.setFromUnitVectors(UP, D.subVectors(A, B).normalize()); tip.position.copy(A); tip.quaternion.copy(q4); tip.scale.setScalar(scale); tip.visible = seen(A.x, A.y, A.z, scale * 1.5);
        for (let j = 1; j <= 60 && i < TAIL; j++) { bez(j / 60, B); const l = A.distanceTo(B); while (run + l >= next && i < TAIL) { const f = (next - run) / l, z = scale * (1 + 0.035 * i); P.lerpVectors(A, B, f); q4.setFromUnitVectors(UP, D.subVectors(A, B).normalize()); m4.compose(P, q4, S.set(z, z, z)); if (P.z < CAM.back - 3) lay(tails, P.x, P.y, P.z, z); next += z * 0.93; i++; } run += l; A.copy(B); } }
      done(tails); tails.castShadow = tip.castShadow = hold > 0;

      // ── islands go by beside its feet
      begin(isles[0], isles[1], rotors);
      for (let i = 0; i < ISLES.length; i++) {
        const [kind, x, y, s, start] = ISLES[i], z = ((start * WAY + walk + at) % WAY + WAY) % WAY - WAY + 12, yy = y + 0.5 * Math.sin(clock * 0.3 + i) + drop * 0.6 - 9 * (1 - ease((z + WAY - 12) / 45)), turn = (x > 0 ? -1 : 1) * 0.35 + 0.3 * hash(i);
        q4.setFromAxisAngle(UP, turn); P.set(x, yy, z); m4.compose(P, q4, S.set(s, s, s)); lay(isles[kind], x, yy, z, s * 1.6); if (!seen(x, yy, z, s * 1.6)) continue;
        for (const [hx, hy, hz2, r] of HUBS[kind]) { A.set(hx, hy, hz2).multiplyScalar(s).applyQuaternion(q4).add(P); q2.setFromAxisAngle(D.set(0, 0, 1), -clock * (1.5 - r) - i * 1.7).premultiply(q4); m4.compose(A, q2, S.set(r * s, r * s, r * s)); lay(rotors, A.x, A.y, A.z, r * s); }
      }
      done(isles[0], isles[1], rotors);
      sea.position.y = drop * 0.7; dome.position.y = drop * 0.35; dust.visible = u.uStep.value.some((s) => s.z < 2.4);
      u.uFeet.value.set(v.hero.x, k === null ? Math.max(0, v.hero.y) : -9, 0);
      fresh = false;
    },
  };
}
