/**
 * Paint and light of the shaft. One paint for everything solid (the storeys, floors, beams, wheels, stones), so that all of it lies in the same light:
 *   from above   a cool violet, on all that looks up at him        from below  the sun, a warm light that goes with it and fades with distance; the molten holes of the floors as smaller ones
 *   windows      baked into the corners (aux.y)                    far away    everything sinks into warm light, brighter towards the middle; never into grey
 * In the rise the same shaders get other air (`uAirIn`, `uAirOut`: the evening sky) and a wave of light, `uWake`, that runs up the wall and wakes windows, lamps and rings.
 */
import { DoubleSide, MirroredRepeatWrapping, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4, type IUniform } from 'three';
import { srgb } from '../../comun/load.ts';
import type { TownUniforms } from '../../pod/art/town-look.ts';
import { AXIS, H, R } from './shaft-kit.ts';
import skyUrl from './shaft-sky.webp';

export const HOLES = 3;
export type Lights = ReturnType<typeof lights>;
export function lights(s: TownUniforms) {
  const v = <T,>(value: T): IUniform<T> => ({ value });
  const sky = new TextureLoader().load(skyUrl); sky.wrapS = MirroredRepeatWrapping; sky.colorSpace = SRGBColorSpace; sky.anisotropy = 4;
  return { uGrain: s.u.uGrain as IUniform, uSky: v(sky), /** 0..1: the wall steps back behind what turns before it (the clockwork) */ uCalm: v(0), /** 0..1: the jaws are round the sun: water, lamps and windows are turned low */ uHush: v(0), /** how far the sky of the rise has tipped down to its horizon 0..1 */ uTip: v(0), uTime: v(0), /** the sun: place, strength */ uSunP: v(new Vector4(0, AXIS, 60, 1)), /** molten holes: place, strength */ uHole: v(Array.from({ length: HOLES }, () => new Vector4(0, 0, -999, 0))), uHoleC: v(srgb('#FF9A2E')),
    /** the air far away: in the middle, at the side */ uAirIn: v(srgb('#FFC25A')), uAirOut: v(srgb('#8A3A4E')), uThick: v(0.0098), uUpC: v(srgb('#8C7BC4')), uLowC: v(srgb('#FF9A4A')),
    /** 1 = the rise */ uRise: v(0), /** z up to which the wall is awake (rise) */ uWake: v(-1e6), /** speed, 0..1.5: for all that is drawn long */ uFast: v(0), /** the wound in the wall: angle, z, half width along the wall, half height */ uWound: v(new Vector4(0, -9999, 1, 1)), uFlare: v(0), uMid: v(new Vector2(0, AXIS)), uEye: v(new Vector3()) };
}
export const AIR = `uniform vec3 uAirIn, uAirOut, uUpC, uLowC, uHoleC; uniform float uCalm, uHush, uThick, uRise, uWake, uTime, uFast, uFlare; uniform vec4 uSunP, uHole[${HOLES}], uWound; uniform sampler2D uGrain; uniform vec2 uMid;
  vec3 airAt(vec3 e) { float a = acos(clamp(e.z, -1., 1.)); return mix(uAirIn, uAirOut, smoothstep(.0, .34, a)); }
  vec3 inWarm(vec3 c, vec3 at, float hold) { vec3 v = at - cameraPosition; float d = length(v), k = 1. - exp(-max(0., d - 34.) * uThick); return mix(c, airAt(v / d), k * hold); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  /* light that falls on a place p with the normal n */
  vec3 lightAt(vec3 p, vec3 n) {
    float up = -n.z * (1. - 2. * uRise); vec3 l = mix(uLowC * (.16 + .34 * uRise), uUpC, .5 + .5 * up) * (.40 + .30 * max(0., up));
    vec3 q = uSunP.xyz - p; float d = length(q); q /= d; float nl = max(0., dot(n, q) * .72 + .28); l += vec3(1., .60, .24) * uSunP.w * nl * nl * 2.7 / (1. + d * d * .0052);
    for (int i = 0; i < ${HOLES}; i++) { vec3 h = uHole[i].xyz - p; float e = length(h); l += uHoleC * uHole[i].w * max(0., dot(n, h / e) * .65 + .35) * 1.5 / (1. + e * e * .018); }
    return l; }
  /* how awake a window, a lamp is: asleep only in the rise, before the wave has come */
  float awake(float z) { return mix(1., smoothstep(0., -7., z - uWake), uRise); }
  float wave(float z) { float k = (z - uWake + 5.) / 6.; return uRise * exp(-k * k); }`;
/** The sky outside, seen along d, z = up: the evening and the city of chapter 0, one picture (shaft-sky.webp, 90 degrees wide, -20 .. 59 degrees high), laid round four times, every second one mirrored. */
export const SKYOUT = `uniform sampler2D uSky;
  vec3 skyAt(float az, float el) { float t = clamp((el + .3491) / 1.3788, .004, .996); vec3 c = texture2D(uSky, vec2(az / 1.5707963 + .5, t)).rgb; return mix(c, vec3(.052, .056, .42), smoothstep(.86, 1.02, el)); }
  vec3 outside(vec3 d) { return skyAt(atan(d.y, d.x), asin(clamp(d.z, -1., 1.))); }
  /* what is seen through the torn wall. He looks down, so a true horizon would never stand in it; the picture therefore belongs to the hole: its up is the tower's up, the city stands at its foot */
  vec3 throughWall(vec3 at, vec3 d) { vec2 p = at.xy - uMid, q = d.xy; float b = dot(p, q), a = max(1e-5, dot(q, q)), t = (-b + sqrt(max(0., b * b - a * (dot(p, p) - ${(R * R).toFixed(1)})))) / a; vec3 h = at + d * t; float w = atan(h.y - uMid.y, h.x - uMid.x) - uWound.x; w -= 6.2831853 * floor(w / 6.2831853 + .5); return skyAt(-.41 + w * .80, clamp(.10 + (uWound.y - h.z) * .042, -.33, .85)); }`;

/** solid(l): the paint. on.WOUND: the wall may be torn open here; on.FLOOR, on.WORK add what their own files say. */
export function solid(l: Lights, o: { wound?: boolean; /** steps back in the clockwork */ calm?: boolean; more?: Record<string, IUniform>; head?: string; move?: string; varyings?: string; paint?: string; cut?: string } = {}) {
  return new ShaderMaterial({ uniforms: { ...l, ...o.more } as Record<string, IUniform>, defines: { ...(o.wound ? { WOUND: 1 } : {}), ...(o.calm ? { CALM: 1 } : {}) }, toneMapped: false, side: DoubleSide,
    vertexShader: `attribute vec4 tint, quad, aux, who, how; uniform float uTime; varying vec3 vC, vN, vW, vL; varying vec4 vQ, vA, vWho; flat varying float vK; ${o.varyings ?? ''} ${o.head ?? ''}
      void main() { vec3 p = position, n = normal; vC = tint.rgb * tint.rgb; vK = floor(tint.a * 25.5 + .5); vQ = quad; vA = aux; vWho = who; mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        ${o.move ?? ''}
        if (vK == 4. || vK == 5. || vK == 13.) { float b = vK == 4. ? smoothstep(0., 5., quad.y) : .35; p.xy *= 1. - .016 * b * (1. + sin(uTime * 7. + p.z * 1.3 + p.x + who.x * 30.)); }
        vL = p; vN = normalize(mat3(m) * n); vec4 w = m * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${AIR} ${SKYOUT} varying vec3 vC, vN, vW, vL; varying vec4 vQ, vA, vWho; flat varying float vK; ${o.varyings ?? ''}
      const vec3 PALE = vec3(1., .84, .50);
      void main() {
        vec3 v = vW - cameraPosition; float far = length(v); vec3 e = v / far, n = normalize(vN), c; float k = vK, wake = awake(vW.z), hold = .92; 
        #ifdef WOUND
          float torn = 0.; { vec2 q = vec2(atan(vW.y - uMid.y, vW.x - uMid.x) - uWound.x, vW.z - uWound.y); q.x -= 6.2831853 * floor(q.x / 6.2831853 + .5); q.x *= ${R.toFixed(1)}; float g = (h2(floor(vec2(q.x * .55, q.y * .7))) - .5) * .34 + (texture2D(uGrain, q * .05).r - .5) * .5, r = length(q / uWound.zw) + g; if (r < 1.) discard; torn = smoothstep(1.35, 1., r); }
        #endif
        ${o.cut ?? ''}
        float chance = fract(vA.z * 7.13 + vWho.x * 3.7);
        if (k == 3. || k == 10. || k == 9.) { /* light behind glass */
          vec2 q = vQ.xy; float px = fwidth(q.x) + fwidth(q.y) + .002, lit = k == 3. ? mix(.34, 1., step(.10, chance)) : 1., bar = 0.; vec3 lo = vec3(1., .56, .035), hi = vec3(.95, .22, .008);
          if (k == 3.) { float w = vQ.z, t = vQ.w, y = q.y / t; float bw = .022 * w + .02, gx = abs(q.x), rowH = t / max(2., floor(t / 1.75 + .5)), gy = abs(mod(q.y + rowH * .5, rowH) - rowH * .5); if (w > 2.4) gx = abs(abs(q.x) - w * .17); bar = 1. - smoothstep(bw, bw + px, min(gx, gy)); bar /= 1. + px * 2.2;
            vec2 cell = vec2(floor(q.x / w * 4. + 2.), floor(q.y / rowH + .5)); float tone = h2(cell + vA.z * 31.); c = mix(lo, hi, smoothstep(.15, 1.05, y + .28 * (tone - .5))); c = mix(c, vec3(1., .80, .22), .50 * exp(-6. * (q.x * q.x / (w * w) + (y - .32) * (y - .32)))); }
          else if (k == 9.) { float y = q.y / vQ.w, run = fract(vL.z / ${H.toFixed(1)} * 1. + vA.z * 5. - uTime * 1.7), s = smoothstep(.45, .92, run) * smoothstep(1., .95, run); c = mix(vec3(1., .36, .03), vec3(1., .78, .26), exp(-10. * q.x * q.x / (vQ.z * vQ.z)) * .8 + .2) * (.85 + .5 * s); c *= mix(1., .7, smoothstep(.7, 1., abs(y * 2. - 1.))); }
          else { float r = length(q) / vQ.z, a = atan(q.x, q.y) / 6.2831853; px /= vQ.z; c = mix(vec3(1., .88, .42), vec3(1., .52, .06), smoothstep(.1, 1., r)); float tick = (1. - smoothstep(.09, .13, abs(fract(a * 12. + .5) - .5) * r * 2.)) * step(.70, r) * step(r, .90) + step(abs(r - .62), .015 + px); float t = uTime * (.6 + chance), h1 = 1.; for (int i = 0; i < 2; i++) { float f = float(i), an = 6.2831853 * fract(t * (.09 + .5 * f) + chance); vec2 d = vec2(sin(an), cos(an)); float along = dot(q, d) / vQ.z, off = abs(dot(q, vec2(d.y, -d.x))) / vQ.z; h1 = min(h1, max(off - (.055 - .02 * f) * (1. - .5 * along), max(-.12 - along, along - (.48 + .24 * f)))); } bar = max(max(tick, 1. - smoothstep(0., px, h1)), step(r, .09)); bar /= 1. + px * 5.; }
          c = mix(c, vec3(.22, .065, .02), bar * .95); vec3 asleep = mix(vec3(.10, .07, .24), vec3(.20, .11, .26), smoothstep(0., 1., vQ.y / vQ.w)) * (1. - .6 * bar); c = mix(asleep, c * lit * (.98 + .8 * wave(vW.z)), max(wake * (.35 + .65 * lit), .0)); hold = .60;
        }
        else if (k == 6.) { c = skyAt(vQ.x * .085 + 1.7 * floor(vWho.x * 5.) + vA.z * 4., -.12 + .085 * vQ.y); hold = .35; }
        else if (k == 7.) { float f = max(0., -dot(n, e)); vec3 a = vC; bool blue = a.b > a.r; vec3 day = blue ? mix(vec3(.10, .34, .62), vec3(.62, .95, 1.), smoothstep(.25, .95, f)) : mix(vec3(1., .42, .04), vec3(1., .93, .55), smoothstep(.2, .9, f)); vec3 gold = mix(vec3(1., .38, .03), vec3(1., .66, .16), smoothstep(.15, .9, f)); c = mix(day, mix(vec3(.10, .12, .26) + .3 * f, gold, wake), uRise); c += vec3(1., .9, .6) * wave(vW.z); hold = .55; }
        else {
          vec3 a = vC; float metal = step(1.5, k) * step(k, 2.5) + step(10.5, k) * step(k, 11.5), px = fwidth(vQ.x) + fwidth(vQ.y) + .002, lift = 0., near = 1. - smoothstep(45., 95., far);
          if (k == 0. || k == 14.) { /* courses of cut stone; k 14: great smooth slabs */
            float big = step(10., k), hh = mix(1.09091, 4., big), ww = mix(2.0944, 3.1416, big), row = vQ.y / hh, id = floor(row), l = vQ.x / ww + .5 * mod(id, 2.) + .25 * (h2(vec2(id, 3.)) - .5) * (1. - big), fy = fract(row), fx = fract(l); vec2 who_ = vec2(mod(floor(l), 48.), id); float d0 = fy * hh, d1 = (1. - fy) * hh, d2 = fx * ww, d3 = (1. - fx) * ww, d = min(min(d0, d1), min(d2, d3)), soft = near / (1. + px * 5.), q = h2(who_), q2 = h2(who_ + 7.3);
            a *= 1. + near * mix(.62, .22, big) * (q - .5); a *= mix(vec3(1.), mix(vec3(1.16, .92, .98), vec3(.88, .96, 1.16), q2), near * .6); a *= 1. + near * .5 * (texture2D(uGrain, vQ.xy * .13).r - .5); a *= 1. - soft * .72 * (1. - smoothstep(.03, .05 + px, d)); lift = soft * step(.04, d) * ((1. - smoothstep(.10, .14 + px, d1)) + .6 * (1. - smoothstep(.10, .14 + px, d2)) - .5 * (1. - smoothstep(.10, .14 + px, d0))); }
          else if (k == 12.) { float l = vQ.x / 1.0472, row = step(.55, vQ.y / vQ.w); l += .5 * row; float d = min(fract(l), 1. - fract(l)) * 1.05, q = h2(vec2(mod(floor(l), 96.), row)); a *= .80 + .36 * q; a *= 1. - .55 * near * (1. - smoothstep(.03, .05 + px, min(d, abs(vQ.y - .55 * vQ.w)))) / (1. + px * 5.); }
          else if (k == 8.) { /* books, shelf by shelf */
            float sh = floor(vQ.y / 1.6), y = mod(vQ.y, 1.6), id = 0., x = vQ.x + 40. * h2(vec2(sh, vA.z * 90.)), b = floor(x / .34), f = fract(x / .34), q = h2(vec2(b, sh + 3.)), tall = 1.02 + .36 * q; vec3 col = q < .22 ? vec3(.42, .06, .10) : q < .42 ? vec3(.05, .24, .34) : q < .6 ? vec3(.26, .10, .42) : q < .78 ? vec3(.62, .30, .06) : vec3(.10, .30, .16); float in_ = step(y, tall); a = mix(vec3(.05, .025, .06), col * (.65 + .8 * smoothstep(0., .5, f) * smoothstep(1., .6, f)), in_ * mix(.75, 1., near)); float band = step(abs(y - .3), .05) + step(abs(y - tall + .24), .04); a = mix(a, vec3(.85, .50, .14), band * in_ * .8 * near); id = 0.; }
          else if (k == 4.) { /* cloth: a golden hem and the sun of the tower */
            float w = vQ.z * .5, t = vQ.w, x = abs(vQ.x), y = vQ.y, foot = y > t ? (w - (y - t) / .95) : w, hem = min(foot - x, y); float g = 1. - smoothstep(.10 * w + .02, .10 * w + .02 + px, hem); vec2 s = vec2(vQ.x, y - t * .42) / (w * .62); float r = length(s), an = atan(s.x, s.y); g = max(g, 1. - smoothstep(.0, px / w * 1.6, r - .44)); float ray = abs(fract(an / 6.2831853 * 10. + .5) - .5) * 2.; g = max(g, step(.54, r) * (1. - smoothstep(0., px / w * 3., r - .54 - .46 * (1. - ray * 1.35)))); a *= .82 + .30 * sin(vQ.x * 3.2 + y * .8 + uTime * 2.); a = mix(a, vec3(.98, .60, .13), g); }
          else if (k == 5.) { a *= .75 + .5 * step(0., vQ.y); a *= .8 + .4 * vA.x; } else if (k == 13.) { float r = length(vQ.xy) ; a = mix(a, vec3(1., .82, .25), step(r, .28)); }
          vec3 li = lightAt(vW, n) ; float ao = vA.x; li *= mix(1., ao, .9); li += vec3(1., .52, .12) * vA.y * 1.05 * wake * (k == 0. || k == 14. || k == 1. ? 1. : .5); li += vec3(1., .62, .2) * wave(vW.z) * .9; li *= 1. + .55 * lift; c = a * li;
          if (metal > .5 || k == 1.) { /* gold and bronze: their edges are pale, that is how they are read from afar */
            vec2 ed = min(vQ.xy, vQ.zw - vQ.xy); float th = min(.10, .22 * min(vQ.z, vQ.w)), edge = min(vQ.z, vQ.w) > 8.9 ? 0. : (1. - smoothstep(th, th + px, min(ed.x, ed.y))) / (1. + px * 2.); vec3 r = reflect(e, n), s = normalize(uSunP.xyz - vW); float spec = pow(max(0., dot(r, s)), 14.) * uSunP.w * 60. / (60. + distance(uSunP.xyz, vW)), sheen = pow(max(0., dot(r, normalize(vec3(-.35, .55, -.75 * (1. - 2. * uRise))))), 10.);
            if (metal > .5) { c *= .92 + .35 * smoothstep(-.6, .7, n.y); c *= .80; c += a * (.85 * spec + .60 * sheen); c = mix(c, c * 1.2 + PALE * a * .50, edge); } else c += a * edge * .16 * (li + .2); }
          if (k == 4. || k == 5. || k == 13.) c += a * vec3(1., .6, .3) * .10 * uSunP.w;
        }
        if (uRise > .5 && k == 2.) c += vC * (.26 * wake + 1.3 * wave(vW.z)); /* in the rise the gold itself is awake */
        if (k == 16.) { /* a small round lamp set into a soffit: the light, and its breath on the stone */ float r = length((vQ.xy / vQ.zw - .5) * 2.), px = fwidth(r) + .01; vec3 li = vec3(1., .60, .16) * wake; c = vC * lightAt(vW, n) * mix(1., vA.x, .9); c += li * .75 * pow(max(0., 1. - r), 1.6); c = mix(c, mix(vec3(1., .55, .10), vec3(1., .86, .46), smoothstep(.42, .0, r)) * mix(.12, 1., wake), 1. - smoothstep(.36, .46 + px, r)); hold = .6; }
        ${o.paint ?? ''}
        #ifdef CALM
          if (uCalm > .001) { /* night blue, one tone; gold only as a breath, light behind glass turned low */ float lum = dot(c, vec3(.30, .55, .15)); bool lit_ = k == 3. || k == 9. || k == 10. || k == 7.; vec3 q = lit_ ? c * vec3(.40, .27, .24) * mix(1., .30, smoothstep(35., 110., far)) : mix(lum * vec3(.30, .40, 1.02), c * vec3(.30, .26, .40), .22) * .62; q = min(q, lit_ ? vec3(.42, .20, .06) : vec3(.10, .11, .26)); c = mix(c, q, uCalm); hold = mix(hold, 1., uCalm); }
        #endif
        { bool glass = k == 3. || k == 7. || k == 9. || k == 10. || k == 16.; c *= 1. - uHush * (glass ? .52 : .22); hold *= 1. - .25 * uHush; }
        #ifdef WOUND
          c = mix(c, vec3(1., .55, .18) * 1.1, torn * torn * .75);
        #endif
        c = inWarm(c, vW, hold); gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });
}
