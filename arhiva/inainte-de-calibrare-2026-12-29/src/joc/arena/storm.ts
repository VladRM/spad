/** Level 4: a round platform above the storm clouds. Floor, railing, tower and crane from blender/arena_storm.py, a sky picture behind. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, MirroredRepeatWrapping, Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';
import { bump, loadModel, material, srgb } from '../../comun/load.ts';
import type { MakeArena } from '../types.ts';

const HAZE = '#5D6A90';
/** Yellow lamps on the edge of the floor, same places as in the Blender script. */
const lamps = [-56, -35, -15, 15, 35, 56].map((d) => { const a = d * Math.PI / 180; return [Math.sin(a) * 10.45, 0.28, -4 - Math.cos(a) * 10.45]; });
/** What the wet floor mirrors: lamps, the lights of the tower and of the crane. xyz, width of the streak, strength; warm or cold. */
const mirrored: [number, number, number, number, number, boolean][] = [
  ...lamps.map(([x, y, z]): [number, number, number, number, number, boolean] => [x, y, z, 0.42, Math.abs(x) < 4 ? 0.55 : 1, true]),
  [-13.6, 6.1, -14.4, 0.5, 0.7, true], [-13.8, 3.3, -14.8, 0.4, 0.8, false], [12.9, 0.3, -13.6, 0.4, 0.8, true],
];
const f = (x: number) => x.toFixed(3);

/** The shared material of the game plus painted light from the lamps. No real lights, so nothing changes on the fighters. */
function lit(name: 'paint' | 'joint' | 'metal', o: { rough?: number; dim?: number; floor?: boolean } = {}): Material {
  const base = material(name), m = base.clone() as MeshStandardMaterial;
  if (o.rough) m.roughness = o.rough;
  m.color.set('#D3DCFF').multiplyScalar(o.dim ?? 1);
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, r) => {
    base.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('+ .06, nick *', '+ .06, .25 * nick *');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt;
      float lampLight(vec3 p) { float k = 0.; vec3 d;
        ${lamps.map(([x, y, z]) => `d = p - vec3(${f(x)}, ${f(y + 0.15)}, ${f(z + 0.25)}); k += 1. / (1. + dot(d, d) * 1.6);`).join('\n        ')}
        return k; }
      // a blurred mirror image: a long streak that runs from the light towards the eye
      float streak(vec3 p, vec3 v, vec3 l, float w) {
        vec2 d = l.xz - p.xz, h = normalize(v.xz); float along = dot(d, h), off = d.x * h.y - d.y * h.x;
        if (along < 0.) return 0.;
        float up = along * -v.y / length(v.xz) - l.y; w *= 1. + along * .05;
        return exp(-off * off / (w * w)) * exp(-up * up * .3) * smoothstep(0., .8, along); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .56, .24) * lampLight(vAt) * ${o.floor ? '1.' : '1.6'};
      ${o.floor && name === 'paint' ? `{
        vec3 v = normalize(vAt - cameraPosition), q = vAt; float rip = noise3(vec3(vAt.x * 1.3, 2., vAt.z * 3.2)), wet = smoothstep(.3, .72, noise3(vec3(vAt.x * .5, 7., vAt.z * .8)));
        q.x += (rip - .5) * .5; vec3 warm = vec3(1.25, .5, .1), cold = vec3(.25, .75, 1.), sum = vec3(0.);
        ${mirrored.map(([x, y, z, w, k, hot]) => `sum += ${hot ? 'warm' : 'cold'} * ${f(k)} * streak(q, v, vec3(${f(x)}, ${f(y)}, ${f(z)}), ${f(w)});`).join('\n        ')}
        totalEmissiveRadiance += sum * (.12 + .4 * wet) * (.35 + 1.3 * rip);
        // the sky in the puddles: cool, only at flat angles; a warm touch on the left, under the break in the clouds
        float flatk = pow(1. + v.y, 5.);
        totalEmissiveRadiance += (vec3(.10, .14, .27) + vec3(.16, .09, .03) * smoothstep(1., -9., vAt.x)) * flatk * (.3 + .8 * wet) * .6;
      }
      diffuseColor.rgb *= (1. - .3 * smoothstep(6., 11.5, length(vAt.xz - vec2(0., -4.))));` : ''}`);
  };
  m.customProgramCacheKey = () => `storm-${name}-${o.floor ? 1 : 0}`;
  return m;
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!);
  const t = new CanvasTexture(e); t.colorSpace = SRGBColorSpace; return t;
}
/** Repeatable random numbers: the same storm every time. */
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.4, `rgba(255,255,255,${a * 0.42})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
};

const make: MakeArena = async () => {
  const root = new Group(), rnd = dice(97);
  const [model, sky] = await Promise.all([loadModel('arena_storm'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/sky_storm.webp`).catch(() => null)]);
  root.add(model.root);

  // ── materials: dark matte props, a floor that only looks wet, far things without tone mapping so that the haze meets the sky exactly
  const props: Record<string, Material> = { paint: lit('paint', { rough: 0.85, dim: 0.5 }), joint: lit('joint', { dim: 0.7 }), metal: lit('metal', { rough: 0.6, dim: 0.6 }) };
  const floor: Record<string, Material> = { paint: lit('paint', { rough: 0.95, dim: 0.29, floor: true }), metal: lit('metal', { rough: 0.7, dim: 0.5, floor: true }) };
  const far = new MeshLambertMaterial({ vertexColors: true, toneMapped: false, color: '#8C96B8', emissive: '#1C2338' });
  const farSet: Record<string, Material> = { paint: far, metal: far, joint: far };
  const dress = (name: string, set: Record<string, Material>, cast: boolean) => model.part(name).traverse((o: Object3D) => {
    const m = o as Mesh; if (!m.isMesh) return;
    const old = m.material as Material; m.material = set[old.name] ?? old; m.castShadow = cast && old.name !== 'glow'; m.receiveShadow = set !== farSet;
  });
  dress('floor', floor, false); dress('props', props, false); dress('jib', props, false);
  const rotors = [0, 1, 2, 3].map((i) => model.part(`rotor_${i}`));
  for (const n of ['isles', 'rotor_0', 'rotor_1', 'rotor_2', 'rotor_3']) dress(n, farSet, false);

  // ── light inlays: a slow wave runs around
  const time = { value: 0 }, seg = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  seg.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz - vec2(0., -4.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec2 vP;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .42 + .32 * pow(.5 + .5 * sin(atan(vP.y, vP.x) * 2. + uT * .6), 3.);');
  };
  model.part('inlay').traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).material = seg; });

  // ── sky picture on a gently curved screen: clouds breathe, the middle is darker, far away a cloud lights up now and then
  const W = 118, H = 66, skyGeo = new PlaneGeometry(W * 1.8, H * 1.3, 32, 1), p = skyGeo.attributes.position, uv = skyGeo.attributes.uv;
  for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5); p.setZ(i, p.getX(i) ** 2 * 0.003); }
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = sky.wrapT = MirroredRepeatWrapping; sky.anisotropy = 4; }
  const skyMat = new MeshBasicMaterial({ map: sky, color: sky ? '#fff' : HAZE, fog: false, toneMapped: false }), flash = { value: new Vector3() };
  skyMat.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uFlash = flash;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec3 uFlash;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec2 w = vMapUv, q = w; float up = smoothstep(.52, .7, w.y), low = smoothstep(.48, .2, w.y);
        w.x += (up * .012 + low * .012) * sin(uT * .06 + w.y * 7.); w.y += (up * .004 + low * .005) * sin(uT * .2 + w.x * 11.);
        vec3 c = texture2D(map, w).rgb;
        float band = exp(-pow((q.y - .5) / .075, 2.)); c *= 1. - .34 * band;                       // calm the bright line of the horizon
        vec2 e = (q - vec2(.5, .56)) / vec2(.17, .24); c *= .96 - .22 * exp(-dot(e, e));
        vec2 g = (q - uFlash.xy) / vec2(.085, .10); c += vec3(.5, .56, 1.) * uFlash.z * exp(-dot(g, g)) * (.12 + 3. * dot(c, vec3(.33)));
        diffuseColor.rgb *= c;
      #endif`);
  };
  const back = new Mesh(skyGeo, skyMat); back.position.set(0, 1.2, -72); back.renderOrder = -1; root.add(back);

  // ── waterfalls of the far city: one mesh, a running texture
  const fallTex = canvas(64, 128, (c) => { for (let i = 0; i < 90; i++) { const x = rnd() * 64, h = 20 + rnd() * 60, y = rnd() * 128; c.fillStyle = `rgba(255,255,255,${0.16 + rnd() * 0.34})`; for (const d of [0, -128]) c.fillRect(x, y + d, 1 + rnd() * 3, h); } });
  fallTex.wrapS = fallTex.wrapT = RepeatWrapping;
  const falls: [number, number, number, number, number][] = [[-31.0, 7.95, -41.5, 3.2, 9], [-25.6, 7.95, -41.5, 1.4, 8], [-20.6, 6.55, -41.5, 1.8, 7]];   // x, top, z, width, height
  const fp: number[] = [], fu: number[] = [], fc: number[] = [], fi: number[] = [];
  falls.forEach(([x, y, z, w, h], i) => {
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.6, 1], [0.6, 1]]) { fp.push(x + a * w, y - b * h, z); fu.push(a * w * 0.5, -b * h * 0.2); fc.push(0.5, 0.8, 1, b ? 0 : 1); }
    fi.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  });
  const fallGeo = new BufferGeometry(); fallGeo.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); fallGeo.setAttribute('uv', new BufferAttribute(new Float32Array(fu), 2)); fallGeo.setAttribute('color', new BufferAttribute(new Float32Array(fc), 4)); fallGeo.setIndex(fi);
  root.add(new Mesh(fallGeo, new MeshBasicMaterial({ map: fallTex, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })));

  // ── drifting clouds: in front of the islands' feet and just behind the railing
  const puff = canvas(256, 128, (c) => { for (let i = 0; i < 26; i++) { const x = 45 + rnd() * 166, r = 18 + rnd() * 26; dot(c, x, 78 - rnd() * 30 * (1 - Math.abs(x - 128) / 110), r, 0.4); } });
  const cloudAt: [number, number, number, number, number][] = [[-34, 0.8, -40, 26, 0.1], [-16, 1.0, -44, 22, 0.14], [27, 1.4, -45, 26, 0.12], [42, 2.0, -48, 24, 0.1], [4, -1.5, -40, 30, 0.13], [-20, -2.6, -24, 17, 0.2], [19, -2.6, -25, 18, 0.17]];   // x, y, z, width, speed
  const clouds = new InstancedMesh(new PlaneGeometry(1, 0.5), new MeshBasicMaterial({ map: puff, color: srgb('#8494BC'), transparent: true, opacity: 0.62, depthWrite: false, fog: false, toneMapped: false }), cloudAt.length);
  clouds.frustumCulled = false; root.add(clouds);
  const mat = new Matrix4();

  // ── lamp halos, the tip of the tower, motes in the wind
  const spot = canvas(64, 64, (c) => dot(c, 32, 32, 32, 1));
  const points = (at: number[], color: string, size: number, opacity: number) => {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    const m = new PointsMaterial({ map: spot, color: srgb(color), size, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), o = new Points(g, m);
    o.frustumCulled = false; root.add(o); return { at: g.attributes.position as BufferAttribute, m };
  };
  const halo = points(lamps.flatMap(([x, y, z]) => [x * 0.98, y + 0.05, z + 0.3]), '#FF9A48', 2.4, 0.34);
  const tip = points([-14.3, 9.55, -16], '#9FD8FF', 2.6, 0.4);
  const N = 60, seed = Array.from({ length: N }, () => [rnd() * 30 - 15, rnd() * 8, -6 - rnd() * 11, rnd() * 6.3, 0.35 + rnd() * 0.5]);
  const motes = points(new Array(N * 3).fill(0), '#B9CCFF', 0.11, 0.42);

  const jib = model.part('jib'), load = model.part('load');
  return {
    root, haze: new Color(HAZE), fog: { near: 18, far: 108 },
    update(t) {
      time.value = t;
      rotors.forEach((r, i) => { r.rotation.z = -t * [0.75, 0.9, 0.6, 0.8][i]; });
      jib.rotation.y = 0.12 + 0.1 * Math.sin(t * 0.16);
      load.rotation.z = 0.045 * Math.sin(t * 0.95); load.rotation.x = 0.03 * Math.sin(t * 0.8 + 1);
      fallTex.offset.y = (t * 0.2) % 1;
      // a cloud far on one side glows softly for half a second, once in 9 s; never the whole picture, never golden
      const n = Math.floor(t / 9), s = (t - n * 9 - 2 - hash(n) * 5), k = 0.45 * bump(s / 0.35) + bump((s - 0.42) / 0.75);
      flash.value.set(hash(n + 50) < 0.35 ? 0.27 + 0.06 * hash(n + 9) : 0.7 + 0.13 * hash(n + 9), 0.62 + 0.16 * hash(n + 31), 0.7 * k);
      tip.m.opacity = 0.34 + 0.05 * Math.sin(t * 1.7) + 0.4 * k;
      halo.m.opacity = 0.34 + 0.015 * Math.sin(t * 2.1);
      cloudAt.forEach(([x, y, z, w, v], i) => { const L = z < -30 ? 110 : 64; mat.makeScale(w, w * 0.8, 1).setPosition(((x + v * t + L / 2) % L + L) % L - L / 2, y + 0.15 * Math.sin(t * 0.3 + i), z); clouds.setMatrixAt(i, mat); });
      clouds.instanceMatrix.needsUpdate = true;
      seed.forEach(([x, y, z, a, v], i) => motes.at.setXYZ(i, (x + 15 + t * v) % 30 - 15, y + 0.4 * Math.sin(t * 0.6 * v + a), z));
      motes.at.needsUpdate = true;
    },
  };
};
export default make;
