/** What the way to the gate is made of: stone in the light of golden lanterns, wet paving that mirrors them, and the bridge that carries the look of the fight (src/carabus) over into this world. */
import { MeshBasicMaterial, MeshStandardMaterial, type Group, type Material, type Mesh, type Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { stone } from '../../dans/art/look.ts';
import { SLAB } from '../tuning.ts';

/** Half of the road between the walls; middle of the walls; a lantern on every second slab. */
export const HALF = 3.7, WALL = 4.05, POST = SLAB * 2, FIRST = SLAB * 1.5;
export const MAUVE = ['#9789a2', '#8a7c98', '#a093a8', '#7f728f'].map(srgb), DARK = srgb('#6a5d7e'), GOLD = srgb('#d9a23a'), BRONZE = srgb('#a87b4f'), WOOD = srgb('#8a5a3c');
export const light = { glow: { value: 0.9 }, /** 0 the bridge .. 1 the gate: the paving grows darker and wetter */ late: { value: 0 }, /** clock of the picture, for what sways */ time: { value: 0 } };

/** Where wheat grows on the hill (0..1), for the ground and for what stands on it: long plots beside the road, left and right in turn. */
export const wheatAt = (x: number, z: number) => { const a = Math.abs(x), k = z / 24 + (x > 0 ? 0.5 : 0), f = k - Math.floor(k); return a > 7.2 && a < 17 && f > 0.06 && f < 0.56; };

/** Stone of the bridge to the gate (src/dans), all its lanterns golden; the pools of light lie where the lanterns really stand. */
export function rock(): MeshStandardMaterial {
  const m = stone(), before = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.uMid = { value: 1e6 }; s.uniforms.uGlow = light.glow; s.uniforms.uHush = { value: 0 }; s.uniforms.uPulse = { value: 0 }; s.vertexShader = s.vertexShader.replace('vAt = (modelMatrix * vec4(position, 1.)).xyz; vUp = normal;', '{ vec4 q_ = vec4(position, 1.);\n#ifdef USE_INSTANCING\nq_ = instanceMatrix * q_;\n#endif\nvAt = (modelMatrix * q_).xyz; } vUp = normal;');
    s.fragmentShader = s.fragmentShader.replace(/\{ float cell = [\s\S]*?\} \}\n/, `{ float on = uGlow, first = floor((vAt.z - ${FIRST.toFixed(2)}) / ${POST.toFixed(2)}); vec3 pool = vec3(0.);
      for (int i = 0; i < 2; i++) for (int e = -1; e < 2; e += 2) { vec3 to = vec3(float(e) * ${WALL.toFixed(2)}, 2.1, ${FIRST.toFixed(2)} + (first + float(i)) * ${POST.toFixed(2)}) - vAt; float d = dot(to, to) + .5, l = max(0., dot(normalize(to), normalize(vUp))); pool += vec3(1., .44, .09) * (.55 + 2.4 * l) / (1. + d * .42 + d * d * .035); }\n`); }; m.customProgramCacheKey = () => 'punte-rock'; return m;
}
/** Big slabs, a little wet: every lantern draws a long golden streak towards the eye. The pattern is that of the plaza before the gate. */
export function paving(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ roughness: 0.5, metalness: 0.03 }); m.name = 'paving'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGlow: light.glow, uLate: light.late }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec4 q_ = vec4(position, 1.);\n#ifdef USE_INSTANCING\nq_ = instanceMatrix * q_;\n#endif\nwp = (modelMatrix * q_).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wp; uniform float uGlow, uLate; float h1(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float vn1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1.)), f.x), f.y); }
      vec4 slab(vec2 p) { float row = floor(p.y / 1.5), y = fract(p.y / 1.5) * 1.5, wide = 2.1 + .6 * h1(vec2(row, 3.)), off = h1(vec2(row, 9.)) * wide, col = floor((p.x + off) / wide), x = fract((p.x + off) / wide) * wide; return vec4(min(min(x, wide - x), min(y, 1.5 - y)), h1(vec2(row, col)), x, y); }`)
      .replace('#include <color_fragment>', `vec4 sl = slab(wp.xz); float far_ = smoothstep(60., 18., length(cameraPosition - wp)), fine = vn1(wp.xz * 9.), rough1 = vn1(wp.xz * 2.1 + sl.y * 40.), gap = mix(.9, smoothstep(.02, .06, sl.x), far_), rim = smoothstep(.15, .05, sl.x) * gap; vec3 slate = mix(vec3(.155, .115, .185), vec3(.255, .195, .285), sl.y) * (.78 + .40 * rough1) * (.9 + .2 * fine); slate *= vec3(.60, .54, .64); slate = mix(slate, slate * vec3(.72, .70, .76), uLate); slate = mix(slate, slate * 1.45 + .012, rim * (.4 + .6 * fine)); diffuseColor.rgb = mix(vec3(.030, .020, .045), slate, gap);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .66 + .22 * rough1, gap);')
      .replace('#include <emissivemap_fragment>', `{ vec2 tilt = vec2(vn1(wp.xz * 5. + 3.) - .5, vn1(wp.xz * 5. + 17.) - .5) * .11 + (vec2(vn1(wp.xz * 21.), vn1(wp.xz * 21. + 9.)) - .5) * .06 + (sl.y - .5) * .03; vec3 V1 = normalize(wp - cameraPosition), R1 = reflect(V1, normalize(vec3(tilt.x, 1., tilt.y))); float fres = .25 + .75 * pow(1. - max(0., -V1.y), 2.), first = floor((wp.z - ${FIRST.toFixed(2)}) / ${POST.toFixed(2)}); vec3 sum = vec3(0.);
        for (int i = 0; i < 4; i++) for (int e = -1; e < 2; e += 2) { vec3 at = vec3(float(e) * ${WALL.toFixed(2)}, 2.15, ${FIRST.toFixed(2)} + (first + float(i)) * ${POST.toFixed(2)}), d = normalize(at - wp); float a = atan(R1.x, R1.z) - atan(d.x, d.z), h = R1.y - d.y; sum += vec3(1., .43, .09) * 1.15 * exp(-a * a * 240.) * exp(-h * h * 5.); vec2 q = wp.xz - at.xz; sum += vec3(.36, .16, .04) * exp(-dot(q, q) * .26); }
        sum += vec3(.34, .13, .15) * .30; totalEmissiveRadiance += sum * fres * gap * (.5 + .75 * rough1) * 1.05 * uGlow; }`);
  }; m.customProgramCacheKey = () => 'punte-paving'; return m;
}

/** Paint for everything else of the way: every face a little uneven, darker towards the ground of its shape, warm on the side of the sun (ahead at the right), a thread of light on its edge. `how`: 'straw' = strokes from top to bottom, 'field' = meadow and wheat, 'plank' = strokes along, 'leaf' = blades that sway, lit through by the low sun. */
export function painted(m: MeshStandardMaterial, how: 'wall' | 'straw' | 'field' | 'plank' | 'leaf' = 'wall') {
  const leaf = how === 'leaf'; m.onBeforeCompile = (s) => {
    if (leaf) { s.uniforms.uSway = light.time; s.vertexShader = 'uniform float uSway;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <project_vertex>', '{ float o = instanceMatrix[3].x * .35 + instanceMatrix[3].z * .22; transformed.x += position.y * position.y * (.10 * sin(uSway * 1.5 + o) + .04 * sin(uSway * 3.7 + o * 2.3)); }\n#include <project_vertex>'); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 pW, pO, pN;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec4 q_ = vec4(position, 1.); vec3 n_ = ${leaf ? 'vec3(0., 1., 0.)' : 'normal'};\n#ifdef USE_INSTANCING\nq_ = instanceMatrix * q_; n_ = mat3(instanceMatrix) * n_;\n#endif\npW = (modelMatrix * q_).xyz; pN = mat3(modelMatrix) * n_; pO = position; }`);
    const stroke = { wall: 'n2(sp * 7.) * .5 + n2(sp * vec2(2.2, 15.)) * .5', straw: 'n2(vec2(atan(pO.x, pO.z) * 13. + pO.y * .8, pO.y * 1.6)) * .6 + n2(vec2(atan(pO.x, pO.z) * 31., pO.y * 3.)) * .4', plank: 'n2(vec2(pO.x + pO.y, pO.x - pO.y + pO.z) * vec2(9., 9.)) * .6 + n2(pO.xy * 23.) * .4', field: 'n2(sp * 1.7) * .6 + n2(sp * vec2(7., 3.)) * .4', leaf: '.5' }[how];
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 pW, pO, pN; float h2(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 91.7); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 an = abs(pN); vec2 sp = an.y > max(an.x, an.z) ? pW.xz : an.x > an.z ? pW.zy : pW.xy; float close = smoothstep(70., 12., length(vViewPosition)), g = mix(.5, ${stroke}, close), big = n2(sp * .55 + 3.); diffuseColor.rgb *= ${how === 'straw' ? '.42 + .95 * g' : '.70 + .36 * g'} + .22 * (big - .5);
        ${how === 'field' ? `float ax = abs(pW.x), fz = fract(pW.z / 24. + (pW.x > 0. ? .5 : 0.)), edge = .9 * (n2(pW.xz * .9) - .5), crop = smoothstep(6.6, 7.6, ax + edge) * smoothstep(17.8, 16.6, ax + edge) * smoothstep(.03, .07, fz + edge * .03) * smoothstep(.60, .56, fz + edge * .03), row = .5 + .5 * cos(ax * 6.98), wide = n2(pW.xz * .11 + 5.);
          vec3 green = mix(vec3(.17, .21, .045), vec3(.42, .33, .065), smoothstep(.25, .75, wide * .7 + big * .3)), corn = mix(vec3(.62, .36, .075), vec3(.36, .19, .05), row * close); diffuseColor.rgb *= mix(green, corn, crop) * mix(.22, 1., smoothstep(4.5, 6.2, ax));` : ''} }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 wn = normalize(pN), eye = normalize(cameraPosition - pW); float e = pow(1. - abs(dot(wn, eye)), 3.), sun = clamp(dot(wn, normalize(vec3(-.62, .42, .66))) * .75 + .25, 0., 1.); totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .52, .26) * ${{ wall: 'sun * .38', plank: 'sun * .38', straw: '(sun * .30 + sun * sun * .55)', field: 'sun * sun * 1.5', leaf: '(.16 + .50 * smoothstep(.1, .9, pO.y))' }[how]} + vec3(1., .46, .20) * e * sun * ${how === 'field' ? '.05' : leaf ? '0.' : '.16'}; }`);
  }; m.customProgramCacheKey = () => `punte-painted-${how}`; return m;
}

/** Glass of a lantern (one geometry, a lantern at either wall): deep amber at the edges, and a flame inside that is seen through every pane from the right side. */
export function flame(): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ fog: false, toneMapped: false }); m.onBeforeCompile = (s) => {
    s.uniforms.uT = light.time; s.vertexShader = 'varying vec3 fW, fC;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; fC = (modelMatrix * instanceMatrix * vec4(sign(position.x) * ${WALL.toFixed(2)}, 1.93, 0., 1.)).xyz;`);
    s.fragmentShader = 'varying vec3 fW, fC; uniform float uT;\n' + s.fragmentShader.replace('#include <color_fragment>', `{ vec3 d = normalize(fW - cameraPosition), q = fC - cameraPosition; q -= d * dot(q, d); float beat = .5 + .3 * sin(uT * 7. + fC.z * 3. + fC.x) + .2 * sin(uT * 13. + fC.z), up = max(0., -q.y); q.y *= q.y < 0. ? .62 : 1.1; float r = length(q) * (1.06 - .12 * beat);
      diffuseColor.rgb = mix(vec3(.95, .25, .025), vec3(1.15, .56, .10), smoothstep(.34, .12, r)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.5, 1.25, .72), smoothstep(.20, .05, r)); }`); }; m.customProgramCacheKey = () => 'punte-flame'; return m;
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
