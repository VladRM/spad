/**
 * The body of the little thief: all nodes of blender/drum_thief.py melted into one skinned mesh with a bone each, a plain one for the shadow, the panes of the stolen lantern
 * with the frightened light behind them, and the two flying ends of his scarf.
 */
import { Bone, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, ShaderMaterial, Skeleton, SkinnedMesh, SphereGeometry, Vector3, type Material } from 'three';
import { KINDS, makeBody } from '../../garzi/art/lantern-look.ts';
import { loadModel, srgb } from '../../joc/art/load.ts';

/** Node of the model -> bones made of it. 0 = right in the picture when he looks at us (x > 0), 1 = the mirrored one. */
const ONE = ['body', 'belly', 'back', 'wrap', 'head', 'cap', 'stem', 'hub', 'tongue', 'lamp'], PAIRS = ['vest', 'upper', 'fore', 'hand', 'thumb', 'leg', 'boot'], MANY: Record<string, string[]> = { blade: ['blade0', 'blade1'], finger: ['finger00', 'finger01', 'finger02', 'finger10', 'finger11', 'finger12'], nut: ['nut0', 'nut1'], screw: ['screw0', 'screw1'] };
const SHADOW = ['body', 'head', 'boot', 'lamp', 'hand', 'cap'];

export async function makeThiefBody() {
  const m = await loadModel('drum/thief'), cast = await loadModel('drum/cast-centipede'), root = new Object3D(), bones: Bone[] = [], bone: Record<string, Bone> = {}, T = new Vector3(), lo = new Vector3(), hi = new Vector3();
  const bag = () => ({ at: [] as number[], nor: [] as number[], col: [] as number[], kind: [] as number[], skin: [] as number[], index: [] as number[] }), solid = bag(), plain = bag();
  /** `from`: another model; `dy` moves it on its bone, and a second node may go into the same one. */
  const pour = (node: string, name: string, flip: boolean, from_ = m, dy = 0) => {
    let b = bone[name]; if (!b) { b = bone[name] = new Bone(); b.name = name; bones.push(b); root.add(b); } const id = bones.indexOf(b), s = flip ? -1 : 1; lo.setScalar(9); hi.setScalar(-9);
    from_.part(node).traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh) return; const g = mesh.geometry, p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, from = solid.at.length / 3, kind = Math.max(0, KINDS.indexOf((mesh.material as Material).name as 'paint'));
      for (let i = 0; i < p.count; i++) { solid.at.push(p.getX(i) * s, p.getY(i) + dy, p.getZ(i)); solid.nor.push(n.getX(i) * s, n.getY(i), n.getZ(i)); solid.col.push(c.getX(i), c.getY(i), c.getZ(i)); solid.kind.push(kind); solid.skin.push(id, 0, 0, 0); lo.min(T.fromBufferAttribute(p, i)); hi.max(T); }
      const ix = g.index!; for (let i = 0; i < ix.count; i += 3) solid.index.push(from + ix.getX(i), from + ix.getX(i + (flip ? 2 : 1)), from + ix.getX(i + (flip ? 1 : 2)));
    });
    if (!SHADOW.includes(node)) return; const q = new SphereGeometry(1, 7, 5), k = hi.clone().add(lo).multiplyScalar(0.5), h = hi.clone().sub(lo).multiplyScalar(0.47); q.scale(h.x, h.y, h.z).translate(k.x * s, k.y, k.z);
    const from = plain.at.length / 3; plain.at.push(...q.attributes.position.array); plain.nor.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) plain.skin.push(id, 0, 0, 0); for (const i of q.index!.array) plain.index.push(from + i);
  };
  for (const n of ONE) pour(n, n, false); for (const n of PAIRS) for (const s of [0, 1]) pour(n, n + s, s === 1); for (const n in MANY) for (const k of MANY[n]) pour(n, k, false); const bare = solid.index.length; pour('pbait', 'pbait', false);
  // the pot he throws is the very one the road draws; its lid sits a quarter above its middle
  pour('pot', 'ppot', false, cast); pour('lid', 'ppot', false, cast, 0.25);
  const melt = (b: ReturnType<typeof bag>) => {
    const g = new BufferGeometry(), n = b.at.length / 3, w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; const f = (a: number[], k: number) => new BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(b.at, 3)); g.setAttribute('normal', f(b.nor, 3)); if (b.col.length) { g.setAttribute('color', f(b.col, 3)); g.setAttribute('aKind', f(b.kind, 1)); } g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(b.skin), 4)); g.setAttribute('skinWeight', new BufferAttribute(w, 4)); g.setIndex(b.index); return g;
  };
  const cover = makeBody(), skeleton = new Skeleton(bones, bones.map(() => new Matrix4())), one = new Matrix4();
  const skin = (b: ReturnType<typeof bag>, mat: Material, name: string) => { const k = new SkinnedMesh(melt(b), mat); k.name = name; k.bind(skeleton, one); k.frustumCulled = false; root.add(k); return k; };
  const body = skin(solid, cover.material, 'thief_body'); body.receiveShadow = false;
  const shade = skin(plain, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 'thief_shadow'); shade.castShadow = true;
  const glass = makePanes(); let pane: Mesh | null = null; m.part('lampglass').traverse((o) => { if ((o as Mesh).isMesh) pane = o as Mesh; }); const panes = new Mesh(pane!.geometry, glass.material); panes.name = 'thief_light'; bone.lamp.add(panes);
  return { root, bone, body, shade, /** indices without what he throws, which comes last */ bare, triangles: (solid.index.length + plain.index.length) / 3 + 412, look: cover.uniforms, light: glass.uniforms };
}

/** The panes: behind them, wherever one looks from, a small drop of light with two frightened eyes. uFree 0 captive .. 1 it breaks out. */
function makePanes() {
  const uniforms = { uT: { value: 0 }, uPower: { value: 1 }, uFree: { value: 0 }, uShake: { value: 0 }, /** as the screen shows it, not linear */ uColor: { value: new Color() }, uDeep: { value: srgb('#1B2F6B').convertLinearToSRGB() } };
  const material = new ShaderMaterial({
    uniforms, toneMapped: false, vertexShader: 'varying vec3 vP, vE; void main() { vP = position; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP, vE; uniform float uT, uPower, uFree, uShake; uniform vec3 uColor, uDeep;
      void main() {
        vec3 to = vE, d = normalize(vP - vE); vec2 f = normalize(to.xz); vec2 side = vec2(f.y, -f.x);
        float k = -dot(vE.xz, f) / dot(d.xz, f); vec3 q = vE + d * k; vec2 p = vec2(dot(q.xz, side), q.y); // where the look meets the upright plane through the middle
        p.x += .018 * sin(uT * 21.) * uShake; p.y -= .012 * sin(uT * 4.3) - .03; float w = max(fwidth(p.y), .0015);
        float h = clamp((p.y + .02) / .20, 0., 1.), bend = .022 * sin(uT * 6. + h * 4.) * h; vec2 r = vec2(p.x - bend, p.y + .055); float tail = r.y > 0. ? pow(max(0., 1. - r.y / (.215 + .05 * uFree)), .72) : sqrt(max(0., 1. - r.y * r.y / .0085)); float size = .092 * (1. + .10 * sin(uT * 9.) + .5 * uFree), drop = abs(r.x) - size * tail; if (r.y > .22 + .05 * uFree || r.y < -.092) drop = max(drop, .02);
        float on = clamp(.5 - drop / w, 0., 1.) * step(.05, uPower), near = exp(-max(length(p * vec2(1., .8)) - .05, 0.) * (6. - 3. * uFree));
        vec3 c = mix(uDeep * (.55 + .45 * uPower), uColor, clamp(near * uPower, 0., 1.)); c = mix(c, vec3(1.), .55 * smoothstep(.12, .0, length(p + vec2(0., .02))) * min(uPower, 1.3));
        c = mix(c, mix(uColor, vec3(1.), .82), on);
        vec2 e = vec2(abs(p.x - bend * .3) - .034, p.y + .052); float eye = clamp(.5 - (length(e / vec2(1., 1.5)) - .0135) / w, 0., 1.); c = mix(c, vec3(.07, .12, .34), eye * on * (1. - uFree)); float mouth = clamp(.5 - (length((p - vec2(bend * .3, -.092)) / vec2(1.3, 1.)) - .010) / w, 0., 1.); c = mix(c, vec3(.07, .12, .34), mouth * on * (1. - uFree));
        float a = atan(vP.x, vP.z) * .9549; float edge = smoothstep(.36, .49, abs(fract(a) - .5)); c *= 1. - .35 * edge; c += vec3(.55, .65, .85) * .22 * smoothstep(.05, .02, abs(fract(a) - .30 - vP.y * .25));
        c = mix(c, vec3(.72, .97, 1.), uFree * .6); gl_FragColor = linearToOutputTexel(vec4(pow(max(c, 0.), vec3(2.2)), 1.));
      }`,
  });
  return { material, uniforms };
}

/** The two ends of the scarf: chains of points that fall, fly in the wind and are drawn as ribbons. */
export function makeScarf() {
  const N = 7, LONG = [0.95, 0.7], WIDE = 0.12, B = new Vector3(), C = new Vector3(), D = new Vector3();
  const tails = LONG.map(() => Array.from({ length: N }, () => ({ p: new Vector3(), o: new Vector3() }))), at = new BufferAttribute(new Float32Array(2 * N * 3 * 3), 3), nor = new BufferAttribute(new Float32Array(2 * N * 3 * 3), 3), col = new Float32Array(2 * N * 3 * 3), ix: number[] = []; at.setUsage(DynamicDrawUsage); nor.setUsage(DynamicDrawUsage);
  const orchid = srgb('#C65AAE'), dark = srgb('#8E3A86'), cream = srgb('#F4E6CB'), c = new Color();
  for (let t = 0; t < 2; t++) for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const v = (t * N + i) * 3 + k; c.copy(i === N - 2 ? cream : t ? dark : orchid).toArray(col, v * 3); if (i < N - 1 && k < 2) ix.push(v, v + 1, v + 4, v, v + 4, v + 3); }
  const g = new BufferGeometry(); g.setAttribute('position', at); g.setAttribute('normal', nor); g.setAttribute('color', new BufferAttribute(col, 3)); g.setIndex(ix);
  const mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.9, emissive: '#C65AAE', emissiveIntensity: 0.12 })); mesh.name = 'thief_scarf'; mesh.frustumCulled = false; let fresh = true;
  return {
    mesh, reset() { fresh = true; },
    /** root of the tails in the world, `out` = away from the body, `wind` = speed of the air there, scale of him now. */
    update(from: Vector3, out: Vector3, wind: Vector3, scale: number, t: number, dt: number) {
      const h = Math.min(dt, 0.034), n = 2;
      for (let q = 0; q < 2; q++) {
        const line = tails[q], len = LONG[q] * scale / (N - 1);
        if (fresh) line.forEach((s, i) => { s.p.copy(from).addScaledVector(out, len * i); s.o.copy(s.p); });
        for (let step = 0; step < n && h > 0; step++) {
          for (let i = 1; i < N; i++) { const s = line[i], k = i / N, e = h / n; B.subVectors(s.p, s.o).multiplyScalar(0.94); if (B.length() > 0.5) B.setLength(0.5); s.o.copy(s.p); s.p.add(B); const f = Math.sin(t * 15 - i * 1.25 + q * 1.9) * 0.55 * wind.length(); s.p.x += (wind.x + f * 0.35) * e * e * 34 * (0.5 + k); s.p.y += (wind.y - 0.55 + f) * e * e * 34 * (0.5 + k); s.p.z += wind.z * e * e * 34 * (0.5 + k); }
          line[0].p.copy(from).addScaledVector(out, 0.02 * scale); line[0].p.y += (q ? -0.05 : 0.03) * scale; for (let turn = 0; turn < 3; turn++) for (let i = 1; i < N; i++) { const a = line[i - 1].p, s = line[i].p; B.subVectors(s, a); const l = B.length() || 1e-5; s.copy(a).addScaledVector(B, len / l); }
        }
        // where he goes, they go: only the way relative to him is left to the wind
        for (let i = 0; i < N; i++) {
          const a = line[Math.max(0, i - 1)].p, b = line[Math.min(N - 1, i + 1)].p; B.subVectors(b, a).normalize(); C.set(0, 1, 0).addScaledVector(B, -B.y); if (C.lengthSq() < 0.05) C.set(0, 0, 1).addScaledVector(B, -B.z); C.normalize(); const tw = Math.sin(t * 9 - i * 0.9 + q) * 0.7; D.crossVectors(B, C); C.multiplyScalar(Math.cos(tw)).addScaledVector(D, Math.sin(tw)); D.crossVectors(B, C);
          const wide = WIDE * scale * (0.55 + 0.6 * Math.sqrt(i / (N - 1))), v = (q * N + i) * 3, s = line[i].p, notch = i === N - 1 ? len * 0.75 : 0;
          for (let k = 0; k < 3; k++) { const y = (1 - k) * wide, z = k === 1 ? -notch : notch * 0.3; at.setXYZ(v + k, s.x + C.x * y + B.x * z, s.y + C.y * y + B.y * z, s.z + C.z * y + B.z * z); nor.setXYZ(v + k, D.x, D.y, D.z); }
        }
      }
      fresh = false; at.needsUpdate = nor.needsUpdate = true;
    },
    /** All points move along (he flies with the hero). */
    carry(x: number, y: number, z: number) { for (const l of tails) for (const s of l) { s.p.x += x; s.p.y += y; s.p.z += z; s.o.x += x; s.o.y += y; s.o.z += z; } },
  };
}
