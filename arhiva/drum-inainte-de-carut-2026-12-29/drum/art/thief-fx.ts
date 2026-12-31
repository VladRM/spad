/** Small drawn things round the little thief, all in one draw call: glow of the lantern, turning propeller, stars, puffs, drops, sparks, rings. Cards with their own two axes; `add` 0 covers, 1 only adds light. */
import { BufferAttribute, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Quaternion, ShaderMaterial, Vector3, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from 'three';
import { srgb } from '../../joc/art/load.ts';

export const enum Fx { glow, star, puff, drop, blades, spark, ring, burst, note, hash }
const MAX = 72, LIVE = 44;
interface Bit { kind: Fx; p: Vector3; v: Vector3; age: number; life: number; size: number; grow: number; fall: number; drag: number; turn: number; spin: number; color: Color; add: number; alpha: number }

export function makeThiefFx() {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const buf = (k: number) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(DynamicDrawUsage); return a; }, P = buf(3), U = buf(3), W = buf(3), C = buf(4), K = buf(3); g.setAttribute('iP', P); g.setAttribute('iU', U); g.setAttribute('iV', W); g.setAttribute('iC', C); g.setAttribute('iK', K);
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec3 iP, iU, iV, iK; attribute vec4 iC; varying vec2 vP; varying vec4 vC; varying vec3 vK; void main() { vP = position.xy; vC = iC; vK = iK; gl_Position = projectionMatrix * viewMatrix * vec4(iP + iU * position.x + iV * position.y, 1.); }',
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying vec3 vK;
      float star(vec2 p, float r) { float a = atan(p.x, p.y), k = 6.2831853 / 5.; a = abs(mod(a + k * .5, k) - k * .5); vec2 q = length(p) * vec2(sin(a), cos(a)) - vec2(0., r), e = vec2(sin(k * .5), cos(k * .5)) * r * .50 - vec2(0., r); q -= e * clamp(dot(q, e) / dot(e, e), 0., 1.); return length(q) * -sign(q.x * e.y - q.y * e.x); }
      float cut(float d) { float w = fwidth(d) + 1e-4; return clamp(.5 - d / w, 0., 1.); }
      void main() {
        int k = int(mod(vK.x, 16.) + .5); vec2 p = vP; float l = length(p), a = 0.; vec3 c = vC.rgb, ink = vec3(.022, .006, .045);
        if (k == 0) { a = pow(max(0., 1. - l), 2.2); }
        else if (k == 1) { float d = star(p, .84); a = cut(d - .10); c = mix(ink, mix(c, vec3(1.), .5 * smoothstep(.1, -.3, d + p.y * .2)), cut(d)); }
        else if (k == 2) { float n = atan(p.y, p.x), r = .74 + .13 * abs(sin(n * 2.5 + vK.z)), d = l - r; float eat = length(p - vec2(.8, .7)) - (2.05 * vK.y + .05) ; a = cut(d) * (1. - cut(eat)); c *= .74 + .34 * smoothstep(-.5, .6, p.y + p.x * -.3); }
        else if (k == 3) { vec2 q = p; q.y += .35; float w = q.y > 0. ? .45 * pow(max(0., 1. - q.y / 1.25), .8) : sqrt(max(0., .2025 - q.y * q.y)); a = cut((abs(q.x) - w) * .8); c = mix(c, vec3(1.), cut(length(q - vec2(-.14, .06)) - .11)); }
        else if (k == 4) { // blades too fast to see: a thin disc, two brighter sweeps, a striped rim
          float n = atan(p.y, p.x) + vK.z, s = pow(.5 + .5 * cos(n * 2.), 2.); a = smoothstep(1., .965, l) * smoothstep(.12, .3, l) * (.16 + .62 * s); c = mix(c, vec3(.86, .47, .75), smoothstep(.70, .73, l) * smoothstep(.86, .83, l)); a += .28 * smoothstep(.93, .96, l) * smoothstep(1., .975, l); }
        else if (k == 5) { a = pow(max(0., 1. - abs(p.x)), 1.5) * smoothstep(1., .2, abs(p.y) / max(.05, 1. - abs(p.x))); }
        else if (k == 6) { a = cut(abs(l - .86) - .11 * (1. - vK.y)); }
        else if (k == 7) { float n = atan(p.y, p.x), u = abs(fract(n * 1.7507 + vK.z) - .5) * 2., r = mix(.40, .62 + .36 * abs(sin(floor(n * 1.7507 + vK.z) * 2.4)), pow(u, 1.5)); a = cut(l - r); c = mix(c, vec3(1.), cut(l - r * .62)); }
        else if (k == 8) { float d = min(length((p - vec2(-.35, -.55)) * vec2(.8, 1.)) - .30, max(abs(p.x + .08) - .07, abs(p.y - .1) - .65)); d = min(d, max(abs(p.x - .2 ) - .32, abs(p.y - .62 + p.x * .4) - .13)); a = cut(d); }
        else { vec2 q = abs(p); float d = min(max(q.x - .95, abs(q.y - .28) - .13), max(q.y - .95, abs(q.x - .28) - .13)); a = cut(d); }
        a *= vC.a; if (a < .003) discard; gl_FragColor = linearToOutputTexel(vec4(c, 1.)); gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - step(15.5, vK.x)));
      }`,
  });
  const mesh = new Mesh(g, m); mesh.name = 'thief_fx'; mesh.frustumCulled = false; mesh.renderOrder = 6;
  const right = new Vector3(-1, 0, 0), up = new Vector3(0, 1, 0), A = new Vector3(), B = new Vector3(), D = new Vector3(), bits: Bit[] = Array.from({ length: LIVE }, () => ({ kind: Fx.glow, p: new Vector3(), v: new Vector3(), age: 9, life: 0, size: 0, grow: 0, fall: 0, drag: 0, turn: 0, spin: 0, color: new Color(), add: 0, alpha: 1 })); let n = 0, next = 0;
  const card = (kind: Fx, p: Vector3, u: Vector3, v: Vector3, c: Color, alpha: number, add: number, k = 0, seed = 0) => { if (n >= MAX || alpha <= 0.004) return; P.setXYZ(n, p.x, p.y, p.z); U.setXYZ(n, u.x, u.y, u.z); W.setXYZ(n, v.x, v.y, v.z); C.setXYZW(n, c.r, c.g, c.b, alpha); K.setXYZ(n, kind + (add ? 16 : 0), k, seed); n++; };
  return {
    mesh, card,
    /** The camera of the last picture. */ face(q: Quaternion) { right.set(1, 0, 0).applyQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); },
    begin() { n = 0; },
    /** Turned to the camera. */
    spot(kind: Fx, p: Vector3, size: number, c: Color, alpha: number, add: number, turn = 0, k = 0, seed = 0, tall = 1) { const s = Math.sin(turn) * size, o = Math.cos(turn) * size; A.copy(right).multiplyScalar(o).addScaledVector(up, s); B.copy(up).multiplyScalar(o * tall).addScaledVector(right, -s * tall); card(kind, p, A, B, c, alpha, add, k, seed); },
    throw(kind: Fx, p: Vector3, vx: number, vy: number, vz: number, size: number, life: number, c: Color, o: { grow?: number; fall?: number; drag?: number; spin?: number; turn?: number; add?: number; alpha?: number } = {}) {
      const b = bits[next = (next + 1) % LIVE]; b.kind = kind; b.p.copy(p); b.v.set(vx, vy, vz); b.age = 0; b.life = life; b.size = size; b.grow = o.grow ?? 0; b.fall = o.fall ?? 0; b.drag = o.drag ?? 0; b.spin = o.spin ?? 0; b.turn = o.turn ?? 0; b.color.copy(c); b.add = o.add ?? 0; b.alpha = o.alpha ?? 1;
    },
    /** Lives and draws what was thrown; `vz` = speed of the frame it lives in. */
    end(dt: number) {
      for (const b of bits) {
        if (b.age >= b.life) continue; b.age += dt; const k = b.age / b.life; if (k >= 1) continue; b.v.y -= b.fall * dt; const d = Math.exp(-b.drag * dt); b.v.multiplyScalar(d); b.p.addScaledVector(b.v, dt); b.turn += b.spin * dt;
        const pop = Math.min(1, b.age / 0.05), size = b.size * (1 + b.grow * (1 - (1 - k) * (1 - k))) * (0.4 + 0.6 * pop) * (b.kind === Fx.star || b.kind === Fx.drop ? 1 - Math.max(0, k - 0.7) / 0.3 : 1), al = b.alpha * (b.kind === Fx.puff ? 1 : 1 - Math.max(0, k - 0.6) / 0.4);
        if (b.kind === Fx.spark) { const l = b.v.length() || 1; A.copy(b.v).divideScalar(l).multiplyScalar(size * (1 + l * 0.16)); D.crossVectors(right, up); B.crossVectors(A, D).setLength(size * 0.22); card(b.kind, b.p, A, B, b.color, al, b.add, k, b.turn); }
        else this.spot(b.kind, b.p, size, b.color, al, b.add, b.kind === Fx.puff || b.kind === Fx.burst ? 0 : b.turn, b.kind === Fx.puff ? Math.max(0, k - 0.35) / 0.65 : k, b.turn);
      }
      g.instanceCount = n; mesh.visible = n > 0; for (const a of [P, U, W, C, K]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
    clear() { for (const b of bits) b.age = b.life = 0; n = 0; g.instanceCount = 0; },
    get count() { return n; },
  };
}
export const INKS = { violet: srgb('#C9C6FF'), light: srgb('#8FF4FF'), white: srgb('#FFFFFF'), cream: srgb('#FFF1D6'), orchid: srgb('#E79BD6'), smoke: srgb('#A79BC4'), soot: srgb('#5B4F78'), sweat: srgb('#BFD6FF'), blade: srgb('#F4E6CB'), brass: srgb('#E8B36A'), gold: srgb('#FFC02C') };
