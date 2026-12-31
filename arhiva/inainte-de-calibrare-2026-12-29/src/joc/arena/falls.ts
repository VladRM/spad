/** Level 2: the round floor in shallow turquoise water, below the white city with waterfalls. Solid things from blender/arena_falls.py; sky, water and mist from here. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, ClampToEdgeWrapping, Color, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, MirroredRepeatWrapping, PlaneGeometry, RepeatWrapping, RingGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadModel, material } from '../../comun/load.ts';
import type { MakeArena } from '../types.ts';
import { CAMERA, FLOOR } from '../../comun/frame.ts';

/** Colour of the sky picture at its horizon; everything far away ends in it. */
const HAZE = '#B9ECFB', SEA = -0.35;
/** Falling water: middle x, z of the face, width, top, how far back the river above reaches. Matches the gaps between the rocks in the Blender script. */
const FALLS: [number, number, number, number, number][] = [
  [-15.4, -26.9, 3.0, 5.5, 3], [-21, -26.0, 3.4, 6.5, 3], [-26.7, -25.4, 3.2, 7.1, 3], [18.3, -31.1, 3.0, 5.0, 3], [23.8, -30.1, 3.2, 6.0, 3], [-29.5, -58, 4, 6.2, 3], [29.3, -55, 4, 7, 3]];
const g = (x: number) => x.toFixed(3);
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;

function picture(w: number, h: number, paint: (px: Uint8ClampedArray) => void): Texture {
  const c = document.createElement('canvas'), k = (c.width = w, c.height = h, c.getContext('2d')!), d = k.createImageData(w, h);
  paint(d.data); k.putImageData(d, 0, 0);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t;
}
/** Tileable net of light lines (edges between random cells), as on the bottom of shallow water. */
const net = () => picture(256, 256, (px) => {
  const r = dice(5), n = 7, at = Array.from({ length: n * n }, (_, i) => [(i % n + 0.15 + 0.7 * r()) / n, ((i / n | 0) + 0.15 + 0.7 * r()) / n]);
  for (let i = 0; i < 65536; i++) {
    const x = (i & 255) / 256, y = (i >> 8) / 256, cx = x * n | 0, cy = y * n | 0; let a = 9, b = 9;
    for (let v = -2; v < 3; v++) for (let u = -2; u < 3; u++) {
      const q = at[(cy + v + n) % n * n + (cx + u + n) % n], dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y), d = Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy)) * n;
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255 * Math.max(0, 1 - (b - a) * 2.6) ** 1.6; px[i * 4 + 3] = 255;
  }
});
/** Tileable vertical streaks for the falling water. */
const streaks = () => picture(128, 256, (px) => {
  const r = dice(9), acc = new Float32Array(128 * 256);
  for (let s = 0; s < 150; s++) {
    const x = r() * 128, y = r() * 256, l = 40 + r() * 130, w = 1 + r() * 3.5, k = 0.25 + r() * 0.5;
    for (let j = -l; j < l; j++) for (let i = -8; i <= 8; i++) acc[((y + j + 512 | 0) % 256) * 128 + (x + i + 128 | 0) % 128] += k * Math.exp(-i * i / (w * w)) * (1 - (j / l) ** 2) ** 2;
  }
  acc.forEach((v, i) => { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255 * Math.min(1, v * 0.62); px[i * 4 + 3] = 255; });
});

type Shader = WebGLProgramParametersWithUniforms;
/** Adds the world position `vAt` and own code to a built-in material, so that fog, colours and shadows stay those of three.js. */
function patch(m: Material, key: string, uniforms: Shader['uniforms'], head: string, body: string, base?: Material) {
  m.onBeforeCompile = (s, r) => {
    base?.onBeforeCompile(s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uT;\n${head}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => `falls-${key}`;
  return m;
}
const rgb = (hex: string) => { const c = new Color(hex); return `vec3(${g(c.r)}, ${g(c.g)}, ${g(c.b)})`; };

const make: MakeArena = async () => {
  const root = new Group(), time = { value: 0 }, haze = new Color(HAZE), rnd = dice(23);
  const [model, sky] = await Promise.all([loadModel('arena_falls'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/sky_falls.webp`).catch(() => null)]);
  root.add(model.root);

  // ── solid things: matte floor, plain light on the land, nothing out there casts a shadow
  const floorPaint = material('paint').clone() as MeshStandardMaterial; floorPaint.roughness = 0.9;
  patch(floorPaint, 'floor', { uT: time }, '', `diffuseColor.rgb *= vec3(.84, .83, .86); float rim = length(vAt.xz - vec2(0., ${g(FLOOR.z)}));
    diffuseColor.rgb *= .96 - .24 * smoothstep(5., 11.5, rim);
    diffuseColor.rgb *= 1. + vec3(.16, .08, -.04) * exp(-dot(vAt.xz - vec2(4.5, -6.), vAt.xz - vec2(4.5, -6.)) * .03);`, material('paint'));
  // hardly any scratches: on a big floor they read as dirt
  const worn = floorPaint.onBeforeCompile; floorPaint.onBeforeCompile = (s, r) => { worn(s, r); s.fragmentShader = s.fragmentShader.replace('+ .06, nick *', '+ .06, .15 * nick *'); };
  const floorMetal = material('metal').clone() as MeshStandardMaterial; floorMetal.roughness = 0.6; floorMetal.color.set('#D8D0D0');
  floorMetal.onBeforeCompile = material('metal').onBeforeCompile;
  const inlay = patch(new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), 'inlay', { uT: time }, '', 'diffuseColor.rgb *= .62 + .16 * sin(uT * .8 + atan(vAt.z + 4., vAt.x) * 2.);');
  const land = new MeshLambertMaterial({ vertexColors: true }), leaf = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  const dress = (name: string, set: Record<string, Material>, near: boolean) => model.part(name).traverse((o) => {
    const m = o as Mesh; if (!m.isMesh) return;
    m.material = set[(m.material as Material).name] ?? m.material; m.castShadow = false; m.receiveShadow = near;
  });
  dress('floor', { paint: floorPaint, metal: floorMetal }, true); dress('inlay', { glow: inlay }, false);
  const plain = { paint: land, joint: land, metal: land }, palms = model.names.filter((n) => n.startsWith('palm_'));
  for (const n of ['props', 'land', 'far']) dress(n, plain, false);
  for (const n of palms) dress(n, { paint: leaf }, false);

  // ── sky picture on a dome around the camera, in angles; clouds drift, the horizon always ends in the haze colour
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = MirroredRepeatWrapping; sky.wrapT = ClampToEdgeWrapping; sky.anisotropy = 4; }
  const skyMat = patch(new MeshBasicMaterial({ color: sky ? '#fff' : '#3E93EE', fog: false, toneMapped: false, depthWrite: false }), 'sky', { uT: time, uSky: { value: sky } }, 'uniform sampler2D uSky;', `
    vec3 d = normalize(vAt - vec3(${CAMERA.pos.map(g).join(', ')}));
    float az = atan(d.x, -d.z), el = asin(d.y), side = smoothstep(.42, .6, abs(az)),   // the picture has small towers at both ends: haze covers them
       up = smoothstep(.06, .3, el);
    vec2 w = vec2(az / 1.66 + .5 + up * .05 * sin(uT * .021), el / .5);
    ${sky ? 'diffuseColor.rgb = texture2D(uSky, clamp(w, vec2(-2., .004), vec2(3., .996))).rgb;' : ''}
    diffuseColor.rgb *= 1. - .16 * exp(-az * az * 6.) * smoothstep(.02, .2, el);
    diffuseColor.rgb = mix(${rgb(HAZE)}, diffuseColor.rgb, smoothstep(.13 * side, .11 + .11 * side, el));`);
  const dome = new Mesh(new SphereGeometry(170, 32, 16).scale(-1, 1, 1), skyMat); dome.position.set(...CAMERA.pos); dome.renderOrder = -10; dome.frustumCulled = false; root.add(dome);

  // ── water: a wide sheet and the shallow channel in the floor, one mesh
  const sheet = new CircleGeometry(150, 48).rotateX(-Math.PI / 2).translate(0, SEA, -20), channel = new RingGeometry(7.62, 8.46, 72).rotateX(-Math.PI / 2).translate(0, -0.045, FLOOR.z);
  const water = patch(new MeshBasicMaterial({ toneMapped: false }), 'water', { uT: time, uNet: { value: net() } }, 'uniform sampler2D uNet;', `
    vec2 p = vAt.xz; float away = length(p - vec2(0., 6.)), rim = length(p - vec2(0., ${g(FLOOR.z)})) - 11.42, open = step(0., rim);
    vec2 sway = .04 * vec2(sin(uT * .5 + p.y * .4), cos(uT * .43 + p.x * .37));
    float a = texture2D(uNet, p * .062 + sway + uT * vec2(.006, .004)).r, b = texture2D(uNet, p.yx * .049 - sway.yx + uT * vec2(-.005, .007)).r;
    float calm = 1. - .6 * exp(-pow(p.x / max(4., 3. + away * .22), 2.)) * open, lines = (min(a, b) * 1.5 + a * b) * calm;
    float big = .5 + .5 * sin(p.x * .21 + sin(p.y * .17 + uT * .1) * 2. + uT * .08);
    vec3 c = mix(${rgb('#1F9FB4')}, ${rgb('#56CBDA')}, smoothstep(14., 48., away));
    c = mix(c, c * .84, big * .6 * open);
    c += ${rgb('#8FE6EE')} * lines * mix(.34, .5, open) * (1. - .5 * smoothstep(20., 60., away));
    float lap = rim - .22 - .13 * sin(uT * .9 + atan(p.x, p.y + 4.) * 9.) - .25 * a;
    float foam = open * (1. - smoothstep(0., .12, abs(lap)) * step(0., lap)) * .55;
    ${FALLS.slice(0, 5).map(([x, z, w]) => `foam += .95 * smoothstep(1.35, .5, length((p - vec2(${g(x)}, ${g(z + 0.8)})) / vec2(${g(w * 0.8)}, 2.1)) + .5 * (.5 - b) + .12 * sin(uT * 2. + p.x * 3.));`).join('\n    ')}
    diffuseColor.rgb = mix(c, ${rgb('#E8FBFF')}, clamp(foam, 0., 1.));`);
  root.add(new Mesh(mergeGeometries([sheet, channel]), water));

  // ── waterfalls: strips that come over the edge and drop, streaks run along them
  const strips = FALLS.map(([x, z, w, top, back], n) => {
    const cols = 6, path: [number, number][] = [[-back, 0.06], [-0.9, 0.04], [-0.25, -0.03], [0.1, -0.3], [0.32, -0.9]], bottom = SEA - top; for (let i = 1; i <= 5; i++) path.push([0.32 + 0.07 * i, -0.9 + (bottom + 0.9) * i / 5]);
    const pos: number[] = [], uv: number[] = [], edge: number[] = [], idx: number[] = []; let run = 0;
    path.forEach(([dz, dy], r) => {
      if (r) run += Math.hypot(dz - path[r - 1][0], dy - path[r - 1][1]);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols - 0.5, wide = w * (1 + 0.1 * r / path.length);
        pos.push(x + u * wide, top + dy, z + dz + 0.25 * Math.cos(u * 3) + 0.12 * Math.sin(c * 2.1 + n)); uv.push(u * w * 0.3 + n * 0.37, run); edge.push(u * 2, run / 8);
        if (r && c) { const k = r * (cols + 1) + c; idx.push(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k); }
      }
    });
    const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); b.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 2)); b.setIndex(idx); return b;
  });
  const fallTex = streaks(), fall = new MeshBasicMaterial({ map: fallTex, transparent: true, toneMapped: false, side: DoubleSide });
  patch(fall, 'fall', { uT: time }, 'varying vec2 vEdge;', `
    vec2 q = vMapUv; float s = texture2D(map, vec2(q.x, q.y * .11 - uT * .42)).r, f = texture2D(map, vec2(q.x * 1.7 + .3, q.y * .07 - uT * .27)).r;
    float low = smoothstep(${g(SEA + 2.2)}, ${g(SEA)}, vAt.y);
    diffuseColor.rgb = mix(${rgb('#3FB3D6')}, ${rgb('#EAFBFF')}, clamp(s * .95 + f * .5 - .12 + low * .5, 0., 1.));
    diffuseColor.a = smoothstep(1., .8, abs(vEdge.x) + (s - .5) * .16);`);
  const old = fall.onBeforeCompile; fall.onBeforeCompile = (s, r) => { old(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 edge; varying vec2 vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge;'); };
  const falling = new Mesh(mergeGeometries(strips), fall); falling.renderOrder = 1; root.add(falling);

  // ── mist: soft puffs at the foot of the falls and a low bank far behind
  const soft = picture(64, 64, (px) => { for (let i = 0; i < 4096; i++) { const x = (i % 64 - 31.5) / 32, y = ((i / 64 | 0) - 31.5) / 32, d = Math.max(0, 1 - x * x - y * y); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 255; px[i * 4 + 3] = 255 * d * d; } });
  type Puff = [x: number, y: number, z: number, w: number, h: number, ph: number, v: number];
  const puffs: Puff[] = FALLS.slice(0, 5).flatMap(([x, z, w]) => Array.from({ length: 5 }, (_, i): Puff => [x + (i - 2) * w * 0.3, SEA + 0.35 + rnd() * 0.4, z + 1 + rnd() * 0.8, 2.4 + rnd() * 1.5, 1.9 + rnd() * 1.2, rnd() * 9, 0.5 + rnd() * 0.4]));
  for (let i = 0; i < 9; i++) puffs.push([-40 + i * 10 + rnd() * 4, 0.6 + rnd(), -44 - rnd() * 6, 17 + rnd() * 6, 3.6 + rnd() * 1.6, rnd() * 9, 0.08]);
  const mist = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: soft, color: '#E6FAFF', transparent: true, opacity: 0.5, depthWrite: false, fog: false, toneMapped: false }), puffs.length);
  mist.renderOrder = 2; mist.frustumCulled = false; root.add(mist);

  // ── a few white birds, far to the sides
  const wing = new BufferGeometry(); wing.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, -0.16, -1, 0.5, 0, 0, 0, 0.2, 0, 0, -0.16, 0, 0, 0.2, 1, 0.5, 0]), 3));
  const birds = new InstancedMesh(wing, new MeshBasicMaterial({ color: '#F4FAFF', side: DoubleSide, toneMapped: false }), 5); birds.frustumCulled = false; root.add(birds);
  const m4 = new Matrix4();

  return {
    root, haze, fog: { near: 15, far: 98 },
    update(t) {
      time.value = t % 3600;
      palms.forEach((n, i) => { const o = model.part(n); o.rotation.z = 0.05 * Math.sin(t * 0.9 + i * 1.7) + 0.02 * Math.sin(t * 2.3 + i); o.rotation.x = 0.04 * Math.sin(t * 0.7 + i * 2.3); });
      puffs.forEach(([x, y, z, w, h, ph, v], i) => { const k = 1 + 0.14 * Math.sin(t * v + ph); mist.setMatrixAt(i, m4.makeScale(w * k, h * (2 - k), 1).setPosition(x + 0.3 * w * 0.2 * Math.sin(t * v * 0.6 + ph * 2), y + 0.12 * h * Math.sin(t * v + ph), z)); });
      mist.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 5; i++) {
        const side = i < 3 ? -1 : 1, a = t * 0.11 * side + i * 0.5, flap = Math.sin(t * 4.2 + i * 2) * Math.max(0.15, Math.sin(t * 0.5 + i));
        birds.setMatrixAt(i, m4.makeRotationY(-a).scale({ x: 0.45, y: 0.5 * flap + 0.12, z: 0.7 } as never).setPosition(side * 17 + Math.cos(a) * 6, 11 + i * 0.35 + 0.5 * Math.sin(t * 0.4 + i), -30 + Math.sin(a) * 6));
      }
      birds.instanceMatrix.needsUpdate = true;
    },
  };
};
export default make;
