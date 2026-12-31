/** The stone, bronze and light of everything solid on the bridge: the paint of the platform (src/solar/art/arena-stone.ts) with what a long road needs: the light of the lamps from a strip along the road, lights that wake up,
 *  courses of stone close by, and things far ahead that rise out of the clouds instead of appearing.
 *  who (per copy): x = light of a lamp, y = chance, z = 1 stays awake. */
import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial, type Material, type Mesh, type Object3D } from 'three';
import type { Model } from '../../comun/load.ts';
import { FIRES, SKY } from '../../solar/art/arena-look.ts';
import { GLOW, ICE, type TownUniforms } from './town-look.ts';

const KIND: Record<string, number> = { metal: 1, gloss: 2, glow: 3, molten: 4 };
/** A node in one geometry round its own origin. tint.w: 0 stone, 1 bronze, 2 gold, 3 light, 4 molten; face = place on the wall in units. `one`: for a mesh that is not drawn many times. */
export function melt(m: Model, name: string, one = false) {
  const pos: number[] = [], nor: number[] = [], tint: number[] = [], face: number[] = [];
  m.part(name).traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, { position: p, normal: n, color: c } = g.attributes;
    for (let i = 0; i < p.count; i++) { const j = i - i % 3, nx = (n.getX(j) + n.getX(j + 1) + n.getX(j + 2)) / 3, nz = (n.getZ(j) + n.getZ(j + 1) + n.getZ(j + 2)) / 3, a = Math.round(Math.atan2(nx, nz) / 0.1309) * 0.1309; pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); tint.push(c.getX(i), c.getY(i), c.getZ(i), k); face.push(p.getX(i) * Math.cos(a) - p.getZ(i) * Math.sin(a), p.getY(i)); }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 4)); g.setAttribute('face', new BufferAttribute(new Float32Array(face), 2));
  if (one) g.setAttribute('who', new BufferAttribute(new Float32Array(pos.length / 3 * 4), 4)); g.computeBoundingSphere(); return g;
}
/** NEAR: courses and lamplight; WAKE: its little windows are dead until the light has come by; LAMP: its light is the glass of the lamp. sink: rises between these distances ahead. */
export function stone(s: TownUniforms, on: { NEAR?: 1; WAKE?: 1; LAMP?: 1 }, sink: readonly [number, number] | null = null) {
  return new ShaderMaterial({
    uniforms: { ...s.u }, defines: { ...on, ...(sink ? { SINK0: sink[0].toFixed(1), SINK1: sink[1].toFixed(1) } : {}) }, toneMapped: false, side: DoubleSide,
    vertexShader: `attribute vec4 tint, who; attribute vec2 face; uniform vec3 uHero; varying vec3 vC, vN, vW; varying vec4 vWho; varying vec2 vF; varying float vK;
      void main() { mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vC = tint.rgb; vK = tint.a; vWho = who; vF = face; vN = normalize(mat3(m) * normal); vec4 w = m * vec4(position, 1.);
        #ifdef SINK0
          { float k = smoothstep(SINK0, SINK1, m[3].z - uHero.z); w.y -= 34. * k * k; }
        #endif
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${FIRES} ${GLOW} uniform vec3 uFront, uSunC, uUp, uDown, uFrontDir, uSunDir; uniform vec4 uArena; uniform vec2 uGate; uniform float uLamp, uT, uSunK; varying vec3 vC, vN, vW; varying vec4 vWho; varying vec2 vF; varying float vK;
      const vec3 ICE = ${ICE};
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 v = vW - cameraPosition; float far = length(v); vec3 e = v / far, n = normalize(vN); if (dot(n, e) > 0. && !gl_FrontFacing) n = -n; vec3 c;
        vec4 g = vec4(0.); float woken = 0.;
        #if defined(NEAR) || defined(WAKE)
          g = glowAt(vW.z); woken = max(vW.x < 0. ? g.b : g.a, vWho.z); float inside = step(abs(vW.z - uArena.x), 9.) * uArena.z; woken = max(woken, inside);
        #endif
        if (vK > 3.5) { vec2 q = vF * vec2(.09, .07); float a = texture2D(uGrain, q - vec2(0., uT * .03)).r * .6 + texture2D(uGrain, q * 2.3 + vec2(uT * .02, uT * .05)).r * .4; c = mix(vec3(.95, .24, .03), vec3(1., .62, .14), smoothstep(.28, .62, a)); c = mix(c, vec3(1., .88, .45), smoothstep(.55, .8, a)); c *= mix(.62, .95, smoothstep(5.2, 1., vF.y)); }
        else if (vK > 2.5) {
          #if defined(LAMP)
            float lit = vWho.x, eye = max(0., -dot(e, n)); vec3 r = reflect(e, n); vec3 dead = vec3(.018, .026, .042) + skyCol(r) * (.05 + .30 * pow(1. - eye, 3.)); vec3 live = mix(ICE * vec3(.7, .95, 1.05), vec3(.92, 1., 1.), smoothstep(.55, 1., eye) * .9) * (.96 + .04 * sin(uT * 7. + vWho.y * 40.)); c = mix(dead, live * (.9 + .25 * lit), min(1., lit * 1.15));
          #elif defined(WAKE)
            c = mix(vec3(.060, .042, .045), ICE * .9 + .10, woken) * (1. + .5 * waveAt(vW.z));
          #else
            float cool = step(vC.r, vC.b); c = vC * mix(uLamp * (1. + .08 * sin(uT * 1.7 + vWho.y * 30. + vW.y)), .95, cool);
            #ifdef NEAR
              c *= .72 + .28 * h2(floor(vF * .9) + vWho.y * 17.); c *= mix(1., .85 + .5 * woken, cool);
            #endif
          #endif
        } else {
          float metal = step(.5, vK), gold = step(1.5, vK), up = n.y * .5 + .5; vec3 a = vC; a = mix(a, mix(vec3(dot(a, vec3(.4, .5, .1))), a, .72) * .92, metal * (1. - gold)); /* bronze stays behind gold and fire */
          #ifdef NEAR
            float close = 1. - smoothstep(18., 46., far); if (close > 0.) { vec3 w = texture2D(uGrain, vF * .11 + vWho.y).rgb; a *= 1. + close * ((w.r - .5) * .34 + (w.g - .5) * .22 * (1. - metal));
              if (metal < .5 && abs(n.y) < .5) { float row = vF.y / .92, id = floor(row), l = vF.x / 1.9 + .5 * mod(id, 2.) + .2 * h2(vec2(id, 3.)), px = fwidth(vF.y) + fwidth(vF.x) + .003, dy = min(fract(row), 1. - fract(row)) * .92, dx = min(fract(l), 1. - fract(l)) * 1.9, d = min(dx, dy); a *= 1. + close * (.20 * (h2(vec2(floor(l), id)) - .5)); a *= 1. - close * .42 * (1. - smoothstep(.012, .02 + px, d)) / (1. + px * 14.); a *= 1. + close * .22 * (1. - smoothstep(.02, .05 + px, d)) * step(.018, d); } }
          #endif
          float sun = max(0., dot(n, uSunDir)), low = max(0., dot(n, uSunAt)), front = max(0., dot(n, uFrontDir));
          vec3 light = mix(uDown * .42, uUp * .66, up) + uFront * .42 * front + uSunC * uSunK * (.66 * sun + .42 * low); light += fires(vW, n) * (1. + .5 * metal);
          #if defined(NEAR) || defined(WAKE)
            for (int k = 0; k < 2; k++) { float s = k == 0 ? -1. : 1., on = k == 0 ? g.r : g.g; vec2 q = vec2(s * 3.9 - vW.x, 2.86 - vW.y); float d2 = dot(q, q); light += ICE * on * (1.35 / (1. + .8 * d2)) * (.35 + .65 * max(0., dot(n.xy, q / sqrt(d2 + .01)))); }
            light += ICE * woken * .30 * exp(-max(0., vW.y) * 1.6) * smoothstep(5.2, 3., abs(vW.x)) * (1. + 1.5 * waveAt(vW.z)); light += ICE * inside * .5 * exp(-abs(vW.y - .6) * .8);
          #endif
          light += vec3(1., .74, .42) * uGate.y * .55 * smoothstep(26., 0., abs(vW.z - uGate.x)) * max(0., n.z * .7 + .3);
          vec3 r = reflect(e, n); float f = 1. - max(0., -dot(e, n)); f = f * f * f; float k = mix(.05 + .30 * f, .34 + .3 * f, metal); k = mix(k, .62, gold);
          c = a * light * mix(1., .72, metal) * mix(1., .72, gold); vec3 mir = skyCol(r) + uSunC * uSunK * 1.2 * pow(max(0., dot(r, uSunAt)), mix(18., 40., metal)) + uFront * .35 * pow(max(0., dot(r, uFrontDir)), 14.);
          c += mir * k * mix(vec3(.55), a * 1.5, metal); c += gold * a * uSunC * uSunK * .9 * pow(max(0., dot(r, normalize(vec3(uSunAt.x, .55, uSunAt.z)))), 5.);
        }
        gl_FragColor = vec4(inAir(c, vW), 1.);
        #include <colorspace_fragment>
      }`,
  });
}
