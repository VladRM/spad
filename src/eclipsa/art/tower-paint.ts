/**
 * Paint and light of everything solid of the place: stone, gold, windows, deep arches. No shadow maps: contact shade and the light of the windows lie in the corners (aux), the rest is painted here.
 *   from the front   a soft cool light, so that the tower is round and always readable        from behind  the corona, a thin golden edge        by day  the sun floods all of it
 *   windows          each has its own chance: `uLit` wakes one after the other, `uGloom` puts them out again
 * All of it is linear light; colours of the air come from light.ts, so evening, night and morning need nothing of their own.
 */
import { Color, DoubleSide, ShaderMaterial, type IUniform } from 'three';
import { LIGHTS, NOISE, type Lights } from './light.ts';
import { EYE, EYE_Z, FAR } from './plate.ts';

/** Kinds of paint. */
export const K = { STONE: 0, SLAB: 1, GOLD: 2, PANE: 3, ARCH: 4, SUN: 5, GLASS: 6 } as const;
const hex = (s: string) => { const c = new Color(); c.setStyle(s); return c.convertLinearToSRGB(); };
export const INK = { stone: hex('#8B7890'), pale: hex('#AC98A4'), dark: hex('#6B5A7C'), deep: hex('#4C3F63'), gold: hex('#F6B43C'), rich: hex('#CC8228'), bronze: hex('#94582A'), white: hex('#FFFFFF') } as const;

/** Light of the air on a wall at p, normal n, seen along e. awake(chance): is this window lit? */
export const SOFT = `
  /* bright things keep their colour instead of burning out */
  vec3 soft(vec3 c) { float m = max(c.r, max(c.g, c.b)); if (m < .72) return c; float k = .72 + .28 * (1. - exp(-(m - .72) / .42)); return mix(c * (k / m), vec3(k), smoothstep(1.2, 4., m) * .6); }`;
export const AROUND = `${SOFT}
  /* the player's light as a pool: strong near by, soon gone, so that the dark stays dark */
  vec3 poolOn(vec3 p, vec3 n) { vec3 c = beamOn(p, n);
    /* the beam flies well before the wall: as a streak along it on the picture it lights the stone it passes over */
    float z = EYE_Z_ - p.z, s = 0.; vec2 q = (p.xy - vec2(0., EYE_)) / z; for (int i = 0; i < 3; i++) { if (uBeamK[i] <= 0.) continue; vec3 a = uBeamP[i], b = uBeamP[i + 1]; vec2 A = (a.xy - vec2(0., EYE_)) / (EYE_Z_ - a.z), D = (b.xy - vec2(0., EYE_)) / (EYE_Z_ - b.z) - A; float k = clamp(dot(q - A, D) / max(dot(D, D), 1e-6), 0., 1.), dz = mix(a.z, b.z, k) - p.z; vec2 w = (q - A - D * k) * FAR_; float l = dot(w, w); s += uBeamK[i] * .38 / (1. + l * .85) / (1. + .012 * dz * dz); } return c * smoothstep(.02, .42, max(c.g, c.b)) * (1.15 + 2.6 * uGloom) + ICE_ * s * (.4 + .6 * max(0., n.z)) * (.7 + 3.4 * uGloom); }
  float still() { return 1. - .95 * uGloom; }
  float awake(float ch, float first) { float k = first + uLit * (1.08 - first) + uDawn * uDay * .4; return smoothstep(ch - .05, ch + .03, k) * (1. - smoothstep(.05 + .5 * ch, .30 + .5 * ch, uGloom)); }
  float spill(float first) { return clamp(first + uLit * (1. - first), 0., 1.) * (1. - smoothstep(.1, .7, uGloom)); }
  vec3 airOn(vec3 n) {
    float key = max(0., dot(n, vec3(-.46, .42, .78))), up = n.y * .5 + .5; vec3 cool = (uSkyC * .55 + vec3(.26, .165, .14) * still());
    vec3 l = cool * (.13 + 1.02 * key * key + .10 * up) + uCloudL * .10 * (1. - up);
    return l + uSunC * uDay * (.20 + .62 * key + .14 * up) * mix(.60, .92, uDawn); }
  vec3 edgeOn(vec3 n, vec3 e) { float f = 1. - max(0., -dot(n, e)); f *= f; return uSunC * f * f * (.25 + .75 * smoothstep(-.35, .5, n.x + n.y * .9)) * .62; }
  /* gold: it mirrors a dark ground, a bright band and the cool sky, painted */
  vec3 goldOn(vec3 a, vec3 p, vec3 n, vec3 e, float ao) {
    vec3 r = reflect(e, n); float b = dot(r, vec3(-.52, .36, .775)), k = .16 + .84 * smoothstep(-.35, .93, b), top = smoothstep(.80, .985, b); vec3 l = airOn(n);
    vec3 c = a * (l * 1.05 + (vec3(.30, .235, .20) * still() + uSunC * uDay * .20) * k * 1.5) + (a * .7 + .3) * top * (vec3(.42, .34, .24) * still() + uSunC * uDay * .16); c *= ao; return (c + a * edgeOn(n, e) * 1.6) * (1. - .45 * uGloom); }`.replace(/EYE_Z_/g, EYE_Z.toFixed(4)).replace(/EYE_/g, `(${EYE.toFixed(4)})`).replace(/FAR_/g, FAR.toFixed(4));

/** Everything built with Round (tower-kit.ts). `foot`: instances carry who.x = below this height of the frame there is nothing (a storey that comes out of the one below). */
export function solid(l: Lights, o: { foot?: boolean; more?: Record<string, IUniform>; head?: string; move?: string; varyings?: string; paint?: string } = {}) {
  return new ShaderMaterial({ uniforms: { ...l.u, ...o.more } as Record<string, IUniform>, defines: o.foot ? { FOOT: 1 } : {}, toneMapped: false, side: DoubleSide,
    vertexShader: `attribute vec4 tint, quad, aux; varying vec3 vC, vN, vW; varying vec4 vQ, vA; flat varying float vK; ${o.varyings ?? ''} uniform float uT; ${o.head ?? ''}
      #ifdef FOOT
        attribute vec4 who; varying float vFoot;
      #endif
      void main() { vec3 p = position, n = normal; vC = tint.rgb * tint.rgb; vK = floor(tint.a * 25.5 + .5); vQ = quad; vA = aux; mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        ${o.move ?? ''}
        vN = normalize(mat3(m) * n); vec4 w = m * vec4(p, 1.); vW = w.xyz;
        #ifdef FOOT
          vFoot = w.y - who.x; vA.z = fract(vA.z + who.y);
        #endif
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIGHTS} ${NOISE} ${AROUND} uniform float uHeight; varying vec3 vC, vN, vW; varying vec4 vQ, vA; flat varying float vK; ${o.varyings ?? ''}
      #ifdef FOOT
        varying float vFoot;
      #endif
      float inArch(vec2 q, float w, float t) { float x = w * .5; return q.y < t - x ? min(x - abs(q.x), q.y) : x - length(vec2(q.x, q.y - t + x)); }
      vec3 flame(vec2 q, float w, float t, float ch) { /* light behind glass: hot low in the middle, orange at the edge */ float y = q.y / t; vec3 c = mix(vec3(1., .50, .045), vec3(.88, .20, .01), smoothstep(.1, 1.05, y + .22 * (h2(floor(vec2(q.x / w * 4. + 9., y * 5.)) + ch * 31.) - .5))); return mix(c, vec3(1., .82, .26), .72 * exp(-5. * (q.x * q.x / (w * w) * 2. + (y - .32) * (y - .32)))); }
      void main() {
        #ifdef FOOT
          if (vFoot < 0.) discard;
        #endif
        vec3 e = normalize(vW - cameraPosition), n = normalize(vN), c, a = vC; float k = vK, ao = vA.x, px = fwidth(vQ.x) + fwidth(vQ.y) + .001;
        if (k == 3.) { /* a small window */
          vec2 q = vQ.xy; float w = vQ.z, t = vQ.w, on = awake(vA.z, .40), bar = 1. - smoothstep(.018, .018 + px, min(abs(q.x), abs(mod(q.y + .2, .46) - .23))); bar /= 1. + px * 14.; vec3 off = mix(vec3(.018, .012, .05), vec3(.05, .03, .11), q.y / t) * (still() + .06) + uSkyC * .03; off += uMid * uDay * .25;
          c = mix(off, flame(q, w, t, vA.z) * 1.05, on) * (1. - .72 * bar * on - .4 * bar * (1. - on)); c *= mix(.55, 1., smoothstep(0., .09, inArch(q, w, t))); c += .25 * poolOn(vW, n) * a;
        } else if (k == 4.) { /* a deep arch: the room behind the opening is reckoned, not built */
          vec3 T = vec3(n.z, 0., -n.x); float en = max(.12, -dot(e, n)), D = .95, w = vQ.z, t = vQ.w; vec2 q = vQ.xy, s = vec2(dot(e, T), e.y) / en, b = q + s * D; float in_ = inArch(b, w, t), ch = vA.z, on = awake(ch, .46), win = inArch(b - vec2(0., t * .16), w * .36, t * .50), near = max(0., .5 * w - abs(b.x)) ;
          vec3 st = INK_DEEP; vec3 l = airOn(n) * .55 + poolOn(vW, n) * .7; float up = b.y / t; vec3 back = st * l * mix(.75, .30, smoothstep(.2, 1., up));
          vec2 d = (b - vec2(0., t * .40)) / vec2(w * .5, t * .42); back += st * vec3(1.5, .62, .13) * on * 1.5 * exp(-dot(d, d) * 1.1);
          vec3 glass = mix(vec3(.02, .012, .05) * (still() + .05), flame(b - vec2(0., t * .16), w * .36, t * .50, ch), on); float frame = smoothstep(-.10, -.10 + px, win) ; back = mix(back, st * (l * .6 + vec3(.5, .2, .04) * on), frame); back = mix(back, glass * (1. - .6 * on * (1. - smoothstep(.02, .02 + px, abs(b.x)))), smoothstep(0., px, win));
          /* its side: lit where it looks to the light */
          float over = clamp(-in_ / max(.05, length(s) * D), 0., 1.); vec3 m = b.y < 0. ? vec3(0., 1., 0.) : b.y < t - w * .5 ? T * -sign(b.x) : normalize(T * -b.x + vec3(0., -(b.y - t + w * .5), 0.)); vec3 side = st * 1.5 * (airOn(m) * (.45 + .55 * over) + poolOn(vW, m) + vec3(1.0, .42, .09) * on * (1. - over) * .55);
          c = mix(side, back, smoothstep(-px, px, in_)); c *= mix(.45, 1., smoothstep(0., .16, inArch(q, w, t)));
        } else {
          float edge = 0., lift = 0.; vec2 ed = min(vQ.xy, vQ.zw - vQ.xy);
          if (k == 0.) { /* courses of cut stone */
            float hh = .82, ww = 1.4014, row = vQ.y / hh, id = floor(row), x = vQ.x / ww + .5 * mod(id, 2.), fy = fract(row), fx = fract(x); vec2 who_ = vec2(mod(floor(x), 36.), id); float d0 = fy * hh, d1 = (1. - fy) * hh, d2 = min(fx, 1. - fx) * ww, d = min(min(d0, d1), d2), joint = 1. / (1. + px * 9.), q = h2(who_), q2 = h2(who_ + 7.3);
            a *= 1. + .58 * (q - .5); a *= mix(vec3(1.10, .95, .98), vec3(.90, .98, 1.12), q2); a *= .90 + .22 * vn(vQ.xy * vec2(1.3, 2.1)); a *= 1. - joint * .62 * (1. - smoothstep(.022, .035 + px, d)); lift = joint * step(.03, d) * ((1. - smoothstep(.07, .10 + px, d1)) * .7 - .35 * (1. - smoothstep(.07, .10 + px, d0))); if (vQ.z < 1e3) edge = (1. - smoothstep(.05, .05 + px, min(vQ.x, vQ.z - vQ.x))) * 1.6;
          } else { float th = min(.075, .2 * min(vQ.z, vQ.w)); edge = min(vQ.z, vQ.w) > 8.9 ? 0. : (1. - smoothstep(th, th + px, min(ed.x, ed.y))) / (1. + px * 6.); if (k == 1.) a *= .92 + .16 * vn(vQ.xy * 1.7 + vA.z * 40.); }
          vec3 more = poolOn(vW, n) + emberOn(vW, n), warm = vec3(1., .42, .09) * vA.y * spill(.4) * 1.35;
          if (k == 2. || k == 5.) { if (vQ.z > 8.9 && vQ.w < 8.9) a *= mix(.70, 1.14, vQ.y / vQ.w); /* mouldings: dark below, clear above */ c = goldOn(a, vW, n, e, mix(.45, 1., ao)); c += a * (more * 1.15 + warm * .75) + more * more * .10; c += (a * .55 + vec3(.32, .20, .08)) * edge * (airOn(n) * 1.1 + .16 * still() + more * .5); if (k == 5.) c += a * vec3(1., .62, .18) * (.10 + .9 * spill(.25)) * vA.y * 1.4; }
          else { c = a * (airOn(n) * mix(.30, 1., ao) * (1. + .6 * lift) + more + warm * 1.25 + edge * .10 * still()); c += a * edgeOn(n, e) * ao; }
        }
        ${o.paint ?? ''}
        #ifdef FOOT
          c += vec3(1., .62, .16) * exp(-vFoot * 2.2) * smoothstep(.0, .3, uGrow) * 1.6;
        #endif
        /* what stands deep sinks into the mist */
        float mist = smoothstep(MIST_TOP, MIST_LOW, vW.y); c = mix(c, uCloudD * 1.15 + uCloudL * .10, mist * .93 * (1. - .85 * uRise));
        c += (c * 1.3 + uSunC * .10) * uFlash; gl_FragColor = vec4(soft(c), 1.);
        #include <colorspace_fragment>
      }`.replace(/INK_DEEP/g, 'vec3(.115, .078, .150)').replace('MIST_TOP', '-5.2').replace('MIST_LOW', '-11.').replace('uniform float uHeight;', 'uniform float uHeight, uGrow;') });
}
