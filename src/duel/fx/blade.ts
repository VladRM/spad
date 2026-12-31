/** Fire that belongs to the sword: it burns on the blade (Burning), flies off it as a crescent (Crescent) and breaks on the dragon (Burst). */
import { Vector3, type IUniform } from 'three';
import { clamp, damp } from '../../comun/fx/glsl.ts';
import { Volume } from './march.ts';

const v = <T,>(value: T): IUniform<T> => ({ value });
export class Burning {
  private readonly u = { time: v(0), hilt: v(new Vector3()), tip: v(new Vector3()), hilt2: v(new Vector3()), tip2: v(new Vector3()), run: v(0), power: v(0) }; /** 0..1 how far up the blade it burns */ run = 0; power = 0; private fresh = true;
  readonly volume = new Volume(this.u, { steps: 44, thick: 15, smoke: 0, tint: 'gold', near: 0.03, far: 0.7, order: 10, pull: true, field: `uniform vec3 hilt, tip, hilt2, tip2; uniform float time, run, power; float pull(vec3 p) { return .3; }
    void field(vec3 p, out float f, out float h) {
      vec3 ba = tip - hilt; float y = clamp(dot(p - hilt, ba) / dot(ba, ba), 0., 1.); vec3 e = p - hilt - ba * y; float r0 = length(e), at = min(1., run); h = 0.; if (r0 > 1.1) { f = -r0 + .75; return; }
      vec3 lag = mix(hilt2 - hilt, tip2 - tip, y); float L = length(lag); vec3 ld = lag / max(L, .001); float back = max(0., dot(e, ld)); e -= ld * back * (1. - 1. / (1. + 9. * L)); e.y *= e.y > 0. ? .42 : 1.25;
      float r = length(e), go = smoothstep(at + .02, at - .12, y) * power, n = texture(lumps, vec3(p.x * .62, p.y * .36 - time * 1.15, p.z * .62) + lag * .2).g, m = texture(lumps, vec3(p.x * 1.3 + .4, p.y * .6 - time * 1.9, p.z * 1.3)).r;
      f = (.07 + .62 * max(n - .40, 0.) + .10 * (m - .5)) * smoothstep(-.02, .10, y) * (1.1 - .35 * y) * go - r - .12 * (1. - go); h = clamp(.60 - 2.3 * r + .3 * (m - .5), .0, .60);
      float core = (.105 * go) * smoothstep(1.02, .86, y + .1 * step(1., y)) - r0; if (core > -.02 && go > .3) { f = max(f, core); h = mix(h, 1., smoothstep(-.02, .035, core)); } }` });
  private readonly mid = new Vector3(); private readonly size = new Vector3();
  update(lit: boolean, hilt: Vector3, tip: Vector3, t: number, dt: number) {
    const u = this.u; this.run = lit ? Math.min(1.1, this.run + dt / 0.26) : this.power < 0.02 ? 0 : this.run; this.power = damp(this.power, lit ? 1 : 0, lit ? 20 : 26, dt); if (this.power < 0.02 && !lit) this.power = 0;
    u.hilt.value.copy(hilt); u.tip.value.copy(tip).addScaledVector(this.mid.copy(tip).sub(hilt).normalize(), 0.06); if (this.fresh) { u.hilt2.value.copy(hilt); u.tip2.value.copy(tip); this.fresh = false; } const k = 1 - Math.exp(-16 * dt); u.hilt2.value.lerp(hilt, k); u.tip2.value.lerp(u.tip.value, k);
    u.time.value = t; u.run.value = this.run; u.power.value = this.power; const m = this.volume.mesh; m.visible = this.power > 0; if (!m.visible) return; const a = this.mid.copy(hilt).min(tip).min(u.hilt2.value).min(u.tip2.value).addScalar(-0.35), b = this.size.copy(hilt).max(tip).max(u.hilt2.value).max(u.tip2.value).addScalar(0.35); b.y += 0.4; b.sub(a); a.addScaledVector(b, 0.5); this.volume.box(a, 1, 0, b.x, b.y, b.z);
  }
  reset() { this.run = this.power = 0; this.fresh = true; this.volume.mesh.visible = false; }
}
export class Crescent {
  private readonly u = { time: v(0), at: v(new Vector3()), fwd: v(new Vector3(0, 0, -1)), side: v(new Vector3(1, 0, 0)), nrm: v(new Vector3(0, 1, 0)), size: v(1) };
  readonly volume = new Volume(this.u, { steps: 52, thick: 8, smoke: 1.2, rim: 0.1, tint: 'gold', near: 0.045, far: 0.6, order: 10, field: `uniform vec3 at, fwd, side, nrm; uniform float time, size;
    void field(vec3 p, out float f, out float h) {
      vec3 e = (p - at) / size; float c = dot(e, fwd) + 1.05, a = dot(e, side), b = dot(e, nrm), q = length(vec2(a, c)), an = atan(a, c), k = 1. - pow(abs(an) / 1.5, 2.); h = 0.; if (k <= 0.) { f = -max(.2, (abs(an) - 1.4) * q) * size; return; }
      float x = q - 1.3, n = texture(lumps, vec3(an * .55, b * .5, x * .35 + time * 3.2)).r, m = texture(lumps, vec3(an * 1.1, b, x * .6 + time * 5.)).g, w = .30 * k, tail = 1. + 2.6 * max(n - .2, 0.) * 2.;
      float xx = x > 0. ? x * 2.6 : x / tail; f = (w * (.85 + .5 * (m - .5)) - length(vec2(xx, b * 1.9))) * size * .8; h = clamp(1.05 + (x > 0. ? 0. : x * 1.15) + .5 * (m - .5) - .5 * abs(b) / max(w, .02) * .5, 0., 1.); }` });
  /** at: middle of its edge; from and to give the way; degrees of the blow on the screen. */
  set(on: boolean, at: Vector3, fwd: Vector3, degrees: number, size: number, t: number) {
    const u = this.u, m = this.volume.mesh; m.visible = on; if (!on) return; u.time.value = t; u.at.value.copy(at); u.fwd.value.copy(fwd); u.size.value = size; const a = clamp(((degrees % 180) + 180) % 180 > 90 ? ((degrees % 180) + 180) % 180 - 180 : ((degrees % 180) + 180) % 180, -90, 90) * Math.PI / 180;
    // the plane of the blow, turned a little up to the eye, so that the crescent is seen as one
    const s = u.side.value.set(Math.cos(a), Math.sin(a), 0); s.addScaledVector(fwd, -s.dot(fwd)).normalize(); const n = u.nrm.value.crossVectors(s, fwd).normalize(); if (n.y < 0) n.negate(); u.fwd.value.multiplyScalar(0.62).addScaledVector(n, 0.785).normalize(); n.crossVectors(s, u.fwd.value).normalize(); this.volume.box(at, 1, 0, 3.6 * size, 3.6 * size, 3.4 * size);
  }
}
export class Burst {
  private readonly u = { time: v(0), at: v(new Vector3()), big: v(1), age: v(0) }; private age = 9; private readonly long = 0.62;
  readonly volume = new Volume(this.u, { steps: 50, thick: 5, smoke: 1.6, rim: 0.16, near: 0.08, far: 0.6, order: 9, pull: true, field: `uniform vec3 at; uniform float time, big, age; float pull(vec3 p) { return 3.; }
    void field(vec3 p, out float f, out float h) {
      vec3 e = p - at; e.y -= .5 * age; float r = length(e), R = big * (1. - pow(1. - min(1., age * 1.15), 5.)); h = 0.; if (r > R * 1.7 + .3) { f = R * 1.6 + .1 - r; return; } vec3 d = e / max(r, .001);
      vec3 c = e / big; float n = texture(lumps, c * .55 - d * age * .35 + vec3(0., -time * .2, 0.)).r, m = texture(lumps, c * .80 - d * age * .6).g, out1 = R * (.62 + 1.3 * max(n - .24, 0.) + .55 * (m - .5));
      f = (out1 - r - big * 1.5 * smoothstep(.30, 1., age) * (1.05 - n) - big * .8 * smoothstep(.45, 1., age) * m) * .75; h = clamp(1.20 - 1.15 * age - .50 * r / max(R, .1) + .8 * (m - .5), 0., 1.); }` });
  start(at: Vector3, big: number) { this.u.at.value.copy(at); this.u.big.value = big; this.age = 0; }
  get left() { return clamp(1 - this.age / this.long); }
  update(t: number, dt: number) { const on = this.age < this.long, u = this.u; this.volume.mesh.visible = on; if (!on) return; u.time.value = t; u.age.value = this.age / this.long; const b = u.big.value * 3.4; this.volume.box(u.at.value, 1, 0, b, b * 1.1, b); this.age += dt; }
  reset() { this.age = 9; this.volume.mesh.visible = false; }
}
