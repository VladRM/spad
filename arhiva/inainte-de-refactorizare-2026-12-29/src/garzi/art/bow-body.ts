/**
 * The body of the Cricket (blender/garzi_bow.py): forty rigid pieces in ONE skinned mesh, so he costs one draw call however many joints he has.
 * Every piece is a bone; its corners are written in the bone's own space, so a bone placed in the figure's space is all there is to an animation.
 * Also here: his paint (flash, light on the edges), the visor whose eye is drawn by a shader, the string.
 */
import {
  Bone, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, Skeleton, SkinnedMesh, Vector2, Vector3,
  type InterleavedBufferAttribute, type Material, type Object3D,
} from 'three';
import { loadModel, material, srgb } from '../../joc/art/load.ts';

/** roughness, metalness by the name of the material in Blender */
const SURFACE: Record<string, [number, number]> = { paint: [0.46, 0], joint: [0.6, 0.2], metal: [0.34, 0.75] };
type Attr = BufferAttribute | InterleavedBufferAttribute;

export interface Body {
  root: Group; /** Child of root: everything that is squashed together. */ figure: Group; /** World space, for what flies off. */ loose: Group;
  bone(name: string): Bone; flash: { value: number }; rim: { value: number }; glow: Color; visor: Mesh<BufferGeometry, ShaderMaterial>;
}

export async function makeBody(): Promise<Body> {
  const model = await loadModel('garzi/bow'), names = model.names.filter((n) => n !== 'visor'), bones = new Map<string, Bone>(), root = new Group(), figure = new Group(), loose = new Group(); root.name = 'greierele';
  root.add(figure, loose); loose.matrixAutoUpdate = false;
  const list = names.map((n) => { const b = new Bone(); b.name = n; bones.set(n, b); figure.add(b); return b; });
  const pieces = (o: Object3D) => [o, ...o.children.filter((c) => c.userData.piece)].filter((q): q is Mesh<BufferGeometry, Material> => (q as Mesh).isMesh);
  const gather = (want: (m: string) => boolean) => {
    const pos: number[] = [], nor: number[] = [], col: number[] = [], surf: number[] = [], at: number[] = [], index: number[] = [];
    names.forEach((n, i) => { for (const m of pieces(model.part(n))) {
      if (!want(m.material.name)) continue; const g = m.geometry, base = pos.length / 3, P = g.getAttribute('position') as Attr, N = g.getAttribute('normal') as Attr, C = g.getAttribute('color') as Attr, S = SURFACE[m.material.name] ?? SURFACE.paint;
      for (let k = 0; k < P.count; k++) { pos.push(P.getX(k), P.getY(k), P.getZ(k)); nor.push(N.getX(k), N.getY(k), N.getZ(k)); col.push(C.getX(k), C.getY(k), C.getZ(k)); surf.push(S[0], S[1]); at.push(i); }
      if (g.index) for (let k = 0; k < g.index.count; k++) index.push(base + g.index.getX(k)); else for (let k = 0; k < P.count; k++) index.push(base + k);
    } });
    const out = new BufferGeometry(), n = at.length, skin = new Uint8Array(n * 4), weight = new Uint8Array(n * 4); at.forEach((b, k) => { skin[k * 4] = b; weight[k * 4] = 255; });
    out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); out.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); out.setAttribute('surf', new BufferAttribute(new Float32Array(surf), 2));
    out.setAttribute('skinIndex', new BufferAttribute(skin, 4)); out.setAttribute('skinWeight', new BufferAttribute(weight, 4, true)); out.setIndex(index); return out;
  };
  const flash = { value: 0 }, rim = { value: 0.85 }, paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), worn = material('paint') as MeshStandardMaterial;
  paint.onBeforeCompile = (s, gl) => {
    worn.onBeforeCompile.call(paint, s, gl); s.uniforms.uFlash = flash; s.uniforms.uRim = rim;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 surf; varying vec2 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurf; uniform float uFlash, uRim;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      // a cool edge from above and behind keeps him apart from the night; the flash covers everything
      .replace('#include <opaque_fragment>', `float edge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); vec3 upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
        outgoingLight += vec3(.62, .52, 1.) * edge * (.35 + .65 * saturate(dot(normal, upV) + .35)) * uRim; outgoingLight = mix(outgoingLight, vec3(1.15), uFlash);
        #include <opaque_fragment>`);
  };
  paint.customProgramCacheKey = () => 'greier';
  const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), skeleton = new Skeleton(list, list.map(() => new Matrix4()));
  for (const [g, m] of [[gather((n) => n !== 'glow'), paint], [gather((n) => n === 'glow'), glow]] as const) {
    const mesh = new SkinnedMesh(g, m); mesh.bind(skeleton, new Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = m === paint; mesh.matrixAutoUpdate = false; root.add(mesh);
  }
  const visor = new Mesh(pieces(model.part('visor'))[0].geometry, eyeMaterial(flash)); visor.frustumCulled = false; bones.get('head')!.add(visor);
  return { root, figure, loose, flash, rim, glow: glow.color, visor, bone: (n) => { const b = bones.get(n); if (!b) throw new Error(`greier: no bone ${n}`); return b; } };
}

/** The eye: one wide light on a dark band. uSize half width and height; uLid how far the upper lid comes down (0..1), uAngry slants it towards the middle; uSmile turns it into a happy arc; uLook the pupil. */
function eyeMaterial(flash: { value: number }) {
  return new ShaderMaterial({
    toneMapped: false,
    uniforms: { uSize: { value: new Vector2(0.21, 0.085) }, uLook: { value: new Vector2() }, uLid: { value: 0 }, uAngry: { value: 0 }, uSmile: { value: 0 }, uPupil: { value: 1 }, uOff: { value: 0 }, uColor: { value: srgb('#FFC4F0') }, uFlash: flash },
    vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: /* glsl */ `
      varying vec3 vP, vN, vV; uniform vec2 uSize, uLook; uniform float uLid, uAngry, uSmile, uPupil, uOff, uFlash; uniform vec3 uColor;
      float inside(float d) { float w = fwidth(d) + 1e-5; return smoothstep(-w, w, d); }
      void main() {
        float a = atan(vP.x, vP.z) * .3; vec2 p = vec2(a, vP.y - .305), q = p - uLook * vec2(.25, .2), z = q / uSize;
        float body = 1. - pow(pow(abs(z.x), 2.5) + pow(abs(z.y), 2.5), .4), lid = uSize.y * (1. - 2. * uLid) - uAngry * (uSize.x - abs(q.x)) * .42 + uAngry * .012 - q.y;
        float open = inside(body) * inside(lid), top = .055 - 3.4 * q.x * q.x - q.y, arc = inside(top) * inside(.052 - top) * inside(.18 - abs(q.x));
        float eye = mix(open, arc, step(.5, uSmile));
        // tired out: a cross instead of an eye
        vec2 x = abs(p); float cross_ = inside(.02 - abs(x.x * .75 - x.y)) * inside(.1 - x.x); eye = mix(eye, cross_ * .8, uOff);
        vec2 d = p - uLook * vec2(1., 1.); float r = length(d * vec2(1., 1.)); float iris = inside(.062 * uPupil - r) * step(uSmile, .5) * (1. - uOff), glint = inside(.02 - length(d - vec2(-.022, .026)));
        vec3 dark = vec3(.018, .012, .04), c = dark + uColor * .16 * exp(-max(0., -body) * 3.) * (1. - uOff);
        vec3 lit = uColor * (1.05 - .35 * smoothstep(.3, 1., length(z))); c = mix(c, lit, eye); c = mix(c, dark * 1.5, iris * eye); c = mix(c, vec3(1.), glint * iris * eye);
        // glass: a slanting reflection and a bright edge
        float s = p.y * 1.4 + a; c += vec3(.5, .45, .8) * (.10 * smoothstep(.02, .03, s - .12) * smoothstep(.19, .18, s) ); float e = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.); c += vec3(.35, .3, .7) * e * .7;
        gl_FragColor = vec4(mix(c, vec3(1.), uFlash), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// ───────────────────────── the string
const N = 10, SIDES = 4;
/** A string between two nocks, pulled at the middle; it rings after the shot, and can hang down in two curls. All points in the space of `figure`. */
export class BowString {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>; /** size of the ringing, metres */ ring = 0; /** 0 whole, 1 torn */ torn = 0; width = 0.014;
  private readonly at: BufferAttribute; private phase = 0; private readonly row = new Float32Array(N * 2 * 3);
  constructor() {
    const g = new BufferGeometry(), index: number[] = []; this.at = new BufferAttribute(new Float32Array(N * 2 * SIDES * 3), 3); this.at.setUsage(DynamicDrawUsage); g.setAttribute('position', this.at);
    for (let h = 0; h < 2; h++) for (let i = 0; i < N - 1; i++) for (let s = 0; s < SIDES; s++) { const a = (h * N + i) * SIDES + s, b = (h * N + i) * SIDES + (s + 1) % SIDES; index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    g.setIndex(index); this.mesh = new Mesh(g, new MeshBasicMaterial({ color: '#fff', toneMapped: false, side: 2 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  /** a, b: nocks; m: where it is held (on the straight line when nobody holds it); f: towards the target. */
  set(a: Vector3, b: Vector3, m: Vector3, f: Vector3, dt: number) {
    this.phase += dt * 95; this.ring *= Math.exp(-dt * 5.5); const r = this.row, swing = this.ring * Math.sin(this.phase), P = this.at.array as Float32Array, t = this.phase * 0.03;
    for (let h = 0; h < 2; h++) {
      const o = h ? b : a;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1), q = (h * N + i) * 3, w = Math.sin(k * Math.PI / 2) * swing; let x = o.x + (m.x - o.x) * k + f.x * w, y = o.y + (m.y - o.y) * k + f.y * w, z = o.z + (m.z - o.z) * k + f.z * w;
        if (this.torn > 0) { // hanging down and curled up like a spring
          const c = k * 9 + h * 2, R = 0.035 + 0.11 * k, tx = o.x + Math.sin(c + Math.sin(t) * 0.4) * R + 0.12 * k * (h ? 1 : -1), ty = o.y - 0.75 * k + 0.1 * Math.sin(k * 3), tz = o.z + Math.cos(c) * R; x += (tx - x) * this.torn; y += (ty - y) * this.torn; z += (tz - z) * this.torn;
        }
        r[q] = x; r[q + 1] = y; r[q + 2] = z;
      }
    }
    for (let h = 0, v = 0; h < 2; h++) for (let i = 0; i < N; i++) {
      const c = (h * N + i) * 3, e = (h * N + Math.min(N - 1, i + 1)) * 3, d = (h * N + Math.max(0, i - 1)) * 3; let x = r[e] - r[d], y = r[e + 1] - r[d + 1], z = r[e + 2] - r[d + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      // two directions across: with the target, and across both
      let ux = y * f.z - z * f.y, uy = z * f.x - x * f.z, uz = x * f.y - y * f.x; const n = Math.hypot(ux, uy, uz) || 1; ux /= n; uy /= n; uz /= n; const vx = y * uz - z * uy, vy = z * ux - x * uz, vz = x * uy - y * ux, W = this.width;
      for (let s = 0; s < SIDES; s++) { const p = s * Math.PI / 2, C = Math.cos(p) * W, S = Math.sin(p) * W; P[v++] = r[c] + ux * C + vx * S; P[v++] = r[c + 1] + uy * C + vy * S; P[v++] = r[c + 2] + uz * C + vz * S; }
    }
    this.at.needsUpdate = true;
  }
}
