/** The burnt-out lump: heavy, black, chipped in big planes, taller than the hero. No face, no light, no cracks that ask for a blow. It rolls, and thuds from plane to plane. */
import { BufferAttribute, Color, IcosahedronGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { COAL_R } from '../tuning.ts';
import { random } from '../../comun/util.ts';

/** gone 0..1: a lump that has rolled past dissolves before it covers the hero. */
export function coalMaterial(gone: { value: number }) {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.gone = gone; s.fragmentShader = `uniform float gone;\n${s.fragmentShader}`.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float d = .02 + .98 * fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))); if (gone > d) discard; }
      gl_FragColor.rgb += vec3(.13, .10, .16) * pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.5);`);      // a dull cool edge, so that black stays apart from the dark floor
  };
  return m;
}
export function coalShape(seed: number) {
  const r = random(seed), g = new IcosahedronGeometry(1, 4), pos = g.attributes.position as BufferAttribute, v = new Vector3(), tint = new Float32Array(pos.count * 3), c = new Color(), n = new Vector3();
  const cuts = Array.from({ length: 22 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 22, a = i * 2.39996 + r(), s = Math.sqrt(1 - y * y); return { n: new Vector3(Math.cos(a) * s, y, Math.sin(a) * s), d: 0.83 + r() * 0.13, tone: r() }; });
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize(); let far = 1.04; for (const k of cuts) { const dot = v.dot(k.n); if (dot > 0.05) far = Math.min(far, k.d / dot); } v.multiplyScalar(far * COAL_R); pos.setXYZ(i, v.x, v.y, v.z);
  }
  for (let i = 0; i < pos.count; i += 3) {
    n.set(0, 0, 0); for (let j = 0; j < 3; j++) n.add(v.fromBufferAttribute(pos, i + j)); n.normalize(); let tone = 0, best = -1; for (const k of cuts) { const dot = n.dot(k.n) / k.d; if (dot > best) { best = dot; tone = k.tone; } }
    c.set('#211F29').lerp(new Color('#5A5564'), tone * tone); for (let j = 0; j < 3; j++) c.toArray(tint, (i + j) * 3);
  }
  g.setAttribute('color', new BufferAttribute(tint, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
export function makeCoal(seed: number, m: MeshStandardMaterial) { const o = new Mesh(coalShape(seed), m); o.castShadow = true; o.visible = false; return o; }
