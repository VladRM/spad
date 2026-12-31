/** Fire that belongs to the sword while caught fire burns on it: flames along the blade, and the arc of a burning blow. */
import { Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { damp } from '../../../comun/fx/glsl.ts';
import { HEAT, noise, over, Volume } from './fire.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
export class Burning {
  private readonly u = { time: v(0), hilt: v(new Vector3()), tip: v(new Vector3()), hilt2: v(new Vector3()), tip2: v(new Vector3()), run: v(0), power: v(0) }; /** 0..1 how far up the blade it burns */ run = 0; power = 0; private fresh = true;
  readonly volume = new Volume(this.u, { steps: 40, thick: 15, smoke: 0, tint: 'gold', near: 0.035, far: 0.7, order: 10, pull: true, field: `uniform vec3 hilt, tip, hilt2, tip2; uniform float time, run, power; float pull(vec3 p) { return .3; }
    void field(vec3 p, out float f, out float h) {
      vec3 ba = tip - hilt; float y = clamp(dot(p - hilt, ba) / dot(ba, ba), 0., 1.); vec3 e = p - hilt - ba * y; float r0 = length(e), at = min(1., run); h = 0.; if (r0 > 1.2) { f = -r0 + .8; return; }
      vec3 lag = mix(hilt2 - hilt, tip2 - tip, y); float L = length(lag); vec3 ld = lag / max(L, .001); float back = max(0., dot(e, ld)); e -= ld * back * (1. - 1. / (1. + 9. * L)); e.y *= e.y > 0. ? .36 : 1.25;
      float r = length(e), go = smoothstep(at + .02, at - .12, y) * power, n = texture(lumps, vec3(p.x * .55, p.y * .32 - time * 1.3, p.z * .55) + lag * .2).g, m = texture(lumps, vec3(p.x * 1.2 + .4, p.y * .55 - time * 2.1, p.z * 1.2)).r;
      f = (.09 + .80 * max(n - .40, 0.) + .12 * (m - .5)) * smoothstep(-.02, .10, y) * (1.1 - .35 * y) * go - r - .12 * (1. - go); h = clamp(.60 - 2.1 * r + .3 * (m - .5), .0, .60);
      float core = (.105 * go) * smoothstep(1.02, .86, y + .1 * step(1., y)) - r0; if (core > -.02 && go > .3) { f = max(f, core); h = mix(h, 1., smoothstep(-.02, .035, core)); } }` });
  private readonly mid = new Vector3(); private readonly size = new Vector3();
  update(lit: boolean, strong: number, hilt: Vector3, tip: Vector3, t: number, dt: number) {
    const u = this.u; this.run = lit ? Math.min(1.1, this.run + dt / 0.26) : this.power < 0.02 ? 0 : this.run; this.power = damp(this.power, lit ? strong : 0, lit ? 20 : 12, dt); if (this.power < 0.02 && !lit) this.power = 0;
    u.hilt.value.copy(hilt); u.tip.value.copy(tip).addScaledVector(this.mid.copy(tip).sub(hilt).normalize(), 0.06); if (this.fresh) { u.hilt2.value.copy(hilt); u.tip2.value.copy(tip); this.fresh = false; } const k = 1 - Math.exp(-16 * dt); u.hilt2.value.lerp(hilt, k); u.tip2.value.lerp(u.tip.value, k);
    u.time.value = t; u.run.value = this.run; u.power.value = this.power; const m = this.volume.mesh; m.visible = this.power > 0; if (!m.visible) return; const a = this.mid.copy(hilt).min(tip).min(u.hilt2.value).min(u.tip2.value).addScalar(-0.4), b = this.size.copy(hilt).max(tip).max(u.hilt2.value).max(u.tip2.value).addScalar(0.4); b.y += 0.5; b.sub(a); a.addScaledVector(b, 0.5); this.volume.box(a, 1, 0, b.x, b.y, b.z);
  }
  reset() { this.run = this.power = 0; this.fresh = true; this.volume.mesh.visible = false; }
}
/** The arc of a blow (the same places and times as MARK.slash of level 4), of fire: white edge, gold body, tongues torn off its outside. */
export class FireSlash {
  private readonly u = { lumps: noise(), time: v(0), at: v(new Vector3()), size: v(2), near: v(0), turn: v(0), k: v(0), par: v(1) }; private on = false;
  readonly mesh = new Mesh(new PlaneGeometry(2, 2), over(this.u, `uniform vec3 at; uniform float size, near, turn; varying vec2 p; void main() { p = position.xy * 1.25; float c = cos(turn), s = sin(turn); vec2 q = p * size; vec4 m = viewMatrix * vec4(at, 1.); m.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c); m.xyz *= 1. - near / max(1., -m.z); gl_Position = projectionMatrix * m; }`,
    `precision highp sampler3D; uniform sampler3D lumps; ${HEAT} uniform float time, k, par; varying vec2 p; void main() {
      float head = 1. - pow(1. - clamp(k / .42, 0., 1.), 2.2), gone = pow(clamp((k - .22) / .78, 0., 1.), 1.5), a = 0., hh = 0.;
      for (int i = 0; i < 3; i++) { if (float(i) > par - .5) break; float fi = float(i); vec2 q = p - vec2(0., par > 2.5 ? -.42 : -.62) + vec2(0., .17 * fi * (par > 2.5 ? 1. : 1.2)); float R = par > 2.5 ? .98 : 1.12, half1 = par > 2.5 ? 1.18 : .86; q.x += .08 * fi;
        float an = atan(q.x, q.y), s = (an + half1) / (2. * half1), e = R - length(q), h = clamp(head - fi * .1, 0., 1.), on = smoothstep(gone - .02, gone + .18, s) * step(s, h + .02) * step(0., s), body = pow(max(0., sin(3.1416 * pow(clamp(s / max(h, .01), 0., 1.), 1.7))), .7), w = (par > 2.5 ? .36 : .28) * (1. - .45 * fi) * body; if (on <= 0. || w < .004) continue;
        float n = texture(lumps, vec3(an * .42 - time * 1.1, e * .9 + time * .8, fi * .3 + .1)).r, m = texture(lumps, vec3(an * 1.1 - time * 2., e * 1.6, fi * .4)).g, out1 = (.05 + .55 * max(n - .38, 0.) * (1. - s * .3)) * body, in1 = w * (.7 + 1.1 * (n - .3)); float f = min(e + out1, in1 - e), c = smoothstep(.0, .03, f) * on; if (c <= 0.) continue;
        float heat = clamp(1.05 - .9 * abs(e - .02) / max(w, .02) + .6 * (m - .5) - .5 * k, 0., 1.); hh = mix(hh, heat, c / max(.001, c + a * (1. - c))); a = c + a * (1. - c); }
      a *= min(1., (1. - k) * 3.5); if (a < .01) discard; gl_FragColor = show(gold(hh), a); }`));
  constructor() { this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 7; }
  set(at: Vector3, k: number, size: number, near: number, turn: number, n: number, t: number) { const u = this.u; u.at.value.copy(at); u.k.value = Math.min(0.999, k); u.size.value = size; u.near.value = near; u.turn.value = turn; u.par.value = n; u.time.value = t; this.on = true; }
  flush() { this.mesh.visible = this.on; this.on = false; }
}
