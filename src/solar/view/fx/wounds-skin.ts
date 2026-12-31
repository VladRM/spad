/**
 * What is written INTO the skin of the dragon: cuts that glow and cool down, light that runs over the scales, cracks that stay, burnt shoulders, holes in the wings.
 * A piece of shader is put into every material he has (after whatever was put there before, before the cut-away view), so nothing floats over him and it costs no draw calls.
 * Places are in the world; the pattern of the cracks sticks to each piece (its own coordinates), so it never swims when he moves. Colours are written as the screen shows them.
 */
import { BufferAttribute, Data3DTexture, DoubleSide, LinearFilter, MeshBasicMaterial, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector3, Vector4, type IUniform, type Material, type Mesh, type Object3D } from 'three';

export const BLOWS = 10, SORES = 5;
/** Net of cracks (r: distance to the nearest crack), clouds (g), one number per scale (b): repeats in all directions. */
function pattern(n = 48, cells = 4) {
  const data = new Uint8Array(n * n * n * 4), h = (x: number, y: number, z: number, k: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 53.3) * 43758.5453; return s - Math.floor(s); }, m = (a: number, b: number) => ((a % b) + b) % b;
  const seeds = new Float32Array(cells ** 3 * 4); for (let z = 0, i = 0; z < cells; z++) for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) for (let k = 0; k < 4; k++) seeds[i++] = h(x, y, z, k);
  const cloud = (x: number, y: number, z: number, f: number) => { const X = Math.floor(x * f), Y = Math.floor(y * f), Z = Math.floor(z * f), s = (t: number) => t * t * (3 - 2 * t), a = s(x * f - X), b = s(y * f - Y), c = s(z * f - Z); let o = 0; for (let i = 0; i < 8; i++) { const dx = i & 1, dy = i >> 1 & 1, dz = i >> 2; o += h(m(X + dx, f), m(Y + dy, f), m(Z + dz, f), f) * (dx ? a : 1 - a) * (dy ? b : 1 - b) * (dz ? c : 1 - c); } return o; };
  const near = new Float32Array(27 * 4);
  for (let z = 0, i = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const px = x / n * cells, py = y / n * cells, pz = z / n * cells, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz); let best = 9, bi = 0, k = 0;
    for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++, k++) { const s = (m(cx + a, cells) + (m(cy + b, cells) + m(cz + c, cells) * cells) * cells) * 4, dx = cx + a + seeds[s] - px, dy = cy + b + seeds[s + 1] - py, dz = cz + c + seeds[s + 2] - pz, d = dx * dx + dy * dy + dz * dz; near[k * 4] = dx; near[k * 4 + 1] = dy; near[k * 4 + 2] = dz; near[k * 4 + 3] = seeds[s + 3]; if (d < best) { best = d; bi = k * 4; } }
    let edge = 9; for (let j = 0; j < 108; j += 4) { if (j === bi) continue; const ex = near[j] - near[bi], ey = near[j + 1] - near[bi + 1], ez = near[j + 2] - near[bi + 2], l = Math.hypot(ex, ey, ez); edge = Math.min(edge, ((near[j] + near[bi]) * ex + (near[j + 1] + near[bi + 1]) * ey + (near[j + 2] + near[bi + 2]) * ez) / (2 * l)); }
    const u = x / n, v = y / n, w = z / n; data[i] = Math.min(255, edge * 510); data[i + 1] = 255 * (0.55 * cloud(u, v, w, 3) + 0.3 * cloud(u, v, w, 7) + 0.15 * cloud(u, v, w, 15)); data[i + 2] = near[bi + 3] * 255; data[i + 3] = 255;
  }
  const t = new Data3DTexture(data, n, n, n); t.format = RGBAFormat; t.type = UnsignedByteType; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const HEAD = `
  varying vec3 vWoundP, vWoundQ; uniform highp sampler3D wTex; uniform int wLive; uniform vec4 wAt[${BLOWS}], wCut[${BLOWS}], wEye[${BLOWS}], wMore[${BLOWS}], wSore[${SORES}], wHow[${SORES}], wAll, wTorn; uniform vec3 wRoot, wSide;
  vec3 wHot(float h) { vec3 c = mix(vec3(.24, .02, .03), vec3(.95, .20, .02), smoothstep(0., .32, h)); c = mix(c, vec3(1., .60, .08), smoothstep(.28, .58, h)); c = mix(c, vec3(1., .92, .50), smoothstep(.55, .78, h)); return mix(c, vec3(1.), smoothstep(.76, .92, h)); }`;
/** Order: what lasts, then the cuts, then light over everything. */
const BODY = `
  { vec3 col = gl_FragColor.rgb; vec4 net = texture(wTex, vWoundQ * .42); float seam = net.r * .5, now = wAll.w;
    for (int i = 0; i < ${SORES}; i++) {
      float R = wSore[i].w; if (R < .02) continue; float d = distance(vWoundP, wSore[i].xyz) + (net.g - .5) * .9; if (d > R) continue;
      float e = 1. - d / R, fire = wHow[i].y, w = (.016 + .075 * wHow[i].w) * smoothstep(0., .45, e), s = smoothstep(w + .02, w * .5, seam), pulse = .72 + .28 * sin(now * 3.1 + net.b * 21. + d * 3.);
      float soot = wHow[i].x * smoothstep(0., .4, e); col = mix(col, vec3(.085, .06, .08) + .16 * col + .05 * net.b, soot * .9);
      col = mix(col, col * .35, smoothstep(.14, .05, seam) * smoothstep(0., .2, e) * .8 * min(1., fire * 2.5));
      float h = clamp(fire * (.45 + .6 * e) * pulse, 0., 1.); col += wHot(h * .62) * h * .55 * exp(-seam * 13.) * smoothstep(0., .3, e); col = mix(col, wHot(h), s * smoothstep(.02, .25, h));
      col = mix(col, vec3(1.), min(1., wHow[i].z * smoothstep(0., .7, e)));
    }
    if (wAll.y > .001) { float w = .055 * wAll.y, up = .75 + .25 * sin(now * 7. - vWoundP.y * 3. + net.b * 3.), s = smoothstep(w + .025, w * .4, seam); vec3 c = mix(mix(vec3(1., .74, .22), vec3(1., .98, .86), up), vec3(1., .72, .24), wAll.z); col += c * .55 * wAll.y * exp(-seam * mix(9., 20., wAll.z)) * up; col = mix(col, c, s * min(1., wAll.y * 1.6)); }
    vec3 lit = vec3(0.);
    for (int i = 0; i < ${BLOWS}; i++) {
      if (i >= wLive) break; vec3 D = vWoundP - wAt[i].xyz; float far = length(D), h = wAt[i].w, flash = wEye[i].w, half1 = wCut[i].w, run = wMore[i].x; if (far > max(half1 * 1.25 + .5, run + .5)) continue;
      float s = dot(D, wCut[i].xyz) / half1, deep = abs(dot(D, wEye[i].xyz)), x = dot(D, cross(wEye[i].xyz, wCut[i].xyz)) + (net.g - .5) * .20 + .10 * half1 * (s * s - .4), body = max(0., 1. - s * s), w = wMore[i].z * pow(body, .75) * (.65 + .7 * net.b), a = abs(x), gone = wMore[i].w;
      if (deep < 1.7 && body > 0.) {
        float o = a - w, on = gone * smoothstep(0., .12, body);
        col = mix(col, vec3(.07, .03, .05), on * .85 * smoothstep(.075, .02, o));                           // burnt lips: they part the light from the red and gold of his plates
        float twig = smoothstep(.030, .008, seam) * smoothstep(.42 * body + .02, .0, o); col = mix(col, wHot(h * .95), twig * on * smoothstep(.02, .2, h));
        lit += wHot(h * .6) * h * on * .75 * exp(-max(0., o) * 6.5) * body; col = mix(col, mix(wHot(h * .72), wHot(min(1., h * 1.12)), smoothstep(0., -w * .7, o)), on * smoothstep(.012, -.012, o));
      }
      if (run > 0.) { float g = far - run, k = wMore[i].y; vec3 c = mix(vec3(1., .70, .22), vec3(.80, .98, 1.), smoothstep(.45, .9, k)); lit += c * k * (exp(-g * g * 26.) * .55 + smoothstep(.10, .02, seam) * exp(-g * g * 7.)); }
      if (flash > 0.) { float r = far / (.35 + half1 * .75); col = mix(col, mix(vec3(.50, .93, 1.), vec3(1.), smoothstep(.25, .75, flash * exp(-r * r))), min(1., flash * 1.5 * exp(-r * r * 1.5))); }
    }
    #ifdef STANDARD
      float rimK = pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6); col = mix(col, vec3(1., .97, .90), min(.92, wAll.x * (rimK * 1.5 + .10)));
    #else
      col += vec3(.25, .20, .12) * wAll.x;
    #endif
    gl_FragColor.rgb = col + lit; }`;
/** The skin between the fingers of a wing: burnt through where the collector blew up. */
const WING = `
  { vec3 col = gl_FragColor.rgb; vec4 big = texture(wTex, vWoundQ * .15), fine = texture(wTex, vWoundQ * .8); bool right = dot(vWoundP - wRoot, wSide) > 0.; float torn = right ? wTorn.y : wTorn.x, hot = right ? wTorn.w : wTorn.z, now = wAll.w;
    if (torn > .001) { float o = big.g * .92 + fine.g * .08 - mix(.05, .47, torn), way = length(fwidth(vWoundP)) * o / max(1e-4, fwidth(o)) /* the same in metres */; if (o < 0.) discard;
      float f = .7 + .3 * sin(now * 4. + fine.b * 25.); col = mix(col, col * vec3(.62, .46, .46), torn * .5); col = mix(col, vec3(.10, .035, .04), torn * smoothstep(.12, .02, o) * .85); col = mix(col, wHot(clamp(.26 + .55 * hot + .2 * f + .15 * smoothstep(.05, .0, way), 0., 1.)), smoothstep(.075 + .10 * hot, .03, way)); }
    for (int i = 0; i < ${BLOWS}; i++) { if (i >= wLive) break; float g = distance(vWoundP, wAt[i].xyz) - wMore[i].x; if (wMore[i].x > 0.) col += vec3(1., .9, .6) * wMore[i].y * .5 * exp(-g * g * 7.); }
    if (wAll.y > .001) { float s = smoothstep(.05, .0, fine.r * .5); col = mix(col, vec3(1., .95, .75), wAll.y * (1. - wAll.z) * (.25 + .6 * s)); }
    gl_FragColor.rgb = col + vec3(.35, .28, .16) * wAll.x; }`;

const vecs = (n: number) => Array.from({ length: n }, () => new Vector4());
export class Skin {
  /** at: place, heat 0..1; cut: direction, half length; eye: direction to the eye, flash; more: radius and strength of the running light, half width, how much is there. */
  readonly at = vecs(BLOWS); readonly cut = vecs(BLOWS); readonly eye = vecs(BLOWS); readonly more = vecs(BLOWS); readonly live = { value: 0 };
  /** Lasting harm. sore: place, radius; how: soot, fire in the cracks, glow all over, how wide they gape. */
  readonly sore = vecs(SORES); readonly how = vecs(SORES);
  /** all: light round his whole outline, cracks everywhere, healed, time. torn: holes in the left and right wing, their glow. */
  readonly all = new Vector4(); readonly torn = new Vector4(); readonly root = new Vector3(); readonly side = new Vector3(1, 0, 0);
  /** Everything hard he is made of: for finding the place that the eye sees. */
  readonly solid: Mesh[] = [];
  private readonly webs: { from: BufferAttribute; rest: BufferAttribute }[] = []; private wide = 0; private look = 0;
  constructor(root: Object3D) {
    const tex = pattern(), u: Record<string, IUniform> = { wTex: { value: tex }, wLive: this.live, wAt: { value: this.at }, wCut: { value: this.cut }, wEye: { value: this.eye }, wMore: { value: this.more }, wSore: { value: this.sore }, wHow: { value: this.how }, wAll: { value: this.all }, wTorn: { value: this.torn }, wRoot: { value: this.root }, wSide: { value: this.side } };
    const done = new Set<Material>(), keys = new Map<string, number>();
    root.traverse((o) => {
      const mesh = o as Mesh; if (!mesh.isMesh || !mesh.material) return; const list = [mesh.material].flat() as Material[], web = !('isInstancedMesh' in mesh) && list[0] instanceof MeshBasicMaterial && list[0].side === DoubleSide;
      if (web) { const from = mesh.geometry.attributes.position as BufferAttribute, rest = new BufferAttribute(new Float32Array(from.count * 3), 3); mesh.geometry.setAttribute('woundRest', rest); this.webs.push({ from, rest }); } else if (list.every((m) => !(m as { isShaderMaterial?: boolean }).isShaderMaterial && !m.transparent)) this.solid.push(mesh);
      for (const m of list) { if (done.has(m) || (m as { isShaderMaterial?: boolean }).isShaderMaterial) continue; done.add(m); inject(m, web, u, keys); }
    });
  }
  /** The wings move by new positions in every picture; how they lay when they were spread widest (and still whole) is kept, so that the holes stay in the skin. */
  catchWings(real: number) {
    if (this.torn.x > 0 || this.torn.y > 0) { if (this.wide > 0) return; } else if ((this.look -= real) > 0) return; this.look = 0.2; let wide = 0;
    for (const { from } of this.webs) { const a = from.array, n = from.count; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i += 7) { const x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; } wide += Math.hypot(x1 - x0, y1 - y0, z1 - z0); }
    if (wide < this.wide * 1.08) return; this.wide = wide; for (const { from, rest } of this.webs) { (rest.array as Float32Array).set(from.array); rest.needsUpdate = true; }
  }
  clear() { this.live.value = 0; for (const v of this.sore) v.w = 0; for (const v of this.how) v.set(0, 0, 0, 0); this.all.set(0, 0, 0, 0); this.torn.set(0, 0, 0, 0); }
}
function inject(m: Material, web: boolean, u: Record<string, IUniform>, keys: Map<string, number>) {
  const before = m.onBeforeCompile, old = m.customProgramCacheKey?.() ?? '', name = `${web}|${old}|${before.toString()}`; if (!keys.has(name)) keys.set(name, keys.size + 1); const key = 'wound'.padEnd(5 + keys.get(name)!, '+');   // one length for each kind: the cut-away view tells them apart by it
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl); if (!s.fragmentShader.includes('#include <dithering_fragment>') || !s.vertexShader.includes('#include <project_vertex>')) return; Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWoundP, vWoundQ;${web ? ' attribute vec3 woundRest;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 p = vec4(transformed, 1.); vWoundQ = ${web ? 'woundRest' : 'position * length(modelMatrix[0].xyz)'};
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; vWoundQ = vWoundQ * length(instanceMatrix[0].xyz) + float(gl_InstanceID) * vec3(.37, .71, .53);
      #endif
      vWoundP = (modelMatrix * p).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${web ? WING : BODY}`);
  };
  m.customProgramCacheKey = () => key; m.needsUpdate = true;
}
