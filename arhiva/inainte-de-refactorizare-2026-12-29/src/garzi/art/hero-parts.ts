/**
 * What the hero of the duels is made of: bones, blade of light, shield of light, cape, dust. Grown out of src/act/art/hero.ts (not exported there); new here:
 * rewards that are not worn cost nothing, a plume that bends, a cape that survives somersaults and spins, dust under his feet, no light (the picture owns the only one).
 */
import { AdditiveBlending, Bone, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, GreaterDepth, Group, InstancedBufferAttribute, InstancedMesh, LessEqualDepth, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, Skeleton, SkinnedMesh, Vector3, type Material, type Object3D } from 'three';
import { bump, clamp01, damp, ease, srgb, type Model } from '../../joc/art/load.ts';
import { BLADE, COLORS } from '../../joc/view/frame.ts';

const TAU = Math.PI * 2, DOWN = new Vector3(0, -1, 0);
export const lim = (x: number, m: number) => Math.max(-m, Math.min(m, x));

// ───────────────────────── bones
/** One skinned mesh per material, every vertex on one bone: few draw calls whatever the number of nodes. Only the crest bends: its top follows the bone `plume`. `only` leaves out what he does not wear. */
export function fuse(m: Model, body: Group) {
  const bone: Record<string, Bone> = {}, bones: Bone[] = [], lots = new Map<string, { mat: Material; list: [BufferGeometry, number][]; count: number; faces: number; parts: [number, number, string][] }>();
  for (const name of m.names) { const b = new Bone(); b.name = name; b.position.copy(m.rest(name)); b.rotation.order = 'YXZ'; bone[name] = b; bones.push(b); }
  const plume = bone.plume = new Bone(), soft = m.names.indexOf('crest'); plume.position.copy(m.rest('crest')); bone.head.add(plume); bones.push(plume); const tips: { g: BufferGeometry; full: Uint16Array; parts: [number, number, string][] }[] = [];
  m.names.forEach((name, i) => {
    const o = m.part(name), up = o.parent; (up && up !== m.root && bone[up.name] ? bone[up.name] : body).add(bone[name]);
    for (const x of [o, ...o.children.filter((y) => y.userData.piece)]) {
      const mesh = x as Mesh; if (!mesh.isMesh) continue; const mat = mesh.material as Material, l = lots.get(mat.name) ?? { mat, list: [], count: 0, faces: 0, parts: [] };
      l.list.push([mesh.geometry, i]); l.count += mesh.geometry.attributes.position.count; l.faces += mesh.geometry.index!.count; lots.set(mat.name, l);
    }
  });
  const skeleton = new Skeleton(bones, bones.map(() => new Matrix4())), one = new Matrix4(); let paint: MeshStandardMaterial | null = null;
  for (const [name, { mat, list, count, faces, parts }] of lots) {
    const P = new Float32Array(count * 3), Q = new Float32Array(count * 3), C = new Float32Array(count * 3), J = new Uint8Array(count * 4), W = new Float32Array(count * 4), X = new Uint16Array(faces); let o = 0, f = 0;
    for (const [g, b] of list) {
      const { position: a, normal: h, color: c } = g.attributes, x = g.index!; let lo = 9, hi = 0; if (b === soft) for (let i = 0; i < a.count; i++) { const d = Math.hypot(a.getY(i), a.getZ(i)); lo = Math.min(lo, d); hi = Math.max(hi, d); }
      parts.push([f, x.count, m.names[b]]);
      for (let i = 0; i < x.count; i++) X[f++] = x.getX(i) + o;
      for (let i = 0; i < a.count; i++, o++) { P.set([a.getX(i), a.getY(i), a.getZ(i)], o * 3); Q.set([h.getX(i), h.getY(i), h.getZ(i)], o * 3); C.set([c.getX(i), c.getY(i), c.getZ(i)], o * 3); J[o * 4] = b; W[o * 4] = 1; if (b === soft) { const k = clamp01((Math.hypot(a.getY(i), a.getZ(i)) - lo) / (hi - lo)); J[o * 4 + 1] = bones.length - 1; W[o * 4 + 1] = k; W[o * 4] = 1 - k; } }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(Q, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setAttribute('skinIndex', new BufferAttribute(J, 4)); g.setAttribute('skinWeight', new BufferAttribute(W, 4)); g.setIndex(new BufferAttribute(X.slice(), 1)); tips.push({ g, full: X, parts });
    const own = mat.clone(); own.onBeforeCompile = mat.onBeforeCompile; if (name === 'paint') paint = own as MeshStandardMaterial;                 // his own copy: it can light up, and it never switches between skinned and plain
    const s = new SkinnedMesh(g, own); s.name = `hero_${name}`; s.frustumCulled = false; s.castShadow = name === 'paint'; s.receiveShadow = name !== 'glow'; body.add(s); s.bind(skeleton, one);
  }
  const only = (hidden: ReadonlySet<string>) => { for (const { g, full, parts } of tips) { const X = g.index!.array as Uint16Array; let f = 0; for (const [from, count, name] of parts) if (!hidden.has(name)) { X.set(full.subarray(from, from + count), f); f += count; } g.setDrawRange(0, f); g.index!.needsUpdate = true; } };
  return { bone, paint: paint!, only };
}
/** Places two hanging segments from `from` to `to`, the middle joint on the side of `pole`. Too far: both stretch, like a telescope. */
export function makeBones() {
  const d = new Vector3(), side = new Vector3(), mid = new Vector3();
  return (from: Vector3, to: Vector3, l1: number, l2: number, pole: Vector3, upper: Object3D, lower: Object3D) => {
    d.copy(to).sub(from); const l = Math.max(1e-3, d.length()), k = Math.max(1, l / ((l1 + l2) * 0.985)), p = l1 * k, r = l2 * k; d.divideScalar(l);
    const x = (l * l + p * p - r * r) / (2 * l); side.copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
    mid.copy(from).addScaledVector(d, x).addScaledVector(side, Math.sqrt(Math.max(0, p * p - x * x)));
    upper.position.copy(from); upper.quaternion.setFromUnitVectors(DOWN, d.copy(mid).sub(from).normalize()); upper.scale.y = k;
    lower.position.copy(mid); lower.quaternion.setFromUnitVectors(DOWN, d.copy(to).sub(mid).normalize()); lower.scale.y = k;
  };
}
const _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _m = new Matrix4();
/** Turns a hanging segment about its own axis so that its front looks where the foot looks. */
export function face(o: Object3D, foot: Quaternion) {
  _y.set(0, 1, 0).applyQuaternion(o.quaternion); _z.set(0, 0.35, 1).applyQuaternion(foot); _z.addScaledVector(_y, -_z.dot(_y)); if (_z.lengthSq() < 1e-4) return;
  _z.normalize(); _x.crossVectors(_y, _z); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
/** A fist around a handle along `d`; its back towards the elbow. */
export function grab(o: Object3D, at: Vector3, d: Vector3, elbow: Vector3) {
  _z.copy(elbow).sub(at); _z.addScaledVector(d, -_z.dot(d)); if (_z.lengthSq() < 1e-5) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(d, _z); o.position.copy(at); o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, d, _z));
}

// ───────────────────────── the blade
/** Along +y from the origin: a faceted core, a halo that always faces the camera, a faint one that shows through whatever covers it, sparks that gather for the special. `hot` 0..1: white and wide for an instant, when a blow lands. */
export function makeBlade() {
  const root = new Group(), rows = [[0, 0.07], [0.08, 0.112], [BLADE - 0.27, 0.1], [BLADE, 0]], sec = [[1, 0], [0.42, 1], [-0.42, 1], [-1, 0], [-0.42, -1], [0.42, -1]];
  const pos: number[] = [], col: number[] = [], white = srgb('#FFFFFF'), side = srgb('#45DDF7'), dark = srgb('#1FB4E4');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
    const k = (j + 1) % 6, P = (r: number, c: number) => [sec[c][0] * rows[r][1], rows[r][0], sec[c][1] * 0.036 * (rows[r][1] / 0.112)], tone = j === 1 || j === 4 ? white : j < 2 || j > 4 ? side : dark;
    for (const v of [P(i, j), P(i, k), P(i + 1, k), P(i, j), P(i + 1, k), P(i + 1, j)]) { pos.push(...v); col.push(tone.r, tone.g, tone.b); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  const steel = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide }), core = new Mesh(g, steel); core.frustumCulled = false; root.add(core);
  const boost = { value: 1 }, time = { value: 0 }, len = { value: BLADE }, wide = { value: 1 };
  const halo = (depthFunc: typeof LessEqualDepth | typeof GreaterDepth, k: number) => new ShaderMaterial({
    transparent: true, depthWrite: false, depthFunc, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide, toneMapped: false,
    uniforms: { boost, time, len, wide, k: { value: k }, tint: { value: srgb(COLORS.light) } },
    // position.x = side, position.y = 0 or 1 = end; the strip is laid out on the screen around the two ends of the blade
    vertexShader: `varying vec2 q; varying float L; uniform float len, wide;
      void main() {
        vec4 a = modelViewMatrix * vec4(0., 0., 0., 1.), b = modelViewMatrix * vec4(0., len, 0., 1.); vec2 d = b.xy / -b.z - a.xy / -a.z; float l = length(d); d = l > 1e-4 ? d / l : vec2(0., 1.);
        L = l * -.5 * (a.z + b.z); float W = .62 * wide; vec4 p = position.y > .5 ? b : a; p.xy += (d * (position.y * 2. - 1.) + vec2(-d.y, d.x) * position.x) * W; p.z += .05;
        q = vec2(position.x * W, position.y > .5 ? L + W : -W); gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `varying vec2 q; varying float L; uniform float boost, time, k, wide, len; uniform vec3 tint;
      void main() {
        float w = .1 * wide * clamp((1. - q.y / max(L, .01)) * len / .27, 0., 1.), x = max(abs(q.x) - w, 0.), y = max(max(-q.y, q.y - L), 0.), d = length(vec2(x, y)) / wide;
        float near = exp(-d * 26.), far = exp(-d * 9.), edge = smoothstep(.5, .1, d) * smoothstep(-.45, .02, q.y / wide);
        float run = .5 + .5 * sin(q.y * 7. - time * 9.), core = d > 0. ? 0. : exp(-q.x * q.x * 700. / wide);
        vec3 c = mix(tint * vec3(.45, .85, 1.), tint, near) * (near * .5 + far * .17 * (.9 + .2 * run)) * boost + core * vec3(.35, .3, .28) * boost;
        gl_FragColor = vec4(c * edge * k, near * .45 * edge * k);
        #include <colorspace_fragment>
      }`,
  });
  const quad = new BufferGeometry(); quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const front = new Mesh(quad, halo(LessEqualDepth, 1)), through = new Mesh(quad, halo(GreaterDepth, 0.4)); front.renderOrder = 5; through.renderOrder = 6; front.frustumCulled = through.frustumCulled = false; root.add(front, through);
  const COUNT = 26, sparks = new InstancedMesh(new OctahedronGeometry(0.03).scale(0.7, 1.7, 0.7), new MeshBasicMaterial({ color: srgb('#D8FCFF'), blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }), COUNT), M = new Matrix4(), at = new Vector3(), one = new Quaternion(), size = new Vector3(), dice = (i: number, k: number) => Math.abs(Math.sin(i * 12.99 + k * 78.2) * 43758.5) % 1;
  sparks.frustumCulled = false; root.add(sparks);
  const out = {
    root, length: BLADE as number,
    /** grow 0..1: the blade of the special; long: share added to its length in a blow. */
    update(t: number, grow: number, worn: boolean, hot: number, long: number, warm: boolean) {
      const beat = 1 + 0.03 * Math.sin(t * 31) * grow; out.length = BLADE * (1 + 0.62 * grow + long) * beat; time.value = t; len.value = out.length; wide.value = 1 + 1.15 * grow + 0.5 * hot; const fat = 1 + 0.8 * grow + 0.35 * hot; core.scale.set(fat, out.length / BLADE, fat); steel.color.setScalar(1 + 1.2 * hot);
      boost.value = (worn ? 1.4 : 1) + 0.7 * grow + 0.9 * hot;
      sparks.visible = worn || grow > 0.04 || warm; if (!sparks.visible) return; sparks.count = grow > 0.04 ? COUNT : 14;
      for (let i = 0; i < sparks.count; i++) {
        const gather = grow > 0.04 && (i >= 14 || !worn), k = (t * (gather ? 1.5 : 0.42) + (gather ? dice(i, 1) : i / 14)) % 1, a = gather ? dice(i, 2) * TAU + k * 2.5 : t * 5 + i * 2.4, r = gather ? 1.5 * (1 - k) ** 1.6 + 0.05 : 0.17 + 0.05 * Math.sin(i * 1.7 + t * 3);
        sparks.setMatrixAt(i, M.compose(at.set(Math.cos(a) * r, (gather ? dice(i, 3) * 0.9 + 0.08 : k) * out.length, Math.sin(a) * r), one, size.setScalar(gather ? 1.7 * k * Math.min(1, grow * 3) : 0.35 + 0.9 * bump(k))));
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
  return out;
}

// ───────────────────────── the energy shield
/** A bowl of six-sided facets that grows cell by cell from the crossed arms. `hit`: something struck it. `bash` 0..1: it is thrown forwards, opens like a flower and is gone. */
export function makeShield() {
  const R = 1.38, s = 0.2, pos: number[] = [], mid: number[] = [], info: number[] = []; const z = (x: number, y: number) => 0.42 * (x * x + y * y) / (R * R) - 0.14;
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 7; j++) {
    const cx = i * s * 1.5, cy = (j + (i & 1 ? 0.5 : 0)) * s * Math.sqrt(3); if (Math.hypot(cx, cy) > R - s * 0.55) continue;
    const rnd = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5) % 1, c = [cx, cy, z(cx, cy) - 0.028];
    for (let k = 0; k < 6; k++) {
      const p = (n: number) => { const x = cx + Math.cos(n * Math.PI / 3) * s * 0.97, y = cy + Math.sin(n * Math.PI / 3) * s * 0.97; return [x, y, z(x, y)]; }, tone = 0.5 + 0.5 * Math.sin(k * 1.047 + 0.6);
      for (const [v, e] of [[c, 0], [p(k), 1], [p(k + 1), 1]] as [number[], number][]) { pos.push(...v); mid.push(...c); info.push(e, rnd, tone); }
    }
  }
  const g = new BufferGeometry(); for (const [n, d] of [['position', pos], ['mid', mid], ['info', info]] as const) g.setAttribute(n, new BufferAttribute(new Float32Array(d), 3));
  const u = { time: { value: 0 }, rise: { value: 0 }, alpha: { value: 0 }, energy: { value: 1 }, burst: { value: 0 }, hit: { value: 0 } };
  const mesh = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: u,
    vertexShader: `attribute vec3 mid, info; uniform float time, rise, burst, hit; varying vec3 vI; varying vec2 vP; varying float vR, vPop;
      void main() {
        float r = length(mid.xy) / ${R.toFixed(2)}; vI = info; vP = position.xy; vR = length(position.xy) / ${R.toFixed(2)};
        float pop = clamp((rise * 1.9 - r) / .55, 0., 1.); vPop = pop; pop = 1. + 2.4 * pow(pop - 1., 3.) + 1.4 * pow(pop - 1., 2.);              // each cell jumps a little too far
        vec3 l = (position - mid) * max(pop, 0.) * (1. - burst * .75), c = mid; c.z -= hit * .1 * (1. - r) * -1.; c.xy *= mix(.55, 1., clamp(pop, 0., 1.));
        if (burst > 0.) { float a = burst * (5. + 9. * info.y), s = sin(a), k = cos(a); l.xz = mat2(k, s, -s, k) * l.xz; l.xy = mat2(k, s, -s, k) * l.xy; c += vec3(normalize(mid.xy + .01) * (1. + info.y) * 1.1, (info.y - .7) * 1.4) * burst; c.y -= burst * burst * 1.1; }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(c + l, 1.);
      }`,
    fragmentShader: `uniform float time, alpha, energy, burst, hit, rise; varying vec3 vI; varying vec2 vP; varying float vR, vPop;
      void main() {
        float line = smoothstep(.84, .94, vI.x), rim = smoothstep(.7, 1.05, vR), wave = pow(.5 + .5 * sin(vR * 9. - time * 5.), 6.), low = 1. - energy;
        float d = min(abs(vP.x - vP.y), abs(vP.x + vP.y)) * .7071, far = max(abs(vP.x), abs(vP.y)), X = (smoothstep(.05, .03, d) + .3 * exp(-d * 15.)) * smoothstep(.98, .3, far) * smoothstep(.12, .42, far);
        float a = atan(vP.y, vP.x) + .5 * sin(vR * 17. + 2.) * vR + .22 * sin(vR * 41.), web = abs(fract(a * 1.432 + .5 * sin(floor(vR * 5.) * 7.)) - .5), ring = abs(fract(vR * 5. + .3 * sin(a * 7.)) - .5);
        float crack = max(smoothstep(.05, .015, web * vR), smoothstep(.07, .02, ring) * step(.55, fract(sin(floor(a * 1.432) * 12.9 + floor(vR * 5.) * 4.1) * 43.7))) * smoothstep(low * 1.25, low * 1.25 - .25, vR) * step(.12, low);
        float dead = step(vI.y, low * 1.1 - .35) * (.5 + .5 * sin(time * 40. + vI.y * 50.));
        vec3 c = vec3(.04, .30, .55) * (.02 + .24 * vI.z * vI.z) + vec3(.2, .8, 1.) * (line * .42 + rim * .08 + wave * .035) + vec3(.4, .9, 1.) * X * .75 + vec3(.9, 1., 1.) * crack * .85;
        c *= 1. - .6 * dead; c += vec3(.5, .9, 1.) * (1. - vPop) * .6 + vec3(.5, .9, 1.) * hit * .35 * (1. - vR); c += vec3(.1, .5, .8) * step(.001, burst) * .35;
        float o = (.03 + .06 * vI.z + line * .25 + rim * .06 + X * .3 + crack * .5) * (1. - .5 * dead);
        gl_FragColor = vec4(c, o) * alpha * step(.001, vPop);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; let away = false;
  return {
    mesh,
    update(t: number, since: number, hit: number, bash: number, dt: number, warm: boolean) {
      const on = since >= 0, thrown = bash > 0.002; u.hit.value = hit; u.time.value = t; u.burst.value = thrown ? 0.55 * bash * bash : 0; u.rise.value = on && !thrown ? clamp01(since / 0.12) : 1;
      if (away && !thrown) u.alpha.value = 0; away = thrown; u.alpha.value = thrown ? 1.5 * (1 - bash * bash) : on ? 1 : damp(u.alpha.value, 0, 22, dt); mesh.visible = u.alpha.value > 0.02 || warm; mesh.scale.setScalar(thrown ? 1 + 0.55 * bash : on ? 1 : 0.7 + 0.3 * Math.min(1, u.alpha.value));
    },
  };
}

// ───────────────────────── the cape
/** Cloth of ROWS x COLS points hung on the shoulders. It lives in the world, so his own movement makes it fly; a steady wind keeps it off his back. */
export function makeCape() {
  const ROWS = 11, COLS = 7, COUNT = ROWS * COLS, LONG = 0.88, x = new Float32Array(COUNT * 3), old = new Float32Array(COUNT * 3), links: number[] = [], rest: number[] = [];
  const flat = (i: number, j: number) => { const f = i / (ROWS - 1), c = j / (COLS - 1) * 2 - 1; return [c * (0.2 + 0.24 * f ** 0.8), -f * LONG * (1 - 0.1 * (1 - Math.abs(c)) * (f > 0.95 ? 1 : 0)), 0.03 * Math.cos(c * 1.6)]; };
  const link = (i: number, j: number, k: number, l: number) => { if (k >= ROWS || l >= COLS) return; const p = flat(i, j), q = flat(k, l); links.push((i * COLS + j) * 3, (k * COLS + l) * 3); rest.push(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); };
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) { link(i, j, i + 1, j); if (i) link(i, j, i, j + 1); if (i % 2 === 0) link(i, j, i + 2, j); if (i) link(i, j, i, j + 2); }
  const g = new BufferGeometry(), P = new Float32Array(COUNT * 3), Q = new Float32Array(COUNT * 3), idx: number[] = [];
  for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < COLS - 1; j++) { const a = i * COLS + j; idx.push(a, a + COLS, a + 1, a + 1, a + COLS, a + COLS + 1); }
  g.setAttribute('position', new BufferAttribute(P, 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(Q, 3).setUsage(DynamicDrawUsage)); g.setIndex(idx);
  const mesh = new Mesh(g, new MeshStandardMaterial({ color: srgb(COLORS.cape).multiplyScalar(0.8), roughness: 0.75, side: DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const v = new Vector3(), was = new Vector3(), at = new Vector3(), back = new Vector3(), vel = new Vector3(), flow = new Vector3(), wide = new Vector3(), balls = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()], SIZE = [0.32, 0.27, 0.3, 0.15, 0.15]; let ready = false;
  return {
    mesh,
    update(chest: Object3D, hips: Object3D, head: Object3D, elbow: Object3D, fist: Object3D, root: Object3D, mirror: number, speed: number, t: number, dt: number) {
      const co = Math.cos(root.rotation.y), si = Math.sin(root.rotation.y);
      for (let j = 0; j < COLS; j++) {                                           // pinned under the scarf, around the back of the neck
        const c = j / (COLS - 1) * 2 - 1; v.set(c * 0.225 * mirror, 0.345 - 0.03 * Math.abs(c), 0.235 - 0.13 * c * c).applyMatrix4(chest.matrixWorld); const o = j * 3;
        if (ready && Math.abs(v.x - x[o]) + Math.abs(v.z - x[o + 2]) > 2.5) ready = false; x[o] = old[o] = v.x; x[o + 1] = old[o + 1] = v.y; x[o + 2] = old[o + 2] = v.z;
      }
      if (!ready) { for (let i = 1; i < ROWS; i++) for (let j = 0; j < COLS; j++) { const o = (i * COLS + j) * 3, f = i / ROWS; x[o] = old[o] = x[j * 3] + (-0.6 * co + 0.4 * si) * f; x[o + 1] = old[o + 1] = x[j * 3 + 1] - 0.7 * f; x[o + 2] = old[o + 2] = x[j * 3 + 2] + (0.6 * si + 0.4 * co) * f; } ready = true; }
      const px = root.position.x, py = root.position.y, pz = root.position.z, cx = px - at.x, cy = (py - at.y) * 0.8, cz = pz - at.z; at.copy(root.position);      // it travels along with him and the air that meets him (vel, below) blows it out: so it never overtakes him when he brakes
      if (ready && Math.abs(cx) + Math.abs(cz) < 1.2) for (let o = COLS * 3; o < COUNT * 3; o += 3) { x[o] += cx; old[o] += cx; x[o + 1] += cy; old[o + 1] += cy; x[o + 2] += cz; old[o + 2] += cz; }
      balls[0].set(0, 0.17, 0).applyMatrix4(chest.matrixWorld); balls[1].set(0, -0.08, 0).applyMatrix4(hips.matrixWorld); balls[2].set(0, 0.2, 0).applyMatrix4(head.matrixWorld); balls[3].setFromMatrixPosition(elbow.matrixWorld); balls[4].setFromMatrixPosition(fist.matrixWorld);
      back.setFromMatrixColumn(chest.matrixWorld, 2).normalize(); back.y *= ease((0.3 - v.setFromMatrixColumn(chest.matrixWorld, 1).normalize().y) / 0.5); back.normalize();                                 // upright it is the back; in a somersault it turns with him
      // Where the cape would like to hang: a flat sheet along the air that meets him. Pulling softly towards it keeps the cloth open, whatever he does.
      if (dt > 0) { const x1 = lim((px - was.x) / dt, 9), y1 = lim((py - was.y) / dt, 7), z1 = lim((pz - was.z) / dt, 9), k = 1 - Math.exp((x1 * x1 + z1 * z1 > vel.x * vel.x + vel.z * vel.z ? -22 : -5) * dt); vel.x += (x1 - vel.x) * k; vel.y += (y1 - vel.y) * (1 - Math.exp(-14 * dt)); vel.z += (z1 - vel.z) * k; } was.copy(root.position);      // a gust takes it at once and lets go slowly
      const calm = 1 - 0.8 * clamp01(speed / 3); flow.set(-2.1 * co * calm - vel.x * 0.75, -2.3 - vel.y * 0.45, 2.1 * si * calm - vel.z * 0.75); const into = flow.dot(back); if (into < 0.7) flow.addScaledVector(back, 0.7 - into); else if (into > 4.5) flow.addScaledVector(back, 4.5 - into); flow.normalize(); wide.crossVectors(back, flow).normalize();
      const steps = dt > 0 ? Math.min(4, Math.ceil(dt / 0.0125)) : 0, h = steps ? dt / steps : 0, hh = h * h, fast = clamp01((Math.hypot(vel.x, vel.y, vel.z) - 1) / 5), PULL = 90 + 330 * fast, keep = Math.exp(-(7 + 9 * fast) * h);
      for (let s = 0; s < steps; s++) {
        const gust = 1 + 0.35 * Math.sin(t * 1.3) + 0.2 * Math.sin(t * 3.1), wx = -10.5 * gust * (1 - 0.8 * clamp01(speed / 3)), wz = 7 * gust;
        for (let i = 1; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
          const o = (i * COLS + j) * 3, f = Math.sin(t * 6.5 - i * 0.75 + j * 0.5) * 5, q = i / (ROWS - 1), c = (j / (COLS - 1) * 2 - 1) * (0.2 + 0.26 * q), m = 3 * (COLS >> 1), ax = wx * 0.3 + f * 0.5, az = wz * 0.3 + f;
          const gx = (x[m] + flow.x * LONG * q + wide.x * c - x[o]) * PULL, gy = (x[m + 1] + flow.y * LONG * q + wide.y * c - x[o + 1]) * PULL, gz = (x[m + 2] + flow.z * LONG * q + wide.z * c - x[o + 2]) * PULL;
          const nx = x[o] + (x[o] - old[o]) * keep + (ax * co + az * back.x + gx) * hh, ny = x[o + 1] + (x[o + 1] - old[o + 1]) * keep + (-3 + 2.5 * Math.sin(t * 5 - i * 0.9) + gy) * hh, nz = x[o + 2] + (x[o + 2] - old[o + 2]) * keep + (-ax * si + az * back.z + gz) * hh;
          old[o] = x[o]; old[o + 1] = x[o + 1]; old[o + 2] = x[o + 2]; x[o] = nx; x[o + 1] = ny; x[o + 2] = nz;
        }
        for (let it = 0; it < 4; it++) {
          for (let k = 0; k < rest.length; k++) {
            const a = links[k * 2], b = links[k * 2 + 1], dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, e = (l - rest[k]) / l, wa = a < COLS * 3 ? 0 : b < COLS * 3 ? 1 : 0.5, wb = b < COLS * 3 ? 0 : 1 - wa;
            x[a] += dx * e * wa; x[a + 1] += dy * e * wa; x[a + 2] += dz * e * wa; x[b] -= dx * e * wb; x[b + 1] -= dy * e * wb; x[b + 2] -= dz * e * wb;
          }
        }
        for (let o = COLS * 3; o < COUNT * 3; o += 3) {
          for (let k = 0; k < 5; k++) { const c = balls[k], dx = x[o] - c.x, dy = x[o + 1] - c.y, dz = x[o + 2] - c.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz), r = SIZE[k]; if (l < r && l > 1e-4) { const e = (r - l) / l; x[o] += dx * e; x[o + 1] += dy * e; x[o + 2] += dz * e; } }
          const deep = (x[o] - balls[0].x) * back.x + (x[o + 1] - balls[0].y) * back.y + (x[o + 2] - balls[0].z) * back.z; if (deep < 0.1) { x[o] += back.x * (0.1 - deep); x[o + 1] += back.y * (0.1 - deep); x[o + 2] += back.z * (0.1 - deep); }      // stays behind the shoulders
          if (x[o + 1] < 0.04) x[o + 1] = 0.04;
        }
      }
      for (let o = 0; o < COUNT * 3; o += 3) { const dx = x[o] - px, dz = x[o + 2] - pz; P[o] = dx * co - dz * si; P[o + 1] = x[o + 1] - py; P[o + 2] = dx * si + dz * co; }
      for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
        const o = (i * COLS + j) * 3, l = j ? o - 3 : o, r = j < COLS - 1 ? o + 3 : o, u = i ? o - COLS * 3 : o, d = i < ROWS - 1 ? o + COLS * 3 : o, ax = P[r] - P[l], ay = P[r + 1] - P[l + 1], az = P[r + 2] - P[l + 2], bx = P[u] - P[d], by = P[u + 1] - P[d + 1], bz = P[u + 2] - P[d + 2];
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, n = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; Q[o] = nx / n; Q[o + 1] = ny / n; Q[o + 2] = nz / n;
      }
      g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
    },
  };
}

// ───────────────────────── dust
/** Round puffs that a foot throws up. World space, one draw call. */
export function makeDust() {
  const COUNT = 28, at = new Float32Array(COUNT * 3), v = new Float32Array(COUNT * 3), age = new Float32Array(COUNT).fill(9), life = new Float32Array(COUNT).fill(1), size = new Float32Array(COUNT), A = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(DynamicDrawUsage), B = new InstancedBufferAttribute(new Float32Array(COUNT * 2), 2).setUsage(DynamicDrawUsage);
  const g = new PlaneGeometry(2, 2); g.setAttribute('puff', A); g.setAttribute('look', B);
  const mesh = new InstancedMesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 puff; attribute vec2 look; varying vec2 q, w; void main() { q = position.xy; w = look; vec4 p = viewMatrix * vec4(puff.xyz, 1.); p.xy += position.xy * puff.w; p.z += puff.w * .5; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 q, w;
      void main() {
        float a = atan(q.y, q.x), r = length(q) * (1. + .09 * sin(a * 5. + w.y * 17.) + .06 * sin(a * 3. - w.y * 31.)); if (r > 1.) discard;
        vec3 n = vec3(q, sqrt(1. - min(r * r, 1.))); float lit = clamp(dot(n, normalize(vec3(-.5, .8, .45))) * .6 + .5, 0., 1.);
        gl_FragColor = vec4(mix(vec3(.30, .27, .42), vec3(.86, .80, .78), smoothstep(.2, .85, lit)), smoothstep(1., .72, r) * smoothstep(0., .5, w.x) * .72);
        #include <colorspace_fragment>
      }`,
  }), COUNT); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; let next = 0, live = 0; const one = new Matrix4(); for (let i = 0; i < COUNT; i++) mesh.setMatrixAt(i, one);
  return {
    mesh,
    puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, big: number, secs: number) { const i = next, o = i * 3; next = (next + 1) % COUNT; at[o] = x; at[o + 1] = y; at[o + 2] = z; v[o] = vx; v[o + 1] = vy; v[o + 2] = vz; age[i] = 0; life[i] = secs; size[i] = big; live = 1; },
    update(dt: number, warm: boolean) {
      mesh.visible = live > 0 || warm; if (!live) return; live = 0; const slow = Math.exp(-6 * dt), a = A.array as Float32Array, b = B.array as Float32Array;
      for (let i = 0; i < COUNT; i++) {
        const o = i * 3, k = (age[i] += dt) / life[i]; if (k >= 1) { a[i * 4 + 3] = 0; continue; } live++; at[o] += v[o] * dt; at[o + 1] += v[o + 1] * dt; at[o + 2] += v[o + 2] * dt; v[o] *= slow; v[o + 1] *= slow; v[o + 2] *= slow;
        a[i * 4] = at[o]; a[i * 4 + 1] = at[o + 1]; a[i * 4 + 2] = at[o + 2]; a[i * 4 + 3] = size[i] * (0.35 + 0.65 * (1 - (1 - k) ** 3)); b[i * 2] = 1 - k; b[i * 2 + 1] = i * 0.37;
      }
      A.needsUpdate = B.needsUpdate = true;
    },
  };
}
