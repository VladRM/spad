/** The long bridge of the duel: flagstones, parapets with lantern posts, two ropes on tall poles for the garland, the gate of the hill at his end, at the hero's end the edge and, a storey below, a cart full of hay. Everything of stone is one mesh. */
import { AdditiveBlending, Color, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial } from 'three';
import { srgb } from '../../comun/load.ts';
import { dice, LANTERN, lanternU, Mason, PLACE, stone } from './look.ts';

/** Height of the ropes over the bridge. */
export const ROPE = 7.05;
const SLAB = srgb('#8d8198'), WALL = srgb('#9a8a96'), CAP = srgb('#a8969c'), DARK = srgb('#3d3644'), WOOD = srgb('#7a5236'), HAY = srgb('#e2b34a'), IRON = srgb('#463c4c'), GRASS = srgb('#7fae4a');
export interface Bridge { root: Group; /** posts with a lantern: x, z */ posts: [number, number][] }
export function makeBridge(): Bridge {
  const root = new Group(), r = dice(77), M = new Mason(), P = PLACE, tone = (c: Color, k = 0.12) => { const s = 1 + (r() - 0.5) * 2 * k, w = (r() - 0.5) * 0.05; return new Color(c.r * s * (1 + w), c.g * s, c.b * s * (1 - w)); };
  // ── the floor: rows of slabs, never joint over joint
  for (let z = P.near; z > P.far - 12; ) {
    const d = 1.25 + r() * 0.5, y = -0.14; let x = -P.wide - (z < P.far ? 5 : 0); const end = -x;
    while (x < end - 0.05) { let w = 1.5 + r() * 1.5; if (end - x - w < 1.1) w = end - x; M.block(x + w / 2, y + (r() - 0.5) * 0.025, z - d / 2, w - 0.035, 0.3, d - 0.035, 0.045, tone(SLAB, 0.11)); x += w; } z -= d;
  }
  M.block(0, -0.75, (P.near + P.far) / 2 - 4, P.wide * 2 + 1.6, 1, P.near - P.far + 9, 0, DARK);          // what lies under them
  M.block(0, -0.42, P.near + 0.12, P.wide * 2 + 1.7, 0.75, 0.5, 0.08, tone(CAP));
  // ── parapets
  const posts: [number, number][] = [], n = Math.floor((P.near - P.far) / P.step);
  for (const e of [-1, 1]) {
    M.block(e * (P.side - 0.35), 0.06, (P.near + P.far) / 2, 0.34, 0.26, P.near - P.far, 0.06, tone(CAP));
    for (let i = 0; i <= n; i++) {
      const z = (Math.floor(P.near / P.step) - i + 0.5) * P.step; if (z > P.near - 0.3) continue; if (z < P.far + 0.3) break; posts.push([e * P.side, z]);
      M.block(e * P.side, 0.62, z, 0.98, 1.36, 0.98, 0.09, tone(WALL)); M.block(e * P.side, 1.37, z, 1.18, 0.2, 1.18, 0.06, tone(CAP)); M.block(e * P.side, 0.12, z, 1.14, 0.3, 1.14, 0.06, tone(CAP));
      // the lantern: foot, four corner posts, roof, knob. The panes are drawn by themselves.
      const x = e * P.side; M.block(x, 1.54, z, 0.74, 0.14, 0.74, 0.03, IRON); for (const a of [-1, 1]) for (const b of [-1, 1]) M.block(x + a * 0.27, 1.92, z + b * 0.27, 0.075, 0.64, 0.075, 0, IRON); M.block(x, 2.27, z, 0.98, 0.1, 0.98, 0.03, IRON); M.block(x, 2.44, z, 0.94, 0.26, 0.94, 0.02, IRON, 0.36); M.block(x, 2.62, z, 0.26, 0.12, 0.26, 0.02, IRON);
      const z2 = z - P.step; if (z2 < P.far) continue; const l = P.step - 0.98, half = l / 2; for (const k of [0, 1]) { M.block(x, 0.36, z - 0.49 - half * (k + 0.5), 0.56, 0.74, half - 0.03, 0.05, tone(WALL)); M.block(x, 0.82, z - 0.49 - half * (k + 0.5), 0.74, 0.2, half - 0.02, 0.05, tone(CAP)); }
      if (i % 2 === 0) { const o = x + e * 0.62; M.bar(o, 0, z, o, ROPE + 0.45, z, 0.085, IRON, 6, 0.06); M.block(o, 0.3, z, 0.3, 0.8, 0.3, 0.05, IRON); M.bar(o + e * 0.05, ROPE + 0.3, z, x - e * 0.05, ROPE + 0.02, z, 0.045, IRON); M.block(o, ROPE + 0.52, z, 0.2, 0.2, 0.2, 0.05, tone(CAP)); }
    }
    M.bar(e * P.side, ROPE, P.near - 1, e * P.side, ROPE, P.far + 1, 0.028, IRON, 4);                       // the rope along the bridge on which the garland runs
  }
  // ── the gate of the hill
  for (const e of [-1, 1]) { const x = e * 6.1, z = P.far - 1.2; for (let i = 0; i < 6; i++) M.block(x + (r() - 0.5) * 0.04, 0.6 + i * 1.18, z, 1.7 - i * 0.05, 1.14, 1.7, 0.1, tone(WALL)); M.block(x, 7.3, z, 2.1, 0.36, 2.1, 0.08, tone(CAP)); for (let k = 0; k < 7; k++) { const a = 0.12 + k * 0.215, R = 6; M.block(e * R * Math.cos(a), 7.4 + 3.1 * Math.sin(a), z, 1.35, 1.0, 1.3, 0.09, tone(k % 2 ? CAP : WALL)); } }
  M.block(0, 10.65, P.far - 1.2, 1.5, 1.35, 1.6, 0.12, tone(CAP), 1.18);
  // ── a storey below the hero's end: a landing, a cart, and hay
  for (let x = -8; x < 8; x += 2) for (let z = P.near + 0.6; z < P.near + 13; z += 1.7) M.block(x + 1 + (r() - 0.5) * 0.1, P.low - 0.15, z + 0.85, 1.94, 0.3, 1.64, 0.05, tone(SLAB, 0.13)); M.block(0, P.low / 2 - 0.4, P.near + 0.1, P.wide * 2 + 1.7, -P.low - 0.2, 0.4, 0.05, tone(WALL)); for (const e of [-1, 1]) for (let y = 0; y < 3; y++) M.block(e * (P.wide + 0.4), P.low + 0.45 + y * 0.9, P.near + 0.4, 1.2, 0.86, 0.7, 0.08, tone(CAP));
  const cz = P.near + 3.5, cy = P.low + 0.62; M.block(0, cy, cz, 3.1, 0.14, 2.3, 0.03, tone(WOOD)); for (const e of [-1, 1]) { M.block(e * 1.5, cy + 0.36, cz, 0.12, 0.62, 2.3, 0.03, tone(WOOD)); M.block(0, cy + 0.36, cz + e * 1.12, 3.1, 0.56, 0.1, 0.03, tone(WOOD)); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = a + Math.PI / 6; M.bar(e * 1.72, cy - 0.05 + 0.62 * Math.sin(a), cz + 0.62 * Math.cos(a), e * 1.72, cy - 0.05 + 0.62 * Math.sin(b), cz + 0.62 * Math.cos(b), 0.075, WOOD, 5); if (i % 2) M.bar(e * 1.72, cy - 0.05, cz, e * 1.72, cy - 0.05 + 0.6 * Math.sin(a), cz + 0.6 * Math.cos(a), 0.04, WOOD, 4); } M.bar(e * 0.5, cy, cz + 1.1, e * 0.6, cy - 0.45, cz + 2.8, 0.06, WOOD, 5); }
  for (let i = 0; i < 90; i++) { const a = r() * 6.3, q = Math.sqrt(r()), h = 0.55 * (1 - q * q); M.at(Math.cos(a) * q * 1.4, cy + 0.32 + h, cz + Math.sin(a) * q * 1.05, r() * 6).block(0, 0, 0, 0.75, 0.13, 0.2, 0, tone(HAY, 0.3)); } M.at();
  for (let i = 0; i < 26; i++) M.at((r() - 0.5) * 6, P.low + 0.03, cz + (r() - 0.5) * 4, r() * 6).block(0, 0, 0, 0.5, 0.04, 0.05, 0, tone(HAY, 0.3)); M.at();
  // ── grass between the stones, along the walls
  for (let i = 0; i < 150; i++) { const e = r() < 0.5 ? -1 : 1, x = e * (P.wide - 0.12 - r() * r() * 1.1), z = P.near - r() * (P.near - P.far), c = tone(GRASS, 0.25), n = 3 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const a = r() * 6.3, l = 0.12 + 0.18 * r(); M.bar(x + Math.cos(a) * 0.03, 0, z + Math.sin(a) * 0.03, x + Math.cos(a) * l * 0.7, l, z + Math.sin(a) * l * 0.7, 0.026, c, 3, 0.003); } }
  const body = new Mesh(M.build(), stone()); body.castShadow = body.receiveShadow = true; root.add(body);

  // ── what shines: panes, and a halo round every lantern
  const paneG = new Mason(); paneG.block(0, 0, 0, 0.5, 0.6, 0.5, 0, new Color('#fff')); const pane = new InstancedMesh(paneG.build(), new ShaderMaterial({
    uniforms: lanternU, vertexShader: 'varying float vZ, vY; varying vec3 vN; void main() { vec4 w = instanceMatrix * vec4(position, 1.); vZ = w.z; vY = position.y; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * w; }',
    fragmentShader: `varying float vZ, vY; varying vec3 vN; ${LANTERN} void main() { float on = uGlow * (1. - uHush) * (1. + .25 * uPulse); vec3 h = lanternHue(vZ); vec3 c = mix(vec3(.10, .09, .14), mix(h, vec3(1., .95, .82), .45) * (1.15 - .7 * abs(vY)), min(1., on * 1.25)); gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>\n }`.replace(' #include', '\n#include') }), posts.length);
  const halo = new InstancedMesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: lanternU, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying vec2 q; varying float vZ; void main() { q = position.xy * 2.; vec4 w = instanceMatrix * vec4(0., 0., 0., 1.); vZ = w.z; vec4 m = modelViewMatrix * w; m.xy += position.xy * 3.4; m.z += .5; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 q; varying float vZ; ${LANTERN} void main() { float r = length(q); if (r > 1.) discard; float on = uGlow * (1. - uHush) * (1. + .3 * uPulse); gl_FragColor = vec4(lanternHue(vZ) * on * (.55 * exp(-r * 5.) + .1 * (1. - r) * (1. - r)), 1.); }` }), posts.length);
  const o = new Object3D(); posts.forEach(([x, z], i) => { o.position.set(x, 1.92, z); o.updateMatrix(); pane.setMatrixAt(i, o.matrix); halo.setMatrixAt(i, o.matrix); }); pane.frustumCulled = halo.frustumCulled = false; halo.renderOrder = 6; root.add(pane, halo);
  return { root, posts };
}
