/**
 * The falling water: one sheet that goes with the eye, painted by where it is in the world, and a thin veil of strands before it. It knows
 *   the lines of ice (it breaks white on them, and under them it is thin and dark), the shadow of the hero, the wheels that turn (a golden streak runs down from each), the claw that is coming (it boils along its height, with a golden edge), and the end (it turns golden from above)
 */
import { CanvasTexture, CustomBlending, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from 'three';
import { random } from '../../comun/util.ts';
import { GRADE } from '../../drum-nou/view/grade.ts';
import { WIDE, type CascadeView } from '../types.ts';
import { RIM, WATER, type Air } from '../view/part.ts';

/** Tileable: r = thin strands, g = broad sheets, b = torn foam. */
function streaks(): Texture {
  const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, img = g.createImageData(W, H), rnd = random(9), ch = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)];
  const add = (a: Float32Array, n: number, l0: number, l1: number, w0: number, w1: number, k0: number, k1: number, wave: number) => { for (let s = 0; s < n; s++) { const x = rnd() * W, y = rnd() * H, l = l0 + rnd() * (l1 - l0), w = w0 + rnd() * (w1 - w0), k = k0 + rnd() * (k1 - k0), ph = rnd() * 6.28, m = Math.ceil(w * 2.4); for (let j = -l | 0; j < l; j++) { const cx = x + wave * Math.sin(j * 0.035 + ph), e = (1 - (j / l) ** 2) ** 2 * k, row = ((y + j + H * 4 | 0) % H) * W; for (let i = -m; i <= m; i++) a[row + ((cx + i + W * 4 | 0) % W)] += e * Math.exp(-i * i / (w * w)); } } };
  add(ch[0], 330, 30, 190, 0.8, 2.4, 0.25, 0.8, 1.5); add(ch[1], 90, 90, 250, 6, 17, 0.2, 0.55, 5); add(ch[2], 700, 5, 26, 2, 7, 0.15, 0.55, 3);
  for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) img.data[i * 4 + k] = 255 * Math.min(1, ch[k][i] * [0.8, 0.62, 0.5][k]); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}
const LINES = 8, STREAMS = 6, VERT = 'varying vec3 w; void main() { vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
const NOISE = 'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }';

export class Water {
  readonly sheet: Mesh; readonly veil: Mesh; readonly tex = streaks(); readonly mist = { value: new Vector3() };
  private readonly u = {
    tex: { value: this.tex }, t: { value: 0 }, line: { value: Array.from({ length: LINES }, () => new Vector4()) }, heat: { value: Array.from({ length: LINES }, () => new Vector2()) }, hero: { value: new Vector3() }, stream: { value: Array.from({ length: STREAMS }, () => new Vector3()) }, claw: { value: new Vector4(0, 0, 0, 0) }, gold: { value: new Vector2(0, 0) }, high: { value: 0 }, lip: { value: 1e4 }, foot: { value: 0 }, mist: this.mist, eye: { value: new Vector3() },
  };
  constructor() {
    this.sheet = new Mesh(new PlaneGeometry(WIDE * 2 + 2.4, 44), new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: `${GRADE}
      uniform sampler2D tex; uniform float t, high, lip, foot; uniform vec4 line[${LINES}], claw; uniform vec2 heat[${LINES}], gold; uniform vec3 hero, stream[${STREAMS}], mist, eye; varying vec3 w; ${NOISE}
      void main() {
        vec2 p = w.xy; p.x += .09 * sin(p.y * .33 + t * .7 + p.x) + .05 * sin(p.y * .9 - t * 1.3 + p.x * 2.);
        float sheetA = texture2D(tex, vec2(p.x * .055, p.y * .017 + t * .10)).g, sheetB = texture2D(tex, vec2(p.x * .11 + .37, p.y * .028 + t * .20)).g, side = texture2D(tex, vec2(p.x * .055 + .012, p.y * .017 + t * .10)).g;
        float s1 = texture2D(tex, vec2(p.x * .10, p.y * .022 + t * .26), 1.).r, s2 = texture2D(tex, vec2(p.x * .23 + .2, p.y * .036 + t * .44), .7).r, f = texture2D(tex, vec2(p.x * .085, p.y * .055 + t * .33)).b, f2 = texture2D(tex, vec2(p.x * .17 + .5, p.y * .10 + t * .55)).b;
        float body = sheetA * .62 + sheetB * .5, relief = (side - sheetA) * 5., bank = smoothstep(3.1, 5.2, abs(w.x)), cloud = smoothstep(.35, .8, vn(vec2(p.x * .8, p.y * .42 + t * 2.1)) * .65 + vn(vec2(p.x * 2.1, p.y * 1.2 + t * 4.4)) * .4);
        float white = .75 * smoothstep(.45, 1.1, body * .7 + s1 * .4 + f * .25) + .22 * smoothstep(.45, 1., s2) * (.4 + body) + .34 * cloud * (.3 + f2 + .5 * sheetB) + bank * (.2 + .5 * f2);
        // ── the lines
        float glow = 0., dry = 0.;
        for (int i = 0; i < ${LINES}; i++) { float k = heat[i].x; if (k <= 0.) continue; vec4 L = line[i]; vec2 d = L.zw - L.xy; float q = clamp(dot(w.xy - L.xy, d) / max(dot(d, d), 1e-3), 0., 1.); vec2 at = L.xy + d * q, o = w.xy - at; float far_ = length(o), yl = mix(L.y, L.w, clamp((w.x - L.x) / (abs(d.x) < .01 ? .01 : d.x), 0., 1.)), in_ = smoothstep(-.12, .12, (w.x - min(L.x, L.z))) * smoothstep(-.12, .12, max(L.x, L.z) - w.x), dy = w.y - yl;
          white += k * in_ * smoothstep(1.15, 0., dy) * step(0., dy) * (.45 + 1.1 * f2); dry = max(dry, k * in_ * smoothstep(-3.4 - 1.2 * s1, -.1, dy) * step(dy, 0.)); glow += k * heat[i].y * exp(-far_ * 1.7); }
        white *= 1. - .82 * dry;
        // ── the claw behind the water: it boils along its height
        float edge = 0.; if (claw.w > 0.) { float dy = abs(w.y - claw.y), reach = smoothstep(-.4, .5, w.x * claw.x + .3), shiver = .16 * sin(w.x * 5. + t * 30.) * claw.w; float in_ = smoothstep(1.42, 1.1, dy + shiver) * reach; white += in_ * claw.w * (.3 + 1.3 * f2); edge = smoothstep(.17, .03, abs(dy + shiver - 1.38)) * reach * claw.w * (.6 + .4 * sin(t * 16.)); }
        white = clamp(white, 0., 1.25);
        float lift = high * .75; vec3 deep = mix(vec3(.004, .040, .056), vec3(.010, .13, .20), lift), mid = mix(vec3(.022, .135, .160), vec3(.045, .31, .41), lift), pale = mix(vec3(.17, .33, .37), vec3(.40, .69, .77), lift);
        vec3 c = mix(deep, mid, smoothstep(.15, .85, body + relief * .35)); c = mix(c, pale, smoothstep(.1, .7, white) * .8); c = mix(c, mix(vec3(.50, .64, .68), vec3(.80, .93, .95), lift), smoothstep(.62, 1.25, white)); c *= 1. + .6 * clamp(relief, -.4, .6); c *= 1. - .42 * dry;
        // ── gold: from the wheels that turn, and at the end everywhere
        float au = 0.; for (int i = 0; i < ${STREAMS}; i++) { vec3 s = stream[i]; if (s.z <= 0.) continue; float dn = s.y - w.y, wide = .42 + .05 * dn; au = max(au, s.z * smoothstep(wide, wide * .25, abs(p.x - s.x + .12 * sin(w.y * 1.3 + t * 2.))) * smoothstep(-.1, .5, dn) * smoothstep(15. * s.z, 4., dn) * (.45 + .9 * s1 + .4 * s2)); }
        c = mix(c, mix(vec3(.95, .40, .05), vec3(1., .74, .26), smoothstep(.0, .8, white + .4 * s1)) * (.62 + .6 * white + .4 * s1), clamp(au, 0., 1.) * .92);
        c += vec3(.02, .50, .62) * glow * (.35 + .8 * white); c = mix(c, vec3(1., .60, .13), edge * .9);
        float sh = length((w.xy - hero.xy - vec2(.35, .1)) * vec2(1.25, .85)); c *= 1. - .5 * hero.z * smoothstep(1.25, .25, sh);
        // ── air: the further below, the more spray; at the rim the light comes through
        float below = smoothstep(4.5, 14., eye.y - w.y) , fog = clamp(below * .85 + .85 * smoothstep(3.4, -1.4, w.y - foot) , 0., .96); c = mix(c, mist * (.85 + .35 * f), fog); float rim = smoothstep(1.7, 0., lip - w.y); c = mix(c, mix(vec3(.62, .93, .97), vec3(1., .80, .42), gold.x), rim * .75);
        if (w.y > lip + .1 * sin(w.x * 3. + t * 5.) + .06 * f2) discard;
        // ── the end: light itself runs down, yellow gold with a white heart. After the grading, or it turns brown
        vec3 done = roadGrade(c); if (gold.x > .01) { float dy = w.y - gold.y + .9 * (s1 - .4) - .10 * w.x * w.x, on = gold.x * smoothstep(-.5, .7, dy), heart = .55 * exp(-w.x * w.x * .22) + .15 * sin(t * 2. + w.y * .5) * exp(-w.x * w.x * .3), v_ = white * .75 + s1 * .45 + heart; vec3 au_ = mix(vec3(1., .50, .05), vec3(1., .74, .16), smoothstep(.05, .6, v_)); au_ = mix(au_, vec3(1., .95, .68), smoothstep(.55, 1.25, v_)); au_ = mix(au_, vec3(1., .97, .84), .9 * exp(-dy * dy * .9)); done = mix(done, au_, on); done += vec3(.8, .5, .14) * gold.x * .6 * exp(-max(0., -dy) * .8) * (1. - on); }
        gl_FragColor = vec4(done, 1.); #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include') })); this.sheet.position.z = WATER; this.sheet.frustumCulled = false; this.sheet.renderOrder = -5;
    this.veil = new Mesh(new PlaneGeometry(WIDE * 2 + 0.6, 40), new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, vertexShader: VERT, fragmentShader: `
      uniform sampler2D tex; uniform float t, high, lip; uniform vec4 line[${LINES}]; uniform vec2 heat[${LINES}], gold; varying vec3 w;
      void main() {
        vec2 p = w.xy; p.x += .2 * sin(p.y * .21 + t * .5); float s = texture2D(tex, vec2(p.x * .17 + .6, p.y * .04 + t * .85)).r, k = texture2D(tex, vec2(p.x * .05 + .1, p.y * .017 + t * .23)).g, a = .7 * smoothstep(.55, 1., s) * smoothstep(.45, .8, k) + .8 * smoothstep(4.1, 5.2, abs(w.x)) * smoothstep(.3, .8, s + k * .4), dry = 0.;
        for (int i = 0; i < ${LINES}; i++) { float h = heat[i].x; if (h <= 0.) continue; vec4 L = line[i]; float dx = L.z - L.x, yl = mix(L.y, L.w, clamp((w.x - L.x) / (abs(dx) < .01 ? .01 : dx), 0., 1.)), in_ = step(min(L.x, L.z), w.x) * step(w.x, max(L.x, L.z)); dry = max(dry, h * in_ * smoothstep(-3.5, -.2, w.y - yl) * step(w.y, yl + .5)); }
        a *= (1. - dry) * .5 * smoothstep(0., 1.5, lip - w.y); vec3 c = mix(mix(vec3(.55, .80, .84), vec3(.86, .98, 1.), high), vec3(1., .93, .66), gold.x); gl_FragColor = vec4(c * a, a); if (a < .01) discard;
      }` })); this.veil.position.z = -0.42; this.veil.frustumCulled = false; this.veil.renderOrder = 3;
  }
  update(v: CascadeView, a: Air) {
    const u = this.u, y = a.camera.position.y, h = v.hero; u.t.value = a.t % 600; this.sheet.position.y = this.veil.position.y = y + 5; u.eye.value.copy(a.camera.position); u.high.value = a.high; u.gold.value.set(a.gold.k, a.gold.y);
    // the last fall is another one, behind the terrace: its foot is the pool, its rim under the great wheel
    const top = v.part === 2; u.foot.value = top ? v.lip - 0.3 : -2.2; u.lip.value = v.lip + RIM;
    let n = 0; for (let i = v.lines.length - 1; i >= 0 && n < LINES; i--) { const l = v.lines[i]; if (l.kind === 'jet' || l.state === 'broken') continue; const k = l.next ? 0.4 : l.state === 'melt' ? Math.max(0, 1 - l.since / 0.7) : Math.min(1, l.since * 8); u.line.value[n].set(l.x0, l.y0, l.x1, l.y1); u.heat.value[n++].set(k, l.state === 'ice' ? 0.35 + 0.65 * Math.max(0, 1 - l.since / 0.8) : 0.2 * k); } for (; n < LINES; n++) u.heat.value[n].x = 0;
    u.hero.value.set(h.x, h.y + 0.85, top ? 0 : 1); let s = 0; for (const q of v.wheels) if (q.lit && !q.great && Math.abs(q.x) < WIDE && q.y > y - 12 && q.y < y + 24 && s < STREAMS) u.stream.value[s++].set(q.x, q.y - q.r * 0.6, Math.min(1, q.since * 1.4)); for (; s < STREAMS; s++) u.stream.value[s].z = 0;
    const c = v.claw; if (c) u.claw.value.set(c.side, c.y, 0, c.state === 'warn' ? Math.min(1, c.k * 3) : c.state === 'strike' ? 1 : 1 - c.k); else u.claw.value.w = 0;
  }
}
