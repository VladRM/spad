/**
 * The skin of the shadow dragon: coal with burning cracks, and under it his own colours, which come back piece by piece.
 * Every corner (or every block of a chain) knows its piece of PATCHES (`pid`); the middle of the piece in the frame and its reach stand in uPP, its state in uPL. What is nearer to the middle than `lit` says is painted, so the colour creeps outwards
 * over the scales from where the light struck, with a glowing front; when lit is 1 the whole piece is his own.
 */
import { DoubleSide, FrontSide, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, Vector4, type IUniform } from 'three';
import { LIGHTS, NOISE, u, type Lights } from './light.ts';

export class Coat {
  /** middle of a piece, how far it reaches */ readonly at = Array.from({ length: 14 }, () => new Vector4(0, -99, 0, 1)); /** lit, light on it now, its turn 0..1, flash when it is done */ readonly how = Array.from({ length: 14 }, () => new Vector4());
  /** embers: 1 as always, more when he rages */ readonly rage = u(1); readonly u: Record<string, IUniform>;
  constructor(l: Lights) { this.u = { ...l.u, uPP: u(this.at), uPL: u(this.how), uRage: this.rage }; }
  private solid(name: string, o: { roughness: number; metalness: number; coil?: boolean; ember: number; env: number; both?: boolean }) {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: o.roughness, metalness: o.metalness, envMapIntensity: o.env * 1.6, side: o.both ? DoubleSide : FrontSide }); m.name = `eclipse_${name}`; if (o.coil) m.defines = { ...m.defines, COIL: 1 }; m.customProgramCacheKey = () => `eclipse_${name}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD_V}`).replace('#include <project_vertex>', `#include <project_vertex>\n${BODY_V}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${LIGHTS}\n${NOISE}\n${HEAD_F}`).replace('#include <color_fragment>', `#include <color_fragment>\n${PAINT(o.ember)}`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.62, roughnessFactor, paint);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= paint;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLOW}`);
    }; return m;
  }
  readonly make = () => ({ paint: this.solid('paint', { roughness: 0.46, metalness: 0, ember: 1, env: 0.8 }), joint: this.solid('joint', { roughness: 0.7, metalness: 0, ember: 0.5, env: 0.6 }), metal: this.solid('metal', { roughness: 0.3, metalness: 0.45, ember: 0.25, env: 1.2 }), coil: this.solid('coil', { roughness: 0.46, metalness: 0, coil: true, ember: 1, env: 0.8 }), elbow: this.solid('elbow', { roughness: 0.46, metalness: 0, ember: 0.6, env: 0.8, both: true }), eye: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), web: this.web() });
  /** The skin of his wings: black leather with burning veins, or gold glass with the sun behind it. `cell`: along the finger, across, which one. */
  private web() {
    const m = new ShaderMaterial({ side: DoubleSide, uniforms: this.u, vertexShader: `attribute vec3 color, cell; ${HEAD_V} varying vec3 vCol, vCell, vWn; void main() { vCol = color; vCell = cell; vWn = normal; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; int i = int(pid + .5); vPL = uPL[i]; vPT = distance(vW, uPP[i].xyz) / uPP[i].w; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `${LIGHTS}\n${NOISE}\n${HEAD_F} varying vec3 vCol, vCell, vWn;
      void main() {
        vec2 q = vec2(vCell.x * 3.6, vCell.y * 2.2 + vCell.z * 7.3); vec2 k = cracks(q); float d = front(q), paint = done(d), still = 1. - .93 * uGloom, thin = smoothstep(0., .9, vCell.x), rib = abs(vCell.y - .5) * 2.;
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); if (!gl_FrontFacing) n = -n; if (n.z < 0.) n = -n;
        vec3 coal = mix(vec3(.020, .012, .036), vec3(.050, .026, .082), thin * (1. - .5 * rib)) * still, own = vCol * (.42 + .62 * thin * (1. - .55 * rib) + .30 * uDay) * (1. - .16 * k.x) * mix(.03, 1., still);
        vec3 c = mix(coal, own, paint); c += (1. - paint) * ember(k, q, still); c += own * uSunC * .30 * paint * still; c += edge(d, k); c += (c * .8 + .015) * min(beamOn(vW, n), vec3(1.6)) + (c + .02) * emberOn(vW, n);
        gl_FragColor = vec4(c, 1.); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }`.replace('1.); #include', '1.);\n#include') }); m.name = 'eclipse_web'; return m;
  }
}
const HEAD_V = `attribute float pid; uniform vec4 uPP[14], uPL[14]; varying vec3 vW, vC, vOn; varying vec4 vPL; varying float vPT, vUp;`;
const BODY_V = `
  { mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = modelMatrix * instanceMatrix;
  #endif
  vec4 wp = mm * vec4(transformed, 1.); vW = wp.xyz; vOn = normal; vUp = position.y; vC = position * vec3(length(mm[0].xyz), length(mm[1].xyz), length(mm[2].xyz));
  #ifdef COIL
    vC = vec3(atan(position.x, position.y) * 1.9, (position.z + float(gl_InstanceID)) * 1.05, 0.); vOn = vec3(0., 0., 1.);
  #endif
  int i = int(pid + .5); vPL = uPL[i]; vPT = distance(vW, uPP[i].xyz) / uPP[i].w; }`;
const HEAD_F = `
  varying vec3 vW, vC, vOn; varying vec4 vPL; varying float vPT, vUp; uniform float uRage;
  #ifdef COIL
  #define CELL .85
  #else
  #define CELL .70
  #endif
  /* x: 1 on a crack, y: a number of the plate */
  vec2 cracks(vec2 p) { vec2 g = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); float h = h2(g + o); vec2 r = o + vec2(h, fract(h * 57.3)) * .72 + .14 - f; float l = dot(r, r); if (l < a) { b = a; a = l; id = h; } else if (l < b) b = l; } float w = sqrt(b) - sqrt(a), s = fwidth(w) * .8; return vec2(smoothstep(.075 + s, .015 - s * .3, w), id); }
  float front(vec2 q) { return vPL.x * 1.16 - .03 - (min(vPT, 1.) * .84 + (vn(q * 1.4) * .6 + vn(q * 3.7) * .4) * .20); }
  float done(float d) { return max(smoothstep(-.002, .007, d) * step(.004, vPL.x), step(.996, vPL.x)); }
  vec3 ember(vec2 k, vec2 q, float still) { float run = .5 + .5 * sin(uT * 1.7 + vn(q * .5) * 9.), field = smoothstep(.40 - .12 * uRage - .25 * vPL.z, .78 - .12 * uRage, vn(q * .42 + vec2(uT * .05, 3.))), a = (.05 + .95 * field * (.45 + .55 * run)) * (.35 + .5 * uRage) + vPL.z * field * (.5 + .35 * sin(uT * 4.2)) + vPL.y * .8; return mix(vec3(.95, .13, .015), vec3(1.4, .52, .09), clamp(a * .8, 0., 1.)) * k.x * a * still * (1. - .55 * uDawn); }
  vec3 edge(float d, vec2 k) { float on = step(.004, vPL.x) * step(vPL.x, .996), w = exp(-d * d * 2600.), wide = exp(-abs(d) * 11.) * step(d, .02); vec3 c = mix(vec3(1.3, .62, .12), vec3(.42, 1.25, 1.5), clamp(vPL.y * 1.4, 0., 1.)); return on * (c * w * (.45 + 1.6 * vPL.y) + c * wide * (.03 + .55 * vPL.y) * (.35 + .9 * k.x)) * (1. - .97 * uGloom * (1. - vPL.y)) + vPL.w * (vec3(.30, .8, 1.) * exp(-pow(vPT - (1. - vPL.w) * 1.3, 2.) * 40.) * .8 + vec3(.16, .09, .02) * vPL.w); }`;
const PAINT = (ember: number) => `
  vec3 N0 = abs(vOn); vec2 cq = N0.z >= max(N0.x, N0.y) ? vC.xy : N0.x > N0.y ? vC.zy : vC.xz; cq *= CELL; vec2 ck = cracks(cq); float cd = front(cq), paint = done(cd), still = 1. - .93 * uGloom, embers = float(${ember.toFixed(2)});
  vec3 own = diffuseColor.rgb;
  #ifdef COIL
    own = mix(own, vec3(.86, .48, .09), smoothstep(1.16, 1.24, vUp)); own = mix(own, vec3(.80, .66, .48), smoothstep(-.52, -.60, vUp));
  #endif
  float lum = dot(own, vec3(.3, .5, .2)); vec3 coal = mix(vec3(.030, .020, .050), vec3(.070, .046, .105), clamp(lum * 1.4 + (ck.y - .5) * .35, 0., 1.)); diffuseColor.rgb = mix(coal, own, paint);`;
const GLOW = `
  { vec3 V0 = normalize(vViewPosition); float f = 1. - max(0., dot(normal, V0)); f = f * f * f; totalEmissiveRadiance += (1. - paint) * embers * ember(ck, cq, still) + edge(cd, ck) + own * paint * (.10 + .05 * uDay) * mix(.25, 1., still) + f * (uSunC * .16 + uSkyC * .10) * (.3 + .7 * smoothstep(-.4, .6, normal.y)) * still;
    totalEmissiveRadiance += (diffuseColor.rgb * .9 + .012) * min(beamOn(vW, normal), vec3(2.2)) + (diffuseColor.rgb + .03) * emberOn(vW, normal); }`;
