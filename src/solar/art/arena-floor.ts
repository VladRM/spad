/**
 * The round floor: polished slabs drawn in the shader. It takes the one shadow, the warm light of what burns, burn marks (Burns), light in the channels, soft dark spots under hero and dragon,
 * and a real, small and soft mirror picture of what stands on it (Mirror). It stays dark, so that golden signs and fire read well. After src/duel/view/places/floor.ts.
 */
import { AddEquation, CircleGeometry, CustomBlending, DataTexture, DynamicDrawUsage, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, MaxEquation, Mesh, MeshLambertMaterial, NoToneMapping, OneFactor, OrthographicCamera, PerspectiveCamera, Plane, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SrcColorFactor, Vector2, Vector3, Vector4, WebGLRenderTarget, ZeroFactor, type Camera, type Object3D, type WebGLRenderer } from 'three';
import { ARENA } from '../frame.ts';
import { FIRES, SKY, type Uniforms } from './arena-look.ts';

/** Picture of the world upside down, once per picture, made when the floor is about to be drawn. Leaves the renderer as it was. */
export class Mirror {
  readonly target = new WebGLRenderTarget(16, 16, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }); readonly size = new Vector2(1, 1); on = true; /** share of the size of the picture */ share = 0.36;
  /** Not worth a reflection: sky, clouds, far things. */ readonly hide: Object3D[] = []; private readonly eye = new PerspectiveCamera(); private busy = false; private readonly plane = new Plane(); private readonly q = new Vector4(); private readonly clip = new Vector4(); private readonly was: boolean[] = []; private readonly flip = new Matrix4().makeScale(1, -1, 1); private readonly view = new Vector4();
  draw(gl: WebGLRenderer, scene: Scene, camera: Camera) {
    if (this.busy || !this.on || !(camera as PerspectiveCamera).isPerspectiveCamera) return; const s = this.size, t = this.target; if (gl.getRenderTarget()) { const r = gl.getRenderTarget()!; s.set(r.width, r.height); } else gl.getDrawingBufferSize(s);
    const w = Math.max(8, Math.round(s.x * this.share)), h = Math.max(8, Math.round(s.y * this.share)); if (t.width !== w || t.height !== h) t.setSize(w, h); this.busy = true;
    // the camera under the floor: y mirrored in the world and once more in the picture, so that the winding of the triangles stays
    const e = this.eye; e.matrixAutoUpdate = false; e.matrixWorldAutoUpdate = false; e.matrixWorld.copy(this.flip).multiply(camera.matrixWorld).multiply(this.flip); e.matrixWorldInverse.copy(e.matrixWorld).invert(); e.matrixWorld.decompose(e.position, e.quaternion, e.scale); e.projectionMatrix.copy(camera.projectionMatrix); e.projectionMatrix.elements[9] *= -1; e.near = (camera as PerspectiveCamera).near; e.far = (camera as PerspectiveCamera).far;
    // nothing from below the floor, nor what lies flat on it (signs, rings of light)
    const p = this.plane.set(UP, -0.1).applyMatrix4(e.matrixWorldInverse), c = this.clip.set(p.normal.x, p.normal.y, p.normal.z, p.constant), m = e.projectionMatrix.elements, q = this.q; q.set((Math.sign(c.x) + m[8]) / m[0], (Math.sign(c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); c.multiplyScalar(2 / c.dot(q)); m[2] = c.x; m[6] = c.y; m[10] = c.z + 1; m[14] = c.w; e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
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

/** Half the side of the square that the burn map covers. */
const SPAN = 15.5;
/** What fire leaves on the floor: a small picture of heat (red, cools within about four seconds) and soot (green, fades in about ten). One stamp = a line with round ends. When nothing burns, it costs nothing. */
export class Burns {
  readonly target = new WebGLRenderTarget(384, 384, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  private readonly scene = new Scene(); private readonly camera = new OrthographicCamera(); private readonly fade: ShaderMaterial; private readonly g = new InstancedBufferGeometry(); private readonly line = new InstancedBufferAttribute(new Float32Array(16 * 4), 4).setUsage(DynamicDrawUsage); private readonly how = new InstancedBufferAttribute(new Float32Array(16 * 3), 3).setUsage(DynamicDrawUsage); private n = 0; private idle = 99; private wipe = true;
  constructor() {
    const q = new PlaneGeometry(2, 2), k = { value: new Vector3(1, 1, 1) }; this.fade = new ShaderMaterial({ uniforms: { k }, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: SrcColorFactor, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform vec3 k; void main() { gl_FragColor = vec4(k, 1.); }' });
    this.g.index = q.index; this.g.setAttribute('position', q.attributes.position); this.g.setAttribute('line', this.line); this.g.setAttribute('how', this.how);
    const m = new ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor, vertexShader: `attribute vec4 line; attribute vec3 how; varying vec2 vP; varying vec4 vL; varying vec3 vH; void main() { vec2 a = line.xy, b = line.zw, d = b - a; float l = length(d); d = l > .001 ? d / l : vec2(1., 0.); vec2 p = (a + b) * .5 + d * position.x * (l * .5 + how.x * 1.3) + vec2(-d.y, d.x) * position.y * how.x * 1.3; vP = p; vL = line; vH = how; gl_Position = vec4(p / ${SPAN.toFixed(1)}, 0., 1.); }`,
      fragmentShader: 'varying vec2 vP; varying vec4 vL; varying vec3 vH; void main() { vec2 a = vP - vL.xy, b = vL.zw - vL.xy; float h = clamp(dot(a, b) / max(1e-4, dot(b, b)), 0., 1.), r = length(a - b * h) / vH.x, k = smoothstep(1.25, .35, r); gl_FragColor = vec4(vH.y * k, vH.z * smoothstep(1.3, .7, r), 0., 1.); }' });
    const f = new Mesh(q, this.fade), s = new Mesh(this.g, m); f.frustumCulled = s.frustumCulled = false; f.renderOrder = 0; s.renderOrder = 1; this.scene.add(f, s);
  }
  /** From (ax, az) to (bx, bz), half width; heat and soot 0..1. */
  stamp(ax: number, az: number, bx: number, bz: number, half: number, heat: number, soot: number) { if (this.n >= 16) return; this.line.setXYZW(this.n, ax, az, bx, bz); this.how.setXYZ(this.n++, half, heat, soot); this.idle = 0; }
  clear() { this.wipe = true; this.n = 0; }
  /** Once per picture, before anything is drawn. */
  draw(gl: WebGLRenderer, dt: number) {
    this.idle += dt; if (this.idle > 22 && !this.wipe) return; const k = this.fade.uniforms.k.value as Vector3; if (this.wipe) k.set(0, 0, 0); else k.set(Math.exp(-0.85 * dt), Math.exp(-0.28 * dt), 1); this.wipe = false; this.g.instanceCount = this.n; if (this.n) this.line.needsUpdate = this.how.needsUpdate = true; this.n = 0;
    const rt = gl.getRenderTarget(), auto = gl.autoClear, sh = gl.shadowMap.autoUpdate; gl.autoClear = false; gl.shadowMap.autoUpdate = false; gl.setRenderTarget(this.target); gl.render(this.scene, this.camera); gl.setRenderTarget(rt); gl.autoClear = auto; gl.shadowMap.autoUpdate = sh;
  }
}

/** d = distance to the next seam, id = of the slab, line = metal, vein = light, trench = where it lies, edge = darker border. Rings: medallion, 2.7, 5.1, 7.3 (where the bumpers lie), 8.55, 11.1, channel, 14.6. */
const PATTERN = `float r = length(p), a = atan(p.x, p.y) / TAU + .5, r0 = 0., r1 = 2.7, n = 1.;
   if (r > 11.55) { r0 = 11.55; r1 = 14.7; n = 36.; } else if (r > 11.15) { r0 = 11.15; r1 = 11.55; n = 36.; } else if (r > 8.5) { r0 = 8.5; r1 = 11.15; n = 24.; } else if (r > 7.5) { r0 = 7.5; r1 = 8.5; n = 12.; } else if (r > 5.1) { r0 = 5.1; r1 = 7.5; n = 24.; } else if (r > 2.7) { r0 = 2.7; r1 = 5.1; n = 12.; }
   float t = a * n + step(5.05, r0) * step(r0, 5.2) * .5 + step(11.5, r0) * .5, c = (fract(t) - .5) / n * TAU * r, wide = .5 / n * TAU * r; d = min(min(r - r0, r1 - r), n > 1.5 ? wide - abs(c) : 9.); id = vec2(mod(floor(t), n), r0);
   line = seg(abs(r - 2.7), .06) + seg(abs(r - 7.44), .035) + seg(abs(r - 8.56), .035) + .8 * seg(abs(r - 5.1), .025) + seg(abs(r - 11.05), .03) + seg(abs(r - 11.65), .03);
   // rays of the sun: gold laid into the outer slabs, and a sun with sixteen points in the middle
   float q12 = abs(fract(a * 12.) - .5) * TAU / 12. * r, w12 = .16 * smoothstep(10.95, 8.7, r); if (r > 8.7 && r < 10.95) line += seg(q12, w12); float q24 = abs(fract(a * 24. + .5) - .5) * TAU / 24. * r; if (r > 11.9 && r < 14.2) line += seg(q24, .11 * smoothstep(11.9, 14.2, r));
   if (r < 2.7) { float b = abs(fract(a * 16.) - .5) * 2., pt = r - mix(1.05, mix(2.42, 1.75, step(.5, fract(a * 8.))), 1. - b); line += .85 * (1. - smoothstep(-gPx, gPx, pt)) * step(.88, r) + seg(abs(r - .78), .05); d = min(d, min(abs(pt), abs(r - .88))); id = vec2(step(pt, 0.), step(r, .88) * 3.); }
   trench = step(11.15, r) * step(r, 11.55); vein = trench * smoothstep(.03, .07, d) * step(.24, fract(a * 18.)); edge = smoothstep(14.1, 14.7, r) * .25; if (r > 7.5 && r < 8.5) edge = .45;`;

export function makeFloor(s: Uniforms, mirror: Mirror, burns: Burns) {
  const m = new MeshLambertMaterial({ color: '#ffffff', toneMapped: false, fog: false });
  m.onBeforeCompile = (o) => {
    Object.assign(o.uniforms, s.u, { uMirror: { value: mirror.target.texture }, uSize: { value: mirror.size }, uNoise: { value: noise ??= noiseTexture() }, uBurn: { value: burns.target.texture } });
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.)).xyz;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>
        #define TAU 6.2831853
        varying vec3 vAt; uniform sampler2D uMirror, uBurn, uNoise; uniform vec2 uSize; uniform vec3 uFront, uSunC, uUp, uDown, uSlab, uLine, uVein, uFrontDir, uSunDir, uFeet, uBody; uniform float uWet, uT, uLamp, uSunK, uVeinK, uPulse, uPulseK; ${SKY} ${FIRES}
        float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        vec4 N(vec2 p) { return texture2D(uNoise, p / 32.); }
        /** Distance to the edge between two plates of broken stone; only asked for where it burns. */
        float plates(vec2 p) { vec2 i = floor(p), f = p - i; float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), q = g + .15 + .7 * vec2(h2(i + g), h2(i + g + 31.7)) - f; float d = length(q); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
        float gPx; float seg(float x, float w) { return 1. - smoothstep(w, w + gPx, x); }`)
      .replace(/#include <lights_(lambert_fragment|fragment_begin|fragment_maps|fragment_end)>/g, '').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <opaque_fragment>', `
        vec2 p = vAt.xz; gPx = max(length(dFdx(p)), length(dFdy(p))) * 1.1 + .002; float d = 9., line = 0., vein = 0., trench = 0., edge = 0., rho = length(p); vec2 id = vec2(0.); { ${PATTERN} }
        vec3 v = vAt - cameraPosition; float far = length(v); v /= far; float thin = 1. / (1. + gPx * 9.), seam = (1. - smoothstep(.022, .03 + gPx, d)) * thin, worn = (1. - smoothstep(.03, .10 + gPx, d)) * thin * (1. - seam); line = clamp(line, 0., 1.);
        vec4 A = N(p * .55 + id * 7.3), B = N(p * 2.3 + 11.), F = N(p * 7.); float tone = h2(id + 3.1), big = A.r, mid2 = B.r, fine = N(p * vec2(13., 9.)).r * thin, sc = smoothstep(.72, .95, N(p * vec2(1.3, 17.) + id * 3.).g) * thin;
        float shadow = getShadowMask(), under = distance(p, uFeet.xz) / (.58 + .24 * uFeet.y), foot = 1. - (.55 - .2 * min(1., uFeet.y)) * smoothstep(1., .2, under), body = 1. - .42 / (1. + .5 * uBody.y) * smoothstep(1., .25, distance(p, uBody.xz) / (3.4 + .3 * uBody.y));
        vec3 a = uSlab * (.40 + .26 * tone) * (.82 + .22 * big + .16 * mid2 + .10 * fine); a = mix(a, a * vec3(1.20, 1.0, .84), step(.62, h2(id + 9.7)) * .7); a *= 1. - edge; a = mix(a, uLine * (.42 + .4 * mid2) * mix(vec3(.34, .38, .60), vec3(1.), smoothstep(10.9, 11.1, rho)), line); /* inside, where the golden signs lie, the metal is dull */ a *= 1. - .6 * seam; a = mix(a, a * 1.5 + .012, worn * .5); a = mix(a, vec3(.012, .02, .035), trench);
        vec4 burn = texture2D(uBurn, p / ${(SPAN * 2).toFixed(1)} + .5); a *= 1. - .62 * clamp(burn.g * (.7 + .6 * mid2), 0., 1.);
        vec3 light = uUp * .40 + uFront * .12 + uSunC * .72 * uSunK * uSunDir.y * shadow; light *= foot * body; light += fires(vAt, vec3(0., 1., 0.)); vec3 c = a * light;
        // every slab leans a little; small waves on top
        vec2 tilt = (vec2(h2(id + 1.7), h2(id + 5.3)) - .5) * .026 + (B.gb - .5) * .026 + (F.gb - .5) * .012 * thin; vec3 n = normalize(vec3(tilt.x, 1., tilt.y)); vec3 r = reflect(v, n); r.y = abs(r.y);
        float f = 1. - max(0., -dot(v, n)); f *= f; float rough = clamp(.35 + .5 * mid2 + .3 * big - .3 * tone, 0., 1.), k = (.18 + .60 * f) * uWet * (1. - .5 * rough) * (1. - .75 * seam) * (1. - .5 * trench) * (1. - .5 * min(1., burn.g)); k = mix(k, k * 1.25 + .08, line);
        vec2 at = gl_FragCoord.xy / uSize; at.y = 1. - at.y; vec2 w = vec2(tilt.x * .85, tilt.y * 1.1); float lod = 1.6 + 1.7 * rough; vec4 g = textureLod(uMirror, at + w, lod) * .34; float dy = .014 + .030 * rough; g += (textureLod(uMirror, at + w + vec2(0., dy), lod) + textureLod(uMirror, at + w - vec2(0., dy), lod)) * .21 + (textureLod(uMirror, at + w + vec2(0., 2.4 * dy), lod) + textureLod(uMirror, at + w - vec2(0., 2.4 * dy), lod)) * .12;
        g.rgb = min(g.rgb, vec3(4.)); float hot = max(0., g.r - .55); g.rgb *= mix(vec3(.80, .93, 1.16), vec3(1.), clamp(hot * 2.5, 0., 1.)) * (1. + 1.4 * hot); g.a = clamp(g.a, 0., 1.);
        // where nothing stands, the sky; the sun lies long on the slabs, but never as bright as a sign
        vec3 sky = skyCol(normalize(vec3(r.x, r.y * .8 + .06, r.z))) * .27 * (1. - g.a); vec2 toS = normalize(uSunAt.xz), toV = normalize(r.xz); float off = toV.x * toS.y - toV.y * toS.x, on = step(0., dot(toS, toV)); sky += uSunC * uSunK * on * (.95 * exp(-off * off * 260.) + .30 * exp(-off * off * 30.)) * smoothstep(.75, .05, r.y) * (.3 + .7 * shadow) * (1. - .8 * g.a) * smoothstep(1., 9., rho + 3. * dot(p / max(rho, .1), toS));
        c += (g.rgb + sky) * k * foot; c += uFront * sc * .012;
        // light in the channels: a slow wave, and a ring that runs outwards after a blow
        float wave = .5 + .5 * sin(atan(p.x, p.y) * 3. - uT * .7), pr = rho - uPulse, ring = uPulseK * exp(-pr * pr * .6); c += uVein * vein * uVeinK * (.55 + .35 * wave + 1.6 * ring); c += uVein * (uVeinK - .5) * .10 * exp(-abs(rho - 11.35) * 1.6) * (.6 + .4 * wave); c += uLine * (line * 1.8 + worn * .5) * ring;
        // lamps of the rail on the outer slabs
        c += a * vec3(1., .52, .18) * uLamp * 1.1 * exp(-(14.6 - rho) * .9);
        // cracks that still glow
        if (burn.r > .012) { float h = burn.r, e1 = plates(p * 1.15 + (B.gb - .5) * .5), e2 = plates(p * 2.7 + 9.), crack = max(smoothstep(.085 + .05 * h, .02, e1), .55 * smoothstep(.10, .02, e2) * smoothstep(.15, .5, h)), core = smoothstep(.55, 1., h + .35 * (mid2 - .5)); vec3 fire = mix(vec3(.75, .07, .01), vec3(1., .42, .06), smoothstep(.10, .55, h)); fire = mix(fire, vec3(1., .80, .36), smoothstep(.6, 1., h)); c += fire * (crack * min(1., h * 2.6) * 1.25 + core * .55 + h * .07) * (.9 + .1 * sin(uT * 9. + p.x * 2.)); }
        gl_FragColor = vec4(inAir(c, vAt), 1.);`);
  };
  m.customProgramCacheKey = () => 'solar-floor'; const o = new Mesh(new CircleGeometry(ARENA.floor + 0.2, 72).rotateX(-Math.PI / 2), m); o.receiveShadow = true; o.frustumCulled = false; o.name = 'floor'; mirror.hide.push(o); o.onBeforeRender = (gl, scene, camera) => mirror.draw(gl, scene as Scene, camera); return o;
}
