/** Level 3: a round terrace on a rocky hill above the clouds, at sunset. Stone, rocks and the far city from blender/arena_hill.py, the sky picture on a drum around it. */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedMesh, Material, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, MirroredRepeatWrapping, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { loadModel, material, srgb } from '../../comun/load.ts';
import type { MakeArena } from '../types.ts';

const HAZE = '#C38193';
/** The sky picture: its width in degrees, where its horizon is (share of the height from below), radius of the drum, eye height. */
const SKY = { deg: 100, horizon: 0.536, r: 150, eye: 3 };

/** The shared material of the game, calmer, plus the low sun from the right painted on. No real lights, so nothing changes on the fighters. */
function lit(name: 'paint' | 'metal', o: { rough: number; dim: number; floor?: boolean }): Material {
  const base = material(name), m = base.clone() as MeshStandardMaterial;
  m.roughness = o.rough; m.color.set('#FFE3DC').multiplyScalar(o.dim);
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, r) => {
    base.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('0.06, nick *', '0.06, nick * .2 *').replace('+ .06, nick *', '+ .06, .2 * nick *');   // hardly any scratches on large stone
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz; vFace = mat3(modelMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float sunny = max(0., dot(normalize(vFace), vec3(.80, .24, -.55)));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .5, .32) * sunny * ${o.floor ? '.3' : '.9'};
      ${o.floor ? `vec2 fl = vAt.xz - vec2(0., -4.), sp = (vAt.xz - vec2(8., -11.)) * vec2(.16, .2);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .52, .36) * exp(-dot(sp, sp)) * 2.;
      diffuseColor.rgb *= 1. - .3 * smoothstep(5.5, 11.5, length(fl));` : ''}`);
  };
  m.customProgramCacheKey = () => `hill-${name}-${o.floor ? 1 : 0}`;
  return m;
}

/** Far things have their own painted light (sun from the right, violet shadow), whatever the lamps of the level are. */
function distant(): Material {
  const m = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 fn = normalize(vN);
      diffuseColor.rgb *= vec3(.42, .36, .60) + vec3(.16, .15, .20) * fn.y + vec3(1.15, .68, .42) * smoothstep(.1, .95, dot(fn, vec3(.86, .3, .42)));`);
  };
  return m;
}

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d')!);
  const t = new CanvasTexture(e); t.colorSpace = SRGBColorSpace; return t;
}
/** Repeatable random numbers: the same hill every time. */
const dice = (n: number) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.4, `rgba(255,255,255,${a * 0.42})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
};

const make: MakeArena = async () => {
  const root = new Group(), rnd = dice(23), time = { value: 0 };
  const [model, sky] = await Promise.all([loadModel('arena_hill'), new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/sky_hill.webp`).catch(() => null)]);
  root.add(model.root);

  // ── materials: matte stone; far things without tone mapping, so that they melt into the haze exactly
  type Set = Record<string, Material>;
  const stone: Set = { paint: lit('paint', { rough: 0.9, dim: 0.72 }), metal: lit('metal', { rough: 0.6, dim: 0.75 }) };
  const floor: Set = { paint: lit('paint', { rough: 0.94, dim: 0.66, floor: true }), metal: lit('metal', { rough: 0.7, dim: 0.65, floor: true }) };
  const far: Set = { paint: distant() };
  const dress = (name: string, set: Set, cast: boolean) => model.part(name).traverse((o) => {
    const m = o as Mesh; if (!m.isMesh) return;
    const old = m.material as Material; m.material = set[old.name] ?? old; m.castShadow = cast && old.name !== 'glow'; m.receiveShadow = set !== far;
  });
  dress('floor', floor, false); dress('city', far, false); dress('windows', far, false);
  for (const n of ['rim', 'sides', 'sails', 'lantern_L', 'lantern_R']) dress(n, stone, n !== 'sails');

  // ── light in the grooves: a slow wave runs around
  const seg = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  seg.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz - vec2(0., -4.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec2 vP;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .34 + .3 * pow(.5 + .5 * sin(atan(vP.y, vP.x) * 2. + uT * .6 * sign(length(vP) - 6.)), 3.);');
  };
  model.part('segments').traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).material = seg; });

  // ── sky picture on a drum around the camera; mirrored at its sides, so it has no end; clouds breathe, the middle behind the enemy is calmer
  const H = SKY.r * SKY.deg * Math.PI / 180 * 2 / 3;
  if (sky) { sky.colorSpace = SRGBColorSpace; sky.wrapS = MirroredRepeatWrapping; sky.wrapT = ClampToEdgeWrapping; sky.anisotropy = 4; }
  const skyMat = new MeshBasicMaterial({ map: sky, color: sky ? '#fff' : HAZE, side: BackSide, fog: false, toneMapped: false, depthWrite: false });
  skyMat.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uHaze = { value: new Color(HAZE) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec3 uHaze;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec2 w = vec2((.5 - vMapUv.x) * ${(360 / SKY.deg).toFixed(4)} + .5, vMapUv.y), q = w; float h = ${SKY.horizon};
        float up = smoothstep(h + .04, .85, w.y), low = smoothstep(h - .03, .2, w.y);
        w.x += (up * .014 + low * .016) * sin(uT * .045 + w.y * 6.); w.y += (up * .004 + low * .006) * sin(uT * .2 + w.x * 9.);
        diffuseColor *= texture2D(map, w);
        diffuseColor.rgb = mix(diffuseColor.rgb, uHaze, .75 * exp(-pow((q.y - h + .012) / .022, 2.)) * (1. - .7 * smoothstep(.62, .8, q.x)));   // no hard horizon line
        diffuseColor.rgb = mix(diffuseColor.rgb, uHaze, smoothstep(h - .12, h - .4, q.y));
        vec2 e = (q - vec2(.5, h + .1)) / vec2(.2, .2); float mid = exp(-dot(e, e));
        diffuseColor.rgb = mix(diffuseColor.rgb, uHaze * .8, mid * .45);
      #endif`);
  };
  const drum = new Mesh(new CylinderGeometry(SKY.r, SKY.r, H, 64, 1, true, 0, Math.PI * 2), skyMat);
  drum.position.set(0, SKY.eye + H * (0.5 - SKY.horizon), 6.2); drum.renderOrder = -10; root.add(drum);

  // ── waterfalls of the city: one mesh, a running texture
  const fallTex = canvas(64, 128, (c) => { c.fillStyle = 'rgba(255,255,255,.42)'; c.fillRect(0, 0, 64, 128); for (let i = 0; i < 90; i++) { const x = rnd() * 64, h = 20 + rnd() * 60, y = rnd() * 128; c.fillStyle = `rgba(255,255,255,${0.1 + rnd() * 0.25})`; for (const d of [0, -128]) c.fillRect(x, y + d, 1 + rnd() * 3, h); } });
  fallTex.wrapS = fallTex.wrapT = RepeatWrapping;
  const falls: [number, number, number, number, number][] = [[-27.6, 4.3, -46.0, 2.6, 9], [-33.4, 4.3, -46.2, 1.4, 8], [-19.4, 1.3, -45.2, 1.5, 6], [27.4, 5.3, -56.2, 1.5, 8]];   // x, top, z, width, height
  const fp: number[] = [], fu: number[] = [], fc: number[] = [], fi: number[] = [];
  falls.forEach(([x, y, z, w, h], i) => {
    for (const b of [0, 0.55, 1]) for (const a of [-0.5, -0.36, 0.36, 0.5]) { fp.push(x + a * w * (1 + b * 0.3), y - b * h, z); fu.push(a * w * 0.4, -b * h * 0.14); fc.push(0.78, 0.89, 0.98, b === 1 || a * a > 0.2 ? 0 : 1 - b * 0.35); }
    for (const r of [0, 4]) for (let k = 0; k < 3; k++) { const o = i * 12 + r + k; fi.push(o, o + 4, o + 1, o + 1, o + 4, o + 5); }
  });
  const fallGeo = new BufferGeometry(); fallGeo.setAttribute('position', new BufferAttribute(new Float32Array(fp), 3)); fallGeo.setAttribute('uv', new BufferAttribute(new Float32Array(fu), 2)); fallGeo.setAttribute('color', new BufferAttribute(new Float32Array(fc), 4)); fallGeo.setIndex(fi);
  root.add(new Mesh(fallGeo, new MeshBasicMaterial({ map: fallTex, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false })));

  // ── clouds: they hide the feet of the cliffs and drift slowly past the terrace
  const puff = canvas(256, 128, (c) => { for (let i = 0; i < 30; i++) { const x = 45 + rnd() * 166, r = 18 + rnd() * 26; dot(c, x, 80 - rnd() * 34 * (1 - Math.abs(x - 128) / 110), r, 0.4); } });
  const cloudAt: [number, number, number, number, number, string][] = [   // x, y, z, width, speed, colour; far ones first
    [-34, -1.5, -46.5, 26, 0.16, '#D9A0AC'], [-14, -2.5, -44, 24, 0.2, '#D596A4'], [22, -1.5, -52, 26, 0.18, '#E3A3A0'], [44, -2, -50, 24, 0.16, '#E9AC9E'],
    [-26, -3.6, -30, 20, 0.28, '#C48A9F'], [2, -4.4, -34, 24, 0.24, '#C98C9C'], [27, -3.8, -31, 20, 0.28, '#DB9A9C']];
  const clouds = new InstancedMesh(new PlaneGeometry(1, 0.5), new MeshBasicMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false }), cloudAt.length);
  clouds.instanceColor = new InstancedBufferAttribute(new Float32Array(cloudAt.flatMap((c) => srgb(c[5]).toArray())), 3);
  clouds.frustumCulled = false; clouds.renderOrder = 2; root.add(clouds);
  const mat = new Matrix4();

  // ── lantern halos and floating motes in the low sun
  const spot = canvas(64, 64, (c) => dot(c, 32, 32, 32, 1));
  const points = (at: number[], m: PointsMaterial) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); const o = new Points(g, m); o.frustumCulled = false; o.renderOrder = 3; root.add(o); return o; };
  const lamps = [model.part('lantern_L'), model.part('lantern_R')], lp = lamps.flatMap((l, i) => [l.position.x + (i ? -0.6 : 0.6), l.position.y - 0.62, l.position.z + 0.25]);
  const halo = new PointsMaterial({ map: spot, color: srgb('#FF9C74'), size: 2.4, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  points(lp, halo);
  const N = 60, seed = Array.from({ length: N }, () => [rnd() * 26 - 13, rnd() * 5, -9 - rnd() * 8, rnd() * 6.3, 0.15 + rnd() * 0.25]);
  const dust = points(new Array(N * 3).fill(0), new PointsMaterial({ map: spot, color: srgb('#FFC4A0'), size: 0.2, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  const dp = dust.geometry.attributes.position as BufferAttribute;

  const sails = model.part('sails');
  return {
    root, haze: new Color(HAZE), fog: { near: 16, far: 104 },
    update(t) {
      time.value = t;
      sails.rotation.z = -t * 0.35;
      lamps.forEach((l, i) => { l.rotation.z = 0.04 * Math.sin(t * 0.9 + i * 2); });
      fallTex.offset.y = (t * 0.2) % 1;
      halo.opacity = 0.4 + 0.02 * Math.sin(t * 2.1) + 0.015 * Math.sin(t * 5.3);
      cloudAt.forEach(([x, y, z, w, v], i) => { const L = 120; mat.makeScale(w, w * 0.8, 1).setPosition(((x + v * t + L / 2) % L + L) % L - L / 2, y + 0.2 * Math.sin(t * 0.25 + i), z); clouds.setMatrixAt(i, mat); });
      clouds.instanceMatrix.needsUpdate = true;
      seed.forEach(([x, y, z, a, v], i) => dp.setXYZ(i, (x + 13 + t * v * 0.6) % 26 - 13, y + 0.5 * Math.sin(t * v + a), z + 0.4 * Math.cos(t * v * 0.8 + a)));
      dp.needsUpdate = true;
    },
  };
};
export default make;
