/**
 * The cape of the running hero. The cloth of the guards (src/garzi/art/hero-parts.ts) hangs behind him; on the road that would hide his legs, which are the whole show.
 * This one is a sail that streams from his shoulders to the side of the free hand, seen flat from behind, in two tips with waves running along it, and is pushed about by his own speed, steps, jumps and stops.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { clamp01, ease, srgb } from '../../joc/art/load.ts';
import { COLORS } from '../../joc/view/frame.ts';
import { lim } from '../../garzi/art/hero-parts.ts';

const ROWS = 13, COLS = 9, COUNT = ROWS * COLS, TOP = COLS * 3, LONG = 1.18, MID = COLS >> 1;

export function makeRoadCape() {
  const x = new Float32Array(COUNT * 3), old = new Float32Array(COUNT * 3), links: number[] = [], rest: number[] = [];
  /** Width of a row; how much shorter the middle is: the notch between the two tails. */
  const half = (f: number) => 0.22 + 0.38 * f ** 0.6, share = (c: number, f: number) => 1 - 0.27 * (1 - Math.abs(c)) ** 1.5 * f * f + (c > 0 ? 0.2 * c : -0.04 * c) * f;
  const flat = (i: number, j: number) => { const f = i / (ROWS - 1), c = j / (COLS - 1) * 2 - 1; return [c * half(f), -f * LONG * share(c, f), 0.03 * Math.cos(c * 1.6)]; };
  const link = (i: number, j: number, k: number, l: number) => { if (k >= ROWS || l >= COLS) return; const p = flat(i, j), q = flat(k, l); links.push((i * COLS + j) * 3, (k * COLS + l) * 3); rest.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); };
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { link(i, j, i + 1, j); if (i) link(i, j, i, j + 1); if (i % 2 === 0) link(i, j, i + 2, j); if (i && j % 2 === 0) link(i, j, i, j + 2); }
  const g = new BufferGeometry(), P = new Float32Array(COUNT * 3), Q = new Float32Array(COUNT * 3), idx: number[] = [];
  for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS - 1; j++) { const a = i * COLS + j; idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
  g.setAttribute('position', new BufferAttribute(P, 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(Q, 3).setUsage(DynamicDrawUsage)); g.setIndex(idx);
  const mesh = new Mesh(g, new MeshStandardMaterial({ color: srgb(COLORS.cape), emissive: srgb(COLORS.cape), emissiveIntensity: 0.16, roughness: 0.75, side: DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const v = new Vector3(), was = new Vector3(), back = new Vector3(), side = new Vector3(), vel = new Vector3(), flow = new Vector3(), wide = new Vector3(), up = new Vector3(), balls = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()], SIZE = [0.31, 0.26, 0.3, 0.17, 0.19]; let ready = false, beat = 0;
  return {
    mesh, reset() { ready = false; },
    /** `run` 0..1: how much of a run it is. dt = the game's own time: it stands still in a hit-stop. */
    update(chest: Object3D, hips: Object3D, head: Object3D, elbow: Object3D, fist: Object3D, root: Object3D, mirror: number, run: number, t: number, dt: number) {
      const co = Math.cos(root.rotation.y), si = Math.sin(root.rotation.y), px = root.position.x, py = root.position.y, pz = root.position.z, cx = px - was.x, cy = (py - was.y) * 0.8, cz = pz - was.z;
      if (Math.abs(cx) + Math.abs(cz) > 2) ready = false;
      // it travels along with him; the air that meets him (vel) blows it out: so it never overtakes him when he brakes
      if (ready) for (let o = TOP; o < COUNT * 3; o += 3) { x[o] += cx; old[o] += cx; x[o + 1] += cy; old[o + 1] += cy; x[o + 2] += cz; old[o + 2] += cz; }
      for (let j = 0; j < COLS; j++) { const c = j / (COLS - 1) * 2 - 1, o = j * 3; v.set(c * 0.225 * mirror, 0.345 - 0.03 * Math.abs(c), 0.235 - 0.13 * c * c).applyMatrix4(chest.matrixWorld); x[o] = old[o] = v.x; x[o + 1] = old[o + 1] = v.y; x[o + 2] = old[o + 2] = v.z; }
      side.set(-co * mirror, 0, si * mirror);                                                                   // towards the free hand
      if (!ready) { vel.set(0, 0, 0); for (let i = 1; i < ROWS; i++) for (let j = 0; j < COLS; j++) { const o = (i * COLS + j) * 3, f = i / ROWS; for (let a = 0; a < 3; a++) x[o + a] = old[o + a] = x[j * 3 + a] + (a === 1 ? -0.7 : 0.5 * (a ? side.z + co : side.x + si)) * f; } }
      else if (dt > 0) { const x1 = lim(cx / dt, 9), y1 = lim((py - was.y) / dt, 7), z1 = lim(cz / dt, 9), k = 1 - Math.exp((x1 * x1 + z1 * z1 > vel.x * vel.x + vel.z * vel.z ? -16 : -5) * dt); vel.x += (x1 - vel.x) * k; vel.y += (y1 - vel.y) * (1 - Math.exp(-14 * dt)); vel.z += (z1 - vel.z) * k; }
      ready = true; was.copy(root.position);
      balls[0].set(0, 0.17, 0).applyMatrix4(chest.matrixWorld); balls[1].set(0, -0.08, 0).applyMatrix4(hips.matrixWorld); balls[2].set(0, 0.2, 0).applyMatrix4(head.matrixWorld); balls[3].setFromMatrixPosition(elbow.matrixWorld); balls[4].setFromMatrixPosition(fist.matrixWorld);
      back.setFromMatrixColumn(chest.matrixWorld, 2).normalize(); back.y *= ease((0.3 - v.setFromMatrixColumn(chest.matrixWorld, 1).normalize().y) / 0.5); if (run > 0) back.lerp(v.set(si, 0, co), 0.8 * run); back.normalize();      // on the run the shoulders turn with every step: that would beat it like a carpet
      // the air: a soft wind from the sword side, his own speed, the weight of the cloth
      const gust = 1 + 0.12 * Math.sin(t * 1.9) + 0.08 * Math.sin(t * 4.3), blow = (2.1 + 3.9 * run) * gust; flow.copy(side).multiplyScalar(blow); flow.x -= vel.x * 0.72; flow.y = -2.3 + 3 * run - vel.y * 0.5; flow.z -= vel.z * 0.72;
      const into = flow.dot(back), most = 4.2 - 2 * run; if (into < 0.7) flow.addScaledVector(back, 0.7 - into); else if (into > most) flow.addScaledVector(back, most - into); flow.normalize();
      // on the run the sheet is turned, so that the eye behind him sees its face and not its edge
      wide.crossVectors(back, flow).normalize(); if (run > 0) { v.set(-side.x * 0.35, 1, -side.z * 0.35).normalize(); if (v.dot(wide) < 0) wide.negate(); wide.lerp(v, 0.9 * run); } wide.addScaledVector(flow, -wide.dot(flow)).normalize(); if (wide.y * 2 * run - wide.dot(side) < 0) wide.negate(); up.crossVectors(wide, flow).normalize(); if (up.y < 0) up.negate();
      const fast = clamp01((Math.hypot(vel.x, vel.y, vel.z) - 1) / 5), pull = 90 + 260 * fast + 500 * run, amp = 0.05 + 0.1 * run; beat += dt * (5 + 7 * run);
      const steps = dt > 0 ? Math.min(4, Math.ceil(dt / 0.0125)) : 0, h = steps ? dt / steps : 0, hh = h * h, keep = Math.exp(-(6 + 8 * fast) * h), m = MID * 3;
      for (let s = 0; s < steps; s++) {
        const w = beat - (steps - 1 - s) * h * (5 + 7 * run);
        for (let i = 1; i < ROWS; i++) {
          const q = i / (ROWS - 1), len = LONG * q, arch = run * 0.16 * Math.sin(Math.PI * Math.min(1, q * 1.25)), drop = run * (0.1 * Math.sin(Math.PI * q) - 0.24 * q * q + 0.07 * q * Math.sin(w * 0.8 - q * 4.2)), open = 1 - run * (1 - ease(q / 0.42));
          for (let j = 0; j < COLS; j++) {
            const o = (i * COLS + j) * 3, c = j / (COLS - 1) * 2 - 1, a = c * half(q) * (c > 0 ? open : 1), l = len * share(c, q), r = q * amp * Math.sin(w - q * 5.2 + c * 0.9) + q * amp * 0.45 * Math.sin(w * 1.7 - q * 8 - c * 1.6) + arch;
            const gx = (x[m] + flow.x * l + wide.x * a + up.x * r - x[o]) * pull, gy = (x[m + 1] + flow.y * l + wide.y * a + up.y * r + drop - x[o + 1]) * pull, gz = (x[m + 2] + flow.z * l + wide.z * a + up.z * r - x[o + 2]) * pull;
            const nx = x[o] + (x[o] - old[o]) * keep + gx * hh, ny = x[o + 1] + (x[o + 1] - old[o + 1]) * keep + (gy - 2.5) * hh, nz = x[o + 2] + (x[o + 2] - old[o + 2]) * keep + gz * hh;
            old[o] = x[o]; old[o + 1] = x[o + 1]; old[o + 2] = x[o + 2]; x[o] = nx; x[o + 1] = ny; x[o + 2] = nz;
          }
        }
        for (let it = 0; it < 3; it++) for (let k = 0; k < rest.length; k++) {
          const a = links[k * 2], b = links[k * 2 + 1], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, e = (l - rest[k]) / l, wa = a < TOP ? 0 : b < TOP ? 1 : 0.5, wb = b < TOP ? 0 : 1 - wa;
          x[a] += dx * e * wa; x[a + 1] += dy * e * wa; x[a + 2] += dz * e * wa; x[b] -= dx * e * wb; x[b + 1] -= dy * e * wb; x[b + 2] -= dz * e * wb;
        }
        for (let o = TOP; o < COUNT * 3; o += 3) {
          for (let k = 0; k < 5; k++) { const c = balls[k], dx = x[o] - c.x, dy = x[o + 1] - c.y, dz = x[o + 2] - c.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz), r = SIZE[k]; if (l < r && l > 1e-4) { const e = (r - l) / l; x[o] += dx * e; x[o + 1] += dy * e; x[o + 2] += dz * e; } }
          const deep = (x[o] - balls[0].x) * back.x + (x[o + 1] - balls[0].y) * back.y + (x[o + 2] - balls[0].z) * back.z, least = 0.1 + 0.32 * run * ease(((x[o] - balls[0].x) * side.x + (x[o + 2] - balls[0].z) * side.z - 0.12) / 0.26); if (deep < least) { x[o] += back.x * (least - deep); x[o + 1] += back.y * (least - deep); x[o + 2] += back.z * (least - deep); }      // stays behind the shoulders, on the run behind the arm that pumps too
          if (run > 0) { const c = balls[2], out = (x[o] - c.x) * side.x + (x[o + 2] - c.z) * side.z, top = c.y - 0.24 + 0.42 * ease((out - 0.22) / 0.3); if (x[o + 1] > top) x[o + 1] += (top - x[o + 1]) * 0.6 * run; }      // never over the head, seen from behind
          if (x[o + 1] < 0.04) x[o + 1] = 0.04;
        }
      }
      for (let o = 0; o < COUNT * 3; o += 3) { const dx = x[o] - px, dz = x[o + 2] - pz; P[o] = dx * co - dz * si; P[o + 1] = x[o + 1] - py; P[o + 2] = dx * si + dz * co; }
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
        const o = (i * COLS + j) * 3, l = j ? o - 3 : o, r = j < COLS - 1 ? o + 3 : o, u = i ? o - TOP : o, d = i < ROWS - 1 ? o + TOP : o, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2];
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; Q[o] = nx / n; Q[o + 1] = ny / n; Q[o + 2] = nz / n;
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    },
  };
}
