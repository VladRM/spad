/**
 * Models from blender/kit.py: public/models/joc/NAME.glb, already in game axes (x right on the screen, y up, z to the camera).
 *   const m = await loadModel('crab');
 *   m.root                    // a fresh copy each time; geometry and materials are shared
 *   m.part('claw_R')          // a node named in the Blender script; throws, with the list of names, when it is missing
 *   m.part('claw_R').rotation.z = 0.4;          // every node has identity rotation at rest, so set angles absolutely
 *   m.rest('head')            // its rest position (do not change it): part.position.copy(rest).y += 0.1
 * Colours are in the vertices; the materials paint, joint, metal, glow and gloss are the same objects in the whole game.
 * To tint one model only, clone its material first.
 */
import { Color, Group, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SRGBColorSpace, Vector3 } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

export interface Model { root: Group; part(name: string): Object3D; has(name: string): boolean; rest(name: string): Vector3; names: string[] }

const files = new Map<string, Promise<Group>>(), shared = new Map<string, Material>();
const loader = new GLTFLoader();

export async function loadModel(name: string): Promise<Model> {
  let file = files.get(name);
  if (!file) files.set(name, file = loader.loadAsync(`${import.meta.env.BASE_URL}models/joc/${name}.glb`).then((g) => prepare(g, name)));
  const src = await file.catch((e) => { files.delete(name); throw new Error(`model "${name}": cannot load public/models/joc/${name}.glb (run blender/${name}.py?) ${e?.message ?? e}`); });
  const root = src.clone(true), parts = new Map<string, Object3D>(), rests = new Map<string, Vector3>();
  root.traverse((o) => { if (o !== root && !o.userData.piece) { parts.set(o.name, o); rests.set(o.name, o.position.clone()); } });
  const get = <T>(m: Map<string, T>, n: string): T => {
    const v = m.get(n); if (!v) throw new Error(`model "${name}" has no part "${n}"; it has: ${[...m.keys()].join(', ')}`);
    return v;
  };
  return { root, names: [...parts.keys()], has: (n) => parts.has(n), part: (n) => get(parts, n), rest: (n) => get(rests, n) };
}

/** Shared material by the name used in blender/kit.py; also for geometry made in code (it needs a `color` attribute). */
export function material(name: 'paint' | 'joint' | 'metal' | 'glow' | 'gloss'): Material {
  let m = shared.get(name);
  if (!m) {
    m = name === 'glow' ? new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
      : new MeshStandardMaterial({ vertexColors: true, ...{ paint: { roughness: 0.52 }, joint: { roughness: 0.62, metalness: 0.2 }, metal: { roughness: 0.4, metalness: 0.55 }, gloss: { roughness: 0.08 } }[name] });
    m.name = name;
    if (name === 'paint') worn(m as MeshStandardMaterial, 0.16);
    if (name === 'metal') worn(m as MeshStandardMaterial, 0.1);
    shared.set(name, m);
  }
  return m;
}
const COMMON = ['paint', 'joint', 'metal', 'glow', 'gloss'];
/** A colour that shows on the screen exactly as written, for glow made in code. */
export const srgb = (hex: string) => new Color().setStyle(hex, SRGBColorSpace);

function prepare({ scene, parser }: GLTF, name: string): Group {
  const nodes = new Set<string>();
  scene.traverse((o) => {
    // A node with several materials becomes a group whose meshes are only pieces of it: they belong to no glTF node.
    if ((o as Mesh).isMesh && parser.associations.get(o)?.nodes === undefined) o.userData.piece = true;
    else if (o !== scene) { if (nodes.has(o.name)) console.warn(`model "${name}": two nodes called "${o.name}"`); nodes.add(o.name); }
    const mesh = o as Mesh; if (!mesh.isMesh) return;
    const m = mesh.material as Material;
    if (COMMON.includes(m.name)) mesh.material = material(m.name as 'paint');
    mesh.castShadow = mesh.receiveShadow = m.name !== 'glow' && !m.transparent;
  });
  return scene;
}
/** Slightly uneven, hand-worn paint: soft blotches and a few pale scratches in object space, so large facets are not dead flat. */
function worn(m: MeshStandardMaterial, k: number) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj;
      float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float blot = noise3(vObj * 3.1) * .65 + noise3(vObj * 8.3) * .35;
      float nick = smoothstep(.80, .88, noise3(vObj * vec3(19., 13., 16.) + 9.)) * smoothstep(.45, .7, noise3(vObj * 2.3 + 4.));
      diffuseColor.rgb *= 1. + (blot - .5) * ${(k * 2).toFixed(3)};
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + .06, nick * ${(k * 2.5).toFixed(3)});`);
  };
}

// ───────────────────────── small helpers for moving a rig
export const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0..1 with soft ends. */
export const ease = (k: number) => { k = clamp01(k); return k * k * (3 - 2 * k); };
/** 0 -> 1 -> 0 while x runs from 0 to 1. */
export const bump = (x: number) => x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x);
/** Follow `to` smoothly, whatever the frame rate. rate: 5 = lazy, 12 = quick, 25 = snappy. */
export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
/** One number on a real spring: it overshoots and rings, good for recoil. stiff 60..250, loose 4 (rings long) .. 20 (settles at once). */
export function springy(x = 0, stiff = 120, loose = 9) {
  let v = 0;
  return { get x() { return x; }, kick(dv: number) { v += dv; }, to(target: number, dt: number) { for (let n = Math.ceil(dt / 0.012), h = dt / n; n-- > 0;) { v += ((target - x) * stiff - v * loose) * h; x += v * h; } return x; } };
}
/** Named numbers that follow their targets: `const p = pose({ lean: 0, arm: 0 }); p.to({ lean: 0.3 }, 10, dt); node.rotation.x = p.now.lean`. */
export function pose<K extends string>(start: Record<K, number>) {
  const now = { ...start };
  return { now, to(target: Partial<Record<K, number>>, rate: number, dt: number) { for (const k in now) now[k] = damp(now[k], target[k] ?? start[k], rate, dt); } };
}
