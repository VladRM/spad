/**
 * The floor of the three places: polished slabs drawn in the shader, in the floor's own coordinates; it takes the one shadow, the warm light of what burns, a long broken reflection of the sky,
 * and a real, small and soft mirror picture of everything that stands on it (Mirror). Slabs lean a little, each its own way: reflections break at the seams.
 */
import { BufferAttribute, BufferGeometry, DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshLambertMaterial, NoToneMapping, PerspectiveCamera, Plane, RepeatWrapping, RGBAFormat, Vector2, Vector3, Vector4, WebGLRenderTarget, type Camera, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { FIRES, SKY, type Uniforms } from './look.ts';

/** Picture of the world upside down, once per picture, made when the floor is about to be drawn. Leaves the renderer as it was. */
export class Mirror {
  readonly target = new WebGLRenderTarget(16, 16, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }); readonly size = new Vector2(1, 1); on = true; /** share of the size of the picture */ share = 0.4;
  /** Not worth a reflection: sky, clouds, far things. */ readonly hide: Object3D[] = []; private readonly eye = new PerspectiveCamera(); private busy = false; private readonly plane = new Plane(); private readonly q = new Vector4(); private readonly clip = new Vector4(); private readonly was: boolean[] = []; private readonly flip = new Matrix4().makeScale(1, -1, 1); private readonly view = new Vector4();
  draw(gl: WebGLRenderer, scene: Scene, camera: Camera) {
    if (this.busy || !this.on || !(camera as PerspectiveCamera).isPerspectiveCamera) return; const s = this.size, t = this.target; if (gl.getRenderTarget()) { const r = gl.getRenderTarget()!; s.set(r.width, r.height); } else gl.getDrawingBufferSize(s);
    const w = Math.max(8, Math.round(s.x * this.share)), h = Math.max(8, Math.round(s.y * this.share)); if (t.width !== w || t.height !== h) t.setSize(w, h); this.busy = true;
    // the camera under the floor: y mirrored in the world and once more in the picture, so that the winding of the triangles stays
    const e = this.eye; e.matrixAutoUpdate = false; e.matrixWorldAutoUpdate = false; e.matrixWorld.copy(this.flip).multiply(camera.matrixWorld).multiply(this.flip); e.matrixWorldInverse.copy(e.matrixWorld).invert(); e.matrixWorld.decompose(e.position, e.quaternion, e.scale); e.projectionMatrix.copy(camera.projectionMatrix); e.projectionMatrix.elements[9] *= -1; e.near = (camera as PerspectiveCamera).near; e.far = (camera as PerspectiveCamera).far;
    // nothing from below the floor
    const p = this.plane.set(UP, -0.02).applyMatrix4(e.matrixWorldInverse), c = this.clip.set(p.normal.x, p.normal.y, p.normal.z, p.constant), m = e.projectionMatrix.elements, q = this.q; q.set((Math.sign(c.x) + m[8]) / m[0], (Math.sign(c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); c.multiplyScalar(2 / c.dot(q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w; e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    this.hide.forEach((o, i) => { this.was[i] = o.visible; o.visible = false; }); const rt = gl.getRenderTarget(), shadow = gl.shadowMap.autoUpdate, need = gl.shadowMap.needsUpdate, bg = scene.background, auto = gl.autoClear, tone = gl.toneMapping, alpha = gl.getClearAlpha(); gl.getCurrentViewport(this.view); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = false; scene.background = null; gl.toneMapping = NoToneMapping; gl.setClearAlpha(0); gl.autoClear = true;
    gl.setRenderTarget(t); gl.render(scene, e); gl.setRenderTarget(rt); gl.setClearAlpha(alpha); gl.autoClear = auto; gl.toneMapping = tone; scene.background = bg; gl.shadowMap.autoUpdate = shadow; gl.shadowMap.needsUpdate = need; gl.state.viewport(this.view); this.hide.forEach((o, i) => { o.visible = this.was[i]; }); this.busy = false;
  }
  dispose() { this.target.dispose(); }
}
const UP = new Vector3(0, 1, 0);
let noise: DataTexture | null = null;
/** Four soft noises, one per colour, 32 x 32 cells. */
function noiseTexture() {
  const W = 256, C = 32, px = new Uint8Array(W * W * 4); let n = 4711; const g = Float32Array.from({ length: C * C * 4 }, () => (n = (n * 16807) % 2147483647) / 2147483647), S = (x: number) => x * x * (3 - 2 * x);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const X = x * C / W, Y = y * C / W, i = X | 0, j = Y | 0, a = S(X - i), b = S(Y - j), i1 = (i + 1) % C, j1 = (j + 1) % C; for (let c = 0; c < 4; c++) px[(y * W + x) * 4 + c] = 255 * ((g[(j * C + i) * 4 + c] * (1 - a) + g[(j * C + i1) * 4 + c] * a) * (1 - b) + (g[(j1 * C + i) * 4 + c] * (1 - a) + g[(j1 * C + i1) * 4 + c] * a) * b); }
  const t = new DataTexture(px, W, W, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Each returns: d = distance to the next seam, id = of the slab, line = metal, vein = light, edge = darker border. p: the floor's own coordinates. */
const PATTERN = [
  // terrace: rings round the middle of the half circle; the hero stands before the middle, the dragon behind it
  `vec2 q = p - vec2(0., -1.); float r = length(q), a = atan(q.x, -q.y) / TAU + .5, r0 = 0., r1 = 1.5, n = 1.;
   if (r > 13.) { r0 = 13.; r1 = 99.; n = 24.; } else if (r > 9.05) { r0 = 9.05; r1 = 13.; n = 36.; } else if (r > 8.75) { r0 = 8.75; r1 = 9.05; n = 36.; } else if (r > 6.1) { r0 = 6.1; r1 = 8.75; n = 18.; } else if (r > 3.6) { r0 = 3.6; r1 = 6.1; n = 12.; } else if (r > 1.5) { r0 = 1.5; r1 = 3.6; n = 6.; }
   float t = a * n + step(6.05, r0) * .5, c = (fract(t) - .5) / n * TAU * r, wide = .5 / n * TAU * r; d = min(min(r - r0, r1 - r), n > 1.5 ? wide - abs(c) : 9.); id = vec2(mod(floor(t), n), r0);
   line = seg(abs(r - 6.1), .045) + seg(abs(r - 1.5), .05) + seg(abs(r - 8.62), .035); float ch = step(8.75, r0) * step(r0, 8.8); vein = ch * smoothstep(.02, .05, d) * step(.34, fract(t * .5)); trench = ch; edge = smoothstep(9., 9.2, r) * .12;`,
  // bridge: p.x across, p.y along. Three lanes with thin metal lines between them
  `float x = p.x, l = floor((x + 2.7) / 1.8), s = p.y / 2.75 + .5 * mod(l, 2.); if (abs(x) > 2.7) s = p.y / 3.667; float cx = abs(x) > 2.7 ? min(abs(x) - 3.12, 4.4 - abs(x)) : .9 - abs(mod(x + 2.7, 1.8) - .9); d = min(max(cx, 0.), (.5 - abs(fract(s) - .5)) * (abs(x) > 2.7 ? 3.667 : 2.75)); id = vec2(l + 9., floor(s));
   line = seg(abs(abs(x) - .9), .03) + seg(abs(abs(x) - 3.08), .035) + seg(abs(abs(x) - 2.74), .035); trench = step(2.76, abs(x)) * step(abs(x), 3.06); if (trench > .5) d = min(abs(x) - 2.76, 3.06 - abs(x)); vein = trench * smoothstep(.02, .05, d) * step(.3, fract(p.y / 3.667 + .1)); edge = step(3.08, abs(x)) * .1;`,
  // crown: rays and rings that run towards the middle of the bowl, so the whole deck points at the great sun
  `vec2 q = p - vec2(-7., -32.); float r = length(q), a = atan(q.x, q.y); float g = (r - 24.3) / 2.6, k = floor(g), n = 21., t = a * n / 1.8 + .5 * mod(k, 2.), c = (fract(t) - .5) * 1.8 / n * r, wide = .9 / n * r; d = min((.5 - abs(fract(g) - .5)) * 2.6, wide - abs(c)); id = vec2(floor(t) + 40., k);
   float ray = abs(fract(a * n / 5.4 + .27) - .5) * 5.4 / n * r; line = seg(ray, .05) + seg(abs(r - 24.3 - 2.6 * 3.), .06) + seg(abs(r - 24.3 - 2.6 * 3. - .22), .025); float b = abs(abs(p.x) - 7.55); trench = step(b, .13); vein = trench * smoothstep(.13, .09, b) * step(.25, fract(p.y / 2.2)); line += seg(abs(b - .17), .03); if (abs(p.x) > 7.4) d = min(d, abs(b - .13)); edge = step(7.7, abs(p.x)) * .15;`,
] as const;

export function floorMaterial(s: Uniforms, kind: 0 | 1 | 2, mirror: Mirror) {
  const m = new MeshLambertMaterial({ color: '#ffffff', toneMapped: false, fog: false });
  m.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, s.u, { uMirror: { value: mirror.target.texture }, uSize: { value: mirror.size }, uNoise: { value: noise ??= noiseTexture() } });
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 own; varying vec2 vP; varying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvP = own; vAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>
        #define TAU 6.2831853
        varying vec2 vP; varying vec3 vAt; uniform sampler2D uMirror; uniform vec2 uSize; uniform vec3 uFront, uSunC, uUp, uDown, uSlab, uLine, uVein, uFrontDir, uSunDir; uniform float uWet, uT, uLamp, uSunK; ${SKY} ${FIRES}
        float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        uniform sampler2D uNoise; vec4 N(vec2 p) { return texture2D(uNoise, p / 32.); }
        float gPx; float seg(float x, float w) { return 1. - smoothstep(w, w + gPx, x); }`)
      .replace(/#include <lights_(lambert_fragment|fragment_begin|fragment_maps|fragment_end)>/g, '').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <opaque_fragment>', `
        vec2 p = vP; gPx = max(length(dFdx(p)), length(dFdy(p))) * 1.1 + .002; float d = 9., line = 0., vein = 0., trench = 0., edge = 0.; vec2 id = vec2(0.); { ${PATTERN[kind]} }
        vec3 v = vAt - cameraPosition; float far = length(v); v /= far; float thin = 1. / (1. + gPx * 9.), seam = (1. - smoothstep(.022, .03 + gPx, d)) * thin, worn = (1. - smoothstep(.03, .10 + gPx, d)) * thin * (1. - seam); line = clamp(line, 0., 1.);
        vec4 A = N(p * .55 + id * 7.3), B = N(p * 2.3 + 11.), F = N(p * 7.); float tone = h2(id + 3.1), big = A.r, mid2 = B.r, fine = N(p * vec2(13., 9.)).r * thin, sc = smoothstep(.72, .95, N(p * vec2(1.3, 17.) + id * 3.).g) * thin;
        float shadow = getShadowMask();
        vec3 a = uSlab * (.42 + .30 * tone) * (.82 + .22 * big + .16 * mid2 + .10 * fine); a = mix(a, a * vec3(1.16, 1.0, .86), step(.66, h2(id + 9.7)) * .7); a *= 1. - edge; a = mix(a, uLine * (.55 + .4 * mid2), line); a *= 1. - .6 * seam; a = mix(a, a * 1.5 + .012, worn * .5); a = mix(a, vec3(.012, .02, .035), trench);
        vec3 light = uUp * .42 + uFront * .20 * max(0., uFrontDir.y) + uSunC * 1.35 * uSunK * uSunDir.y * shadow; light += fires(vAt, vec3(0., 1., 0.)); vec3 c = a * light;
        // every slab leans a little; small waves on top
        vec2 tilt = (vec2(h2(id + 1.7), h2(id + 5.3)) - .5) * .026 + (B.gb - .5) * .026 + (F.gb - .5) * .012 * thin; vec3 n = normalize(vec3(tilt.x, 1., tilt.y)); vec3 r = reflect(v, n); r.y = abs(r.y);
        float f = 1. - max(0., -dot(v, n)); f *= f; float rough = clamp(.35 + .5 * mid2 + .3 * big - .3 * tone, 0., 1.), k = (.20 + .62 * f) * uWet * (1. - .5 * rough) * (1. - .75 * seam) * (1. - .5 * trench); k = mix(k, k * 1.3 + .12, line);
        vec2 at = gl_FragCoord.xy / uSize; at.y = 1. - at.y; vec2 w = vec2(tilt.x * .85, tilt.y * 1.1); float lod = 1.6 + 1.7 * rough; vec4 g = textureLod(uMirror, at + w, lod) * .34; float dy = .014 + .030 * rough; g += (textureLod(uMirror, at + w + vec2(0., dy), lod) + textureLod(uMirror, at + w - vec2(0., dy), lod)) * .21 + (textureLod(uMirror, at + w + vec2(0., 2.4 * dy), lod) + textureLod(uMirror, at + w - vec2(0., 2.4 * dy), lod)) * .12;
        g.rgb = min(g.rgb, vec3(4.)); vec3 sky = vec3(0.); float hot = max(0., g.r - .55); g.rgb *= mix(vec3(.80, .93, 1.16), vec3(1.), clamp(hot * 2.5, 0., 1.)) * (1. + 1.4 * hot);
        // the sun lies long on the slabs
        vec2 toS = normalize(uSunAt.xz), toV = normalize(r.xz); float off = toV.x * toS.y - toV.y * toS.x, on = step(0., dot(toS, toV)); sky += uSunC * on * (1.8 * exp(-off * off * 300.) + .5 * exp(-off * off * 34.)) * smoothstep(.8, .05, r.y) * (.3 + .7 * shadow);
        vec3 mir = g.rgb + sky; c += mir * k; c += uFront * sc * .05;
        c += uVein * vein * uLamp * (.75 + .15 * sin(uT * 1.3 - p.y * .8)); c += uVein * .05 * exp(-abs(d) * 0.) * trench;
        gl_FragColor = vec4(inAir(c, vAt), 1.);`);
  };
  m.customProgramCacheKey = () => `duel-floor-${kind}`; return m;
}

/** A flat floor out of rows of points: across x along; own = coordinates of the pattern. */
export function sheet(nu: number, nv: number, at: (u: number, v: number) => [x: number, z: number, ox: number, oz: number]) {
  const pos: number[] = [], own: number[] = [], nor: number[] = [], idx: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, z, a, b] = at(i / nu, j / nv); pos.push(x, 0, z); nor.push(0, 1, 0); own.push(a, b); if (i && j) { const k = j * (nu + 1) + i; idx.push(k - nu - 2, k - nu - 1, k - 1, k - 1, k - nu - 1, k); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('own', new BufferAttribute(new Float32Array(own), 2)); g.setIndex(idx); return g;
}
export function floorMesh(g: BufferGeometry, m: MeshLambertMaterial, mirror: Mirror) { const o = new Mesh(g, m); m.side = 2; o.receiveShadow = true; o.frustumCulled = false; mirror.hide.push(o); o.onBeforeRender = (gl, scene, camera) => mirror.draw(gl, scene as Scene, camera); return o; }
