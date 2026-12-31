/** The face of the little thief: a dark visor with drawn eyes, brows and mouth. Everything is a number, so every expression melts into the next one. */
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector4 } from 'three';

/** The numbers of a face, in the order of uF. `wink` closes the eye on the right of the picture; joy ^ ^, squeeze > <, star and spiral take the place of the eyeballs. */
export const FACE = ['open', 'lid', 'tilt', 'low', 'lookX', 'lookY', 'pupil', 'wink', 'joy', 'squeeze', 'star', 'spiral', 'mouth', 'gape', 'smile', 'teeth', 'tongue', 'mouthX', 'mouthY', 'cheek', 'brow', 'browY', 'browTilt', 'odd'] as const;
export type FacePart = (typeof FACE)[number];
/** Half sizes of the head; half width, middle and half height of the visor on it, radians. The same in blender/drum_thief.py. */
const HEAD = [0.6, 0.51, 0.55], WIDE = 1.1, MID = -0.07, TALL = 0.6;

/** Place on the visor (x -2..2, y -1..1) -> place on the head. */
export function onVisor(x: number, y: number, k: number, out: { set(x: number, y: number, z: number): unknown }) { const a = x / 2 * WIDE, b = MID + y * TALL; out.set(Math.cos(b) * Math.sin(a) * HEAD[0] * k, Math.sin(b) * HEAD[1] * k, Math.cos(b) * Math.cos(a) * HEAD[2] * k); }

export function makeFace() {
  const F = Array.from({ length: 6 }, () => new Vector4()), uniforms = { uF: { value: F }, uT: { value: 0 }, uFlash: { value: 0 }, /** sharpness for small pictures */ uGlow: { value: 1 } };
  const g = new BufferGeometry(), nx = 20, ny = 10, at: number[] = [], uv: number[] = [], ix: number[] = [], p = { set: (x: number, y: number, z: number) => at.push(x, y, z) };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx * 2 - 1) * 2, y = j / ny * 2 - 1; onVisor(x, y, 1.012, p); uv.push(x, y); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, c = a + nx + 1; ix.push(a, a + 1, c + 1, a, c + 1, c); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix);
  const m = new ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: 'varying vec2 vP; varying vec3 vN, vV; void main() { vP = uv; vN = normalize(normalMatrix * normalize(position * vec3(2.78, 3.84, 3.3))); vec4 v = modelViewMatrix * vec4(position, 1.); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform vec4 uF[6]; uniform float uT, uFlash, uGlow; varying vec2 vP; varying vec3 vN, vV;
      float w; float cov(float d) { return clamp(.5 - d / w, 0., 1.); }
      float oval(vec2 p, vec2 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / max(b, 1e-3); }
      float line(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
      float star(vec2 p, float r) { float a = atan(p.x, p.y), k = 6.2831853 / 5.; a = abs(mod(a + k * .5, k) - k * .5); vec2 q = length(p) * vec2(sin(a), cos(a)) - vec2(0., r), e = vec2(sin(k * .5), cos(k * .5)) * r * .52 - vec2(0., r); q -= e * clamp(dot(q, e) / dot(e, e), 0., 1.); return length(q) * sign(q.x * e.y - q.y * e.x) * -1.; }
      const vec3 CREAM = vec3(1., .995, .98), INK = vec3(.075, .035, .13), GLOW = vec3(.88, .47, .78);
      void main() {
        vec2 b = abs(vec2(vP.x * .75, vP.y)) - vec2(.88, .38); if (length(max(b, 0.)) + min(max(b.x, b.y), 0.) > .64) discard;
        w = max(length(vec2(dFdx(vP.y), dFdy(vP.y))), .5 * length(vec2(dFdx(vP.x), dFdy(vP.x)))) * 1.1; vec2 p = vP; vec3 N = normalize(vN), V = normalize(vV);
        float edge = 1. - max(dot(N, V), 0.); vec3 c = mix(vec3(.062, .034, .105), vec3(.20, .115, .31), smoothstep(-.4, 1.1, vP.y) * .55 + edge * edge * .6);
        vec4 kind = smoothstep(.3, .7, uF[2]); float live = 1. - max(max(kind.x, kind.y), max(kind.z, kind.w));
        for (float s = -1.; s < 2.; s += 2.) {
          float size = 1. + uF[5].w * s, shut = s > 0. ? uF[1].w : 0., open = max(.02, uF[0].x * (1. - shut)); vec2 e = p - vec2(s * .74, .17), r = vec2(.61, .69) * size; float inner = -s * e.x;
          float glow = exp(-max(0., oval(e, r)) * 5.) * .20 * uGlow; c += GLOW * glow * live;
          // the ball with its lids
          float ball = oval(e, vec2(r.x, r.y * open)), top = e.y - r.y * uF[0].y + uF[0].z * inner, d = max(max(ball, top / sqrt(1. + uF[0].z * uF[0].z)), -e.y - r.y * (1. - uF[0].w) + e.x * e.x * .5);
          vec3 eye = mix(CREAM, vec3(.78, .66, .88), smoothstep(-.05, -.75, e.y) * .7); eye = mix(eye, vec3(.62, .48, .74), smoothstep(-.16, 0., top) * step(uF[0].y, .95) * .8);
          vec2 q = e - uF[1].xy * vec2(.27, .27) * size; float k = uF[1].z; float pu = oval(q, vec2(.30, .36) * k);
          eye = mix(eye, vec3(.42, .20, .55), cov(pu - .055)); eye = mix(eye, INK, cov(pu)); eye = mix(eye, vec3(.45, .26, .62), cov(oval(q + vec2(0., .17) * k, vec2(.17, .11) * k)) * .75);
          eye = mix(eye, vec3(1.), max(cov(length(q - vec2(-.10, .15) * k) - .105 * k), cov(length(q - vec2(.11, -.13) * k) - .045 * k)));
          float whole = live * smoothstep(.06, .16, open); c = mix(c, eye, cov(d) * whole);
          c = mix(c, vec3(.60, .36, .72), cov(max(abs(top) - .035, ball)) * whole * step(uF[0].y, .95));
          // drawn eyes: laughing or shut, squeezed, stars, spirals
          vec2 a = e - vec2(0., mix(-.24, .10, step(uF[2].x, max(shut, 1. - uF[0].x) - .01) * step(uF[2].x, .5) * step(shut, .5))); float up = a.y > -.02 ? 1. : 0.;
          float arch = max(abs(length(a / vec2(.50, .56)) - 1.) * .50 - .115, -a.y - .02); c = mix(c, CREAM, cov(arch) * max(kind.x, live * (1. - smoothstep(.06, .16, open))) * up);
          c = mix(c, CREAM, cov(min(line(e, vec2(-s * .36, 0.), vec2(s * .40, .40)), line(e, vec2(-s * .36, 0.), vec2(s * .40, -.36))) - .105) * kind.y);
          float sp = uT * 3. * s, cs = cos(sp), sn = sin(sp); c = mix(c, vec3(1., .985, .93), cov(star(mat2(cs, -sn, sn, cs) * e, .66)) * kind.z);
          float l = length(e / vec2(.9, 1.)), an = atan(e.y, e.x * s) / 6.2831853, spi = abs(fract(l * 3.3 - an + uT * 2.2) - .5) * 2.; c = mix(c, mix(CREAM, INK, smoothstep(.42, .58, spi)), cov(l - .62) * kind.w);
          // brow, cheek
          vec2 h = p - vec2(s * .74, .17 + uF[5].y); float ih = -s * h.x; h.y += uF[5].z * ih + ih * ih * .35 - uF[5].w * s * .5; c = mix(c, GLOW * 1.08, cov(length(vec2(max(abs(h.x) - .36, 0.), h.y)) - .075) * uF[5].x);
          c = mix(c, GLOW, .5 * uF[4].w * smoothstep(.24, .08, length((p - vec2(s * 1.42, -.42)) * vec2(1., 1.25))));
        }
        vec2 m = p - vec2(uF[4].y, uF[4].z); float mw = max(uF[3].x, .02), q = m.x / mw, y = m.y - uF[3].z * (min(q * q, 1.2) - .35) * .24 - uF[5].w * 1.9 * m.x, /* odd = also a crooked mouth */ gape = max(uF[3].y, .012), d = oval(vec2(m.x, y), vec2(mw, y > 0. ? gape * .45 + .02 : gape)); d = mix(length(vec2(max(abs(m.x) - mw * .92, 0.), y)) - .012, d, smoothstep(.05, .13, gape)); float lip = d - .055;
        c = mix(c, CREAM, cov(lip)); vec3 in_ = vec3(.27, .06, .19); in_ = mix(in_, vec3(.95, .42, .60), cov(oval(vec2(m.x, y + gape * 1.05), vec2(mw * .72, gape * .80))) * uF[4].x); { float gap = smoothstep(.055, .03, abs(fract(m.x * 5.5) - .5) / 5.5 * 2.) * step(.07, uF[5].w); in_ = mix(in_, mix(vec3(1.), INK, gap * .75), cov(gape * .45 + .02 - uF[3].w - y) * step(.01, uF[3].w)); } c = mix(c, in_, cov(d) * smoothstep(.02, .07, gape));
        // glass over it all: one soft window of light, a bright edge
        float gl = smoothstep(.10, .0, abs(p.y - .80 + p.x * p.x * .10)) * smoothstep(-1.75, -1.2, p.x) * smoothstep(.1, -.7, p.x); c += vec3(.75, .70, 1.) * (gl * .28 + pow(edge, 3.) * .35);
        c = mix(c, vec3(1., .97, .95), uFlash); gl_FragColor = linearToOutputTexel(vec4(pow(max(c, 0.), vec3(2.2)), 1.));
      }`,
  });
  const mesh = new Mesh(g, m); mesh.name = 'thief_face';
  return { mesh, uniforms, /** `f` holds the numbers by name. */ show(f: Record<FacePart, number>) { for (let i = 0; i < FACE.length; i++) F[i >> 2].setComponent(i & 3, f[FACE[i]]); } };
}
