/** The stone, bronze and light of everything solid on the bridge: the paint of the platform (src/solar/art/arena-stone.ts) with what a long road needs: the light of the lamps from a strip along the road, lights that wake up,
 *  courses of stone close by, and things far ahead that rise out of the clouds instead of appearing.
 *  who (per copy): x = light of a lamp, y = chance, z = 1 stays awake. */
import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial, Vector3, type Material, type Mesh, type Object3D } from 'three';
import type { Model } from '../../comun/load.ts';
import { FIRES, SKY } from '../../solar/art/arena-look.ts';
import { GLOW, ICE, type TownUniforms } from './town-look.ts';
import { FLOOR } from './sky-dome.ts';
import { MOLTEN } from './water.ts';

const KIND: Record<string, number> = { slab: 0.15, cloth: 0.3, metal: 1, gloss: 2, glow: 3, molten: 4 };
/** A node in one geometry round its own origin. tint.w: 0 stone in courses, .15 polished stone, .3 leaves, cloth, wood, 1 bronze, 2 gold, 3 light, 4 molten; face = place on the wall in units. `one`: for a mesh that is not drawn many times. */
export function melt(m: Model, name: string, one = false) {
  const pos: number[] = [], nor: number[] = [], tint: number[] = [], face: number[] = [];
  m.part(name).traverse((o: Object3D) => {
    const e = o as Mesh; if (!e.isMesh) return; const g = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, k = KIND[(e.material as Material).name] ?? 0, { position: p, normal: n, color: c } = g.attributes;
    for (let i = 0; i < p.count; i++) { const j = i - i % 3, nx = (n.getX(j) + n.getX(j + 1) + n.getX(j + 2)) / 3, nz = (n.getZ(j) + n.getZ(j + 1) + n.getZ(j + 2)) / 3, a = Math.round(Math.atan2(nx, nz) / 0.1309) * 0.1309; pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); let r = c.getX(i), gr = c.getY(i), b = c.getZ(i); if (k === 0 && b > r * 1.12) { const l = 0.4 * r + 0.5 * gr + 0.1 * b; r = l * 1.06; gr = l * 0.95; b = l * 1.08; } /* the violet stone of the platform's own models becomes the neutral one of the bridge */ tint.push(r, gr, b, k); face.push(p.getX(i) * Math.cos(a) - p.getZ(i) * Math.sin(a), p.getY(i)); }
  });
  // gold: instead of the place on the wall, how far the two edges of its panel are (the longest side of a triangle is only the diagonal)
  const at = (i: number) => new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); for (let i = 0; i < pos.length / 3; i += 3) if (tint[i * 4 + 3] === 2) { const v = [at(i), at(i + 1), at(i + 2)], side = [0, 1, 2].map((k) => v[(k + 1) % 3].distanceTo(v[(k + 2) % 3])), area = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).length(), long = side.indexOf(Math.max(...side)), two = [0, 1, 2].filter((k) => k !== long); for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) face[(i + k) * 2 + j] = area < 0.12 ? 9 : two[j] === k ? area / side[k] : 0; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(Int8Array.from(nor, (x) => Math.round(x * 127)), 3, true)); g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 4)); g.setAttribute('face', new BufferAttribute(new Float32Array(face), 2));
  if (one) g.setAttribute('who', new BufferAttribute(new Float32Array(pos.length / 3 * 4), 4)); g.computeBoundingSphere(); return g;
}
/** NEAR: courses and lamplight; WAKE: its panels grow stronger when the light has come by; POST: the light of the panel lies at its own place; LAMP: its light is the glass of the lamp. sink: rises between these distances ahead. swap: 1 = the full piece, -1 = its simple double: between SWAP metres one dissolves into the other. */
export const SWAP = [27, 31] as const;
export function stone(s: TownUniforms, on: { NEAR?: 1; WAKE?: 1; LAMP?: 1; POST?: 1 }, sink: readonly [number, number] | null = null, swap: 0 | 1 | -1 = 0) {
  return new ShaderMaterial({
    uniforms: { ...s.u }, defines: { ...on, ...(swap ? { SWAP: swap.toFixed(1) } : {}), POST: on.LAMP ? '2.' : on.POST ? '1.' : '0.', DIM: on.LAMP ? '.30' : '1.', ...(sink ? { SINK0: sink[0].toFixed(1), SINK1: sink[1].toFixed(1) } : {}) }, toneMapped: false, side: DoubleSide,
    vertexShader: `attribute vec4 tint, who; attribute vec2 face; uniform vec3 uHero; varying vec3 vC, vN, vW, vL, vEye; varying vec4 vWho; varying vec2 vF; varying float vK, vSwap;
      void main() { mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vSwap = smoothstep(${SWAP[0]}., ${SWAP[1]}., abs(m[3].z - uHero.z)); vL = position; vEye = (m * vec4(0., 2.86, 0., 1.)).xyz; vC = tint.rgb; vK = tint.a; vWho = who; vF = face; vN = normalize(mat3(m) * normal); vec4 w = m * vec4(position, 1.);
        #ifdef SINK0
          { float k = smoothstep(SINK0, SINK1, m[3].z - uHero.z); w.y -= 34. * k * k; }
        #endif
        vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY} ${FIRES} ${GLOW} ${MOLTEN} uniform vec3 uFront, uSunC, uUp, uDown, uFrontDir, uSunDir; uniform vec4 uArena; uniform vec2 uGate; uniform float uLamp, uT, uSunK, uStorm; varying vec3 vC, vN, vW, vL, vEye; varying vec4 vWho; varying vec2 vF; varying float vK, vSwap; ${FLOOR}
      const vec3 ICE = ${ICE};
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        #ifdef SWAP
          { float grain = fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))); if ((grain - vSwap) * SWAP < 0.) discard; }
        #endif
        vec3 v = vW - cameraPosition; float far = length(v); vec3 e = v / far, n = normalize(vN); if (dot(n, e) > 0. && !gl_FrontFacing) n = -n; vec3 c;
        vec4 g = vec4(0.); float woken = 0.;
        #if defined(NEAR) || defined(WAKE)
          g = glowAt(vW.z); woken = max(vW.x < 0. ? g.b : g.a, vWho.z); float inside = step(abs(vW.z - uArena.x), 9.) * uArena.z; woken = max(woken, inside);
        #endif
        /* the panels of the balustrade: amber, stronger where the light has come by; on the great bridge it turns them light blue */
        vec2 pane = vec2(abs(vL.x) < .2 ? vL.x : vL.z, vL.y - (POST > 1.5 ? .74 : .64)) / vec2(.17, .24); float hot = exp(-1.5 * dot(pane, pane)); if (POST < .5) hot = .6; vec3 amber = mix(vec3(1., .36, .05), vec3(1., .80, .34), hot) * mix(.86, 1.06, woken), PANEL = mix(amber, ICE * .85 + .10, woken * uStorm) * (1. + .35 * waveAt(vW.z));
        if (vK > 3.5) c = moltenAt(vF, uT, uGrain);
        else if (vK > 2.5) {
          #if defined(LAMP)
            if (length(vL - vec3(0., 2.86, 0.)) > .46) { c = PANEL; } else {
            /* a ball of clear glass; in it a crystal, found along the ray of sight: dead and grey, or the source of the light */
            float lit = min(1., vWho.x), eye = max(0., -dot(e, n)), rim = 1. - eye; vec3 r = reflect(e, n), o = vW - vEye, d = normalize(mix(e, -n, .22)); float px = fwidth(eye) + .01;
            float t = -dot(o, d); vec3 near = o + d * t; float gem = length(near.xz) / .15 + abs(near.y) / .27, in_ = 1. - smoothstep(.96, 1.04 + px, gem), facet = near.y + near.x + near.z > 0. ? 1. : .62;
            vec3 room = mix(skyCol(normalize(vec3(d.x, -d.y * .6 + .06, d.z))) * vec3(.34, .46, .60), vec3(.05, .09, .15), .45), dead = mix(room, vec3(.20, .25, .34) * facet, in_); dead = mix(dead, vec3(.03, .05, .09), smoothstep(.72, .93, rim) * .8);
            float core = exp(-dot(near, near) * 26.); vec3 live = mix(vec3(.06, .56, .92), vec3(.22, .90, 1.), smoothstep(1., .35, rim)); live = mix(live, vec3(.90, 1., 1.), min(1., core * 1.25 + in_ * .6)); live = mix(live, vec3(.55, .97, 1.), smoothstep(.80, .95, rim)); live *= .97 + .03 * sin(uT * 6. + vWho.y * 40.);
            c = mix(dead, live, lit); float spot = pow(max(0., dot(r, uFrontDir)), 60.) + .8 * pow(max(0., dot(r, normalize(vec3(-.5, .75, -.45)))), 90.); c += vec3(1., .96, .9) * spot * .8 + skyCol(r) * rim * rim * rim * .5 * (1. - .7 * lit); }
          #elif defined(WAKE)
            c = PANEL;
          #else
            float cool = step(vC.r, vC.b); c = vC * mix(uLamp * (1. + .08 * sin(uT * 1.7 + vWho.y * 30. + vW.y)), .95, cool);
            #ifdef NEAR
              c *= .80 + .20 * h2(floor(vF * .45) + vWho.y * 17.); c *= mix(1., .85 + .5 * woken, cool);
            #endif
          #endif
        } else {
          float metal = step(.5, vK), gold = step(1.5, vK), up = n.y * .5 + .5; vec3 a = vC; 
          #ifdef WAKE
            a *= mix(vec3(.78, .68, .62), vec3(1.), metal); /* the balustrade frames the road: darker and warmer than the city */
          #endif
          float slab = step(.1, vK) * step(vK, .2), dull = step(.2, vK) * step(vK, .4);
          float lift = 0., close = 0.;
          #ifdef NEAR
            close = 1. - smoothstep(22., 52., far); if (close > 0.) { vec3 w = texture2D(uGrain, vF * .11 + vWho.y).rgb; a *= 1. + close * ((w.r - .5) * .34 + (w.g - .5) * .22 * (1. - metal));
              if (vK < .1 && abs(n.y) < .5) { /* courses of cut stone: every block has its own tone and a bevel that catches the light above and at one side */
                float row = vF.y / .92, id = floor(row), l = vF.x / 1.9 + .5 * mod(id, 2.) + .2 * h2(vec2(id, 3.)), px = fwidth(vF.y) + fwidth(vF.x) + .003, fy = fract(row), fx = fract(l), up_ = (1. - fy) * .92, lo_ = fy * .92, le = fx * 1.9, ri = (1. - fx) * 1.9, d = min(min(up_, lo_), min(le, ri)); vec2 who_ = vec2(floor(l), id);
                float q = h2(who_), q2 = h2(who_ + 7.3), soft = 1. / (1. + px * 10.); a *= 1. + close * .52 * (q - .5); a *= mix(vec3(1.), mix(vec3(1.10, .99, .88), vec3(.92, .97, 1.12), q2), close * .7);
                float bev = close * soft; a *= 1. - bev * .62 * (1. - smoothstep(.014, .024 + px, d)); lift = bev * (1. - smoothstep(.03, .075 + px, up_)) * step(.018, d) - .55 * bev * (1. - smoothstep(.03, .075 + px, lo_)) * step(.018, d) + .5 * bev * (1. - smoothstep(.03, .07 + px, le)) * step(.018, d); }
              if (slab > .5) { float px = fwidth(vF.x) + .003, l = fract(vF.x / 1.375 + .5) * 1.375, d = min(l, 1.375 - l); a *= 1. - close * .30 * (1. - smoothstep(.008, .016 + px, d)) / (1. + px * 12.); a *= .94 + .12 * h2(vec2(floor(vF.x / 1.375 + .5), vWho.y)); } }
          #endif
          float sun = max(0., dot(n, uSunDir)), low = max(0., dot(n, uSunAt)), front = max(0., dot(n, uFrontDir));
          vec3 light = mix(uDown * .42, uUp * .66, up) + uFront * .42 * front + uSunC * uSunK * (.66 * sun + .42 * low); light += fires(vW, n) * (1. + .5 * metal); light *= 1. + 1.1 * lift; light += uSunC * uSunK * max(0., lift) * .35;
          #if defined(NEAR) || defined(WAKE)
            for (int k = 0; k < 2; k++) { float s = k == 0 ? -1. : 1., on = k == 0 ? g.r : g.g; vec2 q = vec2(s * 3.9 - vW.x, 2.86 - vW.y); float d2 = dot(q, q); light += ICE * on * DIM * (1.35 / (1. + .8 * d2)) * (.35 + .65 * max(0., dot(n.xy, q / sqrt(d2 + .01)))); }
            light += ICE * woken * .30 * exp(-max(0., vW.y) * 1.6) * smoothstep(5.2, 3., abs(vW.x)) * (1. + 1.5 * waveAt(vW.z)); light += ICE * inside * .5 * exp(-abs(vW.y - .6) * .8);
          #endif
          #ifdef WAKE
            { /* the panels light the stone round them: on posts and lamps by the place on the piece, along the rails by the place on the road */
              float x = abs(vW.x), post = exp(-2.6 * length(vec3(vL.xy - vec2(0., .64), max(0., .62 - vL.z) * .5))), row = abs(mod(vW.z + 2.75, 5.5) - 2.75), side = exp(-1.5 * max(0., row - .45)) * exp(-1.6 * abs(vW.y - .6)) * step(3.3, x) * step(x, 5.);
              light += mix(vec3(1., .50, .14), ICE, woken * uStorm) * (POST > 0. ? 1.1 * post : .8 * side) * (.75 + .5 * woken); }
          #endif
          light += vec3(1., .74, .42) * uGate.y * .55 * smoothstep(26., 0., abs(vW.z - uGate.x)) * max(0., n.z * .7 + .3);
          vec3 r = reflect(e, n); float f = 1. - max(0., -dot(e, n)); f = f * f * f; float k = mix(.05 + .30 * f + slab * (.07 + .30 * f), .46 + .3 * f, metal); k = mix(k, .66, gold) * (1. - .95 * dull);
          c = a * light * mix(1., .80, metal) * mix(1., .80, gold); c += dull * a * uSunC * uSunK * .30 * pow(max(0., dot(e, uSunAt)), 3.); /* leaves and cloth let the sun through */ vec3 mir = skyCol(r) + uSunC * uSunK * 1.2 * pow(max(0., dot(r, uSunAt)), mix(18., 40., metal)) + uFront * .35 * pow(max(0., dot(r, uFrontDir)), 14.);
          vec3 pale = mix(uSunC, vec3(dot(uSunC, vec3(.35, .5, .15))), .4) * uSunK; /* sunlight as metal shows it: paler than fire and amber */
          if (gold > .5) { /* gold: panels with dark seams, a hollow that is darker above, and a glint that jumps from panel to panel */
            float px = fwidth(vL.x) + fwidth(vL.y) + fwidth(vL.z) + .002, seam = 1. - smoothstep(.02, .035 + px, min(vF.x, vF.y)); vec3 toEye = normalize(vec3(-sign(vW.x) * .35, .42, -.84)); float glint = max(0., dot(r, toEye));
            c *= mix(.42, 1.05, smoothstep(-.55, .60, n.y)); c += a * mir * .45 + a * pale * (.28 + .95 * pow(glint, 3.)) + vec3(1., .93, .74) * pale * 2.4 * pow(glint, 38.); c *= 1. - .55 * seam / (1. + px * 5.); }
          else if (metal > .5) { /* bronze: brown and dark by itself; a clear light runs over it as the eye and the sun stand to each other; fine brushed streaks, dark seams, a thin lit edge */
            float streak = texture2D(uGrain, vec2(vL.x * .07 + vL.y * .11, (vL.z + vL.y) * 1.3 + vWho.y)).r - .5, grey = dot(a, vec3(.35, .5, .15)); vec3 b = mix(vec3(grey), a, .74), rs = normalize(r + vec3(streak * .16, streak * .10, 0.)), sunny_ = normalize(vec3(uSunAt.x, uSunAt.y + .27, uSunAt.z));
            float h = rs.y, sky = smoothstep(-.12, .10, h) * (1. - .70 * smoothstep(.12, .55, h)), hit = max(0., dot(rs, sunny_));
            c *= .46 * (1. + .5 * streak); c += b * (skyCol(rs) * .85 + pale * .22) * sky + b * pale * 1.15 * pow(hit, 6.) + vec3(1., .88, .70) * pale * (.50 * pow(hit, 40.) + .9 * pow(hit, 220.));
            #ifdef WAKE
              if (POST < .5 && n.y > .7 && vL.y > 1.) { float px = fwidth(vL.z) + .002, away = .125 - abs(vL.z), qx = fwidth(vL.x) + .002, l = fract(vL.x / 1.375 + .5) * 1.375, d = min(l, 1.375 - l); c += b * pale * .75 * (1. - smoothstep(.012, .018 + px, away)) / (1. + px * 14.); c *= 1. - .6 * (1. - smoothstep(.008, .014 + qx, d)) / (1. + qx * 10.); }
            #endif
          }
          else c += mir * k * .55; c += metal * (1. - gold) * a * pale * .35 * lift; /* bright edge towards the sun */ { float rim = f * smoothstep(-.1, .5, dot(normalize(e.xz + 1e-4), normalize(uSunAt.xz))) * (.35 + .65 * up); c += (a * .8 + .06) * mix(uSunC * uSunK, pale, metal) * rim * mix(.8, .5, metal) * (1. - .5 * dull); }
        }
        c = inAir(c, vec3(vW.x, max(vW.y, -3.), vW.z)); float sunk = smoothstep(-3.5, -12.5, vW.y); if (sunk > 0.) c = mix(c, cloudFloor(e, skyCol(e)), sunk); /* feet sink into the clouds behind them, not into the brighter horizon */
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
}
