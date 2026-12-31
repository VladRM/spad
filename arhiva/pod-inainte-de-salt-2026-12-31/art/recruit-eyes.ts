/**
 * The eyes of the three young guards (blender/pod_recruits.py, node `eyes`): two large balls painted by one shader from a handful of numbers that hang on springs.
 * Lids in the colour of his skin, laughing bows, squeezed > <, spirals, crosses. One draw call for both.
 */
import { BufferGeometry, Color, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';
import { srgb } from '../../comun/load.ts';
import { GOLD } from '../../drum-nou/art/recruit-look.ts';

/** How far the upper lid stays from the middle (1.3 wide open, -1 shut), its slant (+ cross, - sorry), lower lid; laughing bows, squeezed, spirals, crosses; size of the iris. */
export const EYES = ['lid', 'tilt', 'low', 'arc', 'wince', 'spin', 'off', 'iris'] as const;
export type EyeSet = Record<(typeof EYES)[number], number>; const N = EYES.length;
/** Middle and half sizes of the eye on the side x > 0, space of the head. */
export interface EyeShape { at: Vector3; r: Vector3; skin: string; iris: string }

export class Eyes {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; readonly to = new Float32Array(N); lookX = 0; lookY = 0; flash = 0; danger = 0; /** no blinking now */ stare = false;
  private readonly x = new Float32Array(N); private readonly v = new Float32Array(N); private readonly shown = new Float32Array(N); private readonly look = new Vector2(); private blink = 1; private next = 1.4; private hot = 0;
  constructor(geo: BufferGeometry, o: EyeShape) {
    this.reset();
    this.mesh = new Mesh(geo, new ShaderMaterial({
      toneMapped: false, uniforms: { uF: { value: this.shown }, uLook: { value: this.look }, uAt: { value: o.at }, uR: { value: o.r }, uSkin: { value: srgb(o.skin) }, uIris: { value: srgb(o.iris) }, uGold: { value: GOLD as Color }, uFlash: { value: 0 }, uHot: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vP, vN; uniform float uF[${N}], uFlash, uHot, uT; uniform vec2 uLook; uniform vec3 uAt, uR, uSkin, uIris, uGold;
        ${EYES.map((p, i) => `#define ${p.toUpperCase()}_ uF[${i}]`).join('\n')}
        float px; float cov(float d) { return clamp(.5 - d / px, 0., 1.); }
        void main() {
          float s = sign(vP.x); vec2 e = (vP - vec3(s * uAt.x, uAt.yz)).xy / uR.xy; px = max(length(vec2(dFdx(e.y), dFdy(e.y))), 1e-3) * 1.2;
          float in_ = -s * e.x, r = length(e), light = .80 + .30 * clamp(vN.y * .7 + vN.z * .4, 0., 1.); vec3 dark = vec3(.050, .016, .030);
          // the ball, a shadow under the lid, the iris that looks at you, a tall pupil, two lights
          vec3 c = vec3(1., .975, .93) * (light - .10); vec2 i = e - uLook * vec2(.42, .34) - vec2(-s * .10, -.02); float R = .60 * IRIS_;
          vec3 iris = mix(uIris * .55, uIris * 1.5 + .06, smoothstep(.5, -.6, i.y / R)); iris = mix(iris, uGold, uHot * .75);
          c = mix(c, dark, cov(length(i) - R)); c = mix(c, iris, cov(length(i) - R * .87)); c = mix(c, dark, cov(length(i * vec2(1.32, 1.)) - R * .60)); c = mix(c, vec3(1.), cov(length(i - vec2(-.32, .36) * R) - R * .27)); c = mix(c, vec3(1.), .85 * cov(length(i - vec2(.34, -.38) * R) - R * .13));
          if (SPIN_ > .02) { float q = atan(e.y, e.x * s), w = fract(r * 2.1 - q / 6.2831853 + uT * 1.5); c = mix(c, mix(vec3(1., .97, .90), uIris * .45, smoothstep(0., .14, w) * smoothstep(.64, .50, w) * smoothstep(.04, .12, r)), clamp(SPIN_, 0., 1.)); }
          // lids
          float up = (e.y - LID_ + TILT_ * in_ + .10 * e.x * e.x) / sqrt(1. + TILT_ * TILT_), low = -e.y - 1. + LOW_ - .18 * e.x * e.x * LOW_; vec3 skin = uSkin * light;
          c *= 1. - .30 * smoothstep(-.26, 0., up); c = mix(c, dark, cov(-up - .085) * step(LID_, 1.15)); c = mix(c, skin * .86, cov(-up));
          c = mix(c, dark, cov(-low - .05) * step(.05, LOW_)); c = mix(c, skin, cov(-low) * step(.05, LOW_));
          // shut altogether: a bow of laughter, > <, a cross
          float shut = max(step(.5, ARC_), max(step(.5, WINCE_), step(.5, OFF_))); c = mix(c, skin * 1.12, shut);
          float bow = abs(length(vec2(e.x, (e.y + .38) * .95)) - .62) - .125; c = mix(c, dark, cov(max(bow, -e.y - .30)) * step(.5, ARC_));
          vec2 k = vec2(-in_ + .48, abs(e.y)); float line = abs(k.y - k.x * .62) * .85 - .11; c = mix(c, dark, cov(max(line, k.x - .98)) * step(.5, WINCE_) * step(-.10, k.x));
          vec2 a = abs(e); c = mix(c, dark, cov(max(abs(a.x - a.y) * .7071 - .12, max(a.x, a.y) - .55)) * step(.5, OFF_));
          c = mix(c, dark, smoothstep(.91 - px, .95 + px, r));
          gl_FragColor = vec4(mix(c, vec3(1., .98, .93), uFlash), 1.);
          #include <colorspace_fragment>
        }`,
    })); this.mesh.name = 'recruit_eyes'; this.mesh.frustumCulled = false;
  }
  reset() { this.to.fill(0); this.to[0] = 1.3; this.to[7] = 1; this.x.set(this.to); this.v.fill(0); this.flash = this.danger = this.hot = this.lookX = this.lookY = 0; }
  /** Starts at once (surprise). */ pop() { this.v[7] -= 9; this.v[0] += 5; this.blink = Math.max(this.blink, 0.5); }
  update(dt: number) {
    dt = Math.min(Math.max(dt, 0), 0.1); const u = this.mesh.material.uniforms, f = this.shown; u.uT.value += dt;
    for (let n = Math.ceil(dt / 0.009), h = dt / Math.max(1, n); n-- > 0;) for (let i = 0; i < N; i++) { this.v[i] += ((this.to[i] - this.x[i]) * 900 - 36 * this.v[i]) * h; this.x[i] += this.v[i] * h; }
    if ((this.next -= dt) < 0) { this.blink = 0; this.next = 1.2 + Math.random() * 2.6; } this.blink = Math.min(1, this.blink + dt / 0.15); f.set(this.x); const b = Math.abs(this.blink * 2 - 1); if (!this.stare) f[0] = f[0] * b - (1 - b);
    const k = 1 - Math.exp(-dt * 20); this.look.x += (this.lookX - this.look.x) * k; this.look.y += (this.lookY - this.look.y) * k; this.hot += (this.danger - this.hot) * (1 - Math.exp(-dt * 22)); u.uHot.value = this.hot; u.uFlash.value = this.flash;
  }
}
