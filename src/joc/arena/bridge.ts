/** Level 5: the wide round platform of the bronze bridge above the clouds, at sunset. Solid things from blender/arena_bridge.py; sky, clouds, falling gold and sparks from here. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, MirroredRepeatWrapping, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace, TextureLoader, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModel, material } from '../../comun/load.ts';
import type { MakeArena } from '../types.ts';
import { CAMERA, FLOOR } from '../../comun/frame.ts';

/** Colour of the clouds in the sky picture just under its horizon; everything far away or deep below ends in it. */
const HAZE = '#CC8896';
/** Falling gold (1) and water (0): middle x, z of the face, width, height of the lip, how far back it starts. Matches the lips in the Blender script. */
const FALLS: [x: number, z: number, w: number, top: number, back: number, gold: number][] = [[-22.6, -35.62, 3.8, 2.84, 2.4, 1], [17.4, -24.0, 1.7, 1.1, 1.2, 0], [-30.7, -36.7, 1.8, 1.4, 1.2, 0], [-14.3, -40.4, 1.6, 0.8, 1.2, 0]];
const DEEP = -9;
/** The sky picture covers this many radians across; its horizon is at this share of its height; it is turned right by SHIFT. */
const WIDE = 1.75, HORIZON = 0.462, SHIFT = 0.07;
const g = (x: number) => x.toFixed(3), clear = (x: number) => Math.max(0, Math.min(1, x));
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const rgb = (hex: string) => { const c = new Color(hex); return `vec3(${g(c.r)}, ${g(c.g)}, ${g(c.b)})`; };

function picture(w: number, h: number, paint: (px: Uint8ClampedArray) => void): CanvasTexture {
  const c = document.createElement('canvas'), k = (c.width = w, c.height = h, c.getContext('2d')!), d = k.createImageData(w, h);
  paint(d.data); k.putImageData(d, 0, 0);
  const t = new CanvasTexture(c); t.anisotropy = 4; return t;
}
/** Tileable vertical streaks for everything that falls. */
const streaks = () => {
  const t = picture(128, 256, (px) => {
    const r = dice(9), acc = new Float32Array(128 * 256);
    for (let s = 0; s < 150; s++) {
      const x = r() * 128, y = r() * 256, l = 40 + r() * 130, w = 1 + r() * 3.5, k = 0.25 + r() * 0.5;
      for (let j = -l; j < l; j++) for (let i = -8; i <= 8; i++) acc[((y + j + 512 | 0) % 256) * 128 + (x + i + 128 | 0) % 128] += k * Math.exp(-i * i / (w * w)) * (1 - (j / l) ** 2) ** 2;
    }
    acc.forEach((v, i) => { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255 * Math.min(1, v * 0.62); px[i * 4 + 3] = 255; });
  });
  t.wrapS = t.wrapT = RepeatWrapping; return t;
};
/** One soft heap of cloud: red = how much sunset light it gets, alpha = how thick it is. */
const heap = () => picture(256, 128, (px) => {
  const r = dice(31), balls = Array.from({ length: 26 }, () => { const x = r() * 2 - 1, top = 0.72 * (1 - x * x); return [x * 0.74, -0.5 + top * r() * 1.05, 0.2 + 0.2 * r() * (1.2 - Math.abs(x))]; });
  for (let i = 0; i < 32768; i++) {
    const x = ((i & 255) - 127.5) / 128, y = (63.5 - (i >> 8)) / 64, wob = 0.025 * Math.sin(x * 23 + y * 9) + 0.02 * Math.sin(y * 31 - x * 14); let thick = 0, lit = 0, sum = 1e-4;
    for (const [bx, by, br] of balls) {
      const dx = (x - bx) / br, dy = (y - by) / (br * 1.7), d = Math.hypot(dx, dy) + wob; if (d > 1) continue;
      const a = (1 - d * d) ** 1.4, up = clear(0.5 + 0.55 * dy + 0.2 * dx); thick += a; lit += up * a * a; sum += a * a;
    }
    const edge = clear((1 - Math.abs(x)) * 4) * clear((y + 1) * 2.2) * clear((1 - y) * 6);
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255 * clear(lit / sum * 0.8 + 0.25 * (y + 0.5)); px[i * 4 + 3] = 255 * clear(thick * 1.5) * edge;
  }
});

type Shader = WebGLProgramParametersWithUniforms;
/** Adds the world position `vAt` and own code to a built-in material, so that colours and shadows stay those of three.js. Whatever goes deep down drowns in the haze, like far things do. */
function patch(m: Material, key: string, uniforms: Shader['uniforms'], head: string, body: string, base?: Material) {
  m.onBeforeCompile = (s, r) => {
    base?.onBeforeCompile(s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vOwn;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 at4 = vec4(transformed, 1.); vOwn = transformed;
      #ifdef USE_INSTANCING
        at4 = instanceMatrix * at4;
      #endif
      vAt = (modelMatrix * at4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; varying vec3 vOwn; uniform float uT;\n${head}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
      .replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        float drown = max(smoothstep(fogNear, fogFar, vFogDepth), smoothstep(-.8, ${g(DEEP + 1.5)}, vAt.y));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, drown);
      #endif`);
  };
  m.customProgramCacheKey = () => `bridge-${key}`;
  return m;
}

const make: MakeArena = async () => {
  const root = new Group(), time = { value: 0 }, uT = time, rnd = dice(41);
  const [model, sky] = await Promise.all([loadModel('arena_bridge'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/sky_bridge.webp`).catch(() => null)]);
  root.add(model.root);

  // ── solid things: matte floor, plain light on everything far, only the floor receives shadows
  const floorPaint = material('paint').clone() as MeshStandardMaterial; floorPaint.roughness = 0.88;
  patch(floorPaint, 'floor', { uT }, '', `float rim = length(vAt.xz - vec2(0., ${g(FLOOR.z)}));
    diffuseColor.rgb *= (.74 - .16 * smoothstep(5., 11.5, rim)) * (1. + .05 * sin(vAt.x * 1.7 + sin(vAt.z * 1.3) * 2.) * sin(vAt.z * 1.9 + vAt.x * .6)) * vec3(1.07, .96, .93);
    diffuseColor.rgb += vec3(.13, .055, .02) * smoothstep(-2., -15., vAt.z) * exp(-pow((vAt.x + vAt.z * .28 + 1.) * .22, 2.));`);
  const floorMetal = material('metal').clone() as MeshStandardMaterial; floorMetal.roughness = 0.6; floorMetal.onBeforeCompile = material('metal').onBeforeCompile;
  const inlay = patch(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 'inlay', { uT }, '', 'diffuseColor.rgb *= .62 + .16 * sin(uT * .8 + atan(vAt.z + 4., vAt.x) * 2.);');
  const plain = patch(new MeshLambertMaterial({ vertexColors: true }), 'plain', { uT }, '', '');
  const lamps = patch(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 'lamps', { uT }, '', `
    diffuseColor.rgb *= .84 + .1 * sin(uT * 1.7 + vAt.x * 1.3 + vAt.z) + .05 * sin(uT * 5.3 + vAt.x * 3.);
    float inside = step(length((vAt.xy - vec2(-22.6, 4.)) / vec2(2.6, 3.)), 1.) * step(vAt.z, -37.); diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb('#FFD98A')}, inside * (.45 + .25 * sin(vAt.x * 2.4 + uT * .7) * sin(vAt.y * 1.9 - uT * 1.1)) * smoothstep(6.6, 3., vAt.y));`);
  // the bowls: a spot of sun wanders slowly over the panels
  const bowl = patch(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), 'bowl', { uT }, '', '').clone() as MeshLambertMaterial;
  patch(bowl, 'bowl', { uT }, '', `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .22, .2), .3); float size = length(vOwn), near = length(vOwn.xy - vec2(1.1 + .7 * sin(uT * .21), 1.0 + .5 * cos(uT * .17)));
    diffuseColor.rgb += vec3(.7, .42, .2) * exp(-near * near * .55) * step(.25, vColor.r) * step(size, 6.);`);
  const dress = (name: string, set: Record<string, Material>, near: boolean) => model.part(name).traverse((o) => {
    const m = o as Mesh; if (!m.isMesh) return;
    m.material = set[(m.material as Material).name] ?? m.material; m.castShadow = false; m.receiveShadow = near;
  });
  const far = { paint: plain, joint: plain, metal: plain, glow: lamps }, dishes = model.names.filter((n) => n.startsWith('dish_'));
  dress('floor', { paint: floorPaint, metal: floorMetal }, true); dress('inlay', { glow: inlay }, false);
  for (const n of ['rail', 'land', 'far']) dress(n, far, false);
  for (const n of dishes) dress(n, { paint: bowl }, false);

  // ── sky picture on a dome around the camera, in angles, horizon on horizon; its clouds breathe a little. Darker and calmer behind the enemy
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = MirroredRepeatWrapping; sky.wrapT = ClampToEdgeWrapping; sky.anisotropy = 4; }
  const skyMat = patch(new MeshBasicMaterial({ fog: false, toneMapped: false, depthWrite: false }), 'sky', { uT, uSky: { value: sky } }, 'uniform sampler2D uSky;', `
    vec3 d = normalize(vAt - vec3(${CAMERA.pos.map(g).join(', ')}));
    float az = atan(d.x, -d.z), el = asin(d.y), calm = smoothstep(.03, .25, abs(el));
    vec2 w = vec2((az - ${g(SHIFT)}) / ${g(WIDE)} + .5 + calm * .012 * sin(uT * .05 + el * 5.), el / ${g(WIDE / 1.5)} + ${g(HORIZON)} + calm * .005 * sin(uT * .07 + az * 4.));
    ${sky ? 'diffuseColor.rgb = texture2D(uSky, clamp(w, vec2(-2., .004), vec2(3., .996))).rgb;'
      : `diffuseColor.rgb = el < 0. ? ${rgb(HAZE)} : mix(${rgb('#F0A070')}, ${rgb('#7A5A9C')}, smoothstep(0., .4, el));`}
    float mid = exp(-az * az * 7.);
    diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.3, .55, .15)) * vec3(1.02, .84, 1.22), .22 * mid) * (1. - .24 * mid);`);
  const dome = new Mesh(new SphereGeometry(170, 32, 16).scale(-1, 1, 1), skyMat); dome.position.set(...CAMERA.pos); dome.renderOrder = -10; dome.frustumCulled = false; root.add(dome);

  // ── falling gold and water: strips that come over a lip and drop into the clouds
  const strips = FALLS.map(([x, z, w, top, back, gold], n) => {
    const cols = 6, bottom = DEEP - top, path: [number, number][] = [[-back, 0.06], [-0.9, 0.04], [-0.25, -0.03], [0.1, -0.3], [0.32, -0.9]]; for (let i = 1; i <= 5; i++) path.push([0.32 + 0.07 * i, -0.9 + (bottom + 0.9) * i / 5]);
    const pos: number[] = [], uv: number[] = [], edge: number[] = [], idx: number[] = []; let run = 0;
    path.forEach(([dz, dy], r) => {
      if (r) run += Math.hypot(dz - path[r - 1][0], dy - path[r - 1][1]);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols - 0.5;
        pos.push(x + u * w * (1 + 0.12 * r / path.length), top + dy, z + dz + 0.2 * Math.cos(u * 3) + 0.08 * Math.sin(c * 2.1 + n)); uv.push(u * w * 0.3 + n * 0.37, run); edge.push(u * 2, gold);
        if (r && c) { const k = r * (cols + 1) + c; idx.push(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k); }
      }
    });
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); b.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 2)); b.setIndex(idx); return b;
  });
  const fall = patch(new MeshBasicMaterial({ map: streaks(), transparent: true, toneMapped: false, side: DoubleSide }), 'fall', { uT }, 'varying vec2 vEdge;', `
    vec2 q = vMapUv; float s = texture2D(map, vec2(q.x, q.y * .11 - uT * .3)).r, f = texture2D(map, vec2(q.x * 1.7 + .3, q.y * .07 - uT * .19)).r, k = clamp(s * .75 + f * .45, 0., 1.);
    diffuseColor.rgb = mix(mix(${rgb('#7FB4D8')}, ${rgb('#F3EAF6')}, k), mix(${rgb('#EE8A2A')}, ${rgb('#FFE3A0')}, k), vEdge.y);
    diffuseColor.a = smoothstep(1., .8, abs(vEdge.x) + (s - .5) * .16) * smoothstep(${g(DEEP)}, ${g(DEEP + 4)}, vAt.y);`);
  const old = fall.onBeforeCompile; fall.onBeforeCompile = (s, r) => { old(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 edge; varying vec2 vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge;'); };
  const falling = new Mesh(mergeGeometries(strips), fall); falling.renderOrder = 1; root.add(falling);

  // ── heaps of cloud that drift slowly below and behind the bridge; far ones first, they never write depth
  interface Heap { x: number; y: number; z: number; w: number; h: number; ph: number; v: number; span: number; lift: number }
  const heaps: Heap[] = [];
  for (const [z, n, y, w, v, lift] of [[-92, 8, -1.5, 32, 0.16, 9], [-56, 9, -2.6, 20, 0.2, 5.5], [-49, 8, -2, 17, 0.22, 5], [-33.8, 8, -3.4, 12, 0.24, 1.5], [-19.7, 9, -2.9, 8.5, 0.2, 4.6]]) {
    const span = 6 + Math.abs(z - 6.2) * 0.95;
    for (let i = 0; i < n; i++) heaps.push({ x: ((i + 0.3 + rnd() * 0.5) / n * 2 - 1) * span, y: y + rnd() * 1.6, z: z - rnd() * 3, w: w * (0.8 + rnd() * 0.5), h: w * (0.34 + rnd() * 0.14), ph: rnd() * 9, v, span, lift });
  }
  const cloud = patch(new MeshBasicMaterial({ map: heap(), transparent: true, depthWrite: false, fog: false, toneMapped: false }), 'cloud', { uT }, '', `
    float lit = sampledDiffuseColor.r, away = smoothstep(20., 90., -vAt.z), side = smoothstep(2., 26., abs(vAt.x));
    diffuseColor.rgb = mix(mix(${rgb('#8F6696')}, ${rgb('#F7B49C')}, smoothstep(.15, .85, lit) * (.6 + .4 * side)), ${rgb('#D98F92')}, .12 + .4 * away);
    diffuseColor.a = sampledDiffuseColor.a * .92 * smoothstep(-8.5, -4.5, vAt.y);`);
  const clouds = new InstancedMesh(new PlaneGeometry(1, 1), cloud, heaps.length); clouds.renderOrder = 2; clouds.frustumCulled = false; root.add(clouds);

  // ── warm sparks that rise past the edges of the bridge
  const N = 34, bits = Array.from({ length: N }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (6.5 + rnd() * 9), z: -8 - rnd() * 16, ph: rnd() * 9, v: 0.25 + rnd() * 0.3 })), at = new BufferAttribute(new Float32Array(N * 3), 3), tint = new BufferAttribute(new Float32Array(N * 3), 3);
  const dots = new BufferGeometry().setAttribute('position', at).setAttribute('color', tint);
  const dot: Texture = picture(32, 32, (px) => { for (let i = 0; i < 1024; i++) { const d = Math.max(0, 1 - Math.hypot(i % 32 - 15.5, (i >> 5) - 15.5) / 15.5); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255; px[i * 4 + 3] = 255 * d * d; } });
  const sparks = new Points(dots, new PointsMaterial({ map: dot, size: 0.2, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: AdditiveBlending })); sparks.renderOrder = 3; sparks.frustumCulled = false; root.add(sparks);

  const m4 = new Matrix4();
  return {
    root, haze: new Color(HAZE), fog: { near: 12, far: 96 },
    update(t) {
      time.value = t % 3600;
      dishes.forEach((n, i) => { const o = model.part(n); o.rotation.y = 0.16 * Math.sin(t * 0.13 + i * 2); o.rotation.x = 0.05 * Math.sin(t * 0.1 + i); });
      heaps.forEach(({ x, y, z, w, h, ph, v, span, lift }, i) => {
        const p = (((x + v * t + span) / (2 * span)) % 1 + 1) % 1, u = (p * 2 - 1) ** 2, k = Math.min(1, 9 * p, 9 * (1 - p)); // shrinks away at the ends of its path, outside the picture
        clouds.setMatrixAt(i, m4.makeScale(w * k, h * k * (1 + 0.05 * Math.sin(t * 0.3 + ph)), 1).setPosition((p * 2 - 1) * span, y + lift * u + 0.15 * Math.sin(t * 0.25 + ph), z));
      });
      clouds.instanceMatrix.needsUpdate = true;
      bits.forEach(({ x, z, ph, v }, i) => {
        const p = (t * v / 7 + ph) % 1, a = 0.55 * Math.sin(Math.PI * p) * (0.7 + 0.3 * Math.sin(t * 3 + ph * 5));
        at.setXYZ(i, x + 0.6 * Math.sin(t * 0.5 + ph * 3), -1 + 7 * p, z); tint.setXYZ(i, a, a * 0.55, a * 0.2);
      });
      at.needsUpdate = tint.needsUpdate = true;
    },
  };
};
export default make;
