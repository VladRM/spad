/**
 * The sky of the eclipse, painted on one great sheet far behind everything, in units of the plate: indigo to violet, painted clouds that sweep towards the sun, stars, and the black sun with its corona. The disc of the moon comes and goes with `eclipse`.
 * The sheet turns with the orbit at half speed; the sun stays in the picture and only drifts a little.
 * When the camera looks up (`uRise`) the bands of cloud sink away, the black sun grows and glides to the middle, and the clouds stand round it as one great whirl. `uStep` of its three rings are broken; every one lets more of the corona through.
 */
import { Mesh, NoColorSpace, PlaneGeometry, RepeatWrapping, ClampToEdgeWrapping, ShaderMaterial, TextureLoader, type Texture, Vector2, Vector4 } from 'three';
import { ease } from '../../comun/fx/glsl.ts';
import { EYE, EYE_Z, FAR } from './plate.ts';
import { LIGHTS, NOISE, u, type Lights } from './light.ts';
import type { Staging } from './staging.ts';
import { SOFT } from './tower-paint.ts';

const Z = -620, SCALE = (EYE_Z - Z) / FAR; /** middle of the sun on the plate, radius of its disc */ export const SUN = { x: 3.4, y: 6.75, r: 1.2, drift: 1.1 } as const;
/** Where it is before him in the last act. */ const HIGH = { x: 0, y: 4.5, r: 3.6 } as const; /** where the sun is seen now (plate) */ export const sunNow = { x: SUN.x as number, y: SUN.y as number, r: SUN.r as number };
/** GLSL: a far thing at w slides by uShift on the plate. */ export const SLIDE = `w.xy += uShift * (${EYE_Z.toFixed(4)} - w.z) / ${FAR.toFixed(4)};`;
export const loadArt = async (n: 'high' | 'clouds') => { const t: Texture = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/pod/${n}.webp`); t.colorSpace = NoColorSpace; t.anisotropy = 4; t.premultiplyAlpha = n === 'clouds'; t.wrapS = n === 'clouds' ? ClampToEdgeWrapping : RepeatWrapping; t.wrapT = ClampToEdgeWrapping; return t; };

export class Sky {
  readonly mesh: Mesh; private readonly sun = u(new Vector4(SUN.x, SUN.y, SUN.r, 0)); private readonly turn = u(0); private readonly ray = u(Array.from({ length: 4 }, () => new Vector2(0, -99)));
  constructor(private readonly l: Lights, high: Texture) {
    const g = new PlaneGeometry(76, 34).translate(0, 1, 0), m = new ShaderMaterial({ uniforms: { ...l.u, uHigh: u(high), uDisc: this.sun, uTurn: this.turn, uRay: this.ray }, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; vec4 q = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = q; }',
      fragmentShader: `${LIGHTS} ${NOISE} ${SOFT} uniform sampler2D uHigh; uniform vec4 uDisc; uniform float uTurn; uniform vec2 uRay[4]; varying vec2 vP;
        void main() {
          vec2 p = vP, s = p - uDisc.xy; p.x -= uShift.x * .5; float up = (p.y + 2.4 + 8. * uRise) / 11.4, r = length(s), ecl = uDisc.w, tot = smoothstep(.80, 1., ecl), big = uDisc.z / 1.2;
          vec3 c = mix(uLow, uMid, smoothstep(-.02, .34, up)); c = mix(c, uTop, smoothstep(.22, .86, up)); c = mix(c, uCloudD * 1.05, smoothstep(.03, -.30, up)); c += uLow * .28 * exp(-r * .30 / big) * (.35 - .22 * uRise + uDay);
          /* clouds: the picture is laid twice round the sky */
          vec2 q = vec2(p.x * .0208 + uTurn + .44, clamp(.05 + .93 * pow(max(up, 0.), .82), .004, .996)); float v = 0., w = 0., body = 0., wh = 0., vw = 0., ww = 0.;
          /* behind him it stays calm */ vec2 mid = vec2(p.x / 9.5, (p.y - 5.2) / 4.2); float low = 1. - smoothstep(.15, .75, uRise); if (low > 0.) { v = texture2D(uHigh, q).r; w = texture2D(uHigh, q + vec2(-.0022, .012)).r; body = smoothstep(.20, .62, v) * smoothstep(-.02, .10, up) * (1. - .88 * exp(-dot(mid, mid) * 1.1) * (1. - uGloom)) * low * smoothstep(1.02, .90, up); }
          /* the whirl: the same picture bent round the sun, the tops of its heaps turned to the light */
          if (uRise > .2) { vec2 o = s * vec2(.74, 1.); float R0 = length(o), l = log(max(R0, .5)), an = atan(o.x, -o.y) / 6.28318; vec2 k = vec2(an * .5 + .15 * l + uT * .0012 + uTurn + .06, clamp(.955 - .36 * (l - 1.50), .02, .985)), d = vec2(-.0024, .012); vw = textureLod(uHigh, k, .3).r; ww = textureLod(uHigh, k + d, .3).r;
            /* where the picture meets itself, below him */ float seam = smoothstep(.36, .5, abs(an)) * .5; if (seam > 0.) { k.x -= sign(an) * .5; vw = mix(vw, textureLod(uHigh, k, .3).r, seam); ww = mix(ww, textureLod(uHigh, k + d, .3).r, seam); } wh = smoothstep(.16, .56, vw) * smoothstep(4.4, 6.6, R0) * smoothstep(.2, .85, uRise); float t = wh / max(.001, wh + body * (1. - wh)); v = mix(v, vw, t); w = mix(w, ww, t); body = wh + body * (1. - wh); }
          float lit = smoothstep(.42, .92, v) * .55 + .60 * smoothstep(-.02, .22, v - w), near = exp(-max(0., r - uDisc.z * .9) * .20 / sqrt(big));
          vec3 L = mix(uCloudL * .80, uCloudL + uSunC * .35, near), D = mix(mix(uCloudD, uMid, .35), uCloudD * 1.25, near); c = mix(c, mix(D, L, clamp(lit, 0., 1.)), body * mix(.80, .68, up) + wh * .22 * body); c += uSunC * body * (1. - body) * .9 * near * (.4 + uDay + .35 * uStep * uRise); /* the inner edge of the whirl burns */ c += uSunC * wh * lit * near * uRise * (.03 + .20 * uStep);
          /* stars */
          float dark = (1. - uDay) * (1. - body) * smoothstep(.10, .45, up) * (1. - .35 * uGloom); if (dark > .01) { vec2 g = (p + vec2(uTurn * 48., 0.)) * 1.15, i = floor(g), f = fract(g) - .5, o = vec2(h2(i), h2(i + 7.7)) - .5; float n = h2(i + 3.3), d = length(f - o * .8), k = step(.56, n), big = smoothstep(.93, 1., n); c += vec3(.80, .84, 1.) * dark * k * smoothstep(.034 + .05 * big, .0, d) * (.45 + .55 * sin(uT * (.8 + 2. * n) + n * 40.) * .6 + .3) * (.8 + 1.6 * big); }
          /* the sun, the moon before it, the corona round both */
          vec2 mo; mo = s - (1. - ecl) * vec2(2.3, 1.5) * big; float R = uDisc.z, moon = smoothstep(.02, -.02, length(mo) - R * 1.015), disc = smoothstep(.025, -.025, r - R), grow = uStep * uRise, e = max(0., r - R) / (big * .45 + .55) / (1. + .40 * grow);
          float day = 1. - tot; vec3 hot = mix(uSunC, vec3(1., .86, .58), .6); c += uSunC * day * (.85 * exp(-e * 1.1) + (.30 - .20 * uRise) * exp(-e * .26)) * (.35 + .65 * (1. - ecl * .8));
          vec2 dir = s / max(r, .01); float ray = 0., beams = 0.; if (tot > 0. && e < 6.) ray = pow(max(0., vn(dir * 3.7 + uT * .07) * .65 + vn(dir * 9.5 - e * .25 + vec2(uT * .13, 5.)) * .55), 2.2); if (uDay > .01) beams = smoothstep(.3, .8, vn(dir * 4.6 + vec2(3., uT * .05))); c += uSunC * day * uDay * beams * (.22 + .22 * uRise) * exp(-e * .22) * smoothstep(0., 1.5, e);
          float loud = 1. - .18 * uRise + .34 * grow; vec3 cor = vec3(1., .74, .28) * exp(-e * 11.) * 1.6 + vec3(1., .36, .035) * exp(-e * 3.4) * (.30 + 1.9 * ray) + vec3(.95, .17, .07) * exp(-e * 1.3) * (.04 + .85 * ray) + vec3(.55, .13, .30) * exp(-e * .6) * (.20 - .13 * uRise); c *= 1. - .72 * exp(-e * 1.5) * tot * (.4 + .6 * uRise); c += cor * loud * tot * (1. - .42 * uGloom) * (1. + .06 * sin(uT * 1.7));
          vec3 face = mix(vec3(1., .74, .24), vec3(1., .97, .82), smoothstep(R, R * mix(.45, .62, uRise), r)) * (1.15 + .5 * uRise); c = mix(c, face, disc); vec3 black = mix(uTop * .30, vec3(.006, .003, .016), max(tot, ecl * .6)); c = mix(c, black, moon * mix(disc, 1., tot));
          /* three rings hold the eclipse; a broken one flies apart */
          if (uRise > .3 && r > R && r < R + 16.) { float a = atan(s.y, s.x), show = smoothstep(.3, .9, uRise) * smoothstep(.75, 1., ecl); for (int i = 0; i < 3; i++) { float fi = float(i), k = clamp(uStep - fi, 0., 1.), at = R * (1.62 - .19 * fi), go = k * k * 9.; if (k > .97) continue; float n = floor((a + uT * (.05 + .03 * fi) * (mod(fi, 2.) * 2. - 1.)) * 5.0929 + .5), h = h1(n + fi * 40.), rr = at + go * (.45 + .9 * h), f = fract((a + uT * (.05 + .03 * fi) * (mod(fi, 2.) * 2. - 1.)) * 5.0929 + .5) - .5, wide = .085 + .05 * k, d = abs(r - rr) - wide, gap = .5 - .035 - .30 * k - abs(f); float on = smoothstep(.02, -.02, d) * smoothstep(0., .02, gap), rim = smoothstep(.05, .0, abs(d + .012)) * smoothstep(0., .02, gap); vec3 band = mix(vec3(.050, .016, .11), vec3(1.2, .95, .6), k); float fade = show * (1. - smoothstep(.55, .97, k)); c = mix(c, band, on * fade); c += vec3(1., .55, .13) * rim * fade * (.75 + 2. * k); c += vec3(1., .62, .25) * exp(-length(vec2(max(d, 0.), max(0., -gap) * rr * .196)) * 4.6) * fade * (k * (1. - k) * 3.2); } }
          /* his light looks for the dragon in the clouds: along the beam and where it ends */
          float seek = 0.; for (int i = 0; i < 3; i++) { if (uBeamK[i] <= 0.) break; vec2 A = uRay[i], D = uRay[i + 1] - A, o = p + vec2(uShift.x * .5, 0.) - A; float k = clamp(dot(o, D) / max(dot(D, D), 1e-4), 0., 1.); vec2 wd = o - D * k; float l = dot(wd, wd); seek += uBeamK[i] * (.30 + .70 * k * k) * (.75 / (1. + l * .75) + .25 * exp(-l * .05)); }
          c += ICE_ * seek * (.05 + .55 * body * v + .25 * max(0., v - w)) * (.18 + 1.05 * uGloom) * (1. - .98 * moon);
          c += uFlash * (c + uLow * .45) * .8; gl_FragColor = vec4(soft(c), 1.);
          #include <colorspace_fragment>
        }` });
    this.mesh = new Mesh(g, m); this.mesh.scale.set(SCALE, SCALE, 1); this.mesh.position.set(0, EYE - EYE * SCALE, Z); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  update(orbit: number, eclipse: number, st: Staging) {
    const a = orbit * Math.PI / 180, x = SUN.x - SUN.drift * Math.sin(a), y = SUN.y + 0.25 * Math.cos(a) + st.farY * 0.25 * (1 - st.rise), k = ease(st.rise), N = sunNow; N.x = (x + st.farX * 0.5) * (1 - k) + HIGH.x * k; N.y = y * (1 - k) + HIGH.y * k; N.r = SUN.r + (HIGH.r - SUN.r) * k; this.sun.value.set(N.x - st.farX * 0.5, N.y, N.r, eclipse);
    const P = this.l.u.uBeamP.value; for (let i = 0; i < 4; i++) { const p = P[i], z = FAR / Math.max(0.5, EYE_Z - p.z); this.ray.value[i].set(p.x * z, EYE + (p.y - EYE) * z); }
    this.turn.value = orbit / 360 * 2; this.l.u.uSun.value.set(N.x, N.y - EYE, -FAR).normalize();
  }
}
