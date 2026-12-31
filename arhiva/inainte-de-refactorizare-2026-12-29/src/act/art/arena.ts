/**
 * The place of the action level: a round platform high in a storm, seen from all sides because the camera circles (blender/act_arena.py).
 * Around it, in world angles: 150 the break of golden light, 207 the city with waterfalls, 262 windmills, 330 the lightning tower, 60 the crane.
 * The sky is one painted panorama (img/joc/act_sky.webp, 360 degrees, azimuth runs to the left). Everything far has its own cheap light and
 * haze (farShader), so only the floor and the rail use the lights of the scene. About 25 draw calls; everything that repeats moves on the GPU.
 *   react(e): events of the fight; heat(k): 0..1 as in ActView.heat, may be called every frame.
 */
import {
  AdditiveBlending, Box3, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, LinearMipmapLinearFilter,
  Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MirroredRepeatWrapping, RepeatWrapping, RGBAFormat, RingGeometry, ShaderMaterial, Sphere, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, type BufferGeometry as Geo, type IUniform, type Object3D,
} from 'three';
import { clamp01, damp, loadModel, springy, srgb } from '../../joc/art/load.ts';
import type { Arena } from '../../joc/types.ts';
import type { ActEvent } from '../types.ts';

export type ActArena = Arena & { react(e: ActEvent): void; heat(k: number): void;
  /** A light that shines back from the wet floor: 0 sword, 1 and 2 the boss. k = strength. */ shine(i: 0 | 1 | 2, x: number, y: number, z: number, k: number, color?: Color): void; /** Where the dark mirror image of the boss lies. */ shade(x: number, z: number): void; /** The soft dark spot under the feet of the hero, y = height of his feet: it tells how high he is. */ stand(x: number, y: number, z: number): void };
const RAD = Math.PI / 180, BREAK = 150, CITY = 207, MILLS = 262, TOWER = 330, HAZE = '#434E74', BUMPERS = 12, LAMPS = 15, LAMP_R = 13.75;
/** World point at an angle and a distance; and a point given as seen from the platform (x right, z towards it) in front of a landmark. */
const at = (deg: number, r: number, y = 0) => new Vector3(Math.sin(deg * RAD) * r, y, Math.cos(deg * RAD) * r);
const spot = (x: number, y: number, z: number, deg: number, r: number) => new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), (deg + 180) * RAD).add(at(deg, r));
/** Hubs of the windmills: x, y, z, length of a blade (the Blender script prints them). */
const ROTORS = [[-35.91, 9.3, 5.46, 3.77], [-36.47, 6.9, 2.25, 2.67], [-44.03, 9.7, -7.9, 4.78], [-43.97, 6.9, -11.94, 3.5], [-34.69, 8.1, -19.01, 3.31]];
/** Waterfalls of the city, as seen from the platform: x, top, z, width, height. */
const FALLS = [[-12, 6.5, 4.35, 3.6, 15], [-6.4, 6.5, 4.35, 1.6, 14], [2.6, 5.1, 5.0, 2.3, 13], [9.8, 3.7, 5.7, 1.5, 11]];
const TIP = spot(0, 14.8, 0, TOWER, 35);
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/** Things that stand all round the platform, cut like a cake: only the pieces before the camera are drawn. */
function slice(mesh: Mesh, n = 8) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index, count = idx ? idx.count : pos.count, part: number[][] = Array.from({ length: n }, () => []), p = new Vector3(), m = new Vector3(); mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < count; i += 3) {
    const t = [i, i + 1, i + 2].map((k) => idx ? idx.getX(k) : k); m.set(0, 0, 0); for (const k of t) m.add(p.fromBufferAttribute(pos, k)); m.divideScalar(3).applyMatrix4(mesh.matrixWorld);
    part[Math.floor((Math.atan2(m.x, m.z) / (2 * Math.PI) + 1) * n) % n].push(...t);
  }
  for (const list of part) if (list.length) {
    const piece = new BufferGeometry(); for (const k in g.attributes) piece.setAttribute(k, g.attributes[k]); piece.setIndex(list);
    const box = new Box3(); for (const k of list) box.expandByPoint(p.fromBufferAttribute(pos, k)); piece.boundingBox = box; piece.boundingSphere = box.getBoundingSphere(new Sphere());
    const o = new Mesh(piece, mesh.material); o.name = mesh.name; o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); o.castShadow = mesh.castShadow; o.receiveShadow = mesh.receiveShadow; mesh.parent!.add(o);
  }
  mesh.removeFromParent();
}
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const v3 = (v: Vector3) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`, col = (hex: string) => { const c = srgb(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };

/** Tileable soft noise: R broad, G fine, B patches (puddles), A streaks. One small texture instead of noise computed per pixel. */
function noiseTexture() {
  const N = 256, out = new Uint8Array(N * N * 4), layer = (seed: number, sx: number, sy: number, oct: number) => {
    const r = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < oct; o++, amp *= 0.5) {
      const w = sx << o, h = sy << o, rnd = dice(seed + o * 17), g = Float32Array.from({ length: w * h }, rnd); sum += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / N * w, fy = y / N * h, x0 = fx | 0, y0 = fy | 0, a = fx - x0, b = fy - y0, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), x1 = (x0 + 1) % w, y1 = (y0 + 1) % h;
        r[y * N + x] += amp * ((g[y0 * w + x0] * (1 - u) + g[y0 * w + x1] * u) * (1 - v) + (g[y1 * w + x0] * (1 - u) + g[y1 * w + x1] * u) * v);
      }
    }
    return r.map((q) => clamp01((q / sum - 0.5) * 1.7 + 0.5));
  };
  const maps = [layer(11, 5, 5, 5), layer(23, 24, 24, 3), layer(37, 4, 4, 3), layer(41, 32, 3, 3)];
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = maps[k][i] * 255;
  const t = new DataTexture(out, N, N, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Two billowing clouds side by side: red = light, alpha = shape. Balls painted from back to front, each lit from above. */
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

const SUN = at(BREAK, 1).setY(0.24).normalize();
/** Colour of the air towards a direction, close to the painted horizon there. */
const AIR = `
  uniform float uClear;
  float lobe(vec2 d, vec2 c, float n) { return pow(max(0., dot(d, c)), n); }
  vec3 air(vec3 v) { vec2 d = normalize(v.xz);
    vec3 c = ${col('#3E4A70')} + ${col('#B4744A')} * lobe(d, vec2(${SUN.x.toFixed(3)}, ${SUN.z.toFixed(3)}), 14.) + ${col('#2F6C74')} * lobe(d, vec2(${at(240, 1).x.toFixed(3)}, ${at(240, 1).z.toFixed(3)}), 7.) + ${col('#3E2C6A')} * lobe(d, vec2(${at(TOWER, 1).x.toFixed(3)}, ${at(TOWER, 1).z.toFixed(3)}), 6.);
    return mix(c, c * 1.55 + ${col('#5A5F7E')}, uClear); }`;

export default async function makeArena(): Promise<ActArena> {
  const root = new Group(), rnd = dice(97), noise = noiseTexture();
  const [model, sky] = await Promise.all([loadModel('act/arena'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/act_sky.webp`).catch(() => null)]);
  root.add(model.root);
  const u = {
    uT: { value: 0 }, uWind: { value: 0 }, uClear: { value: 0 }, uNoise: { value: noise } as IUniform, uHeat: { value: 0 }, uLamp: { value: 1 },
    /** Light in the clouds: azimuth and height as a direction, strength. */
    uFlash: { value: new Vector4(0, 0, 1, 0) }, uBolt: { value: 0 }, uPulse: { value: 99 }, uGlow: { value: 1 },
    uShine: { value: [new Vector4(0, 1, 0, 0), new Vector4(0, 1, 0, 0), new Vector4(0, 1, 0, 0)] }, uShineC: { value: [srgb('#8FF4FF'), srgb('#FFB02C'), srgb('#FFB02C')] }, uBody: { value: new Vector2() }, uFeet: { value: new Vector3() },
  };
  type Names = keyof typeof u;
  const own = (...n: Names[]) => Object.fromEntries(n.map((k) => [k, u[k]]));
  const put = (g: Geo, m: Material, order = 0) => { const o = new Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; root.add(o); return o; };
  const meshes = (name: string) => { const out: Mesh[] = []; model.part(name).traverse((o: Object3D) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };

  // ───────────── the floor and the rail: matte, lit by the scene; wetness and lamp light are painted in the shader
  const near = (floor: boolean) => {
    const m = new MeshLambertMaterial({ vertexColors: true, color: floor ? '#9A9FB2' : '#A2A8BE' });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, own('uNoise', 'uLamp', 'uClear', 'uWind', 'uT', 'uShine', 'uShineC', 'uBody', 'uFeet'));
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;\n#else\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform sampler2D uNoise; uniform float uLamp, uWind, uT; uniform vec4 uShine[3]; uniform vec3 uShineC[3]; uniform vec2 uBody; uniform vec3 uFeet; ${AIR}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 n1 = texture2D(uNoise, vAt.xz * .043 + vAt.y * .1), n2 = texture2D(uNoise, vAt.zx * .21 + vAt.y * .3);
          float worn = smoothstep(.62, .8, n2.r) * smoothstep(.45, .75, n1.g);
          diffuseColor.rgb *= (.74 + .42 * n1.r) * (.86 + .28 * n2.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.4))) * 1.15, worn * .4); diffuseColor.rgb *= mix(vec3(1.), vec3(1.42, 1.32, 1.22), uClear);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float rho = length(vAt.xz), step1 = ${(Math.PI * 2 / LAMPS).toFixed(5)}, off = (fract(atan(vAt.x, vAt.z) / step1 + .5) - .5) * step1 * rho;
          float pool = exp(-off * off * .55 - (rho - 13.5) * (rho - 13.5) * .5) * uLamp;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.2, .62, .26) * pool * 1.5;
          ${floor ? `vec3 v = normalize(vAt - cameraPosition); vec2 h = normalize(v.xz);
          float wet = smoothstep(.46, .66, n1.b) * step(-.02, vAt.y + .03), flatness = 1. + v.y; flatness *= flatness * flatness;
          float rip = texture2D(uNoise, vAt.xz * vec2(.16, .16) + vec2(uT * .013, -uT * .009)).g;
          diffuseColor.rgb *= 1. - .30 * wet; float under = distance(vAt.xz, uFeet.xz) / (.62 + .22 * uFeet.y), foot = 1. - (.62 - .2 * min(1., uFeet.y)) * smoothstep(1., .25, under); diffuseColor.rgb *= foot;
          vec3 sky = ${col('#46568C')} * .5 + air(v) * .55 + vec3(.55, .30, .10) * lobe(h, vec2(${SUN.x.toFixed(3)}, ${SUN.z.toFixed(3)}), 30.) * (1. + uClear);
          // The wet floor as a mirror for the few things that matter: lamps on the edge, the sword, the lights of the boss, and his body as a dark shape.
          totalEmissiveRadiance *= foot; float film = foot * (.30 + .85 * wet) * (.35 + 1.1 * rip), shake = (rip - .5) * .22; vec2 rd = normalize(h + vec2(h.y, -h.x) * shake); float rise = -v.y / max(.05, length(v.xz)), aim = dot(vAt.xz, rd);
          vec2 mid = uBody - vAt.xz; float go = dot(mid, rd), miss = length(vec2((mid.x * rd.y - mid.y * rd.x) / 2.7, (go * rise - 1.5) / 1.7)), body = smoothstep(1.15, .75, miss) * step(0., go);
          sky = mix(sky, vec3(.035, .05, .19), body * .85);
          totalEmissiveRadiance += sky * flatness * (.16 + .70 * wet) * (.45 + .9 * rip) * .62;
          float far = -aim + sqrt(max(0., aim * aim + ${(LAMP_R * LAMP_R).toFixed(2)} - rho * rho)), up = far * rise; vec2 hit = vAt.xz + rd * far;
          float away = (fract(atan(hit.x, hit.y) / step1 + .5) - .5) * step1 * ${LAMP_R.toFixed(2)}, soft = .30 + far * .05;
          totalEmissiveRadiance += vec3(1., .50, .13) * uLamp * film * exp(-away * away / (soft * soft)) * exp(-up * up * .20) * 1.0 * (1. - body);
          for (int i = 0; i < 3; i++) { vec4 l = uShine[i]; if (l.w < .01) continue; vec2 to = l.xz - vAt.xz; float d = dot(to, rd), lat = to.x * rd.y - to.y * rd.x, w = .16 + d * .045, dy = (l.y - d * rise) / (.55 + .22 * l.y); totalEmissiveRadiance += uShineC[i] * l.w * film * step(0., d) * exp(-lat * lat / (w * w)) * exp(-dy * dy); }` : ''}`);
    };
    m.customProgramCacheKey = () => `act-near-${floor}`;
    return m;
  };
  const floorMat = near(true), railMat = near(false);
  for (const m of meshes('floor')) { m.material = floorMat; m.castShadow = false; m.receiveShadow = true; }
  for (const m of meshes('rail')) { m.material = railMat; m.castShadow = false; m.receiveShadow = false; slice(m); }
  const lampMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), lampCool = new Color(0.72, 0.68, 0.66), lampHot = new Color(1.12, 0.74, 0.5);
  for (const m of meshes('lamps')) m.material = lampMat;

  // ── light in the grooves: a slow wave goes round; blows on the floor send a ring of light outwards
  const inlay = new ShaderMaterial({
    uniforms: own('uT', 'uPulse', 'uGlow'), vertexColors: true,
    vertexShader: 'varying vec3 vC; varying vec2 vP; void main() { vC = color.rgb; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT, uPulse, uGlow; varying vec3 vC; varying vec2 vP;
      void main() { float r = length(vP), w = .5 + .5 * sin(atan(vP.x, vP.y) * 2. - uT * .8), p = r - uPulse * 15.;
        gl_FragColor = vec4(vC * (.40 + .26 * w * w * w + uGlow * .5 + 1.1 * exp(-p * p * .7)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  for (const m of meshes('inlay')) m.material = inlay;

  // ── bumpers around the boss's circle: flush with the floor, they jump up when he runs into them
  const body = meshes('bumper').find((m) => (m.material as Material).name !== 'glow')!, edge = meshes('bumper_light')[0];
  const pads = new InstancedMesh(body.geometry, floorMat, BUMPERS), glows = new InstancedMesh(edge.geometry, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), BUMPERS);
  model.part('bumper').removeFromParent();
  const pad = Array.from({ length: BUMPERS }, (_, i) => ({ a: i * 30 * RAD + 15 * RAD, y: springy(0, 170, 9), up: 0, light: 0 })), mat = new Matrix4(), tint = new Color(), idle = new Color(0.30, 0.31, 0.34), hot = new Color(2.6, 1.7, 1.2);
  for (const o of [pads, glows]) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = o === pads; o.instanceMatrix.setUsage(DynamicDrawUsage); root.add(o); }
  let padsMove = true;
  const setPads = () => {
    pad.forEach((p, i) => { mat.makeRotationY(p.a).setPosition(0, p.y.x, 0); pads.setMatrixAt(i, mat); glows.setMatrixAt(i, mat); glows.setColorAt(i, tint.lerpColors(idle, hot, p.light)); });
    pads.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true; glows.instanceColor!.needsUpdate = true;
  };
  setPads();

  // ───────────── far things: painted light, haze like the sky behind them, feet lost in the clouds
  const farShader = (kind: 'solid' | 'light' | 'coil') => new ShaderMaterial({
    uniforms: own('uClear', 'uFlash', 'uT', 'uBolt', 'uHeat'), vertexColors: true, defines: { [kind.toUpperCase()]: 1 },
    vertexShader: `varying vec3 vC, vN, vW;
      void main() { mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vC = color.rgb; vN = normalize(mat3(m) * normal); vec4 w = m * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${AIR} uniform vec4 uFlash; uniform float uT, uBolt, uHeat; varying vec3 vC, vN, vW;
      void main() { vec3 v = vW - cameraPosition; float d = length(v); vec3 a = air(v), c = vC;
        #ifdef SOLID
          vec3 n = normalize(vN); float sun = max(0., dot(n, ${v3(SUN)}) * .8 + .2);
          vec3 light = mix(vec3(.13, .15, .28), vec3(.42, .48, .78), n.y * .5 + .5) + vec3(.38, .40, .50) * max(0., dot(n, vec3(-.45, .55, -.7)));
          light += vec3(1.15, .60, .26) * sun * sun * (.55 + .8 * uClear) + vec3(.6, .6, 1.) * uFlash.w * max(0., dot(n, uFlash.xyz)) * .7;
          c *= light * mix(1., 1.25, uClear);
        #endif
        #ifdef LIGHT
          c *= .92;
        #endif
        #ifdef COIL
          float run = fract(vW.y * .085 - uT * (.35 + .5 * uHeat)); run *= run; c *= .60 + .75 * run * run + .22 * uHeat + 1.1 * uBolt;
        #endif
        float haze = smoothstep(24., 104., d) * .82, foot = 1. - smoothstep(-8., 1., vW.y); a *= 1. - .3 * foot; haze = max(haze, foot * .92);
        gl_FragColor = vec4(mix(c, a, haze), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const solid = farShader('solid'), light = farShader('light'), coil = farShader('coil');
  for (const [n, m] of [['land', solid], ['lights', light], ['coils', coil], ['jib', null], ['load', null]] as const)
    for (const o of meshes(n)) { o.material = m ?? ((o.material as Material).name === 'glow' ? light : solid); o.castShadow = o.receiveShadow = false; if (n === 'land') slice(o); }
  const jib = model.part('jib'), load = model.part('load');
  // the arm of the crane was built turned towards the platform, so it swings about the vertical and the load about the arm's own directions
  const blade = meshes('rotor')[0], rotors = new InstancedMesh(blade.geometry, solid, ROTORS.length), face = new Matrix4().makeRotationY((MILLS + 180) * RAD), spin = new Matrix4(), big = new Matrix4();
  model.part('rotor').removeFromParent(); rotors.frustumCulled = false; rotors.instanceMatrix.setUsage(DynamicDrawUsage); root.add(rotors);

  // ───────────── sky: the painted panorama; clouds breathe, now and then one of them lights up from inside
  const COLS = 64, TOP = 26.5, LOW = -18.5, rows = [-60, -30, -18, -12, -8, -4, 0, 4, 8, 12, 17, 22, 27, 40, 60, 89], sp: number[] = [], suv: number[] = [], si: number[] = [];
  rows.forEach((e, j) => { for (let i = 0; i <= COLS; i++) {
    const a = 360 - i / COLS * 360, r = Math.cos(e * RAD) * 170, p = at(a, r, Math.sin(e * RAD) * 170); sp.push(p.x, p.y + 3, p.z); suv.push(i / COLS, (e - LOW) / (TOP - LOW));
    if (i < COLS && j < rows.length - 1) { const q = j * (COLS + 1) + i; si.push(q, q + 1, q + COLS + 1, q + 1, q + COLS + 2, q + COLS + 1); }
  } });
  const skyGeo = new BufferGeometry(); skyGeo.setAttribute('position', new BufferAttribute(new Float32Array(sp), 3)); skyGeo.setAttribute('uv', new BufferAttribute(new Float32Array(suv), 2)); skyGeo.setIndex(si);
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = RepeatWrapping; sky.wrapT = MirroredRepeatWrapping; sky.anisotropy = 2; }
  put(skyGeo, new ShaderMaterial({
    uniforms: { ...own('uClear', 'uFlash', 'uT', 'uHeat'), uSky: { value: sky } }, side: DoubleSide, depthWrite: false, defines: sky ? { SKY: 1 } : {},
    vertexShader: 'varying vec2 vUv; varying vec3 vD; void main() { vUv = uv; vD = position - vec3(0., 3., 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${AIR} uniform sampler2D uSky; uniform vec4 uFlash; uniform float uT, uHeat; varying vec2 vUv; varying vec3 vD;
      void main() { vec3 d = normalize(vD), c = air(d);
        #ifdef SKY
          vec2 w = vUv; float up = smoothstep(.38, .7, w.y), low = 1. - smoothstep(.05, .3, w.y);
          w.x += (up + low) * .0026 * sin(uT * .09 + w.y * 6.); w.y += (up * .006 + low * .008) * sin(uT * .17 + w.x * 44.);
          c = texture2D(uSky, w).rgb;
        #endif
        float sun = pow(max(0., dot(d, ${v3(SUN)})), 5.), lum = dot(c, vec3(.33)), f = max(0., dot(d, uFlash.xyz));
        c = mix(c * (1. - .12 * uHeat), pow(c, vec3(.82, .78, .74)) * mix(vec3(.92, 1.06, 1.22), vec3(1.12, 1.02, .95), sun) + vec3(.16, .08, .02) * sun, uClear);
        f *= f; f *= f; f *= f; f *= f; f *= f; f *= f; c += vec3(.55, .58, 1.) * uFlash.w * f * (.05 + 2.2 * lum);
        c = mix(c, ${col('#1B2140')} * (1. + 1.2 * uClear), smoothstep(.45, .95, d.y));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }), -10);

  // ───────────── the sea of clouds streams past below, puffs of it closer to the eye
  const sea = new RingGeometry(14, 128, 48, 6).rotateX(-Math.PI / 2).translate(0, -7.5, 0);
  put(sea, new ShaderMaterial({
    uniforms: own('uClear', 'uNoise', 'uWind', 'uFlash'), transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${AIR} uniform sampler2D uNoise; uniform float uWind; uniform vec4 uFlash; varying vec3 vW;
      void main() { vec2 p = vW.xz; float a = texture2D(uNoise, p * .0105 + vec2(uWind * .0105, uWind * .003)).r, b = texture2D(uNoise, p * .027 + vec2(uWind * .035, uWind * .008)).r, h = a * .65 + b * .35, r = length(p);
        vec3 v = vW - cameraPosition, c = mix(${col('#1D2442')}, air(v) * 1.25 + .02, smoothstep(.25, .8, h)); c += vec3(.4, .42, .8) * uFlash.w * .25 * h * max(0., dot(normalize(v.xz), uFlash.xz));
        gl_FragColor = vec4(c, (1. - smoothstep(58., 124., r)) * smoothstep(.12, .4, h + .2));
        #include <colorspace_fragment>
      }`,
  }), -9);

  /** Many small quads in one draw call: `seed` (4 random numbers each) decides everything in the vertex shader. */
  const swarm = (n: number, vertex: string, fragment: string, uniforms: Record<string, IUniform>, order: number, add: boolean, seeds?: number[]) => {
    const g = new InstancedBufferGeometry(); g.instanceCount = n;
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(seeds ?? Array.from({ length: n * 4 }, rnd)), 4));
    return put(g, new ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: DoubleSide, ...(add ? { blending: AdditiveBlending } : {}), vertexShader: `attribute vec4 seed; varying vec2 vQ; varying float vA; varying vec3 vV;\n${vertex}`, fragmentShader: `varying vec2 vQ; varying float vA; varying vec3 vV;\n${fragment}` }), order);
  };
  const RIGHT = 'vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);';
  // puffs: x along the wind; none between the camera and the platform (closer than 24)
  swarm(40, `uniform float uWind;
    void main() { ${RIGHT} float side = step(.5, seed.x), s = 7. + 10. * seed.z; vQ = position.xy * vec2(sign(seed.y - .5) * .25, .5) + vec2(.25 + .5 * side, .5); vec3 c = vec3(mod(seed.x * 150. - uWind * (1.1 + .8 * seed.w), 150.) - 75., 0., (seed.y - .5) * 130.);
      float r = length(c.xz); c.y = 1.2 - r * .055 - s * .10 + 1.6 * seed.w; vA = smoothstep(23., 32., r) * (1. - smoothstep(60., 75., r)) * (.7 + .3 * seed.w); vec3 w = c + rt * position.x * s + vec3(0., position.y * s * .32, 0.); vV = w - cameraPosition;
      if (vA < .01) w = vec3(0., -999., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  `${AIR} uniform sampler2D uPuff;
    void main() { vec4 p = texture2D(uPuff, vQ); vec3 a = air(vV); gl_FragColor = vec4(mix(a * .5, a * 1.75 + vec3(.05, .06, .10), smoothstep(.2, .95, p.r)), p.a * vA);
      #include <colorspace_fragment>
    }`, { ...own('uWind', 'uClear'), uPuff: { value: puffTexture() } }, 2, false);
  // rain: short streaks in a box that travels with the camera
  const rain = swarm(420, `uniform float uT, uClear;
    void main() { vec3 fall = vec3(-3.2, -23., 1.4), size = vec3(26., 15., 26.), c = mod(seed.xyz * size + fall * uT * (.85 + .3 * seed.w) - cameraPosition, size) - size * .5 + cameraPosition;
      vec3 e = normalize(c - cameraPosition), a = normalize(fall), sd = normalize(cross(a, e)); float l = .34 + .4 * seed.w; vQ = position.xy; vV = vec3(0.); float d = distance(c, cameraPosition);
      vA = smoothstep(1.5, 4., d) * (1. - uClear) * (.14 + .20 * seed.w); vec3 w = c + sd * position.x * (.007 + .0012 * d) + a * position.y * l;
      if (seed.w < uClear) w.y = -999.; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  `void main() { gl_FragColor = vec4(${col('#BFD0FF')}, vA * (1. - abs(vQ.x)) * (.5 - .5 * vQ.y));
      #include <colorspace_fragment>
    }`, own('uT', 'uClear'), 6, false);
  // drops on the floor: small rings that open and fade
  const drops = swarm(80, `uniform float uT, uClear;
    float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    void main() { float q = uT * (1.3 + .5 * seed.x) + seed.y * 9., n = floor(q), k = fract(q), a = 6.2832 * h1(n * 1.7 + seed.z * 91.), r = 13. * sqrt(h1(n * 2.3 + seed.w * 57.)); vQ = position.xy; vV = vec3(k);
      vA = (1. - k) * (1. - uClear) * .30; gl_Position = projectionMatrix * viewMatrix * vec4(vec3(sin(a) * r, .014, cos(a) * r) + vec3(position.x, 0., position.y) * (.06 + .2 * k), 1.); }`,
  `void main() { float r = length(vQ), d = (r - .78) / .16; gl_FragColor = vec4(${col('#A9BEF2')}, vA * exp(-d * d));
      #include <colorspace_fragment>
    }`, own('uT', 'uClear'), 1, false);
  // embers: a few when it is calm, many when the fight is hot; after the storm they become golden dust
  swarm(70, `uniform float uT, uHeat, uClear;
    void main() { ${RIGHT} float life = 5. + 4. * seed.x, k = fract(uT / life + seed.y), a = seed.z * 6.2832 + .5 * sin(uT * .3 + seed.w * 6.), r = 5. + 11. * sqrt(seed.w); vQ = position.xy; vV = vec3(0.);
      vec3 c = vec3(sin(a) * r - 2.5 * k, -.4 + 7. * k, cos(a) * r) + .3 * sin(uT * vec3(1.3, 0., 1.7) + seed.xyz * 40.); float on = step(seed.x, .16 + .84 * max(uHeat, uClear * .7)); vA = on * smoothstep(0., .1, k) * (1. - smoothstep(.55, 1., k)) * (.55 + .45 * sin(uT * 7. * seed.w + seed.x * 30.));
      vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float s = (.022 + .028 * seed.w) * on; gl_Position = projectionMatrix * viewMatrix * vec4(c + (rt * position.x + up * position.y) * s, 1.); }`,
  `void main() { float r = 1. - length(vQ); if (r <= 0.) discard; gl_FragColor = vec4(${col('#FF8E4A')} * 1.2, vA * min(1., r * 2.));
      #include <colorspace_fragment>
    }`, own('uT', 'uHeat', 'uClear'), 7, true);
  // soft halos of the lamps on the edge
  swarm(LAMPS, `uniform float uLamp; void main() { ${RIGHT} vec3 c = vec3(seed.x, seed.y, seed.z), e = normalize(cameraPosition - c); vQ = position.xy; vV = vec3(0.); vA = .20 * uLamp * smoothstep(2.5, 7., distance(c, cameraPosition));
      gl_Position = projectionMatrix * viewMatrix * vec4(c + e * .25 + rt * position.x * 1.15 + vec3(0., position.y * .62, 0.), 1.); }`,
  `void main() { float k = max(0., 1. - length(vQ)); gl_FragColor = vec4(${col('#FF9A48')}, vA * k * k);
      #include <colorspace_fragment>
    }`, own('uLamp'), 3, true, Array.from({ length: LAMPS }, (_, i) => { const p = at(i * 24, LAMP_R, 0.24); return [p.x, p.y, p.z, 0]; }).flat());

  // ───────────── sunbeams under the break in the clouds; when the storm is over, they also fall on the platform
  const beams: number[] = [];                                             // per beam: foot x, z, width, share (0 = always there, 1 = only after the storm)
  for (let i = 0; i < 6; i++) { const p = at(BREAK - 17 + i * 6.4 + 2 * hash(i), 62 + 10 * hash(i + 9)); beams.push(p.x, p.z, 2.2 + 2.6 * hash(i + 4), 0); }
  for (const [d, r, w] of [[150, 21, 3.2], [205, 9, 1.8], [80, 10, 2.1], [330, 8, 1.6], [120, 2, 2.6], [262, 30, 3.0]]) { const p = at(d, r); beams.push(p.x, p.z, w, 1); }
  swarm(beams.length / 4, `uniform float uClear, uT;
    void main() { ${RIGHT} vec3 foot = vec3(seed.x, mix(-8., 0., seed.w), seed.y), top = foot + ${v3(at(BREAK, 1))} * mix(16., 24., seed.w) + vec3(0., mix(34., 40., seed.w), 0.); float k = position.y * .5 + .5; vQ = position.xy; vV = vec3(k);
      vA = mix(.075 + .10 * uClear, .17 * uClear, seed.w) * (.8 + .2 * sin(uT * .5 + seed.x)); vec3 w = mix(foot, top, k) + rt * position.x * seed.z * mix(1.25, .55, k); if (vA < .004) w.y = -999.;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
  `void main() { float x = 1. - abs(vQ.x); gl_FragColor = vec4(${col('#FFC98A')}, vA * x * x * (3. - 2. * x) * smoothstep(0., .22, vV.x) * (1. - smoothstep(.5, 1., vV.x)));
      #include <colorspace_fragment>
    }`, own('uClear', 'uT'), 4, true, beams);

  // ───────────── waterfalls of the city
  const fp: number[] = [], fq: number[] = [], fi: number[] = [];
  FALLS.forEach(([x, y, z, w, h], i) => {
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.6, 1], [0.6, 1]]) { const p = spot(x + a * w, y - b * h, z + 0.4 * b, CITY, 43); fp.push(p.x, p.y, p.z); fq.push(a * w + i * 3.7, b * h, b, a * 2); }
    fi.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  });
  const fallGeo = new BufferGeometry(); fallGeo.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); fallGeo.setAttribute('q', new BufferAttribute(new Float32Array(fq), 4)); fallGeo.setIndex(fi);
  put(fallGeo, new ShaderMaterial({
    uniforms: own('uClear', 'uNoise', 'uT'), transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: 'attribute vec4 q; varying vec4 vQ; varying vec3 vV; void main() { vQ = q; vV = position - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${AIR} uniform sampler2D uNoise; uniform float uT; varying vec4 vQ; varying vec3 vV;
      void main() { float a = texture2D(uNoise, vec2(vQ.x * .11, -vQ.y * .035 + uT * .22)).a, b = texture2D(uNoise, vec2(vQ.x * .19 + .4, -vQ.y * .05 + uT * .31)).a, k = a * .6 + b * .4;
        vec3 c = mix(${col('#3F87B4')}, ${col('#D3F4FF')}, smoothstep(.35, .72, k) + .5 * (1. - smoothstep(0., .12, vQ.z))); c = mix(c, air(vV) * 1.3, .22 + .5 * vQ.z);
        gl_FragColor = vec4(c, (1. - smoothstep(.55, 1., vQ.z)) * (1. - smoothstep(.82, 1., abs(vQ.w))) * .95);
        #include <colorspace_fragment>
      }`,
  }), 1);

  // ───────────── lightning that the tower catches: one soft bolt, on the tower's side only
  const L = 12, bolt = new BufferGeometry(), bp = new Float32Array((L + 1) * 2 * 3), bi: number[] = [];
  for (let i = 0; i <= L; i++) for (const s of [0, 1]) { const o = (i * 2 + s) * 3; bp[o] = i / L; bp[o + 1] = s * 2 - 1; if (i < L && !s) bi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
  bolt.setAttribute('position', new BufferAttribute(bp, 3)); bolt.setIndex(bi);
  const boltU = { uTo: { value: new Vector3() }, uSeed: { value: 0 } }, bolts = put(bolt, new ShaderMaterial({
    uniforms: { ...own('uBolt'), ...boltU }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: `uniform vec3 uTo; uniform float uSeed; varying float vX, vK; float h1(float n) { return fract(sin(n * 12.9898 + uSeed) * 43758.5453) - .5; }
      void main() { ${RIGHT} float k = position.x, i = floor(k * ${L}. + .5), e = sin(k * 3.1416); vX = position.y; vK = k; vec3 a = mix(${v3(TIP)}, uTo, k), d = normalize(uTo - ${v3(TIP)}), n = normalize(cross(d, cross(rt, d)));
        a += (n * h1(i) + vec3(0., h1(i + 40.), 0.)) * 3.4 * e; vec3 sd = normalize(cross(d, normalize(a - cameraPosition))); gl_Position = projectionMatrix * viewMatrix * vec4(a + sd * position.y * mix(.55, .3, k), 1.); }`,
    fragmentShader: `uniform float uBolt; varying float vX, vK; void main() { float x = 1. - abs(vX); gl_FragColor = vec4(mix(vec3(.45, .42, 1.), vec3(1.), pow(x, 5.)), uBolt * (x * x * .5 + pow(x, 8.)));
      #include <colorspace_fragment>
    }`,
  }), 5);
  bolts.visible = false;

  // ───────────── life
  const WIND = [1, 1.5, 2.4], MILL = [0.8, 1.35, 2.7];
  let clock = 40, turn = 0, phase = 0, wind = 1, mill = MILL[0], want = 0, warm = 0, clear = 0, won = false, surge = 0, glow = 0, flash = 0, flashAt = 45, boltK = 0, hitX = 0, hitZ = 1, step = 0, sway = 0;
  const thunder = (strength: number, tower: boolean) => {
    flash = strength; step++;
    const a = tower ? TOWER + 8 : hash(step) * 360, e = (7 + 8 * hash(step + 30)) * RAD, f = u.uFlash.value; f.x = Math.sin(a * RAD) * Math.cos(e); f.z = Math.cos(a * RAD) * Math.cos(e); f.y = Math.sin(e);
    if (!tower) return;
    boltK = 1; boltU.uSeed.value = step * 3.7; boltU.uTo.value.copy(TIP).add(step % 2 ? SPARK_L : SPARK_R);
  };
  const across = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), (TOWER + 180) * RAD), SPARK_L = across.clone().multiplyScalar(-15).setY(9), SPARK_R = across.clone().multiplyScalar(17).setY(7);
  const bang = (x: number, z: number) => {
    const a = Math.atan2(x, z);
    for (const p of pad) { const d = Math.abs(Math.atan2(Math.sin(p.a - a), Math.cos(p.a - a))), k = clamp01(1.25 - d / (28 * RAD)); if (k > 0) { p.up = 0.3 * k + 0.9; p.light = Math.max(p.light, k); p.y.kick(3.2 * k); padsMove = true; } }
  };

  return {
    root, haze: new Color(HAZE), fog: { near: 24, far: 130 },
    shine(i, x, y, z, k, c) { u.uShine.value[i].set(x, y, z, k); if (c) u.uShineC.value[i].copy(c); }, shade(x, z) { u.uBody.value.set(x, z); }, stand(x, y, z) { u.uFeet.value.set(x, y, z); },
    heat(k) { want = clamp01(k); },
    react(e) {
      switch (e.type) {
        case 'phase': phase = e.index; if (e.index) thunder(0.8, true); break;
        case 'strike': if (e.attack === 'charge') { hitX = e.x; hitZ = e.z; } else if (e.attack === 'wave' || e.attack === 'stab') { u.uPulse.value = Math.hypot(e.x, e.z) / 15; glow = Math.max(glow, 0.25); } break;
        case 'stun': if (e.why === 'wall') { bang(hitX, hitZ); surge = Math.max(surge, 0.6); } break;
        case 'break': surge = 1.6; glow = 1; u.uPulse.value = 0; thunder(1, true); break;
        case 'epic': glow = 1.4; u.uPulse.value = 0; break;
        case 'reflect': glow = Math.max(glow, 0.6); break;
        case 'won': won = true; surge = 1; glow = 1; u.uPulse.value = 0; break;
        case 'retry': won = false; surge = 0.5; break;
      }
    },
    update(_t, dt) {
      clock += dt; u.uT.value = clock;
      warm = damp(warm, won ? 0 : want, 2, dt); clear = damp(clear, won ? 1 : 0, won ? 0.9 : 3, dt); surge = damp(surge, 0, 1.6, dt); glow = damp(glow, 0, 2.2, dt); u.uPulse.value += dt;
      const calm = 1 - clear;
      wind = damp(wind, (WIND[phase] * calm + 0.7 * clear), 0.8, dt); mill = damp(mill, MILL[phase] * calm + 0.7 * clear, 0.7, dt);
      u.uWind.value += dt * 3.2 * wind; u.uClear.value = clear < 0.002 ? 0 : clear; u.uHeat.value = warm; u.uGlow.value = glow;
      // lamps: soft while it is calm, breathing orange when hot, a surge when a battery bursts
      const lamp = 0.72 + 0.35 * warm + warm * 0.16 * Math.sin(clock * (3 + 3 * warm)) + surge * (0.6 + 0.25 * Math.sin(clock * 9));
      u.uLamp.value = lamp; lampMat.color.lerpColors(lampCool, lampHot, warm).multiplyScalar(0.55 + 0.45 * lamp);
      // rare soft light in the clouds: every 7-11 s, twice as often in the last phase; the tower catches every third one
      if (clock > flashAt && calm > 0.6) { thunder(0.45 + 0.3 * hash(step + 5), step % 3 === 2); flashAt = clock + (7 + 4 * hash(step + 70)) * (phase === 2 ? 0.55 : 1); }
      flash = damp(flash, 0, 3.2, dt); boltK = damp(boltK, 0, 4.5, dt); u.uFlash.value.w = flash * calm; u.uBolt.value = boltK; bolts.visible = boltK > 0.03;
      rain.visible = drops.visible = clear < 0.97;

      turn += dt * mill; sway += dt * (0.8 + 0.35 * wind);
      for (let i = 0; i < ROTORS.length; i++) { const [x, y, z, s] = ROTORS[i]; mat.copy(face).multiply(spin.makeRotationZ(-turn * (1.15 - s * 0.07) - i * 1.3)).multiply(big.makeScale(s, s, s)).setPosition(x, y, z); rotors.setMatrixAt(i, mat); }
      rotors.instanceMatrix.needsUpdate = true;
      jib.rotation.y = 0.05 + 0.2 * Math.sin(clock * 0.13); load.rotation.x = 0.07 * Math.sin(sway) * (0.7 + 0.3 * wind); load.rotation.z = 0.05 * Math.sin(sway * 0.83 + 1);

      if (padsMove) {
        padsMove = false;
        for (const p of pad) {
          p.up = Math.max(0, p.up - dt); const goal = p.up > 0 ? 0.4 : 0;
          p.y.to(goal, Math.max(dt, 1e-4)); p.light = damp(p.light, 0, 1.7, dt); if (p.up > 0 || p.light > 0.004 || Math.abs(p.y.x) > 0.002) padsMove = true;
        }
        setPads();
      }
    },
  };
}

