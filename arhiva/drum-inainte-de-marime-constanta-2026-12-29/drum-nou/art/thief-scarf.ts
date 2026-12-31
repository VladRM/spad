/** The two flying ends of the thief's checked scarf: chains of points that fall, lag behind and whip in the wind, drawn as soft cloth. `free` lets them fly off by themselves. */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial, Vector3 } from 'three';

const N = 12, ACROSS = 5, LONG = [1.25, 0.95], WIDE = 0.15, ITER = 5;
export function makeScarf() {
  const B = new Vector3(), C = new Vector3(), D = new Vector3(), F = new Vector3(), M = 2 * N * ACROSS, tails = LONG.map(() => Array.from({ length: N }, () => ({ p: new Vector3(), o: new Vector3() })));
  const at = new BufferAttribute(new Float32Array(M * 3), 3), nor = new BufferAttribute(new Float32Array(M * 3), 3), cloth = new Float32Array(M * 3), ix: number[] = []; at.setUsage(DynamicDrawUsage); nor.setUsage(DynamicDrawUsage);
  for (let q = 0; q < 2; q++) for (let i = 0; i < N; i++) for (let k = 0; k < ACROSS; k++) { const v = (q * N + i) * ACROSS + k; cloth.set([k / (ACROSS - 1), i / (N - 1), LONG[q]], v * 3); if (i < N - 1 && k < ACROSS - 1) ix.push(v, v + 1, v + ACROSS + 1, v, v + ACROSS + 1, v + ACROSS); }
  const g = new BufferGeometry(); g.setAttribute('position', at); g.setAttribute('normal', nor); g.setAttribute('aCloth', new BufferAttribute(cloth, 3)); g.setIndex(ix);
  const m = new MeshStandardMaterial({ side: DoubleSide, roughness: 0.95, emissive: '#FF3A30', emissiveIntensity: 0.1 });
  m.customProgramCacheKey = () => 'drum-thief-scarf'; m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCloth; varying vec3 vCloth;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth = aCloth;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCloth;').replace('#include <color_fragment>', `#include <color_fragment>
      vec2 q = vec2(vCloth.x * 4., vCloth.y * vCloth.z * 12.5); float end = 1. - vCloth.y; // the hem: a red band, then threads
      if (end < .055 && abs(fract(vCloth.x * 9.) - .5) > .36) discard;
      vec2 w = fwidth(q) * .7 + 1e-3, t = abs(fract(q * .5) - .5) * 2.; vec2 on = smoothstep(.5 - w, .5 + w, t); float a = (on.x + on.y) * .5;
      vec3 red = vec3(.56, .004, .02), rose = vec3(.76, .03, .03), cream = vec3(.96, .20, .11); diffuseColor.rgb = a < .5 ? mix(cream, rose, a * 2.) : mix(rose, red, a * 2. - 1.);
      if (end < .09) diffuseColor.rgb = red; diffuseColor.rgb *= .78 + .22 * smoothstep(0., .12, min(vCloth.x, 1. - vCloth.x)); diffuseColor.rgb *= mix(.62, 1., smoothstep(0., .14, vCloth.y));`)
      // the haze of the road and the light behind him must not bleach it
      .replace('#include <fog_fragment>', 'vec3 near_ = gl_FragColor.rgb;\n#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, near_, .7);');
  };
  const mesh = new Mesh(g, m); mesh.name = 'thief_scarf'; mesh.frustumCulled = false; let fresh = true, free = false, age = 0;
  return {
    mesh, reset() { fresh = true; free = false; age = 0; }, /** torn off his neck: from now on it flies alone */ let_go(vx: number, vy: number, vz: number, dt = 1 / 120) { if (free) return; free = true; age = 0; for (const l of tails) for (const s of l) s.o.set(s.p.x - vx * dt, s.p.y - vy * dt, s.p.z - vz * dt); }, get gone() { return free && age > 1.5; }, get free() { return free; },
    /** root of the tails in the world, `out` = away from the body, `wind` = speed of the air there, scale of him now. */
    update(from: Vector3, out: Vector3, wind: Vector3, scale: number, t: number, dt: number) {
      const h = Math.min(dt, 0.034), n = 3; if (free) age += dt; mesh.visible = !(free && age > 1.5);
      const blow = wind.length();
      for (let q = 0; q < 2; q++) {
        const line = tails[q], len = LONG[q] * scale / (N - 1);
        if (fresh) line.forEach((s, i) => { s.p.copy(from).addScaledVector(out, len * i); s.o.copy(s.p); });
        for (let step = 0; step < n && h > 0; step++) {
          for (let i = free ? 0 : 1; i < N; i++) {
            const s = line[i], k = i / N, e = h / n; B.subVectors(s.p, s.o).multiplyScalar(free ? 0.992 : 0.955); if (B.length() > 0.4) B.setLength(0.4); s.o.copy(s.p); s.p.add(B);
            if (free) { s.p.y -= 5 * e * e; s.p.x += Math.sin(t * 13 + i * 0.7 + q) * 7 * e * e; continue; }
            const f = Math.sin(t * 13 - i * 0.85 + q * 2.1) * 0.62 * blow * (0.35 + k), g2 = Math.sin(t * 8.3 - i * 0.6 + q) * 0.3 * blow; s.p.x += (wind.x + g2) * e * e * 40; s.p.y += (wind.y - 0.42 + f) * e * e * 40; s.p.z += (wind.z + g2 * 0.4) * e * e * 40;
          }
          if (!free) { line[0].p.copy(from); line[0].p.y += (q ? -0.05 : 0.03) * scale; }
          for (let turn = 0; turn < ITER; turn++) for (let i = 1; i < N; i++) { const a = line[i - 1].p, s = line[i].p; B.subVectors(s, a); const l = B.length() || 1e-5; s.copy(a).addScaledVector(B, len / l); }
          // cloth is stiff: no sharp folds
          for (let i = 2; i < N; i++) { const a = line[i - 2].p, s = line[i].p; B.subVectors(s, a); const l = B.length() || 1e-5, least = len * 1.72; if (l < least) s.addScaledVector(B, (least - l) / l * 0.6); }
        }
        // the width lies upright, seen broad by us, and rolls gently from the root to the end
        for (let i = 0; i < N; i++) {
          const a = line[Math.max(0, i - 1)].p, b = line[Math.min(N - 1, i + 1)].p, s = line[i].p, k = i / (N - 1); B.subVectors(b, a).normalize(); D.set(0, 0, -1).addScaledVector(B, B.z); if (D.lengthSq() < 0.04) D.set(0, 1, 0).addScaledVector(B, -B.y); D.normalize(); C.crossVectors(D, B).normalize();
          const tw = Math.sin(t * 7 - i * 0.55 + q * 1.4) * 0.5 * k; F.copy(C).multiplyScalar(Math.cos(tw)).addScaledVector(D, Math.sin(tw)); D.crossVectors(B, F); const wide = WIDE * scale * (0.62 + 0.55 * Math.sqrt(k)), bulge = 0.055 * scale * Math.cos(t * 5 - i * 0.7 + q);
          for (let j = 0; j < ACROSS; j++) { const u = j / (ACROSS - 1) * 2 - 1, v = (q * N + i) * ACROSS + j, y = u * wide, z = (1 - u * u) * bulge; at.setXYZ(v, s.x + F.x * y + D.x * z, s.y + F.y * y + D.y * z, s.z + F.z * y + D.z * z); const lean = u * bulge / wide * 2; nor.setXYZ(v, D.x + F.x * lean, D.y + F.y * lean, D.z + F.z * lean); }
        }
      }
      fresh = false; at.needsUpdate = nor.needsUpdate = true;
    },
    /** All points move along (he flies with the hero). */
    carry(x: number, y: number, z: number) { for (const l of tails) for (const s of l) { s.p.x += x; s.p.y += y; s.p.z += z; s.o.x += x; s.o.y += y; s.o.z += z; } },
  };
}
