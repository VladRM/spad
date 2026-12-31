/** Level 1: the round workshop at golden hour. Room and props from blender/arena_workshop.py, the sky picture behind the big window. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';
import { loadModel, material, srgb } from '../../comun/load.ts';
import type { MakeArena } from '../types.ts';

const HAZE = '#D6938A';
/** Lamps under the shelves, on the right side; the shader mirrors them to the left. The last one is the lantern. xyz, reach. */
const lamps = ((): [number, number, number, number][] => {
  const a = Math.atan2(6.2, 7.8), c = Math.sin(a), s = Math.cos(a), out: [number, number, number, number][] = [];   // same turn as in the Blender script
  for (const y of [4.7, 7.9, 11.3]) for (const x of [-3.32, -0.17]) out.push([11.35 + c * x - s * 0.9, y, -13.1 + s * x + c * 0.9, 1]);
  return [...out, [7.0, 7.6, -12.4, 1.8]];
})();
const f = (x: number) => x.toFixed(3);

/** The shared material of the game plus painted light: lamps, sunset from the window on the floor. No real lights, so nothing changes on the fighters. */
function lit(name: 'paint' | 'joint' | 'metal', o: { rough?: number; dim?: number; floor?: boolean } = {}): Material {
  const base = material(name), m = base.clone() as MeshStandardMaterial;
  if (o.rough) m.roughness = o.rough;
  m.color.set('#FFE6D2').multiplyScalar(o.dim ?? 1);
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, r) => {
    base.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('+ .06, nick *', '+ .06, .2 * nick *');   // hardly any scratches: they read as dust on large walls
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt;
      vec3 lampLight(vec3 p) { p.x = abs(p.x); float k = 0.; vec3 d;
        ${lamps.map(([x, y, z, r]) => `d = p - vec3(${f(x)}, ${f(y)}, ${f(z)}); k += ${f(r)} / (1. + dot(d, d) * ${f(1.1 / r)});`).join('\n        ')}
        return vec3(1., .62, .34) * k; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * lampLight(vAt) * ${o.floor ? '.5' : '1.5'};
      ${o.floor ? `float pool = exp(-dot(vec2(vAt.x * .13, (vAt.z + 13.) * .13), vec2(vAt.x * .13, (vAt.z + 13.) * .13)));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .55, .42) * pool * .7;
      diffuseColor.rgb *= 1. - .3 * smoothstep(5.5, 11.5, length(vAt.xz - vec2(0., -4.)));` : ''}`);
  };
  m.customProgramCacheKey = () => `workshop-${name}-${o.floor ? 1 : 0}`;
  return m;
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!);
  const t = new CanvasTexture(e); t.colorSpace = SRGBColorSpace; return t;
}
/** Repeatable random numbers: the same room every time. */
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.4, `rgba(255,255,255,${a * 0.42})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
};

const make: MakeArena = async () => {
  const root = new Group(), rnd = dice(41);
  const [model, sky] = await Promise.all([loadModel('arena_workshop'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/sky_workshop.webp`).catch(() => null)]);
  root.add(model.root);

  // ── materials: calm room, matte floor, far things without tone mapping so that the haze meets the sky exactly
  const room: Record<string, Material> = { paint: lit('paint', { rough: 0.8, dim: 0.66 }), joint: lit('joint'), metal: lit('metal', { rough: 0.55, dim: 0.75 }) };
  const floor: Record<string, Material> = { paint: lit('paint', { rough: 0.92, dim: 0.66, floor: true }), metal: lit('metal', { rough: 0.65, dim: 0.7, floor: true }) };
  const far = new MeshLambertMaterial({ vertexColors: true, toneMapped: false, emissive: '#5A3A44' });
  const dress = (name: string, set: Record<string, Material>, cast: boolean) => model.part(name).traverse((o: Object3D) => {
    const m = o as Mesh; if (!m.isMesh) return;
    const old = m.material as Material; m.material = set[old.name] ?? old; m.castShadow = cast && old.name !== 'glow'; m.receiveShadow = set !== farSet;
  });
  const farSet: Record<string, Material> = { paint: far, metal: far, joint: far };
  for (const n of ['room', 'gear_a', 'gear_b', 'lantern_L', 'lantern_R']) dress(n, room, false);
  const props = { ...room, paint: lit('paint', { rough: 0.8, dim: 0.58 }) };
  dress('props', props, true); dress('floor', floor, false); dress('isles', farSet, false); dress('ship', farSet, false);

  // ── light segments of the turntable: a slow wave runs around
  const time = { value: 0 }, seg = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  seg.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz - vec2(0., -4.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec2 vP;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .34 + .3 * pow(.5 + .5 * sin(atan(vP.y, vP.x) * 2. + uT * .7 * sign(length(vP) - 6.)), 3.);');
  };
  model.part('segments').traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).material = seg; });

  // ── sky picture on a gently curved screen; clouds breathe, the middle (behind the enemy) is a little darker
  const W = 58, H = W * 2 / 3, skyGeo = new PlaneGeometry(W * 1.5, H * 1.3, 24, 1), p = skyGeo.attributes.position, uv = skyGeo.attributes.uv;
  for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5); p.setZ(i, p.getX(i) ** 2 * 0.006); }
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = sky.wrapT = ClampToEdgeWrapping; sky.anisotropy = 4; }
  const skyMat = new MeshBasicMaterial({ map: sky, color: sky ? '#fff' : HAZE, fog: false, toneMapped: false });
  skyMat.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec2 w = vMapUv, q = w; float up = smoothstep(.52, .7, w.y), low = smoothstep(.42, .1, w.y);
        w.x += (up * .012 + low * .016) * sin(uT * .05 + w.y * 7.) ; w.y += (up * .003 + low * .006) * sin(uT * .22 + w.x * 11.);
        diffuseColor *= texture2D(map, w);
        vec2 e = (q - vec2(.5, .36)) / vec2(.2, .3); diffuseColor.rgb *= .9 - .2 * exp(-dot(e, e));
      #endif`);
  };
  const back = new Mesh(skyGeo, skyMat); back.position.set(0, -7.5 + H / 2, -72); back.renderOrder = -1; root.add(back);

  // ── waterfalls from the islands: one mesh, a running texture
  const fallTex = canvas(64, 128, (c) => { for (let i = 0; i < 90; i++) { const x = rnd() * 64, h = 20 + rnd() * 60, y = rnd() * 128; c.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.25})`; for (const d of [0, -128]) c.fillRect(x, y + d, 1 + rnd() * 3, h); } });
  fallTex.wrapS = fallTex.wrapT = RepeatWrapping;
  const falls: [number, number, number, number, number][] = [[-12.2, 7.7, -43.2, 0.9, 4.2], [-8.6, 7.7, -43.2, 0.6, 3.4], [10.6, 9.4, -51.8, 0.8, 3.8]];   // x, top, z, width, height
  const fp: number[] = [], fu: number[] = [], fc: number[] = [], fi: number[] = [];
  falls.forEach(([x, y, z, w, h], i) => {
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [-0.62, 1], [0.62, 1]]) { fp.push(x + a * w, y - b * h, z); fu.push(a * w * 0.8, -b * h * 0.3); fc.push(0.96, 0.86, 0.9, b ? 0 : 0.85); }
    fi.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  });
  const fallGeo = new BufferGeometry(); fallGeo.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); fallGeo.setAttribute('uv', new BufferAttribute(new Float32Array(fu), 2)); fallGeo.setAttribute('color', new BufferAttribute(new Float32Array(fc), 4)); fallGeo.setIndex(fi);
  root.add(new Mesh(fallGeo, new MeshBasicMaterial({ map: fallTex, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })));

  // ── drifting clouds between the islands
  const puff = canvas(256, 128, (c) => { for (let i = 0; i < 26; i++) { const x = 45 + rnd() * 166, r = 18 + rnd() * 26; dot(c, x, 78 - rnd() * 30 * (1 - Math.abs(x - 128) / 110), r, 0.4); } });
  const cloudAt: [number, number, number, number, number][] = [[-13, 3.6, -41, 13, 0.16], [2, 1.6, -48, 17, 0.1], [13, 5.2, -49, 13, 0.13]];   // x, y, z, width, speed
  const clouds = new InstancedMesh(new PlaneGeometry(1, 0.5), new MeshBasicMaterial({ map: puff, color: srgb('#F0B2A8'), transparent: true, opacity: 0.5, depthWrite: false, fog: false, toneMapped: false }), cloudAt.length);
  clouds.frustumCulled = false; root.add(clouds);
  const mat = new Matrix4();

  // ── lamp halos and dust
  const spot = canvas(64, 64, (c) => dot(c, 32, 32, 32, 1));
  const points = (at: number[], m: PointsMaterial) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); const o = new Points(g, m); o.frustumCulled = false; root.add(o); return o; };
  const haloMat = new PointsMaterial({ map: spot, color: srgb('#FF9A50'), size: 2.6, transparent: true, opacity: 0.42, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  points(lamps.flatMap(([x, y, z]) => [x, y - 0.1, z + 0.15, -x, y - 0.1, z + 0.15]), haloMat);
  // golden air around the window, none in the middle
  const air = canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.32, 'rgba(255,255,255,.12)'); g.addColorStop(0.55, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const glow = new Mesh(new PlaneGeometry(27, 23), new MeshBasicMaterial({ map: air, color: srgb('#FF9C5C'), transparent: true, opacity: 0.11, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  glow.position.set(0, 6, -14.6); root.add(glow);
  const N = 70, seed = Array.from({ length: N }, () => [rnd() * 22 - 11, rnd() * 9, -5.5 - rnd() * 10, rnd() * 6.3, 0.12 + rnd() * 0.2]);
  const dust = points(new Array(N * 3).fill(0), new PointsMaterial({ map: spot, color: srgb('#FFD9A8'), size: 0.13, transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  const dp = dust.geometry.attributes.position as BufferAttribute;

  const [ga, gb, arm, fore, lr, ll, ship] = ['gear_a', 'gear_b', 'arm', 'fore', 'lantern_R', 'lantern_L', 'ship'].map((n) => model.part(n));
  const face = new Vector3(0.78, 0, 0.62).normalize();
  return {
    root, haze: new Color(HAZE), fog: { near: 17, far: 82 },
    update(t) {
      time.value = t;
      ga.quaternion.setFromAxisAngle(face, t * 0.25); gb.quaternion.setFromAxisAngle(face, 0.17 - t * 0.25 * 12 / 9);
      arm.rotation.z = 0.07 * Math.sin(t * 0.45); arm.rotation.y = 0.16 * Math.sin(t * 0.31); fore.rotation.z = 0.14 * Math.sin(t * 0.6 + 1);
      lr.rotation.z = 0.035 * Math.sin(t * 0.9); ll.rotation.z = 0.035 * Math.sin(t * 0.83 + 2); lr.rotation.x = ll.rotation.x = 0.02 * Math.sin(t * 0.7);
      const s = ((t * 0.45 + 9) % 44) - 22; ship.position.set(s, 15.5 + 0.35 * Math.sin(t * 0.5), -50);
      fallTex.offset.y = (t * 0.22) % 1;
      haloMat.opacity = 0.42 + 0.02 * Math.sin(t * 2.1) + 0.015 * Math.sin(t * 5.3);
      cloudAt.forEach(([x, y, z, w, v], i) => { const L = 46; mat.makeScale(w, w, 1).setPosition(((x + v * t + L / 2) % L + L) % L - L / 2, y + 0.15 * Math.sin(t * 0.3 + i), z); clouds.setMatrixAt(i, mat); });
      clouds.instanceMatrix.needsUpdate = true;
      seed.forEach(([x, y, z, a, v], i) => dp.setXYZ(i, x + 0.5 * Math.sin(t * v + a), ((y + t * v * 0.35) % 9), z + 0.4 * Math.cos(t * v * 0.8 + a)));
      dp.needsUpdate = true;
    },
  };
};
export default make;
