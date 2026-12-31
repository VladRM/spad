/** The ring of light at the edge and the one beyond the gap; seen from afar by its low wall of light. `makeRings` for a road: call update() before every picture. */
import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { clamp01 } from '../../comun/load.ts';
import type { LeapPhase, LeapPlace, LeapShow } from '../leap.ts';

export interface Ring { set(k: number, charge: number, t: number): void; mesh: Group }
export function makeRing(z: number): Ring {
  const u = { k: { value: 0 }, c: { value: 0 }, t: { value: 0 } }, look = { uniforms: u, transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide, blending: AdditiveBlending };
  const flat = new Mesh(new PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new ShaderMaterial({ ...look, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; uniform float k, c, t; float line(float r, float at, float w) { float p = fwidth(r); return smoothstep(w + p, w * .4, abs(r - at)); }
      void main() { float r = length(q), a = atan(q.y, q.x), R = 1.75 - .42 * c, puls = .5 + .5 * sin(t * 4.); float o = line(r, R, .10) + .75 * line(r, R * .56, .045) * step(.35, fract(a * 1.2732 + t * .35)) + .3 * exp(-abs(r - R) * 3.6) + .10 * smoothstep(R, 0., r) * (.6 + .4 * puls); float in_ = c * smoothstep(.1, R, r) * step(r, R) * (.25 + .5 * smoothstep(.5, 1., fract(r * 1.6 + t * 1.6)));
        vec3 col = mix(vec3(.10, .72, 1.), vec3(.75, 1., 1.), clamp(line(r, R, .05) + c * .5, 0., 1.)); gl_FragColor = vec4(col * (o * (.8 + .2 * puls + .5 * c) + in_ * .35) * k * smoothstep(3., 2.2, r), 1.);
        #include <colorspace_fragment>
      }` }));
  // a low wall of light: from far away the flat ring is only a line
  const rim = new Mesh(new CylinderGeometry(1.75, 1.75, 1.5, 48, 1, true).translate(0, 0.75, 0), new ShaderMaterial({ ...look, vertexShader: 'varying float h, a, e; void main() { h = uv.y; a = uv.x; vec3 n = normalize(normalMatrix * normal), v = normalize((modelViewMatrix * vec4(position, 1.)).xyz); e = abs(dot(n, v)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float h, a, e; uniform float k, c, t; void main() { float ray = .7 + .3 * sin(a * 62.8 + t * 1.5) * sin(a * 25.1 - t); gl_FragColor = vec4(vec3(.12, .72, 1.) * pow(1. - h, 2.4) * ray * k * smoothstep(.0, .75, e) * (.26 - .12 * c), 1.);\n#include <colorspace_fragment>\n}' }));
  const mesh = new Group(); mesh.add(flat, rim); mesh.position.set(0, 0.02, z); mesh.renderOrder = 3; flat.renderOrder = rim.renderOrder = 3;
  return { mesh, set(k, charge, t) { u.k.value = k; u.c.value = charge; u.t.value = t; const s = 1 - 0.24 * charge; rim.scale.set(s, 1 + 0.4 * charge, s); mesh.visible = k > 0.01; } };
}
const LEFT: readonly LeapPhase[] = ['air', 'hang', 'climb', 'down', 'done'];
/** Both rings of one gap. `l`: the leap over it, null when it is another one's turn; `gone`: it lies behind him. */
export function makeRings(at: LeapPlace) {
  const a = makeRing(at.ring), b = makeRing(at.land), root = new Group(); root.add(a.mesh, b.mesh); return { root,
    /** Another gap, for a road that keeps its rings. */ place(p: LeapPlace) { at = p; a.mesh.position.z = p.ring; b.mesh.position.z = p.land; },
    update(l: LeapShow | null, z: number, t: number, gone = false) { const d = at.ring - z, off = !!l && LEFT.includes(l.phase), g = l?.phase === 'gather'; a.set(off || gone ? 0 : clamp01((62 - d) / 15), g ? l.light : 0, t * (g ? 2 : 1)); b.set(gone || (l && (l.phase === 'down' || l.phase === 'done')) ? 0 : clamp01((80 - d) / 15) * (off ? 1.5 : 1), 0, t); } };
}
export type Rings = ReturnType<typeof makeRings>;
