/** What the way to the gate is made of: stone in the light of golden lanterns, wet paving that mirrors them, and the bridge that carries the look of the fight (src/carabus) over into this world. */
import { MeshStandardMaterial, type Group, type Material, type Mesh, type Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { stone } from '../../dans/art/look.ts';
import { SLAB } from '../tuning.ts';

/** Half of the road between the walls; middle of the walls; a lantern on every second slab. */
export const HALF = 3.7, WALL = 4.05, POST = SLAB * 2, FIRST = SLAB * 1.5;
export const MAUVE = ['#9789a2', '#8a7c98', '#a093a8', '#7f728f'].map(srgb), DARK = srgb('#6a5d7e'), GOLD = srgb('#d9a23a'), BRONZE = srgb('#a87b4f'), WOOD = srgb('#8a5a3c');
export const light = { glow: { value: 0.9 }, /** 0 the bridge .. 1 the gate: the paving grows darker and wetter */ late: { value: 0 } };

/** Stone of the bridge to the gate (src/dans), all its lanterns golden. */
export function rock(): MeshStandardMaterial {
  const m = stone(), before = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uMid = { value: 1e6 }; s.uniforms.uGlow = light.glow; s.uniforms.uHush = { value: 0 }; s.uniforms.uPulse = { value: 0 }; s.vertexShader = s.vertexShader.replace('vAt = (modelMatrix * vec4(position, 1.)).xyz; vUp = normal;', '{ vec4 q_ = vec4(position, 1.);\n#ifdef USE_INSTANCING\nq_ = instanceMatrix * q_;\n#endif\nvAt = (modelMatrix * q_).xyz; } vUp = normal;'); }; m.customProgramCacheKey = () => 'punte-rock'; return m;
}
/** Big slabs, a little wet: every lantern draws a long golden streak towards the eye. The pattern is that of the plaza before the gate. */
export function paving(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.5, metalness: 0.03 }); m.name = 'paving'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGlow: light.glow, uLate: light.late }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 q_ = vec4(position, 1.);\n#ifdef USE_INSTANCING\nq_ = instanceMatrix * q_;\n#endif\nwp = (modelMatrix * q_).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wp; uniform float uGlow, uLate; float h1(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float vn1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1.)), f.x), f.y); }
      vec4 slab(vec2 p) { float row = floor(p.y / 1.5), y = fract(p.y / 1.5) * 1.5, wide = 2.1 + .6 * h1(vec2(row, 3.)), off = h1(vec2(row, 9.)) * wide, col = floor((p.x + off) / wide), x = fract((p.x + off) / wide) * wide; return vec4(min(min(x, wide - x), min(y, 1.5 - y)), h1(vec2(row, col)), x, y); }`)
      .replace('#include <color_fragment>', `vec4 sl = slab(wp.xz); float far_ = smoothstep(60., 18., length(cameraPosition - wp)), fine = vn1(wp.xz * 9.), rough1 = vn1(wp.xz * 2.1 + sl.y * 40.), gap = mix(.9, smoothstep(.02, .06, sl.x), far_), rim = smoothstep(.15, .05, sl.x) * gap; vec3 slate = mix(vec3(.155, .115, .185), vec3(.255, .195, .285), sl.y) * (.78 + .40 * rough1) * (.9 + .2 * fine); slate = mix(slate, slate * vec3(.46, .42, .52), uLate); slate = mix(slate, slate * 1.45 + .012, rim * (.4 + .6 * fine)); diffuseColor.rgb = mix(vec3(.030, .020, .045), slate, gap);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .46 + .3 * rough1, gap);')
      .replace('#include <emissivemap_fragment>', `{ vec2 tilt = vec2(vn1(wp.xz * 5. + 3.) - .5, vn1(wp.xz * 5. + 17.) - .5) * .11 + (vec2(vn1(wp.xz * 21.), vn1(wp.xz * 21. + 9.)) - .5) * .06 + (sl.y - .5) * .03; vec3 V1 = normalize(wp - cameraPosition), R1 = reflect(V1, normalize(vec3(tilt.x, 1., tilt.y))); float fres = .25 + .75 * pow(1. - max(0., -V1.y), 2.), first = floor((wp.z - ${FIRST.toFixed(2)}) / ${POST.toFixed(2)}); vec3 sum = vec3(0.);
        for (int i = 0; i < 4; i++) for (int e = -1; e < 2; e += 2) { vec3 at = vec3(float(e) * ${WALL.toFixed(2)}, 2.15, ${FIRST.toFixed(2)} + (first + float(i)) * ${POST.toFixed(2)}), d = normalize(at - wp); float a = atan(R1.x, R1.z) - atan(d.x, d.z), h = R1.y - d.y; sum += vec3(1., .50, .13) * exp(-a * a * 150.) * exp(-h * h * 5.); vec2 q = wp.xz - at.xz; sum += vec3(.36, .16, .04) * exp(-dot(q, q) * .20); }
        sum += vec3(.34, .13, .15) * .30; totalEmissiveRadiance += sum * fres * gap * (.5 + .75 * rough1) * 1.05 * uGlow; }`);
  }; m.customProgramCacheKey = () => 'punte-paving'; return m;
}

/** The fight looks along -z from its own zero. Its gate stands here turned round, so what its shaders read from the world is turned back: same stones, same lights, same mirror images. */
export function turnBack(root: Group, land: { value: number }) {
  const done = new Set<Material>(); root.traverse((o) => {
    for (const m of [(o as Mesh).material ?? []].flat() as Material[]) {
      if (done.has(m)) continue; done.add(m); const x = m as unknown as { isShaderMaterial?: boolean; vertexShader: string };
      if (x.isShaderMaterial) { if (x.vertexShader.includes('mat3(modelMatrix) * normal')) { x.vertexShader = x.vertexShader.replace('mat3(modelMatrix) * normal', 'normal'); m.needsUpdate = true; } continue; }
      if (m.onBeforeCompile.length < 1) continue; const before = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uLand = land; const back = (v: string) => ` ${v} = vec3(-${v}.x, ${v}.y, uLand - ${v}.z);`;
        s.vertexShader = 'uniform float uLand;\n' + s.vertexShader.replace('wp = (modelMatrix * vec4(position, 1.)).xyz;', (q) => q + back('wp')).replace('vAt = (modelMatrix * vec4(position, 1.)).xyz;', (q) => q + back('vAt')); s.fragmentShader = 'uniform float uLand;\n' + s.fragmentShader.replaceAll('cameraPosition', 'vec3(-cameraPosition.x, cameraPosition.y, uLand - cameraPosition.z)'); };
      m.customProgramCacheKey = () => `${key}|punte`;
    }
  });
}
export const toGate = (p: Vector3, land: number) => p.set(-p.x, p.y, land - p.z);
