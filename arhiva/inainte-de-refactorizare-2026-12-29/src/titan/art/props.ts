/**
 * Masts, crates and storm fleas of Spinarea (blender/titan_props.py -> titan/props.glb), and the cut: the very thing on the screen is sliced along the player's blow.
 *   const props = await makeProps(); plate.add(props.root); props.react(event); props.update(view, t, dt);
 * Everything lives in plate coordinates and by the clock view.time, so slow motion and hit-stop come for free. Each solid thing is ONE closed mesh with ONE material:
 * the 4th number of the vertex colour says what a face is made of (see WHAT), the shader does the rest: gauge of light in the masts, bending, glow of a fresh cut.
 * Draw calls: 4 masts, 1 feet, 2 light, 1 crates, 5 fleas, 2 bits, up to 3 for each of the SLOTS running cuts. After loading only a cut allocates; its meshes are freed when they are gone.
 */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NormalBlending, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, TorusGeometry, Vector3, Vector4 } from 'three';
import { bump, clamp01, ease, lerp, loadModel, material, srgb, type Model } from '../../joc/art/load.ts';
import { MASTS, PLATE } from '../frame.ts';
import type { MastId, MastView, Threat, TitanEvent, TitanProps, TitanView } from '../types.ts';
import { crash, SHOW } from './show.ts';
import { prepare, slice, volume } from './slice.ts';

const WHAT: Record<string, number> = { paint: 1, metal: 0.8, joint: 0.6, gloss: 0.4, glow: 0.2 };
const IDS = Object.keys(MASTS) as MastId[], SLOTS = 5, CRATES = 4, FLEAS = 4, RINGS = 6, BITS = 40;
/** Seconds a cut face takes to cool. */
const COOL = 1.2;
/** The next plate lies so far ahead; until the hero flies there its masts stand a little sunk into the back, dark. LURCH: how world.ts brings up the new plate, the masts ride on it. */
const AHEAD = { z: 24, y: 3 }, LURCH = { go: (k: number) => ease((k - 0.2) / 0.62), up: (k: number) => ease((k - 0.3) / 0.56), depth: 17, lean: 0.22, roll: 0.12 };

// ───────────────────────── one skin for all
interface Skin { lit: { value: number }; load: { value: number }; range: { value: Vector4 }; flash: { value: number }; shade: { value: number }; bend: { value: Vector4 }; cut: { value: Vector4 }; heat: { value: number }; blue: { value: number } }
/** lit: how bright the lamps are; load: the gauge that fills from below, over range.xy = lowest and highest lamp; bend.xy = shift of the top, bend.z = 1 / height. */
function makeSkin(): MeshStandardMaterial & { u: Skin } {
  const base = material('paint') as MeshStandardMaterial, m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.52 }) as MeshStandardMaterial & { u: Skin };
  const u: Skin = m.u = { lit: { value: 1 }, load: { value: 0 }, range: { value: new Vector4(0, 1, 0, 0) }, flash: { value: 0 }, shade: { value: 1 }, bend: { value: new Vector4(0, 0, 0, 0) }, cut: { value: new Vector4(0, 1, 0, 1e6) }, heat: { value: 0 }, blue: { value: 0 } };
  m.name = 'titan-skin'; m.customProgramCacheKey = () => 'titan-skin';
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r);                                  // the worn paint of the other models
    for (const k in u) s.uniforms[`u${k[0].toUpperCase()}${k.slice(1)}`] = u[k as keyof Skin];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uBend;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat up = max(0., position.y * uBend.z); transformed.xz += uBend.xy * up * up;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uLit, uLoad, uFlash, uShade, uHeat, uBlue; uniform vec4 uRange, uCut;`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
      float code = vColor.a, lampOn = step(code, .3), cutOn = step(1.5, code), h = clamp(uHeat, 0., 1.);
      vec3 lamp = vColor.rgb; float own = 0.;
      if (lampOn > .5) {
        float at = (vObj.y - uRange.x) / (uRange.y - uRange.x), front = uLoad * 1.12 - at, full = smoothstep(-.015, .015, front) * step(.001, uLoad);
        float level = uLit * mix(1., .5, step(.001, uLoad)) + full * (1.15 + .9 * exp(-max(front, 0.) * 9.)) + .05;
        lamp = mix(lamp, vec3(.28, .9, 1.), uBlue) * level + max(0., level - 1.05) * .35; diffuseColor.rgb *= .25; own = 1.;
      } else if (cutOn > .5) {
        // cut metal that still glows: clean light blue, a few straight bright bands along the stroke, a fine grain; then it cools to dark steel
        float grain = noise3(vObj * vec3(3.1, 3.7, 3.3) * uRange.z * 2.), band = dot(vObj, normalize(vec3(.62, .55, .56))) * uRange.z, w1 = abs(fract(band * .9 + .2) - .5), w2 = abs(fract(band * 2.3 + .6) - .5);
        float shine = smoothstep(.17, .13, w1) * .75 + smoothstep(.09, .05, w2) * .4, g = smoothstep(.0, .75, h + (grain - .5) * .22);
        lamp = mix(vec3(.02, .12, .30), mix(vec3(.07, .56, .92), vec3(.26, .84, 1.), .55 * grain + .3), g) + vec3(.42, .36, .28) * shine * g;
        diffuseColor.rgb = vec3(.13, .15, .20) * (.8 + .4 * grain); own = smoothstep(0., .3, h);
      } else {
        float far = abs(dot(vObj, uCut.xyz) - uCut.w) * uRange.z, rim = exp(-far * 26.);
        lamp = mix(vec3(.05, .5, .95), vec3(.55, .97, 1.), h * rim); own = clamp(rim * 1.5 * h, 0., 1.);
      }
      diffuseColor.rgb *= uShade;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (code < .5) roughnessFactor = .1; else if (code < .7) roughnessFactor = .62; else if (code < .9) roughnessFactor = .38;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (code > .5 && code < .7) metalnessFactor = .2; else if (code > .7 && code < .9) metalnessFactor = .5;')
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, lamp, own) + vec3(.12, .5, .7) * h * exp(-abs(dot(vObj, uCut.xyz) - uCut.w) * uRange.z * 7.) * .5 * (1. - own) + vec3(.45, .85, 1.) * uFlash * (1. - .6 * own);`);
  };
  return m;
}

/** All meshes of a node of the model as one geometry, the material written into the 4th number of the colour. */
function weld(model: Model, node: string): BufferGeometry {
  const parts: Mesh[] = [], from = model.part(node); if ((from as Mesh).isMesh) parts.push(from as Mesh); for (const c of from.children) if ((c as Mesh).isMesh && c.userData.piece) parts.push(c as Mesh);
  return join(parts.map((p) => p.geometry), parts.map((p) => WHAT[(p.material as MeshStandardMaterial).name] ?? 1));
}
function join(list: BufferGeometry[], code?: number[], shift = 0): BufferGeometry {
  let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index!.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 4), idx = new Uint16Array(m); let v = 0, i = 0;
  list.forEach((g, k) => {
    const p = g.attributes.position, q = g.attributes.normal, c = g.attributes.color, f = g.index!.array;
    for (let a = 0; a < p.count; a++) { pos.set([p.getX(a) + shift * k, p.getY(a), p.getZ(a)], (v + a) * 3); nor.set([q.getX(a), q.getY(a), q.getZ(a)], (v + a) * 3); col.set([c.getX(a), c.getY(a), c.getZ(a), code ? code[k] : c.getW(a)], (v + a) * 4); }
    for (let a = 0; a < f.length; a++) idx[i++] = f[a] + v; v += p.count;
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 4)); g.setIndex(new BufferAttribute(idx, 1)); return g;
}
const many = (g: BufferGeometry, m: MeshStandardMaterial | ShaderMaterial, n: number, name: string, shadow = false) => {
  const o = new InstancedMesh(g, m, n); o.name = name; o.instanceMatrix.setUsage(DynamicDrawUsage); o.frustumCulled = false; o.count = 0; o.visible = false; o.castShadow = o.receiveShadow = shadow; return o;
};
const show = (o: InstancedMesh, n: number) => { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true; };

/** Light without a body: rings of lightning and the halo. aLight = strength, seed, share of blue, how ragged. */
function lightMaterial(halo: boolean) {
  return new ShaderMaterial({ transparent: true, depthWrite: false, blending: NormalBlending, premultipliedAlpha: true, side: DoubleSide, uniforms: { uTime: { value: 0 } }, vertexShader: `
    attribute vec4 aLight; uniform float uTime; varying vec4 vLight; varying vec2 vAt;
    float hash(float x) { return fract(sin(x * 91.7) * 4375.5); }
    void main() { vLight = aLight; ${halo ? `
      vAt = position.xy; vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float r = length(instanceMatrix[0].xyz); c.xyz *= 1. - r * .35 / max(1., length(c.xyz)); c.xy += position.xy * r; gl_Position = projectionMatrix * c;` : `
      float a = atan(position.z, position.x), beat = floor(uTime * 15.), step_ = floor(a * 10. / 6.2832 + .5); vAt = vec2(a, hash(step_ + beat * 3.1 + aLight.y));
      vec3 p = position; p.xz *= 1. + aLight.w * .22 * (hash(mod(step_, 10.) + beat * 7.7 + aLight.y) - .5); p.y += aLight.w * .26 * (hash(mod(step_, 10.) * 2.3 + beat * 5.1 + aLight.y) - .5);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.);`} }`,
  fragmentShader: `varying vec4 vLight; varying vec2 vAt; void main() { vec3 c = mix(vec3(1., .53, .025), vec3(.27, .9, 1.), vLight.z); ${halo ? `
      float r = length(vAt); if (r > 1.) discard; float g = (1. - r) * (1. - r) * min(1.2, vLight.x), hot = pow(1. - r, 6.) * vLight.x; gl_FragColor = vec4(c * g * 1.05 + vec3(1., .82, .5) * hot * .8, min(1., g * .55 + hot * .8));` : `
      float a = clamp(vLight.x * (.7 + .5 * vAt.y), 0., 1.); gl_FragColor = vec4((c + (1. - c) * .55 * max(0., vAt.y * 2. - 1.) * vLight.x) * a, a * .8);`}
      #include <colorspace_fragment>
    }` });
}
class Lights {
  readonly mesh: InstancedMesh; private readonly at: InstancedBufferAttribute; private n = 0; readonly time: { value: number };
  constructor(g: BufferGeometry, halo: boolean, max: number) { const m = lightMaterial(halo); this.time = m.uniforms.uTime; g.setAttribute('aLight', this.at = new InstancedBufferAttribute(new Float32Array(max * 4), 4)); this.at.setUsage(DynamicDrawUsage); this.mesh = many(g, m, max, halo ? 'halos' : 'rings'); this.mesh.renderOrder = 5; }
  start(t: number) { this.n = 0; this.time.value = t % 100; }
  add(m: Matrix4, light: number, seed: number, blue: number, ragged: number) { if (light < 0.01 || this.n >= this.at.count) return; this.mesh.setMatrixAt(this.n, m); this.at.setXYZW(this.n++, light, seed, blue, ragged); }
  done() { show(this.mesh, this.n); if (this.n) this.at.needsUpdate = true; }
}

/** Steady noise -1..1 that jumps `rate` times a second. */
const jitter = (t: number, rate: number, seed: number) => { const x = Math.sin((Math.floor(t * rate) + seed * 17.3) * 127.1) * 43758.5; return (x - Math.floor(x)) * 2 - 1; };
const Z = new Vector3(0, 0, 1);

interface Mast { id: MastId; mesh: Mesh; skin: ReturnType<typeof makeSkin>; geometry: BufferGeometry; /** height of the model */ tall: number; /** half width of its tower at the foot */ wide: number; scale: number; fallen: number; way: number; cut: boolean; lit: number; was: MastView['state'] }
interface Half { mesh: Mesh; from: Vector3; at: Vector3; v: Vector3; q: Quaternion; w: Vector3; middle: Vector3; box: Vector3; half: Vector3; low: number; /** the show of a mast, see fly() */ f: number; side: number; go: Vector3; turn: Vector3; spin: number; face: Vector3; faceN: Vector3; hit: boolean; crashes: boolean; fallV: number; tip: number }
interface Slot { skin: ReturnType<typeof makeSkin>; halves: [Half, Half]; sheet: Mesh; light: MeshBasicMaterial; pose: Matrix4; turn: Matrix4; scale: number; age: number; heat: number; life: number; mast: boolean; great: boolean; live: boolean; n: Vector3; eye: Vector3; R: Vector3; U: Vector3; F: Vector3; lane: number }

export default async function makeProps(): Promise<TitanProps> {
  const model = await loadModel('titan/props'), root = new Group(); root.name = 'props';
  const loose = makeSkin(), ground = new Matrix4(), m1 = new Matrix4(), m2 = new Matrix4(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), q1 = new Quaternion(), e1 = new Euler();
  loose.u.range.value.set(0, 1, 1, 0);

  // ── masts
  const small = weld(model, 'mast'), great = weld(model, 'great'), feet = many(weld(model, 'foot'), loose, IDS.length, 'feet'); feet.receiveShadow = true; root.add(feet);
  const masts = new Map<MastId, Mast>();
  for (const id of IDS) {
    const big = id === 'D', g = big ? great : small, tall = big ? 14 : 8, wide = big ? 1.75 : 1, scale = MASTS[id].height / tall, skin = makeSkin(), mesh = new Mesh(g, skin);
    skin.u.range.value.set(big ? 1.4 : 0.8, big ? 9.4 : 5, 1, 0); skin.u.bend.value.z = 1 / tall; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.visible = false; mesh.name = `mast_${id}`; root.add(mesh);
    masts.set(id, { id, mesh, skin, geometry: g, tall, wide, scale, fallen: 0, way: 1, cut: false, lit: 0, was: 'gone' });
  }
  const rings = new Lights(new TorusGeometry(1, 0.04, 3, 30).rotateX(Math.PI / 2), false, IDS.length * RINGS), halos = new Lights(new PlaneGeometry(2, 2), true, IDS.length * 2 + FLEAS); root.add(rings.mesh, halos.mesh);

  // ── crates and fleas: instances; where each one is drawn is remembered by its id, for the cut
  const box = weld(model, 'crate'), crates = many(box, loose, CRATES, 'crates', true); root.add(crates);
  const NODES = ['flea', 'flea_eye', 'flea_lid', 'flea_spring_R', 'flea_foot_R'] as const, pieces = NODES.map((n) => many(weld(model, n), loose, n.endsWith('_R') ? FLEAS * 2 : FLEAS, n, true)); root.add(...pieces);
  pieces[1].castShadow = pieces[2].castShadow = false;
  /** Order of the matrices of one flea: body, eye, lid, springs, feet. */
  const ORDER = [0, 1, 2, 3, 3, 4, 4], whole = join(ORDER.map((i) => pieces[i].geometry), undefined, 50); prepare(whole);     // prepared far apart, so that pieces that touch stay different shells
  const puppet = makePuppet(model), seen = new Map<number, { kind: 'crate' | 'flea'; m: Matrix4[]; tick: number; v: number }>(), gone = new Set<number>(), spare: Matrix4[][] = [];
  let warm = 1, drawn = false, tick = 0, clock = NaN, wall = NaN, time = 0, hero = 0, tilt = 0;

  // ── cuts
  const empty = new BoxGeometry(0.001, 0.001, 0.001); empty.setAttribute('color', new BufferAttribute(new Float32Array(empty.attributes.position.count * 4), 4));
  const slots: Slot[] = Array.from({ length: SLOTS }, () => {
    const skin = makeSkin(), light = new MeshBasicMaterial({ color: srgb('#C8FBFF'), transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
    const mesh = (m: MeshStandardMaterial | MeshBasicMaterial) => { const o = new Mesh(empty, m); o.matrixAutoUpdate = false; o.frustumCulled = false; o.visible = false; root.add(o); return o; }, solid = () => { const o = mesh(skin); o.castShadow = o.receiveShadow = true; return o; };
    const half = (): Half => ({ mesh: solid(), from: new Vector3(), at: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), middle: new Vector3(), box: new Vector3(), half: new Vector3(), low: 0, f: 1, side: 1, go: new Vector3(), turn: new Vector3(1, 0, 0), spin: 0, face: new Vector3(), faceN: new Vector3(), hit: false, crashes: false, fallV: 0, tip: 0 });
    return { skin, light, halves: [half(), half()], sheet: mesh(light), pose: new Matrix4(), turn: new Matrix4(), scale: 1, age: 0, heat: 0, life: 0, mast: false, great: false, live: false, n: new Vector3(), eye: new Vector3(), R: new Vector3(), U: new Vector3(), F: new Vector3(), lane: 0 };
  });
  const free = (s: Slot) => { s.live = false; for (const o of [s.halves[0].mesh, s.halves[1].mesh, s.sheet]) { o.visible = false; if (o.geometry !== empty) o.geometry.dispose(); o.geometry = empty; } };

  slots[0].sheet.onBeforeRender = () => { drawn = true; };

  // ── small second pieces
  const bits = ['bit_nut', 'bit_shard'].map((n) => ({ mesh: many(weld(model, n), loose, BITS, n), next: 0, live: 0, at: new Float32Array(BITS * 12) })); root.add(...bits.map((b) => b.mesh));
  function scatter(p: Vector3, n: Vector3, count: number, size: number, power: number) {
    for (let i = 0; i < count; i++) {
      const b = bits[i % 3 === 0 ? 0 : 1], o = b.next * 12, s = i & 1 ? 1 : -1, r = () => Math.random() - 0.5; b.next = (b.next + 1) % BITS; b.live = 1;
      b.at.set([p.x + r() * size, p.y + r() * size, p.z + r() * size, n.x * s * power * (0.5 + Math.random()) + r() * power, n.y * s * power * 0.6 + power * (0.6 + Math.random()), r() * power + power * 0.3, Math.random() * 6, (r() + 0.2) * 16, 1 + Math.random() * 0.7, size * (0.28 + Math.random() * 0.3), r(), r()], o);
    }
  }

  /** Cuts geometry `g`, drawn with matrix `pose` (one scale for all axes), and lets the halves go. */
  function cut(g: BufferGeometry, pose: Matrix4, degrees: number, p: Vector3, o: { mast?: Mast; drift?: number }) {
    pose.decompose(v1, q1, v2); const scale = v2.x, a = degrees * Math.PI / 180, big = !!o.mast, { eye, right, up, ahead } = SHOW;
    // The plane holds the player's eye and the line of his blow: on the screen it is exactly his stroke, whatever the camera does.
    volume(g, v3); v3.applyMatrix4(pose); const middle = big ? p.clone() : v3.clone(), along = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), n = along.clone().cross(v2.copy(middle).sub(eye)).normalize(); if (n.y < 0 || (Math.abs(n.y) < 1e-6 && n.x < 0)) n.negate();
    const inside = n.clone().applyQuaternion(q1.clone().invert()), pos = g.attributes.position.array; let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < pos.length; i += 3) { const d = pos[i] * inside.x + pos[i + 1] * inside.y + pos[i + 2] * inside.z; if (d < lo) lo = d; if (d > hi) hi = d; }
    const share = big ? 0.22 : 0.34, d = Math.min(hi - (hi - lo) * share, Math.max(lo + (hi - lo) * share, n.dot(v2.copy(big ? middle : p).sub(v1)) / scale)), two = slice(g, inside, d); if (!two) return;
    let s = slots.find((q) => !q.live) ?? slots.reduce((x, y) => (x.age > y.age && !x.mast ? x : y)); if (s.live) free(s);
    s.live = true; s.age = 0; s.heat = 1; s.mast = big; s.great = o.mast?.id === 'D'; s.life = big ? 5 : 2.4; s.scale = scale; s.turn.copy(pose).setPosition(0, 0, 0); s.pose.copy(pose); s.n.copy(n);
    const u = s.skin.u; u.cut.value.set(inside.x, inside.y, inside.z, d); u.heat.value = 1; u.range.value.set(0, 1, big ? scale / o.mast!.wide * 0.8 : scale * 1.5, 0); u.lit.value = big ? 0.75 : 1; u.shade.value = big ? 0.95 : 1; u.flash.value = big ? 0.05 : 0.1;
    const side = Math.abs(n.x) > 0.3 ? Math.sign(n.x) : middle.x >= hero ? 1 : -1; two.face.computeBoundingBox(); const face = two.face.boundingBox!.getCenter(new Vector3());
    s.halves.forEach((h, i) => {
      const f = i ? -1 : 1, geo = i ? two.back : two.front; h.mesh.geometry = geo; h.mesh.visible = true; h.f = f; h.face.copy(face);
      volume(geo, h.middle); geo.computeBoundingBox(); geo.boundingBox!.getCenter(h.box).sub(h.middle); geo.boundingBox!.getSize(h.half).multiplyScalar(0.5);
      h.from.copy(h.middle).applyMatrix4(pose); h.at.copy(h.from); h.q.identity(); h.low = 0;
      if (big) return;
      const upper = f * n.y > 0.55, lower = f * n.y < -0.55, out = Math.sign(f * n.x) || (f * side);
      h.v.copy(n).multiplyScalar(f * (3.1 + Math.random() * 0.5)); h.v.x += (o.drift ?? 0) * 0.4 + out * 0.6; h.v.y += upper ? 3.6 : lower ? 0.4 : 2.7; h.v.z += 0.8 + (upper ? 0.8 : 0);
      // The cut face (it looks along -f n) turns towards the player, and the half tips over outwards.
      h.w.copy(n).multiplyScalar(-f).cross(Z).multiplyScalar(2.3); h.w.z += -out * 1.5; h.w.x += (Math.random() - 0.5) * 1.4;
    });
    if (big) stageShow(s, along);
    s.sheet.geometry = two.face; s.sheet.visible = true; s.light.opacity = 1;
    scatter(v3.copy(p).lerp(middle, big ? 0.7 : 0.3), n, big ? 22 : 8, big ? 1.5 * scale : 0.5, big ? 5 : 3.2);
  }

  // ── the show: a mast in two. It is directed, not simulated, and runs by the player's own seconds, so that every blow gives the picture of the drawing: one half hangs, slides along its glowing face,
  // turns that face to us and thunders past beside the camera; the other goes the other way, crashes on the edge of the plate and tips over into the clouds. Neither ever stands before the hero.
  /** How far the turned half reaches from its middle along an axis: [least, most]. */
  const reach = [0, 0]; function span(s: Slot, h: Half, q: Quaternion, axis: Vector3) {
    m1.makeRotationFromQuaternion(q).multiply(s.turn); const e = m1.elements, b = h.box, k = h.half; let c = 0, r = 0;
    for (let i = 0; i < 3; i++) { const d = e[i * 4] * axis.x + e[i * 4 + 1] * axis.y + e[i * 4 + 2] * axis.z; c += d * b.getComponent(i); r += Math.abs(d) * k.getComponent(i); } reach[0] = c - r; reach[1] = c + r;
  }
  const SHOWN = { fly: [1.25, 2.1], crash: [0.95, 1.55], clear: [1.05, 1.15], cool: [2.6, 3.6] } as const, Q2 = new Quaternion(), A2 = new Vector3();
  function stageShow(s: Slot, along: Vector3) {
    const { eye, right: R, up: U, ahead: F } = SHOW, g = s.great ? 1 : 0; s.eye.copy(eye); s.R.copy(R); s.U.copy(U); s.F.copy(F); s.lane = ((hero - eye.x) * R.x - eye.y * R.y - eye.z * R.z) / Math.max(1, (hero - eye.x) * F.x - eye.y * F.y - eye.z * F.z);
    const nx = s.n.dot(R), ny = s.n.dot(U), way = Math.abs(nx) > 0.2 ? Math.sign(nx) : s.lane > 0.03 ? -1 : s.lane < -0.03 ? 1 : 1, flyer = Math.abs(ny) > 0.35 ? 1 : (way > 0) === (s.lane <= 0) ? 1 : -1;
    SHOW.age = 0; SHOW.great = s.great; if (along.y > 0) along.negate();                                  // now it points down the slope
    for (const h of s.halves) {
      h.side = h.f * way; h.crashes = h.f !== flyer; h.hit = false; h.fallV = h.tip = 0; const up = Math.abs(ny) > 0.35 ? h.f : 0;
      // where the cut face shall look: inwards and to us
      A2.copy(R).multiplyScalar(h.side * 0.8).addScaledVector(U, up > 0 ? 0.3 : -0.05).addScaledVector(F, h.crashes ? 0.62 : 0.5).normalize(); v1.copy(s.n).multiplyScalar(h.f); h.turn.crossVectors(v1, A2); const sin = h.turn.length(); h.spin = Math.min(1.75, Math.atan2(sin, v1.dot(A2))); if (sin > 1e-4) h.turn.divideScalar(sin); else h.turn.copy(F);
      Q2.setFromAxisAngle(h.turn, h.spin); h.v.copy(along).multiplyScalar(h.f * Math.sign(s.n.y || 1)).addScaledVector(s.n, h.f * 0.45);                    // the upper half slides down its slope, the lower one gives way
      if (!h.crashes) { span(s, h, Q2, R); h.go.set(h.side > 0 ? SHOWN.clear[g] - reach[0] : -SHOWN.clear[g] - reach[1], 0, 0.4); span(s, h, Q2, U); h.go.y = up >= 0 ? 0.5 - (reach[0] + reach[1]) / 2 : -0.2; }
      else { const x = h.side * (PLATE.half - 0.1), deep = Math.abs(x - eye.x) / 0.74; span(s, h, Q2, A2.set(0, 1, 0)); h.go.set(x, -reach[0], Math.max(PLATE.front + 0.8, Math.min(-2.4, eye.z - deep))); }
    }
  }
  function fly(s: Slot, h: Half) {
    const g = s.great ? 1 : 0, t = s.age, big = s.scale, slow = (k: number) => k * k * (3 - 2 * k), { R, U, F, eye } = s;
    // first the cut opens with a jerk and the two slide along each other, heavily
    const open = 0.16 * (1 - Math.exp(-t * 16)) + 0.62 * slow(clamp01(t / (g ? 1.5 : 0.95))); h.at.copy(h.from).addScaledVector(h.v, open * big * (g ? 1.35 : 1));
    if (!h.crashes) {
      const T = SHOWN.fly[g], p = t / T, near_ = Math.pow(p, 2.3), out = slow(clamp01((p - 0.12) / 0.8)); h.q.setFromAxisAngle(h.turn, h.spin * slow(clamp01(p / 0.95)) + 0.35 * Math.max(0, p - 0.9));
      v1.copy(h.at).sub(eye); const d0 = v1.dot(F), d = lerp(d0, h.go.z, near_); let l = lerp(v1.dot(R), h.go.x, out); const up = lerp(v1.dot(U), h.go.y, out);
      if (d < 8.5) { span(s, h, h.q, R); const keep = (h.side * s.lane * Math.max(0, d) + 0.17 * Math.max(0, d) + 0.35) - (h.side > 0 ? reach[0] : -reach[1]); if (h.side * l < keep) l = lerp(l, h.side * keep, slow(clamp01((8.5 - d) / 2.5))); }
      h.at.copy(eye).addScaledVector(R, l).addScaledVector(U, up).addScaledVector(F, d); if (d < -5) h.mesh.visible = false;
    } else {
      const T = SHOWN.crash[g], p = clamp01(t / T), k = slow(p) * (0.4 + 0.6 * p); h.q.setFromAxisAngle(h.turn, h.spin * slow(clamp01(p * 1.05)));
      h.at.x = lerp(h.at.x, h.go.x, k); h.at.z = lerp(h.at.z, h.go.z, k); h.at.y = lerp(h.at.y, h.go.y, k) + 0.9 * big * Math.sin(Math.PI * p) * p;
      if (p >= 1) {
        if (!h.hit) { h.hit = true; crash(h.go.x, 0, h.go.z, g ? 1.6 : 1); scatter(v3.set(h.go.x, 0.4, h.go.z), A2.set(0, 1, 0), 14, 1.2 * big, 6); }
        // one heavy bounce on the edge, then it tips over outwards and is gone
        const a = t - T, fall = Math.max(0, a - 0.16), hop = a < 0.3 ? Math.sin(a / 0.3 * Math.PI) * 0.22 : 0; h.tip = 0.10 * Math.min(1, a / 0.12) + 1.9 * fall * fall; h.at.x += h.side * (0.5 * a + 2.6 * fall * fall); h.at.y += hop - 11 * fall * fall * Math.min(1, fall * 2.2); h.q.premultiply(Q2.setFromAxisAngle(Z, -h.side * h.tip)); if (h.at.y < -16) h.mesh.visible = false;
      }
    }
    place(s, h); const o = SHOW.halves[h.f > 0 ? 0 : 1]; o.live = h.mesh.visible; o.at.copy(h.face).applyMatrix4(h.mesh.matrix); o.out.copy(s.n).multiplyScalar(-h.f).applyQuaternion(h.q); o.wide = s.scale * (g ? 1.5 : 0.95);
  }

  function place(s: Slot, h: Half) {
    // from the geometry's own space: middle to the origin, pose of the moment of the cut, turn since then, place
    h.mesh.matrix.makeRotationFromQuaternion(h.q).multiply(s.turn); const e = h.mesh.matrix.elements, c = h.middle, b = h.box, k = h.half;
    h.low = h.at.y + e[1] * b.x + e[5] * b.y + e[9] * b.z - Math.abs(e[1]) * k.x - Math.abs(e[5]) * k.y - Math.abs(e[9]) * k.z;
    v1.copy(c).applyMatrix4(h.mesh.matrix); e[12] = h.at.x - v1.x; e[13] = h.at.y - v1.y; e[14] = h.at.z - v1.z; h.mesh.matrixWorldNeedsUpdate = true;
  }
  function moveCuts(dt: number, real: number) {
    SHOW.age += real; SHOW.halves[0].live = SHOW.halves[1].live = false;
    for (const s of slots) {
      if (!s.live) continue; s.age += s.mast ? real : dt; s.heat = Math.max(0, s.heat - (s.mast ? real / SHOWN.cool[s.great ? 1 : 0] : Math.max(dt, real * 0.4) / COOL)); const u = s.skin.u; u.heat.value = s.heat; u.flash.value *= Math.exp(-14 * dt); let left = 0;
      const pull = 13, shrink = clamp01((s.life - s.age) / 0.35);
      for (const h of s.halves) {
        if (!h.mesh.visible) continue; if (s.mast) { fly(s, h); if (s.age > s.life) h.mesh.visible = false; if (h.mesh.visible) left++; continue; }
        h.v.y -= pull * dt; h.at.addScaledVector(h.v, dt);
        const spin = h.w.length(); if (spin > 1e-4) h.q.premultiply(q1.setFromAxisAngle(v1.copy(h.w).divideScalar(spin), spin * dt)); place(s, h);
        const on = Math.abs(h.at.x) < PLATE.half && h.at.z < PLATE.back && h.at.z > PLATE.front;
        if (on && h.low < 0 && h.low > -2.5) {                     // on the plate: a dull bounce, then it slides downhill and over the edge
          h.at.y -= h.low; if (h.v.y < 0) h.v.y *= -0.3; const grip = Math.exp(-3.5 * dt); h.v.x = h.v.x * grip + Math.sin(tilt) * 16 * dt; h.v.z *= grip; h.w.multiplyScalar(Math.exp(-7 * dt)); place(s, h);
        }
        if (s.age > s.life || h.at.y < -16 || h.at.z > 13) { h.mesh.visible = false; continue; } left++;
        if (shrink < 1) h.mesh.matrix.scale(v1.setScalar(Math.max(0.01, shrink)));
      }
      if (s.sheet.visible) { const k = s.age / (s.mast ? 0.22 : 0.12); if (k >= 1) s.sheet.visible = false; else { s.light.opacity = (1 - k) * 0.9; s.sheet.matrix.copy(s.pose); s.sheet.matrixWorldNeedsUpdate = true; } }
      if (!left) free(s);
    }
  }
  function moveBits(dt: number) {
    for (const b of bits) {
      if (!b.live) continue; const d = b.at; let n = 0;
      for (let o = 0; o < d.length; o += 12) {
        if (d[o + 8] <= 0) continue; d[o + 8] -= dt; d[o + 4] -= 11 * dt; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; d[o + 6] += d[o + 7] * dt;
        if (d[o + 1] < 0.05 && d[o + 4] < 0 && Math.abs(d[o]) < PLATE.half && d[o + 2] > PLATE.front) { d[o + 1] = 0.05; d[o + 4] *= -0.35; d[o + 3] *= 0.6; d[o + 5] *= 0.6; d[o + 7] *= 0.6; }
        b.mesh.setMatrixAt(n++, m1.compose(v1.set(d[o], d[o + 1], d[o + 2]), q1.setFromAxisAngle(v2.set(d[o + 10], 0.4, d[o + 11]).normalize(), d[o + 6]), v3.setScalar(Math.max(0.001, d[o + 9] * clamp01(d[o + 8] / 0.3)))));
      }
      b.live = n; show(b.mesh, n);
    }
  }

  // ── what is on the screen
  function moveMast(m: Mast, w: MastView, v: TitanView, dt: number, foot: number): number {
    const u = m.skin.u, t = time, home = MASTS[m.id], size = home.size, seed = IDS.indexOf(m.id) + 1, fly = v.lurch, here = home.part === v.part, ahead = home.part - (fly === null ? v.part : v.part - 1 + LURCH.go(fly));
    if (w.state === 'awake' || w.state === 'asleep' || w.state === 'stunned') { m.cut = false; m.fallen = 0; } m.was = w.state;
    let fall: Extract<Threat, { kind: 'fall' }> | null = null; for (const q of v.threats) if (q.kind === 'fall' && q.mast === m.id && !gone.has(q.id)) fall = q;
    const rolling = m.fallen > 0 && !fall && !m.cut, near = home.part >= v.part && ahead < 1.6 && (w.state !== 'gone' || rolling);
    // ground: where the plate of this mast is now; the plate under the hero is the origin
    ground.identity(); let sink = 0;
    if (here && fly !== null) { const up = LURCH.up(fly), mix_ = ease((fly - 0.08) / 0.14); ground.makeRotationFromEuler(e1.set(-LURCH.lean * (1 - up) * mix_, 0, LURCH.roll * (1 - up) * mix_, 'XYZ')).setPosition(0, lerp(-AHEAD.y, -LURCH.depth * (1 - up) * (1 - 0.35 * LURCH.go(fly)), mix_), -AHEAD.z * ahead); }
    else if (!here) { sink = AHEAD.y * Math.min(1, ahead) + (fly === null ? 0 : 13 * bump((fly - 0.16) / 0.74)); ground.setPosition(0, -sink, -AHEAD.z * ahead); }
    if (home.part >= v.part && ahead < 1.6) { feet.setMatrixAt(foot++, m1.compose(v1.set(home.x, 0, home.z), q1.identity(), v2.setScalar(m.wide * m.scale)).premultiply(ground)); }
    if (!near || m.cut) { m.mesh.visible = false; return foot; }
    m.mesh.visible = true;
    // lamps: dark asleep, breathing awake, a gauge while loading, blue and broken when dizzy, out when dead
    const awake = w.state === 'awake', dizzy = w.state === 'stunned', dead = w.state === 'dead' || w.state === 'gone', load = awake ? clamp01(w.load) : 0, weak = awake && w.hp < 0.4 && jitter(t, 9, seed) > 0.35 ? 0.35 : 1;
    const hit = clamp01(w.hurt.power / 3), hurt = Math.exp(-w.hurt.since / 190) * (0.45 + 0.55 * hit), shake = Math.exp(-w.hurt.since / 330) * (0.35 + 0.65 * hit);
    m.lit += ((awake ? 0.62 + 0.1 * Math.sin(t * 2.2 + seed) : dizzy ? 0.55 + 0.45 * jitter(t, 11, seed) : dead ? (m.fallen ? 0.45 + 0.4 * jitter(t, 13, seed) : 0.05 + 1.6 * Math.max(0, jitter(t, 7, seed) - 0.7)) : 0.02) * weak - m.lit) * (1 - Math.exp(-14 * dt));
    u.lit.value = Math.max(0, m.lit); u.load.value = load; u.blue.value = dizzy ? 1 : 0; u.flash.value = hurt * 0.75 + (dizzy ? 0.1 + 0.08 * jitter(t, 11, seed) : 0); u.shade.value = awake || dizzy ? 1 : dead ? 0.62 : 0.5;
    // bending, always by the clock alone, so that a moment can be drawn twice
    let bx = Math.sin(w.hurt.since * 0.034) * shake * 0.75 * size, bz = Math.cos(w.hurt.since * 0.027) * shake * 0.45 * size - shake * 0.4 * size;
    if (awake) { bx += jitter(t, 24, seed) * 0.05 * load * load * size; bz += jitter(t, 24, seed + 5) * 0.05 * load * load * size; }
    if (dizzy) { bx += Math.sin(t * 3.4) * 0.6 * size; bz += Math.cos(t * 3.4) * 0.45 * size; }
    const a = fall ? fall.angle : rolling ? 1 : 0, creak = dead ? (jitter(t, 2.3, seed) * 0.12 + jitter(t, 19, seed) * 0.035) * (1 - clamp01(a * 5)) : 0, limp = dead ? 1 - clamp01(a * 6) : 0, to = home.x > 0 ? -1 : 1;
    bx += (limp * 1.5 * to + creak * 2) * size; bz += (limp * 0.35 + creak) * size; u.bend.value.x = bx / m.scale; u.bend.value.y = bz / m.scale;
    // the fall: it tears off its foot and comes over, faster and faster, its head ending on the hero
    const k = Math.sqrt(a), D = m.id === 'D', near_ = ease(k / 0.44), end = D ? -10.4 : -8.2; let x = home.x, y = 0, z = home.z, turn = creak * 0.12 * to, twist = 0, tip = limp * 0.07 + creak * 0.1;
    if (a > 0 && fall) {
      // It wrenches itself off its foot, leaps to the front edge of the plate, lands there with a thud and topples from that edge over the hero: near and huge before he can cut it.
      const leap = clamp01(k / 0.44), lean = Math.pow(k, 1.3), sway = clamp01((k - 0.44) / 0.2); x = lerp(home.x, fall.x, near_ * 0.9 + 0.1 * a); z = lerp(home.z, end, near_); y = bump(leap) * 1.9 * size + a * a * 0.95 * size; tip = lean * (D ? 1.22 : 1.44) - 0.1 * bump(sway); twist = near_ * 0.4 * to; turn = bump(leap) * 0.2 * to + (jitter(t, 21, seed) * 0.012) * (1 - a);
      if (leap >= 1 && m.fallen === 0.001) { m.fallen = 0.002; crash(x, 0, Math.max(PLATE.front, z), D ? 1.1 : 0.7); } m.fallen = Math.max(m.fallen, 0.001); m.way = fall.x > hero ? 1 : fall.x < hero ? -1 : to; m.mesh.userData.x = x; }
    if (rolling) { m.fallen += dt; const r = m.fallen, s = r * r * 5 + r; x = (m.mesh.userData.x ?? 0) + m.way * s; z = end; const over = Math.max(0, Math.abs(x) - PLATE.half); y = 0.95 * size - over * over * 0.35; tip = 1.44; twist = 0.55 * to; turn = 0; m1.makeRotationZ(-m.way * s / size); if (y < -16) m.mesh.visible = false; }
    q1.setFromEuler(e1.set(tip, twist, turn, 'ZXY')); m.mesh.matrix.compose(v1.set(x, y, z), q1, v2.setScalar(m.scale * (1 + (m.id === 'D' ? 0.15 : 0.4) * near_))).premultiply(ground);
    if (rolling) { v1.set(x, y, z); m.mesh.matrix.setPosition(0, 0, 0).premultiply(m1).setPosition(v1); }
    if (fall && a > 0) {                                           // where a blow would meet it now: on the tower, a little above the hero's head on the screen
      let best = Infinity; for (let i = 0; i <= 8; i++) { v1.set(0, m.tall * (0.34 + 0.04 * i), 0).applyMatrix4(m.mesh.matrix); v2.copy(v1).sub(SHOW.eye); const off = Math.abs(v2.dot(SHOW.up) / Math.max(0.5, v2.dot(SHOW.ahead)) - 0.17); if (off < best) { best = off; SHOW.heart.copy(v1); } }
    }
    m.mesh.castShadow = a > 0.02; m.mesh.matrixWorldNeedsUpdate = true;

    // rings of lightning around the head: crackling; while it loads more of them run up, faster and faster
    const alive = awake || dizzy, top = m.tall, far = here ? 1 - 0.6 * clamp01(ahead) : 0; if (!alive) return foot;
    const place = (h: number, r: number, light: number, i: number, blue: number, ragged: number, lean: number) => {
      const up = h / top, s = r * m.scale; v1.set(u.bend.value.x * up * up, h, u.bend.value.y * up * up).applyMatrix4(m.mesh.matrix); q1.setFromEuler(e1.set(Math.sin(t * 5 + i * 2.1) * lean, t * (i % 2 ? 1.7 : -2.1), Math.cos(t * 5 + i * 2.1) * lean)); rings.add(m1.compose(v1, q1, v2.set(s, s, s)), light * far, seed * 10 + i, blue, ragged);
    };
    const R = m.wide * 1.15, idle = 1 - load * 0.6;
    for (let i = 0; i < 2; i++) place(top * (0.83 + 0.075 * i) + Math.sin(t * 2.6 + i * 2) * 0.05 * size, R * (1.12 - 0.22 * i), (dizzy ? 0.5 + 0.4 * jitter(t, 13, i) : 0.8 + 0.15 * jitter(t, 12, i)) * idle, i, dizzy ? 1 : 0, dizzy ? 1.3 : 0.5, dizzy ? 0.42 : 0.06);
    if (load > 0) for (let i = 0; i < 4; i++) { const p = (t * (0.55 + 0.9 * load) + i / 4) % 1, h = lerp(0.12, 0.93, p) * top; place(h, R * lerp(1.95, 1.05, p) * (1 + 0.12 * load), bump(p * 0.94 + 0.03) * (0.35 + 1.0 * load), i + 2, 0, 0.5 + 0.8 * load, 0.05); }
    this_top(m, v3); const glow = dizzy ? 0.35 : 0.3 + 0.9 * load + 0.25 * Math.max(0, jitter(t, 17, seed)) * load, r = m.wide * m.scale * (dizzy ? 1.2 : 1.25 + 2.6 * load * load + 0.5 * load);
    halos.add(m1.compose(v3, q1.identity(), v2.setScalar(r)), glow * far * weak, seed, dizzy ? 1 : 0, 0);
    if (load > 0.02) { v3.set(0, top * 0.35 * (1 + load), 0).applyMatrix4(m.mesh.matrix); halos.add(m1.compose(v3, q1, v2.set(m.wide * m.scale * 4.2, 1, 1)), 0.4 * load * far, seed, 0, 0); }
    return foot;
  }
  const this_top = (m: Mast, out: Vector3) => out.set(m.skin.u.bend.value.x, m.tall, m.skin.u.bend.value.y).applyMatrix4(m.mesh.matrix);
  const record = (id: number, kind: 'crate' | 'flea', v: number) => { let r = seen.get(id); if (!r) seen.set(id, r = { kind, m: spare.pop() ?? ORDER.map(() => new Matrix4()), tick, v }); r.kind = kind; r.tick = tick; r.v = v; return r.m; };

  function poseCrate(c: { x: number; size: number; stage: string; k: number; spin: number }, m: Matrix4) {
    // During the warning it rocks on its lower edge, more and more; then it tumbles along, corner over corner, with a hop
    const s = c.size, warn = c.stage === 'warn', sign = c.x > 0 ? 1 : -1, roll = warn ? Math.sin(time * 9) * 0.13 * c.k * c.k + sign * 0.1 * c.k : -c.spin / 0.35 / s * Math.PI / 2 * 0.62 + Math.sin(time * 21) * 0.03, over = Math.max(0, Math.abs(c.x) - PLATE.half);
    const half = s / 2 * (Math.abs(Math.cos(roll)) + Math.abs(Math.sin(roll)));
    return m.compose(v1.set(c.x, half + (warn ? 0 : 0.04 * Math.abs(Math.sin(time * 14))) - over * over * 2.2, 0), q1.setFromEuler(e1.set(Math.sin(time * 7) * 0.05, Math.sin(time * 5.2) * 0.12 + 0.18, roll, 'YXZ')), v2.setScalar(s));
  }

  const props: TitanProps = {
    root,
    top(id, out) { const m = masts.get(id)!; return this_top(m, out); },
    update(v, _t, real) {
      const dt = Number.isNaN(clock) ? Math.min(real, 0.05) : v.time < clock ? 0 : Math.min(0.1, v.time - clock); clock = time = v.time; const gap = (v.now - wall) / 1000, own = v.state === 'paused' || v.pace <= 0.02 ? 0 : gap > 0 ? Math.min(0.05, gap) : dt; wall = v.now; hero = v.hero.x; tilt = v.tilt; tick++;
      let nc = 0, nf = 0, foot = 0; rings.start(time); halos.start(time);
      for (const q of v.threats) {
        if (gone.has(q.id)) continue;
        if (q.kind === 'crate' && nc < CRATES) { const m = record(q.id, 'crate', q.v)[0]; poseCrate(q, m); crates.setMatrixAt(nc++, m); }
        else if (q.kind === 'flea' && nf < FLEAS) {
          const m = record(q.id, 'flea', 0); puppet.pose(q, v.hero.x, time, m); pieces[0].setMatrixAt(nf, m[0]); pieces[1].setMatrixAt(nf, m[1]); pieces[2].setMatrixAt(nf, m[2]);
          for (let i = 0; i < 2; i++) { pieces[3].setMatrixAt(nf * 2 + i, m[3 + i]); pieces[4].setMatrixAt(nf * 2 + i, m[5 + i]); } nf++;
        }
      }
      show(crates, nc); pieces.forEach((p, i) => show(p, i < 3 ? nf : nf * 2));
      for (const [id, r] of seen) if (tick - r.tick > 30) { spare.push(r.m); seen.delete(id); }
      for (const w of v.masts) foot = moveMast(masts.get(w.id)!, w, v, dt, foot);
      show(feet, foot); rings.done(); halos.done(); moveCuts(dt, own); moveBits(dt);
      // The first picture draws a speck of everything that is not on the screen yet: no shader is left to be built at the first cut or flea.
      if (warm) {
        const on = !drawn; if (!on) warm = 0; for (const s of slots) if (!s.live) for (const o of [s.halves[0].mesh, s.halves[1].mesh, s.sheet]) { o.visible = on; o.matrix.makeTranslation(0, -30, 0); o.matrixWorldNeedsUpdate = true; }
        for (const o of [crates, ...pieces, ...bits.map((b) => b.mesh)]) if (on && !o.count) { o.setMatrixAt(0, m1.makeScale(0, 0, 0)); show(o, 1); }
        if (!on) for (const b of bits) if (!b.live) show(b.mesh, 0);
      }
    },
    react(e: TitanEvent) {
      if (e.type === 'retry' || e.type === 'part') { gone.clear(); if (e.type === 'retry') { slots.forEach((s) => s.live && free(s)); for (const m of masts.values()) { m.cut = false; m.fallen = 0; } } return; }
      if (e.type !== 'cut') return;
      v3.set(e.x, e.y, e.z); const p = v3.clone(); gone.add(e.id);
      if (e.what === 'mast') { const m = masts.get(e.mast ?? 'A')!; if (m.cut) return; m.cut = true; m.mesh.visible = false; p.copy(SHOW.heart); cut(m.geometry, m.mesh.matrix.clone(), e.degrees, p, { mast: m }); return; }
      const r = seen.get(e.id), ms = r?.m ?? ORDER.map(() => new Matrix4());
      if (e.what === 'crate') { if (!r) poseCrate({ x: e.x, size: 0.95, stage: 'hit', k: 0, spin: 0 }, ms[0]); cut(box, ms[0].clone(), e.degrees, p, { drift: r?.v ?? 0 }); }
      else { if (!r) puppet.pose({ kind: 'flea', id: e.id, stage: 'hit', k: 0.5, left: 0, x: e.x, y: e.y - 0.35, z: e.z, from: 'R' }, hero, time, ms); bake(ms); cut(whole, m2.identity(), e.degrees, p, {}); }
    },
  };
  /** The posed flea as one mesh in plate coordinates. */
  function bake(ms: Matrix4[]) {
    const P = whole.attributes.position.array as Float32Array, N = whole.attributes.normal.array as Float32Array; let o = 0;
    ORDER.forEach((i, j) => { const g = pieces[i].geometry, p = g.attributes.position, n = g.attributes.normal, c = p.count; m1.copy(ms[j]).invert().transpose(); for (let a = 0; a < c; a++, o += 3) { v1.fromBufferAttribute(p as BufferAttribute, a).applyMatrix4(ms[j]).toArray(P, o); v1.fromBufferAttribute(n as BufferAttribute, a).transformDirection(m1).toArray(N, o); } });
  }
  // Everything a cut needs is prepared and run warm now, so that the first one is as quick as the others.
  for (let i = 0; i < 5; i++) {
    for (const [g, m] of [[small, masts.get('A')], [great, masts.get('D')], [box, undefined], [whole, undefined]] as const) { cut(g, m2.makeRotationX(0.4).setPosition(0, 1, -5), i * 40, v3.set(0, 1, -5).clone(), { mast: m }); }
    moveCuts(0.01, 0.01); slots.forEach((s) => s.live && free(s)); for (const b of bits) { b.at.fill(0); b.live = 0; }
  }
  return props;
}

/** Moves one set of nodes; every flea on the screen borrows it. */
function makePuppet(model: Model) {
  const base = new Object3D(), body = new Object3D(), eye = new Object3D(), lid = new Object3D(), rest = (n: string) => model.rest(n), eyeAt = rest('flea_eye'), hip = [new Object3D(), new Object3D()], foot = [new Object3D(), new Object3D()], all = [body, eye, lid, hip[0], hip[1], foot[0], foot[1]];
  base.add(body, ...hip, ...foot); body.add(eye); eye.add(lid); eye.position.copy(eyeAt); lid.rotation.order = eye.rotation.order = 'YXZ'; const SPRING = 0.36, BODY = 0.66;
  return { pose(q: Extract<Threat, { kind: 'flea' }>, hero: number, t: number, out: Matrix4[]) {
    const seed = q.id * 1.7, warn = q.stage === 'warn', over = q.stage === 'after', k = q.k, land = clamp01(k / 0.4), face = Math.atan2(hero - q.x, 3.2 - q.z);
    // warn: hops over the edge, lands, ducks lower and lower, wags its behind, winds up; hit: all stretched out; after: tumbles away
    const duck = warn ? ease((k - 0.4) / 0.25) * 0.55 + ease((k - 0.82) / 0.15) * 0.3 - bump((k - 0.34) / 0.12) * -0.25 : 0, wag = warn ? ease((k - 0.45) / 0.2) * (1 - ease((k - 0.88) / 0.1)) : 0, fly = q.stage === 'hit' ? ease(k / 0.12) * (1 - 0.35 * ease((k - 0.7) / 0.3)) : warn && k < 0.34 ? 0.45 * bump(land) : 0;
    base.position.set(q.x, q.y, q.z); base.rotation.set(0, face, 0);
    const leg = SPRING * Math.max(0.24, 1 - duck) + fly * 0.36, s = Math.sin(t * 17 + seed);
    body.position.set(wag * s * 0.1, BODY - SPRING + (fly > 0 ? SPRING : leg) + (warn ? Math.abs(s) * 0.02 : 0), fly * 0.12); body.rotation.set(-0.12 * wag + (fly ? lerp(-0.45, 0.4, k) * fly : 0) + duck * 0.3, wag * s * 0.3, wag * s * 0.16 + (over ? t * 9 : 0));
    for (let i = 0; i < 2; i++) {
      const x = i ? -0.2 : 0.2, dy = fly > 0 ? SPRING - leg : 0, dz = -fly * 0.34 * (i ? 1 : 0.7), h = hip[i], f = foot[i];
      f.position.set(x * (1 + duck * 0.5), dy, dz); f.rotation.set(fly * 0.9, 0, 0); h.position.set(x * (1 + duck * 0.3), dy + 0.06, dz); h.rotation.set(Math.atan2(fly * 0.12 - dz, leg), 0, 0); h.scale.set(1 + duck * 0.12, leg / SPRING, 1 + duck * 0.12);
    }
    const blink = bump(((t * 0.8 + seed) % 1) * 9);
    eye.rotation.set(-0.08 + duck * -0.25 + (fly ? 0.1 : 0), wag * -s * 0.28, 0); lid.rotation.set(q.stage === 'hit' ? 0.05 : Math.max(blink * 1.2, 0.5 + 0.22 * duck), 0, Math.sin(t * 2 + seed) * 0.12);
    base.updateMatrixWorld(true); for (let i = 0; i < all.length; i++) out[i].copy(all[i].matrixWorld);
  } };
}
