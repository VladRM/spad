/**
 * One guard = one draw call. All rigid pieces of the model are welded into one SkinnedMesh with a "bone" (any Object3D) for each piece and side:
 * a vertex belongs to exactly one bone and is stored in the axes of its piece, so bind matrices are identities and a bone may be scaled, hidden or fly off.
 * What was a material of blender/kit.py becomes a number per vertex: aMat = (metalness, roughness, channel of light; 0 = lit, 1.. = uGlow[channel]).
 */
import { Bone, Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, SphereGeometry, Vector3, type Object3D } from 'three';
import { material } from '../../joc/art/load.ts';

/** A piece of the model on a bone; `light`: channel for its glowing faces; `shadow`: what stands for it in the shadow. */
export interface Piece { from: Object3D; bone: Object3D; light?: number; shadow?: 'ball' | 'box' | false }
export interface Skin {
  mesh: SkinnedMesh; shade: SkinnedMesh; triangles: number;
  /** Colours of light by channel (display values); white 0..1 over everything; colour of the edge light. */
  glow: Color[]; white: { value: number }; rim: { value: Color }; dispose(): void;
}
const LOOK: Record<string, [number, number]> = { paint: [0, 0.46], joint: [0.2, 0.62], metal: [0.6, 0.36], gloss: [0, 0.07], glow: [0, 0.5] };

function weld(list: { geo: BufferGeometry; bone: number; look: [number, number, number] }[]): BufferGeometry {
  let nv = 0, ni = 0; for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), mat = new Float32Array(nv * 3), bone = new Uint8Array(nv * 4), weight = new Uint8Array(nv * 4), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  for (const { geo, bone: b, look } of list) {
    const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, x = geo.index;
    for (let k = 0; k < p.count; k++) {
      const o = (v + k) * 3, w = (v + k) * 4; pos[o] = p.getX(k); pos[o + 1] = p.getY(k); pos[o + 2] = p.getZ(k); nor[o] = n.getX(k); nor[o + 1] = n.getY(k); nor[o + 2] = n.getZ(k);
      col[o] = c ? c.getX(k) : 1; col[o + 1] = c ? c.getY(k) : 1; col[o + 2] = c ? c.getZ(k) : 1; mat.set(look, o); bone[w] = b; weight[w] = 255;
    }
    const m = x ? x.count : p.count; for (let k = 0; k < m; k++) index[i++] = v + (x ? x.getX(k) : k); v += p.count;
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('color', new BufferAttribute(col, 3)); g.setAttribute('aMat', new BufferAttribute(mat, 3));
  g.setAttribute('skinIndex', new BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new BufferAttribute(weight, 4, true)); g.setIndex(new BufferAttribute(index, 1)); return g;
}

export function makeSkin(pieces: readonly Piece[], channels: number): Skin {
  const bones: Object3D[] = [], full: Parameters<typeof weld>[0] = [], plain: Parameters<typeof weld>[0] = [], box = new Box3(), part = new Box3(), size = new Vector3(), mid = new Vector3();
  for (const p of pieces) {
    const b = bones.push(p.bone) - 1; box.makeEmpty();
    for (const o of [p.from, ...p.from.children]) {                       // a node with several materials: its meshes are children marked as pieces
      const m = o as Mesh; if (!m.isMesh || (o !== p.from && !o.userData.piece)) continue; const name = (m.material as MeshStandardMaterial).name, l = LOOK[name] ?? LOOK.paint;
      full.push({ geo: m.geometry, bone: b, look: [l[0], l[1], name === 'glow' ? p.light ?? 0 : 0] }); m.geometry.computeBoundingBox(); box.union(part.copy(m.geometry.boundingBox!));
    }
    if (p.shadow && !box.isEmpty()) { box.getSize(size); box.getCenter(mid); const g = p.shadow === 'box' ? new BoxGeometry(size.x * 0.9, size.y, size.z) : new SphereGeometry(0.5, 10, 7).scale(size.x, size.y, size.z); plain.push({ geo: g.translate(mid.x, mid.y, mid.z), bone: b, look: [0, 1, 0] }); }
  }
  const glow = Array.from({ length: channels + 1 }, () => new Color(1, 1, 1)), white = { value: 0 }, rim = { value: new Color(0, 0, 0) }, paint = material('paint') as MeshStandardMaterial;
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }); mat.name = 'garzi-hammer';
  mat.onBeforeCompile = (s, gl) => {
    paint.onBeforeCompile.call(mat, s, gl); Object.assign(s.uniforms, { uGlow: { value: glow }, uWhite: white, uRim: rim });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMat; uniform vec3 uGlow[${channels + 1}]; uniform float uWhite; uniform vec3 uRim;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat edge = 1. - saturate(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uRim * edge * edge * edge * (.35 + .65 * saturate(normal.y + .3));')
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
        if (vMat.z > .5) gl_FragColor.rgb = vColor.rgb * uGlow[int(vMat.z + .5)];
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.), .32 * uWhite);`);
  };
  mat.customProgramCacheKey = () => `garzi-skin-${channels}`;
  const one = new Matrix4(), skeleton = new Skeleton(bones as Bone[], bones.map(() => new Matrix4())), mesh = new SkinnedMesh(weld(full), mat), shade = new SkinnedMesh(weld(plain), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  for (const m of [mesh, shade]) { m.bind(skeleton, one); m.frustumCulled = false; } mesh.receiveShadow = true; shade.castShadow = true; shade.renderOrder = -1;
  return { mesh, shade, triangles: mesh.geometry.index!.count / 3, glow, white, rim, dispose() { mesh.geometry.dispose(); shade.geometry.dispose(); mat.dispose(); (shade.material as MeshBasicMaterial).dispose(); skeleton.dispose(); } };
}
