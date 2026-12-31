/**
 * The paint of everything in the town that stands: one shader, all materials drawn in it, nothing from a picture. What the geometry brings along is baked in melt() (town-paint.ts):
 *   uvw    place on the face in metres (walls: along, up; wood: along the grain, across; roofs: along, up the slope; windows and lamps: their width and height)
 *   spill  how near a window is: its warm light lies on frame, sill and wall
 * Kinds: paint 0, metal 1, gloss 2 (roof), glow 3 (window), joint 4, wall 5, cloth 6, glass 7 (lamp), wood 8, brick 9, leaf 10.
 * A house: who.x = its number, who.y = roof 0..1, who.z = part of the road + wall 0..1, who.w = 1 in the second row, 2 = balustrade (its little lights and bronze stay quiet).
 */
import { ShaderMaterial, type ShaderMaterialParameters } from 'three';
import { GRADE } from '../view/grade.ts';
import { AIR, LAMPS, type Uniforms } from './town-paint.ts';

export type Coat = 'house' | 'lamp' | 'ring' | 'fan' | 'gate' | 'far' | 'kerb';
/** The gate and the ring with its watchers are the goal: no mist on them. */
const CALM = '\n#if !defined(GATE) && !defined(RING) && !defined(FAN)\n gl_FragColor.rgb = calm(gl_FragColor.rgb, vW - cameraPosition);\n#endif\n';
/** The town grades itself: it does not step back when the stage dims the world for a great light (it never did, and the arena would drown in black). */
const END = `${CALM} gl_FragColor.rgb = roadGrade(gl_FragColor.rgb);\n#include <colorspace_fragment>\n`;
const VARY = 'varying vec3 vC, vN, vW, vL, vT, vHeart; varying float vK, vLit, vSpill; varying vec2 vUV; varying vec4 vWho;';

/** A window: behind the glass is a room. Everything in it lies at its own depth and moves against the bars when one runs past. */
const WINDOW = `
  float seg(vec2 p, vec2 a, vec2 b) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
  // a small robot, 1 high, feet at 0: he looks out; glad = arms up, hopping
  float bot(vec2 s, float id, float glad) {
    float hop = glad * .07 * abs(sin(uT * 7. + id)), turn = .045 * sin(uT * 1.1 + id * 2.); s.y -= hop; s.x -= turn; float up = mix(-.7, 1.05 + .35 * sin(uT * 11. + id), glad), x = abs(s.x);
    float head = length(max(abs(s - vec2(turn, .60)) - vec2(.11, .07), 0.)) - .085, body = length((s - vec2(0., .16)) * vec2(1., .72)) - .175, arm = seg(vec2(x, s.y), vec2(.14, .30), vec2(.14, .30) + vec2(cos(up), sin(up)) * .27) - .042, ear = length(vec2(abs(s.x - turn) - .09, s.y - .84)) - .03, stalk = seg(vec2(abs(s.x - turn), s.y), vec2(.05, .72), vec2(.09, .83)) - .011;
    float eyes = length(vec2(abs(s.x - turn * 1.8) - .075, s.y - .61)) - .026; return max(min(min(head, body), min(arm, min(ear, stalk))), -eyes); }
  vec3 window(vec2 q, vec2 size, vec2 par, float id, float home, float cheer, float far_, float px, out float on) {
    float r = h1(id), late = h1(id + 5.1), t = clamp(max(home * 2. - late, (uShare - h1(id + 3.3)) * 14.), 0., 1.), b = t - 1.; on = t <= 0. ? 0. : 1. + 2.4 * b * b * b + 1.4 * b * b; if (vWho.z > 1.99 && vWho.w < .5) on = max(on, .50 * step(.12, h1(id + 7.7))); else if (vWho.w < .5) on = max(on, .42 * step(mod(floor(vC.b + .5) + floor(vWho.x * 997.), 3.), .5));
    #ifdef FAR
      on = .62; r = .3;
    #endif
    vec2 m = q * size; float bars = max(1., floor(size.x / .62 + .5)), bx = abs(fract(q.x * bars + .5) - .5) / bars * size.x, by = abs(q.y - .56) * size.y; if (q.x < .5 / bars || q.x > 1. - .5 / bars) bx = 9.;
    float w = .035, bar = 1. - smoothstep(w, w + px * 1.4 + .006, min(bx, by)), under = (1. - smoothstep(0., .13, min(bx, by + .02))) * (1. - bar);
    vec3 amber = r < .55 ? vec3(.92, .29, .030) : r < .92 ? vec3(.88, .23, .030) : vec3(.16, .46, .48), hot = r < .92 ? vec3(1., .565, .165) : vec3(.42, .72, .68);
    // the room: back wall with a lamp in it, side walls, a shelf
    vec2 back = q + par / size, l0 = (back - vec2(.5 + .2 * (h1(id + 8.) - .5), .80)) * vec2(1., .75); vec2 mid = (q - vec2(.5, .50)) * vec2(1., .85); float side = smoothstep(.0, .12, back.x) * smoothstep(1., .88, back.x), gl = clamp(.30 * exp(-5. * dot(l0, l0)) + .85 * exp(-9. * dot(mid, mid)), 0., 1.);
    vec3 lit = mix(amber * .74, hot * 1.22, gl); lit *= mix(vec3(1., .80, .62), vec3(1.), clamp(on, 0., 1.)); /* a small light is a redder one */ lit *= mix(.72, 1., side); lit *= .80 + .20 * smoothstep(-.1, .5, back.y); float cell = back.x * 9., i = floor(cell), has = step(.45, h1(id + 1.7)) * step(abs(back.x - .5), .42) * (1. - far_), top = .43 + .12 * h2(vec2(i, id + 3.)), board = smoothstep(.02, .012, abs(back.y - .40)), thing = step(h2(vec2(i, id)), .62) * step(.40, back.y) * step(back.y, top) * step(.12, min(fract(cell), 1. - fract(cell))); lit *= 1. - .42 * has * max(board, thing);
    // curtains just behind the glass, gathered at the sides
    vec2 near_ = q + par * .10 / size; float gather = min(near_.x, 1. - near_.x) - (.13 + .10 * h1(id + 9.)) * (.75 + .5 * smoothstep(.25, 1., near_.y)), cur = step(.30, h1(id + 4.4)) * smoothstep(.012, -.012, gather), fold = .72 + .28 * sin(near_.x * size.x * 46. + 2. * near_.y); vec3 cloth = r < .92 ? mix(vec3(.80, .30, .14), vec3(.70, .22, .24), step(.5, h1(id + 6.))) : vec3(.16, .36, .40); lit = mix(lit, cloth * fold * (.45 + .55 * gl), cur * .82);
    float who = h1(id + 2.3);
    #ifndef FAR
      // who lives there: when the light comes he pops up and cheers, later he only looks
      vec2 f = (q + par * .34 / size - vec2(.5, 0.)) * size / min(1.25, size.y * .8); f.y += .04;
      if (far_ < .9 && min(size.x, size.y) > .55) {
        if (who < .34) { float in_ = 1. - clamp(on, 0., 1.), two_ = step(1.25, size.x), sh = bot(f - vec2(-.26 * two_, -.95 * in_ * in_), id, cheer); if (two_ > .5) sh = min(sh, bot((f - vec2(.30, -.95 * in_)) * 1.25, id + 2.2, cheer)); lit = mix(lit, vec3(.115, .035, .040) + .10 * lit, smoothstep(.012 + px, -.008, sh) * (1. - far_)); }
        else if (who < .48) { float leaf = max(abs(f.x) - .12 - .1 * f.y, abs(f.y - .1) - .11); for (int i = 0; i < 5; i++) { float k = float(i) - 2., a = 1.57 + k * .42 + .05 * sin(uT * .8 + id); leaf = min(leaf, seg(f, vec2(0., .2), vec2(0., .2) + vec2(cos(a), sin(a)) * (.42 - .05 * abs(k))) - .045 * (1. - .8 * smoothstep(.2, .6, length(f - vec2(0., .2))))); } lit = mix(lit, vec3(.10, .15, .07) + .08 * lit, smoothstep(.012 + px, -.008, leaf) * (1. - far_)); } }
    #endif
    if (who > .86) lit *= .88 + .12 * sin(uT * 7. + id) * sin(uT * 4.3 + id * 3.);
    // the glass: shadow of the reveal; at night dark, with a little sky in it
    float rev = smoothstep(0., .10, m.x) * smoothstep(0., .10, size.x - m.x) * smoothstep(0., .16, size.y - m.y); vec3 off = vec3(.020, .024, .062) + uUp * .12 * smoothstep(.15, 1., q.y) + uKey * .12 * smoothstep(.05, .0, abs(q.x + q.y * .5 - .85 + par.x * .25)) + vec3(.02, .012, .03) * cur; off *= .55 + .45 * rev;
    vec3 c = mix(off, lit * (.80 + .20 * rev), clamp(on, 0., 1.)) + lit * max(0., on - 1.); c *= 1. - .38 * under; vec3 wood = vec3(.150, .058, .040) * (uUp * .8 + .25 + amber * .55 * on); return mix(c, wood, bar * (1. - .6 * far_)); }`;

/** Blocks in courses: every row has its own width, every block its tone; the edge is broken and catches light. Gives tone and joint, turns the normal. */
const COURSES = `
  struct Block { float tone, joint, edge; vec2 lean, cell; };
  Block blocks(vec2 p, float H, float W, float wear, float px, float seed) {
    Block s; float row = floor(p.y / H), w = W * (.78 + .5 * h1(row + seed)), x = p.x / w + h1(row * 1.7 + seed + 9.), i = floor(x); vec2 f = vec2((x - i) * w, p.y - row * H), a = min(f, vec2(w, H) - f); float round_ = .06;
    vec2 k = max(round_ - a, 0.); float d = k.x > 0. && k.y > 0. ? round_ - length(k) : min(a.x, a.y); d -= .010 + wear * .028; float thin = 1. / (1. + px * 22.);
    s.joint = (1. - smoothstep(0., .014 + px * 1.6, d)) * thin; s.edge = smoothstep(.0, .02 + px, d) * (1. - smoothstep(.03, .075 + px, d)) * thin; s.lean = (a.x < a.y ? vec2(f.x < w * .5 ? -1. : 1., 0.) : vec2(0., f.y < H * .5 ? -1. : 1.)) * s.edge; s.cell = vec2(i, row); s.tone = h2(s.cell + seed); return s; }`;

export function paint(coat: Coat, u: Uniforms, more: ShaderMaterialParameters = {}) {
  return new ShaderMaterial({
    uniforms: coat === 'kerb' ? { ...u } : { ...u, worldDim: { value: 1 } }, vertexColors: true, defines: { [coat.toUpperCase()]: 1 }, ...more,
    vertexShader: `attribute float kind, spill; attribute vec2 uvw; attribute vec4 who; uniform float uT, uWind, uTorch[9]; uniform vec4 uArena; ${VARY}
      const float TORCH[8] = float[8](-2.35, -1.7, -1.1, -.68, .68, 1.1, 1.7, 2.35);
      void main() { mat4 m = modelMatrix; vec3 p = position;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vC = color; vK = kind; vL = position; vLit = 0.; vUV = uvw; vSpill = spill; vHeart = vec3(0.);
        #if defined(USE_INSTANCING)
          vWho = who;
        #else
          vWho = vec4(.37, .55, 2.5, 0.);
        #endif
        if (kind > 5.5 && kind < 6.5) { float a = clamp((6.6 - p.y) * .5, 0., 1.), f = uWind + m[3].z * .7; p.z += a * (.13 * sin(f - p.x * 1.6 - p.y * 2.) + .06 * sin(f * 1.7 + p.y * 4. + p.x * 3.)); p.x += a * .03 * sin(f * 1.3 + p.y * 3.); }
        #ifdef LAMP
          vLit = who.w; vHeart = (m * vec4(0., 3.46, .62, 1.)).xyz;
        #endif
        #ifdef RING
          if (kind > 6.5 && kind < 7.5) { int i = int(color.b + .5); vLit = uTorch[i]; float a = TORCH[max(0, i - 1)]; vHeart = (m * vec4(sin(a) * 7.5, 3.55, cos(a) * 7.5, 1.)).xyz; }
        #endif
        mat3 r = mat3(m); vN = normalize(r * normal); vec3 along = vec3(normal.z, 0., -normal.x); if (kind > 2.5 && kind < 3.5) along *= abs(normal.z) >= abs(normal.x) ? sign(normal.z) : -sign(normal.x); vT = r * along;
        vec4 w = m * vec4(p, 1.);
        #ifdef HOUSE
          // what is still far away stands deeper in the mist and rises out of it, so nothing ever appears
          { float s = smoothstep(66., 91., m[3].z - cameraPosition.z); w.y -= 15. * s * s; }
        #endif
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GRADE} ${AIR} ${LAMPS} uniform float uT, uOpen, uFlash, uShare, uWon, uFan[3], uFanLook[3]; uniform vec3 uUp, uDown, uKey, uRoof[12], uWall[12]; uniform vec4 uArena; ${VARY}
      const vec3 KEY = vec3(.42, .66, -.62), GLOW = vec3(1., .52, .20);
      float line(float a, float w, float px) { return 1. - smoothstep(w, w + px * 1.5 + .012, a); }
      ${WINDOW} ${COURSES}
      bool is(float k) { return abs(vK - k) < .5; }
      void main() {
        vec3 v = vW - cameraPosition; float d = length(v); vec3 e = v / d, n = normalize(vN), T = normalize(vT + vec3(1e-5)), c = vC, A = air(e); float haze = mist(d, vW.y), px = d * .0011, mx = smoothstep(-1.5, 1.5, vW.x);
        vec4 g = glowAt(vW.z); float lamp = mix(g.r, g.g, mx), raw = mix(g.b, g.a, mx), home = min(1., raw / .9), cheer = smoothstep(.80, .90, raw) * (1. - smoothstep(.93, 1., raw)), toRoad = vW.x < 0. ? n.x : -n.x;
        #ifdef FAR
          lamp = home = 0.;
          #ifdef USE_INSTANCING
            haze = .60 + .28 * (1. - smoothstep(-6., 3., vL.y));
          #else
            haze = .60 + .40 * (1. - smoothstep(1.5, 14., vL.y));
          #endif
        #endif
        #ifdef KERB
          if (uArena.y > .5 && abs(vW.z - uArena.x) < 6.42) discard; c = vec3(.27, .245, .32);
        #endif
        #ifdef FAN
          if (is(3.)) {
            // a face of light: he watches, is afraid, is glad
            int i = int(vWho.x + .5); float mood = uFan[i], look = uFanLook[i]; vec2 q = (vC.rg - .5) * vec2(2., 1.45); float s = sign(q.x), blink = step(.97, fract(uT * .23 + vWho.x * .37)), eyes; vec2 p = vec2(abs(q.x) - .36, q.y - .12);
            float open_ = length(p * vec2(1., 1. - .8 * blink) - vec2(look * .10 * s, 0.)), glad = abs(length(p + vec2(0., .10)) - .20) + step(p.y, -.10) * .3, scared = length(p * vec2(1.05, .85));
            eyes = mood > .5 ? 1. - smoothstep(.055, .085, glad) : mood < -.5 ? (1. - smoothstep(.24, .27, scared)) * smoothstep(.09, .12, length(p - vec2(look * .08 * s, -.02))) : 1. - smoothstep(.16, .19, open_);
            float mouth = mood > .5 ? (1. - smoothstep(.17, .20, length((q - vec2(0., -.20)) * vec2(.8, 1.)))) * step(q.y, -.19) : mood < -.5 ? 1. - smoothstep(.035, .055, abs(q.y + .38 + .05 * sin(q.x * 24.))) + step(.2, abs(q.x)) * -2. : 1. - smoothstep(.03, .05, abs(q.y + .30 + .12 * q.x * q.x)) + step(.12, abs(q.x)) * -2.;
            c = mix(vec3(.012, .011, .03), vec3(.62, .95, 1.), clamp(max(eyes, mouth), 0., 1.)); gl_FragColor = vec4(mix(c, A, haze), 1.); ${END} return; }
          if (is(2.)) c *= vWho.y < .5 ? vec3(.80, .78, .84) : vWho.y < 1.5 ? vec3(.36, .60, .60) : vec3(.74, .48, .50);
        #endif
        #ifdef GATE
          if (is(3.)) { c = mix(vec3(.10, .075, .12), vec3(1., .80, .62), .12 + .88 * uOpen); gl_FragColor = vec4(mix(c, A, haze * .8), 1.); ${END} return; }
          if (is(2.)) c *= vec3(.17, .055, .14); if (is(1.)) c = mix(c, vec3(dot(c, vec3(.4, .4, .2))), .35) * vec3(.60, .52, .56);
        #endif
        if (is(7.)) {
          // a lamp: panes of cut glass, in the middle a heart of light; asleep it is dark glass with a cold wick
          float lit = clamp(vLit, 0., 1.), over = max(0., vLit - 1.), face = max(0., -dot(e, n)); vec3 oc = vHeart - cameraPosition, off = oc - e * dot(oc, e); float r = length(off * vec3(1., .72, 1.)), y = vC.g, facet = h1(floor(atan(n.x, n.z) * 3. + 9.));
          float streak = smoothstep(.09, .02, abs(fract(vC.r * 1.3 + y * .35 + facet) - .5)); vec3 cold = vec3(.018, .026, .050) + uUp * (.05 + .10 * y) * (.4 + .6 * facet) + uKey * .16 * streak + uHaze * .35 * pow(1. - face, 2.); cold = mix(cold, vec3(.012, .012, .02), smoothstep(.10, .06, r) * .8); cold = mix(cold, vec3(.13, .10, .09), smoothstep(.035, .02, r) * .7);
          vec3 glow = mix(vec3(.008, .30, .52), vec3(.09, .74, .96), exp(-r * r * 12.)); glow *= .72 + .26 * facet + .16 * face; /* the white heart: beside the camera it stays small, or it would be the largest light of the picture */ glow = mix(glow, vec3(.86, 1., 1.), exp(-r * r * mix(62., 20., smoothstep(4., 13., d))) * .92); glow += vec3(.08, .18, .20) * streak + vec3(.25, .45, .5) * over; glow *= .84 + .22 * smoothstep(0., .35, y) * smoothstep(1.1, .7, y);
          c = mix(cold, glow, lit); gl_FragColor = vec4(mix(c, A, haze * mix(1., .55, lit * step(d, uFog.y * .9))), 1.); ${END} return; }
        if (is(3.)) {
          vec2 size = max(vUV, vec2(.12)); float id = vC.b + floor(vWho.x * 997.) * 1.37, on, k = max(.22, -dot(e, n)); vec2 par = clamp(vec2(dot(e, T), e.y) / k, -2.2, 2.2); c = window(vC.rg, size, par, id, home, cheer, smoothstep(24., 46., d), px, on); c += (uHaze * .30 + BLUE * lamp * .10) * pow(1. - k, 3.);
          float back = step(.5, vWho.w) * step(vWho.w, 1.5); c *= mix(1., .55, back) * mix(1., .42, step(1.5, vWho.w)); haze = mix(haze, max(haze, .40 + .5 * haze), back);
          gl_FragColor = vec4(mix(c, A, haze * mix(1., .76, clamp(on, 0., 1.) * step(haze, .995))), 1.); ${END} return; }

        // ───── stone, plaster, brick, wood, tiles, leaves
        home = max(home, .30 * uShare);
        #ifdef HOUSE
          if (vWho.w < .5) home = max(home, .16);
        #endif
        #ifdef HOUSE
          if (vWho.z > 1.99 && vWho.w < .5) home = max(home, .42);
        #endif
        float metal = is(1.) ? 1. : 0., near_ = 1. - smoothstep(15., 44., d), shine = 0.; vec2 q = vUV; vec4 t = texture2D(uNoise, q * .11 + vWho.x * 7.), t2 = texture2D(uNoise, q.yx * .37 + vWho.x * 3.);
        #if !defined(FAR) && !defined(KERB)
          vec3 up = cross(n, T); up *= sign(up.y + 1e-4);
          #ifdef HOUSE
            float part = floor(vWho.z), wall = fract(vWho.z);
          #else
            float part = 2., wall = .5;
          #endif
          if (is(5.)) {
            #ifdef HOUSE
              c *= uWall[int(part) * 4 + int(wall * 3.99)] * 1.17 * mix(.84, 1., smoothstep(.35, .85, dot(vC, vec3(.333)))); /* baked shade, deeper under sills and ledges */
            #endif
            // some houses are stone from top to bottom, some have plaster above the ground floor; it has come off here and there
            float how = h1(floor(vWho.x * 997.) + 2.), big = part > 1.5 ? 1. : 0., plaster = part < .5 ? step(.55, how) : part < 1.5 ? step(.45, how) : step(.45, how);
            Block s = blocks(q, mix(.40, .56, big), mix(.74, 1.15, big), t2.g, px, floor(vWho.x * 97.)); float foot_ = smoothstep(.02, .05, mix(1.1, 3.0, step(.5, h1(floor(vWho.x * 997.) + 6.))) + .55 * (t.r - .5) - vL.y), hole = plaster * smoothstep(.655, .675, t.b + .10 * t2.g) * (1. - foot_), bare = plaster > .5 ? foot_ : 1., rim = plaster * smoothstep(.030, .0, abs(t.b + .10 * t2.g - .655)) * (1. - foot_) * near_;
            vec3 st = c * (.82 + .32 * mix(.5, s.tone, max(near_, .15))) * mix(vec3(1.07, .97, .94), vec3(.95, .97, 1.10), h2(s.cell + 5.)) * (.80 + .36 * t2.g) * (1. - .48 * s.joint * near_) * (1. + .40 * s.edge * t2.r * near_), pl = c * 1.02 * (.97 + .05 * t.r) * (1. + near_ * ((texture2D(uNoise, q * .83).g - .5) * .20 + (t2.b - .5) * .10)); c = mix(pl, st, bare); if (hole > .01) { Block k = blocks(q, .20, .44, t2.g, px, 5.); vec3 br = vec3(.255, .105, .090) * (.70 + .55 * k.tone) * (.85 + .25 * t2.g) * (1. - .50 * k.joint) * dot(vC, vec3(.36)); c = mix(c, br, hole); s.lean = mix(s.lean, k.lean, hole); bare = max(bare, hole); } c *= 1. - .30 * rim; n = normalize(n + (T * s.lean.x + up * s.lean.y) * .40 * bare * near_); shine = .05 * bare; }
          else if (is(9.)) { Block s = blocks(q, .21, .46, t2.g, px, 3.); c *= (.68 + .56 * s.tone) * (.84 + .30 * t2.g) * (1. - .50 * s.joint); n = normalize(n + (T * s.lean.x + up * s.lean.y) * .35 * near_); }
          else if (is(8.)) { float fib = texture2D(uNoise, vec2(q.x * .045, q.y * 1.35) + vWho.x * 5.).g, fine = texture2D(uNoise, vec2(q.x * .11, q.y * 3.1)).g; c *= .62 + .62 * fib * (.72 + .56 * fine) + .10 * t.r; c *= 1. - .35 * smoothstep(.36, .28, fib) * near_; n = normalize(n + up * (fib - .5) * .5 * near_); shine = .10; }
          #ifdef HOUSE
          else if (is(2.)) {
            float coded = step(vC.b, .75), row = floor(vC.g * 16.) + 3.; if (coded < .5) { float y = q.y / .46, f = fract(y); row = floor(y); c = mix(vec3(.88), vec3(mix(.42, 1., smoothstep(0., .10, f)) * mix(1., .60, smoothstep(.80, .98, f))), near_ * step(n.y, .985)); } else c = vec3(vC.r);
            int base = int(part) * 4, k = int(vWho.y * 3.99); vec3 tint = uRoof[base + k], mate = uRoof[base + (k + 1) % 4];
            float x = q.x / .36 + .5 * mod(row, 2.) + .22 * h1(row + 2.), i = floor(x), tile = h2(vec2(i, row + floor(vWho.x * 90.))), fx = min(x - i, 1. - x + i) * .36; tint = mix(tint, mate, .16 * step(.80, tile)); tint *= mix(1., .62 + .72 * tile, max(near_, .25)); c *= tint * (.80 + .36 * t2.g) * (1. - .62 * line(fx, .010, px) * near_); c = mix(c, c * vec3(.75, 1.15, .80), .5 * smoothstep(.62, .72, t.b)); n = normalize(n + T * (x - i - .5) * .30 * near_ + (tile - .5) * .12 * up); shine = .07 * (.4 + tile); c *= .78; }
          #endif
          else if (is(10.)) { c *= .60 + .75 * t2.g; c *= .75 + .45 * smoothstep(-.4, .9, n.y); shine = .06; }
          else if (metal < .5) {
            // cut stone: fine grain, pores, its edges worn bright, dark where it looks down
            c *= .80 + .38 * t.r * (.6 + .8 * t2.g); shine = .05;
            #if defined(HOUSE)
            if (is(0.)) {
              vec4 fine = texture2D(uNoise, q * 1.9 + vWho.x); vec3 a = abs(n); float worn = (1. - smoothstep(.86, .985, max(a.x, max(a.y, a.z)))) * smoothstep(-.3, .2, n.y), pale = smoothstep(.10, .20, dot(vC, vec3(.33)));
              c *= 1. + pale * near_ * ((fine.g - .5) * .20 - .10 * smoothstep(.62, .76, fine.b) + (.22 + .22 * smoothstep(.35, .65, t2.g)) * worn); c *= mix(1., mix(.50, 1., smoothstep(-.8, .1, n.y)), pale); }
            #endif
          }
        #else
          c *= .84 + .32 * t.r;
        #endif
        #ifdef HOUSE
          // rain and feet: streaks under everything, dirt and a little moss at the ground
          float foot = smoothstep(1.7, .0, vW.y + (t.r - .5) * 1.4), streaks = texture2D(uNoise, vec2(q.x * .55, q.y * .045) + vWho.x).g; if (vK > 7.5 && n.y < .6) c *= 1. - .10 * smoothstep(.50, .75, streaks); c = mix(c, c * vec3(.46, .50, .52), foot * .8);
        #endif
        vec3 light = mix(uDown, uUp, n.y * .5 + .5) + uKey * 1.25 * max(0., dot(n, KEY)) + vec3(.35, .28, .62) * uFlash * max(0., n.y * .6 + n.z * -.3 + .2);
        // lamps shine on the fronts, windows on what is round them
        float high = vW.y - 3.3, off_ = max(0., abs(vW.x) - 4.6); float beam = exp(-high * high * .13) * exp(-off_ * .30) * (.20 + .80 * max(0., toRoad) + .26 * abs(n.z));
        #ifdef LAMP
          beam *= .12;
        #endif
        light += BLUE * lamp * beam * .30 + GLOW * home * ((.05 + .16 * max(0., toRoad)) * exp(-off_ * .2) * (1. - .5 * smoothstep(5., 10., vW.y)) + 1.75 * vSpill * vSpill);
        #ifdef LAMP
          { vec3 to = vHeart - vW; float r = length(to); light += BLUE * vLit * (.05 + .95 * max(0., dot(n, to / r))) * .85 / (1. + r * r * 2.2) * mix(.70, 1., smoothstep(4., 9.5, d)); }
        #endif
        #if defined(RING) || defined(FAN)
          { vec2 in2 = normalize(vec2(0., uArena.x) - vW.xz); light += BLUE * uWon * (.22 + .62 * max(0., dot(n.xz, in2)) + .3 * max(0., n.y)) * .9 + uUp * .25; }
        #endif
        #ifdef GATE
          { float k = max(0., dot(n, vec3(0., .1, 1.))) + .55 * max(0., -sign(vW.x) * n.x) * smoothstep(9., 3.5, abs(vW.x)); light += mix(vec3(1., .66, .62), BLUE, .3) * uOpen * k * 1.0; }
        #endif
        vec3 r = reflect(e, n); float edge = 1. - max(0., -dot(n, e)); edge *= edge * edge;
        #ifdef HOUSE
          // fronts a little darker than the road: the hero and the signs stand out; light brings the colours back
          light *= mix(.92, 1.08, clamp(home * 1.3 + lamp * .5 + uDawn * .8 + uOpen, 0., 1.));
        #endif
        // bronze: dark in the middle, a bright band where the sky lies in it, a line of light along the edge
        #ifdef LAMP
          lamp *= .10; if (metal < .5) { c *= .80 + .42 * h1(floor(atan(n.x, n.z) * 3.82 + 9.5)); light += uUp * edge * 1.1; /* the hood's lower rim catches the sky */ c += vec3(.045, .15, .17) * step(3.55, vL.y) * step(vC.b, vC.g * 1.25) * smoothstep(.50, .30, abs(n.y)); }
        #endif
        if (metal > .5) c = mix(c, c * vec3(1.22, 1.02, .70), .8);
        vec3 brass = vec3(1., .74, .36) * (pow(max(0., dot(r, normalize(vec3(-e.x * .4, .80, -.62)))), 70.) * 2.6 + .14 * smoothstep(.55, .95, r.y));
        vec3 sky = uUp * 1.6 * smoothstep(.05, .75, r.y) + uKey * .8 * pow(max(0., dot(r, KEY)), 6.) + BLUE * lamp * .35 * pow(max(0., vW.x < 0. ? r.x : -r.x), 3.) + GLOW * home * .22 * (1. - abs(r.y)) + uSun * uDawn * .9 * pow(max(0., r.z), 4.);
        c = mix(c * light, (c * (light * .46 + sky * .70) + brass * (.25 + c * 1.6)) * mix(.20, 1., smoothstep(-.65, .15, n.y)) + sky * edge * .10, metal) + shine * sky * .5 * (.25 + 1.4 * edge) + (uHaze * .40 + uSun * uDawn * .35) * c * edge * smoothstep(-.3, .7, n.y) * 1.5;
        #ifdef HOUSE
          /* a cool rim on the roofs: the outline of the street, also where no lamp burns */ if (is(2.)) c += vec3(.035, .070, .125) * min(edge, .55) * smoothstep(-.1, .5, n.y);
        #endif
        c += c * uSun * uDawn * .7 * max(0., n.z);
        #ifdef HOUSE
          float back = step(.5, vWho.w) * step(vWho.w, 1.5); haze = mix(haze, max(haze, .40 + .5 * haze), back); c *= 1. - .40 * metal * step(1.5, vWho.w);
        #endif
        gl_FragColor = vec4(mix(c, A, haze), 1.); ${END} }`,
  });
}
