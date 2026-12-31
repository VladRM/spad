/**
 * The cape of the running hero. The cloth of the guards (src/garzi/art/hero-parts.ts) hangs behind him; on the road that would hide his legs, which are the whole show.
 * One broad, matte cape of heavy red cloth, as wide as his shoulders, with a small notch in the hem: it streams to the side of the free hand in long curves and hangs down behind him when he stands.
 * Each tail is a chain of points that is pulled towards a flowing curve and lags behind it (speed, steps, turns, jumps, spins); above the parting both halves lie on the middle of the two chains and are one sheet. Few, wide pleats across. One mesh, one draw call.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { clamp01, ease, lerp, srgb } from '../../comun/load.ts';
import { COLORS } from '../../comun/frame.ts';
import { lim } from '../../garzi/art/hero-parts.ts';

const TAILS = 2, ROWS = 17, COLS = 11, NODES = 10, SHEET = ROWS * COLS, COUNT = SHEET * TAILS, PI = Math.PI;
/** Length on the run, length when it hangs. */
const LONG = [0.98, 0.98], HANG = [0.84, 0.84], /** where the notch begins */ PART = 0.84;

export function makeRoadCape() {
  const P = new Float32Array(COUNT * 3), Q = new Float32Array(COUNT * 3), C = new Float32Array(COUNT * 3).fill(1), idx: number[] = [], g = new BufferGeometry();
  for (let s = 0; s < TAILS; s++) for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS - 1; j++) { const a = s * SHEET + i * COLS + j; idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
  // painted folds: dark in the valleys and where it is gathered, a light hem
  for (let s = 0; s < TAILS; s++) for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
    const q = i / (ROWS - 1), c = j / (COLS - 1) * 2 - 1, hem = i === ROWS - 1 || q > PART + 0.12 && (j === 0 || j === COLS - 1) || j === (s ? COLS - 1 : 0) ? 1 : 0, valley = 0.5 - 0.5 * Math.cos(((c + 1) / 2 - 1 + s) * PI * 2.4 + 0.6), k = (1 - 0.34 * valley * (1 - 0.45 * q)) * lerp(0.82, 1.06, ease(q * 1.6)) + 0.12 * hem, o = (s * SHEET + i * COLS + j) * 3; C[o] = k; C[o + 1] = k * (1 + 0.25 * hem); C[o + 2] = k;
  }
  g.setAttribute('position', new BufferAttribute(P, 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(Q, 3).setUsage(DynamicDrawUsage)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(idx);
  const cloth = new MeshStandardMaterial({ color: srgb(COLORS.cape), emissive: srgb(COLORS.cape), emissiveIntensity: 0.12, roughness: 1, metalness: 0, envMapIntensity: 0.15, vertexColors: true, side: DoubleSide }), mesh = new Mesh(g, cloth); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  cloth.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= vec3(.55, .45, .6);'); }; cloth.customProgramCacheKey = () => 'road-cape-2';
  // the cloth lies over him: it hides what would come through it (a shoulder, a fist on its way back) up to `over` units nearer to the eye
  const over = { value: 0 }, paint = cloth.onBeforeCompile; cloth.onBeforeCompile = (s, r) => { paint(s, r); s.uniforms.over = over; s.vertexShader = 'uniform float over;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 over_ = projectionMatrix * (mvPosition + vec4(0., 0., over, 0.)); gl_Position.z = over_.z / over_.w * gl_Position.w;'); };

  const x = new Float32Array(TAILS * NODES * 3), line = new Float32Array(TAILS * NODES * 3), old = new Float32Array(TAILS * NODES * 3), goal = new Float32Array(NODES * 3);
  const v = new Vector3(), was = new Vector3(), vel = new Vector3(), side = new Vector3(), back = new Vector3(), T = new Vector3(), W = new Vector3(), D = new Vector3(), at = new Vector3(), root0 = new Vector3(), wide = new Vector3(), balls = Array.from({ length: 7 }, () => new Vector3()), SIZE = [0.3, 0.27, 0.33, 0.15, 0.17, 0.17, 0.17];
  let ready = false, beat = 0;
  /** Half the width at q; how much of a run. */
  const half = (q: number, run: number) => lerp(lerp(0.19, 0.2, run), lerp(0.36, 0.31, run), ease(q / 0.75));
  return {
    mesh, reset() { ready = false; },
    /** `run` 0..1: how much of a run it is. dt = the game's own time: it stands still in a hit-stop. `legs`: what it must not go through. */
    update(chest: Object3D, hips: Object3D, head: Object3D, elbow: Object3D, fist: Object3D, knee: Object3D, foot: Object3D, root: Object3D, mirror: number, run: number, t: number, dt: number) {
      const co = Math.cos(root.rotation.y), si = Math.sin(root.rotation.y), px = root.position.x, py = root.position.y, pz = root.position.z, cx = px - was.x, cy = (py - was.y) * 0.72, cz = pz - was.z; run = ease(run);
      if (Math.abs(cx) + Math.abs(cz) > 2) ready = false; was.copy(root.position); over.value = lerp(0.1, 0.34, run);
      side.set(-co * mirror, 0, si * mirror); back.set(si, 0, co);                                             // towards the free hand; towards the eye
      if (!ready) vel.set(0, 0, 0); else if (dt > 0) { const k = 1 - Math.exp(-14 * dt); vel.x += (lim(cx / dt, 9) - vel.x) * k; vel.y += (lim(cy / dt, 6) - vel.y) * k; vel.z += (lim(cz / dt, 9) - vel.z) * k; }
      beat += dt * lerp(2.4, 10.5, run); const drift = vel.x * side.x + vel.z * side.z, fast = Math.min(1, Math.max(0, vel.x * -back.x + vel.z * -back.z) / 6);
      balls[0].set(0, 0.17, 0).applyMatrix4(chest.matrixWorld); balls[1].set(0, -0.06, 0).applyMatrix4(hips.matrixWorld); balls[2].set(0, 0.24, 0).applyMatrix4(head.matrixWorld); balls[3].setFromMatrixPosition(elbow.matrixWorld); balls[4].setFromMatrixPosition(fist.matrixWorld); balls[5].setFromMatrixPosition(knee.matrixWorld); balls[6].setFromMatrixPosition(foot.matrixWorld);
      const steps = !ready ? 1 : dt > 0 ? Math.min(4, Math.ceil(dt / 0.0125)) : 0, h = dt / Math.max(1, steps), pull = lerp(190, 330, run), keep = Math.exp(-lerp(15, 19, run) * h), most = lerp(2.4, 5, run) * h;

      for (let s = 0; s < TAILS; s++) {
        const b0 = s * NODES * 3, len = lerp(HANG[s], LONG[s], run), gap = len / (NODES - 1), up = s ? -1 : 1;
        // where it is held: on the shoulder of the free hand on the run, side by side behind the neck when he stands
        root0.set(-0.04 * run * mirror, lerp(0.32, 0.25, run), lerp(0.23, 0.22, run)).applyMatrix4(chest.matrixWorld);
        if (run > 0) { v.set(0, 0.24, 0).applyMatrix4(chest.matrixWorld).addScaledVector(side, 0.05).addScaledVector(back, 0.24); root0.lerp(v, 0.85 * run); }      // the shoulders turn with every step: that would beat it like a carpet
        // the curve it wants to lie on
        for (let i = 0; i < NODES; i++) {
          const q = i / (NODES - 1), o = i * 3, w = Math.sin(beat - q * 4.6 + s * 0.4), w2 = Math.sin(beat * 0.62 - q * 3.1 + s * 0.5);
          const l = run * (len * (s ? 0.6 : 0.66) * q - 0.05 * drift * q * q) + (1 - run) * (0.07 * Math.sin(beat * 0.5 + s) * q * q + (s ? -0.03 : 0.03) * q * q - 0.05 * drift * q);
          const y = run * (-(s ? 0.62 : 0.56) * q + 0.13 * Math.sin(PI * 0.9 * q) + 0.075 * q * w + 0.035 * q * w2) + (1 - run) * -len * q - 0.055 * vel.y * q;
          const z = run * (0.24 * ease(q / 0.3) + (0.06 + 0.12 * fast) * q) + run * 0.07 * q * w2 * up + (1 - run) * (0.14 * q + 0.03 * q * w + 0.1 * fast * q);
          goal[o] = root0.x + side.x * l + back.x * z; goal[o + 1] = root0.y + y; goal[o + 2] = root0.z + side.z * l + back.z * z;
        }
        if (!ready) for (let i = 0; i < NODES * 3; i++) x[b0 + i] = old[b0 + i] = goal[i]; else for (let i = 0; i < NODES * 3; i += 3) { x[b0 + i] += cx; old[b0 + i] += cx; x[b0 + i + 1] += cy; old[b0 + i + 1] += cy; x[b0 + i + 2] += cz; old[b0 + i + 2] += cz; }
        for (let n = 0; n < steps; n++) {
          for (let i = 1; i < NODES; i++) for (let a = 0; a < 3; a++) { const o = b0 + i * 3 + a, k = pull * (1.6 - 0.9 * i / NODES), nx = x[o] + lim(x[o] - old[o], most) * keep + (goal[i * 3 + a] - x[o]) * Math.min(0.5, k * h * h); old[o] = x[o]; x[o] = nx; }
          x[b0] = root0.x; x[b0 + 1] = root0.y; x[b0 + 2] = root0.z;
          for (let it = 0; it < 3; it++) for (let i = 1; i < NODES; i++) { const o = b0 + i * 3, dx = x[o] - x[o - 3], dy = x[o + 1] - x[o - 2], dz = x[o + 2] - x[o - 1], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, e = (l - gap * lerp(1, 1.04, run)) / l, wa = i === 1 ? 0 : 0.35, wb = 1 - wa; x[o - 3] += dx * e * wa; x[o - 2] += dy * e * wa; x[o - 1] += dz * e * wa; x[o] -= dx * e * wb; x[o + 1] -= dy * e * wb; x[o + 2] -= dz * e * wb; }
          for (let i = 1; i < NODES; i++) { const o = b0 + i * 3; for (let k = 0; k < 7; k++) { const c = balls[k], r = (SIZE[k] + 0.03) * (k === 2 ? 0.9 : 1); if (k === 3 || k === 4 || k > 1 && run > 0.5) continue; let dx = x[o] - c.x, dy = x[o + 1] - c.y, dz = x[o + 2] - c.z; const l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < r && l > 1e-4) { const e = (r - l); dx = dx / l * 0.4 + back.x; dy = dy / l * 0.4; dz = dz / l * 0.4 + back.z; const m = Math.hypot(dx, dy, dz); dx *= e / m; dy *= e / m; dz *= e / m; x[o] += dx; x[o + 1] += dy; x[o + 2] += dz; old[o] += dx; old[o + 1] += dy; old[o + 2] += dz; } } { const deep = (x[o] - x[b0]) * back.x + (x[o + 2] - x[b0 + 2]) * back.z, far = 0.12 + 0.36 * i / NODES; if (deep > far) { const e = (deep - far) * 0.7; x[o] -= back.x * e; x[o + 2] -= back.z * e; } } if (x[o + 1] < 0.1 && py > -0.02) x[o + 1] = 0.1; }
        }

      }
      line.set(x);
      // heavy cloth has no kinks: below the helmet, and combed smooth from node to node
      for (let s = 0; s < TAILS; s++) {
        const b0 = s * NODES * 3, top = balls[2].y - 0.2; if (run > 0) for (let i = 1; i < NODES; i++) { const o = b0 + i * 3 + 1, high = top + 0.12 * i / NODES; if (line[o] > high) line[o] += (high - line[o]) * run; }
        for (let n = 0; n < 6; n++) for (let a = 0; a < 3; a++) { let before = line[b0 + a]; for (let i = 1; i < NODES - 1; i++) { const o = b0 + i * 3 + a, own = line[o]; line[o] = own * 0.5 + (before + line[o + 3]) * 0.25; before = own; } }
      }
      // one cloth: both halves on the middle of the two chains, only the hem opens a little
      for (let i = 0; i < NODES; i++) { const w = 0.35 * ease((i / (NODES - 1) - 0.78) / 0.22); for (let a = 0; a < 3; a++) { const o = i * 3 + a, m = o + NODES * 3, mid = (line[o] + line[m]) / 2, d = (line[o] - line[m]) / 2 * w; line[o] = mid + d; line[m] = mid - d; } }
      // across the cloth: from the collar on it leans one way only, whatever the chain does; it cannot turn over
      wide.set(co * lerp(1, 0.78, run), -0.62 * mirror * run, -si * lerp(1, 0.78, run)).normalize();
      for (let s = 0; s < TAILS; s++) {
        const b0 = s * NODES * 3;
        // ── the cloth around the chain
        for (let i = 0; i < ROWS; i++) {
          const q = i / (ROWS - 1), f = q * (NODES - 1), n = Math.min(NODES - 2, Math.floor(f)), u = f - n, o0 = b0 + Math.max(0, n - 1) * 3, o1 = b0 + n * 3, o2 = o1 + 3, o3 = b0 + Math.min(NODES - 1, n + 2) * 3, u2 = u * u, u3 = u2 * u;
          const k0 = -0.5 * u3 + u2 - 0.5 * u, k1 = 1.5 * u3 - 2.5 * u2 + 1, k2 = -1.5 * u3 + 2 * u2 + 0.5 * u, k3 = 0.5 * u3 - 0.5 * u2, d0 = -1.5 * u2 + 2 * u - 0.5, d1 = 4.5 * u2 - 5 * u, d2 = -4.5 * u2 + 4 * u + 0.5, d3 = 1.5 * u2 - u;
          at.set(line[o0] * k0 + line[o1] * k1 + line[o2] * k2 + line[o3] * k3, line[o0 + 1] * k0 + line[o1 + 1] * k1 + line[o2 + 1] * k2 + line[o3 + 1] * k3, line[o0 + 2] * k0 + line[o1 + 2] * k1 + line[o2 + 2] * k2 + line[o3 + 2] * k3); T.set(line[o0] * d0 + line[o1] * d1 + line[o2] * d2 + line[o3] * d3, line[o0 + 1] * d0 + line[o1 + 1] * d1 + line[o2 + 1] * d2 + line[o3 + 1] * d3, line[o0 + 2] * d0 + line[o1 + 2] * d1 + line[o2 + 2] * d2 + line[o3 + 2] * d3).normalize();
W.crossVectors(back, T); if (W.dot(wide) < 0) W.negate(); W.lerp(wide, 0.5).addScaledVector(T, -W.dot(T)); if (W.lengthSq() < 0.02) W.copy(wide); W.normalize(); D.crossVectors(T, W).normalize();
          const own_ = ease((q - PART) / (1 - PART)), up = s ? -1 : 1, twist = run * (0.32 * q * Math.sin(beat * 0.8 - q * 3.2) + 0.2 * up * own_) + (1 - run) * 0.1 * q * Math.sin(beat * 0.7), ct = Math.cos(twist), st = Math.sin(twist), hw = half(q, run), own = ease(q / 0.36), fold = 0.042 * (1 - 0.25 * q) * ease(q / 0.14), sg = (s ? 1 : -1) * mirror;
          for (let j = 0; j < COLS; j++) {
            const o = (s * SHEET + i * COLS + j) * 3, w0 = j / (COLS - 1), full = sg > 0 ? w0 : w0 - 1, off = full - sg * 0.5, c = sg * 0.5 + off * (1 - 0.05 * own_), a = c * hw, r = fold * Math.cos(full * PI * 2.4 + 0.6 + q * 0.8) - 0.1 * hw * full * full * ease(q * 2) + 0.012 * q * Math.sin(beat * 1.5 - q * 7 + full * 1.4), wx = a * ct - r * st, wn = a * st + r * ct + 0.02, slant = -0.07 * Math.exp(-full * full * 30) * own_ - 0.09 * full ** 4 * ease((q - 0.4) / 0.6);
            let X = at.x + W.x * wx + D.x * wn + T.x * slant, Y = at.y + W.y * wx + D.y * wn + T.y * slant, Z = at.z + W.z * wx + D.z * wn + T.z * slant;
            if (own < 1) {                                                                                      // sewn to the collar: across the shoulders
              const e = full * mirror, span = lerp(e * 0.21, -0.02 + e * 0.2, run); v.set(span * mirror, 0.335 - 0.05 * Math.abs(span) - 0.03 * run - 0.03 * e * run, 0.23 - 2.2 * span * span * (1 - 0.5 * run)).applyMatrix4(chest.matrixWorld); X = v.x + (X - v.x) * own; Y = v.y + (Y - v.y) * own; Z = v.z + (Z - v.z) * own;
            }
            if (q > 0.1 && run < 0.5) for (let k = 0; k < 2; k++) { const b = balls[k], dx = X - b.x, dy = Y - b.y, dz = Z - b.z, l2 = dx * dx + dy * dy + dz * dz, R = SIZE[k]; if (l2 < R * R) { const along = dx * back.x + dz * back.z, soft = ease((1 - l2 / (R * R)) * 2.2), out = soft * (Math.sqrt(Math.max(0, R * R - (l2 - along * along))) - along); X += back.x * out; Z += back.z * out; } }      // pushed out towards the eye: always in front of what it would cut
            if (Y < 0.04 && py > -0.02) Y = 0.04; /* not while he hangs under an edge */ const dx = X - px, dz = Z - pz; P[o] = dx * co - dz * si; P[o + 1] = Y - py; P[o + 2] = dx * si + dz * co;
          }
        }
        for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
          const o = (s * SHEET + i * COLS + j) * 3, l = j ? o - 3 : o, r = j < COLS - 1 ? o + 3 : o, u = i ? o - COLS * 3 : o, d = i < ROWS - 1 ? o + COLS * 3 : o, ax = P[d] - P[u], ay = P[d + 1] - P[u + 1], az = P[d + 2] - P[u + 2], bx = P[r] - P[l], by = P[r + 1] - P[l + 1], bz = P[r + 2] - P[l + 2];
          const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; Q[o] = nx / n; Q[o + 1] = ny / n; Q[o + 2] = nz / n;
        }
      }
      // one sheet above the parting: both halves share the light along the seam
      const seamA = mirror > 0 ? COLS - 1 : 0, seamB = COLS - 1 - seamA; for (let i = 0; i < ROWS * PART; i++) { const o = (i * COLS + seamA) * 3, m = (SHEET + i * COLS + seamB) * 3; for (let a = 0; a < 3; a++) Q[o + a] = Q[m + a] = (Q[o + a] + Q[m + a]) / 2; }
      ready = true; g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    },
  };
}
