/** The workshop hall at dusk (blender/manechin_hall.py): slate floor that shines under the lamps, the warm window in the right corner, swinging lanterns, dust in the light. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, ShaderMaterial, CanvasTexture, Vector4, type Object3D } from 'three';
import { loadModel, srgb } from '../../comun/load.ts';

const LAMPS = [[-4.3, 5.0, -7.4], [4.9, 5.0, -8.2], [-8.6, 4.7, -4.4], [0.4, 5.4, -13]] as const, WINDOW = [9.0, 4.4, -11.7] as const;
export interface Hall { root: Group; haze: Color; /** 0 dark .. 1 usual */ lit: number; /** light of the blade, for the floor */ sword: Vector4; gust: number; update(t: number, dt: number): void }
export async function makeHall(): Promise<Hall> {
  const m = await loadModel('manechin/hall'), root = new Group(); root.add(m.root); m.root.traverse((o) => { o.castShadow = false; });
  // ── the floor
  const time = { value: 0 }, lamps = { value: [...LAMPS, WINDOW].map(([x, y, z], i) => new Vector4(x, y, z, i === 4 ? 1.5 : i > 1 ? 0.45 : 0.8)) }, sword = { value: new Vector4(0, 1, 0, 0) }, glow = { value: 1 };
  const mat = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0.05 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { lamps, blade: sword, glow, time }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wp; uniform vec4 lamps[5], blade; uniform float glow, time;
      float h1(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float vn1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1.)), f.x), f.y); }
      vec4 slab(vec2 p) { float row = floor(p.y / 1.35), y = fract(p.y / 1.35) * 1.35, wide = 2.3 + .5 * h1(vec2(row, 3.)), off = h1(vec2(row, 9.)) * wide, col = floor((p.x + off) / wide), x = fract((p.x + off) / wide) * wide; float d = min(min(x, wide - x), min(y, 1.35 - y)); return vec4(d, h1(vec2(row, col)), x, y); }
      vec3 lampLight(vec3 R, vec3 at, vec3 c, float narrow, float tall) { vec3 d = normalize(at - wp); float a = atan(R.x, -R.z) - atan(d.x, -d.z), e = R.y - d.y; return c * exp(-a * a * narrow) * exp(-e * e * tall); }`)
      .replace('#include <color_fragment>', `vec4 sl = slab(wp.xz); float fine = vn1(wp.xz * 9.), rough1 = vn1(wp.xz * 2.1 + sl.y * 40.), gap = smoothstep(.02, .055, sl.x), rim = smoothstep(.13, .05, sl.x) * gap;
      vec3 slate = mix(vec3(.075, .060, .105), vec3(.125, .098, .150), sl.y) * (.82 + .36 * rough1) * (.93 + .14 * fine); slate = mix(slate, slate * 1.45 + .008, rim * (.4 + .6 * fine)); diffuseColor.rgb = mix(vec3(.022, .017, .034), slate, gap);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .5 + .3 * rough1, gap);')
      .replace('#include <emissivemap_fragment>', `{
        float e = .06; vec2 tilt = vec2(vn1(wp.xz * 5. + 3.) - .5, vn1(wp.xz * 5. + 17.) - .5) * .10 + (vec2(vn1(wp.xz * 21.), vn1(wp.xz * 21. + 9.)) - .5) * .05 + (sl.y - .5) * .03; vec3 V1 = normalize(wp - cameraPosition), N1 = normalize(vec3(tilt.x, 1., tilt.y)), R1 = reflect(V1, N1); float fres = .25 + .75 * pow(1. - max(0., -V1.y), 2.); vec3 sum = vec3(0.);
        for (int i = 0; i < 5; i++) sum += lampLight(R1, lamps[i].xyz, vec3(1., .42, .10) * lamps[i].w, 190., 5.5); sum *= glow;
        sum += lampLight(R1, blade.xyz, vec3(.12, .75, 1.) * blade.w, 60., 9.) / (1. + .25 * dot(blade.xyz - wp, blade.xyz - wp)); float near1 = length(wp.xz - blade.xz); sum += vec3(.03, .28, .42) * blade.w * exp(-near1 * near1 * .7) * .35;
        totalEmissiveRadiance += sum * fres * gap * (.55 + .75 * rough1) * 1.5; }`);
  };
  const floor = new Mesh(new PlaneGeometry(46, 40), mat); floor.rotation.x = -Math.PI / 2; floor.position.z = -4; floor.receiveShadow = true; root.add(floor);
  // ── light in the air: from the window to the floor, round the lamps
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); const dot = new CanvasTexture(cv);
  const points = (at: number[], size: number, color: string, opacity: number) => { const b = new BufferGeometry(); b.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); const p = new Points(b, new PointsMaterial({ map: dot, color: srgb(color), size, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); p.frustumCulled = false; root.add(p); return p; };
  const halo = points(LAMPS.flat() as number[], 3.4, '#FF9A40', 0.4); const big = points([...WINDOW], 11, '#FF8A3A', 0.3);
  const shaft = new Mesh(new PlaneGeometry(1, 1, 1, 1), new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { glow, time }, vertexShader: 'varying vec2 q; void main() { q = uv; vec3 a = mix(vec3(8.4, 2.6, -12.6), vec3(10.2, 6.6, -11.), uv.x), b = mix(vec3(-1.6, 0., -4.4), vec3(4.6, 0., 1.4), uv.x); gl_Position = projectionMatrix * viewMatrix * vec4(mix(a, b, uv.y), 1.); }',
    fragmentShader: 'varying vec2 q; uniform float glow, time; void main() { float e = smoothstep(0., .2, q.x) * smoothstep(1., .8, q.x), bars = .6 + .4 * smoothstep(.1, .2, abs(fract(q.x * 3.) - .5)); gl_FragColor = vec4(vec3(1., .46, .16) * e * bars * pow(1. - q.y, 1.5) * .13 * glow, 1.); }' })); shaft.frustumCulled = false; shaft.renderOrder = 4; root.add(shaft);
  const N = 60, seed = Array.from({ length: N }, () => [Math.random() * 20 - 8, Math.random() * 7, -13 + Math.random() * 13, Math.random() * 6.3, 0.15 + Math.random() * 0.3]), dust = points(new Array(N * 3).fill(0), 0.1, '#FFC98A', 0.5), dp = dust.geometry.attributes.position as BufferAttribute;
  const swing: Object3D[] = LAMPS.map((_, i) => m.part(`lamp_${i}`)); let wind = 0, turn = 0;
  const hall: Hall = {
    root, haze: new Color('#241B3A'), lit: 1, sword: sword.value, gust: 0,
    update(t, dt) {
      time.value = t; glow.value = hall.lit * (0.96 + 0.03 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 7.1)); wind += (hall.gust - wind) * Math.min(1, dt * 1.5); turn += dt * (0.3 + 3.2 * wind);
      swing.forEach((o, i) => { o.rotation.z = (0.03 + 0.22 * wind) * Math.sin(t * (1.1 + 0.13 * i) + i * 2) - 0.12 * wind; o.rotation.x = (0.02 + 0.1 * wind) * Math.sin(t * 0.9 + i); });
      halo.material.opacity = 0.4 * glow.value; big.material.opacity = 0.3 * glow.value;
      seed.forEach(([x, y, z, a, v], i) => { const r = Math.hypot(x!, z! + 5.5), b = Math.atan2(x!, z! + 5.5) - turn * 0.25; dp.setXYZ(i, r * Math.sin(b), (y! + t * v! * 0.5) % 7, -5.5 + r * Math.cos(b) + 0.3 * Math.sin(t * v! + a!)); }); dp.needsUpdate = true;
    },
  };
  return hall;
}
