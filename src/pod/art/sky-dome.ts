/** The evening sky over the bridge. The Look of the stretch gives all colours (STRETCH in town-look.ts); painted grey pictures give the drawing (scripts/pod/sky-art.mjs): so three evenings that flow into one another need only one picture. */
import { ClampToEdgeWrapping, DoubleSide, Mesh, NoColorSpace, RepeatWrapping, ShaderMaterial, SphereGeometry, TextureLoader, type Texture } from 'three';
import { SKY } from '../../solar/art/arena-look.ts';
import type { TownUniforms } from './town-look.ts';

export type Art = 'clouds' | 'high' | 'water';
const got = new Map<Art, Texture>();
/** Loaded by makeDome, which everybody waits for; the other makers find them here. */
export const art = (n: Art) => { const t = got.get(n); if (!t) throw new Error(`pod sky: ${n} is not loaded, makeDome comes first`); return t; };
async function fetchArt() {
  await Promise.all((['clouds', 'high', 'water'] as const).map(async (n) => { if (got.has(n)) return; const t = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}img/joc/pod/${n}.webp`); t.colorSpace = NoColorSpace; t.anisotropy = 4; t.premultiplyAlpha = n === 'clouds'; t.wrapS = n === 'clouds' ? ClampToEdgeWrapping : RepeatWrapping; t.wrapT = n === 'water' ? RepeatWrapping : ClampToEdgeWrapping; got.set(n, t); }));
}

/** The floor of cloud far below, as the eye sees it along d (d.y < 0) over the plain sky c. The stones use it too (town-paint.ts): what stands down there sinks into exactly the colour behind it. Needs SKY, uGrain, uT. */
export const FLOOR = `uniform vec3 uCloud, uShade, uCloudB, uShadeB;
  vec3 cloudFloor(vec3 d, vec3 c) { float t = 15. / max(.012, -d.y), w = sunny(d); vec2 p = (cameraPosition + d * t).xz * .010; float n = texture2D(uGrain, p + uT * .0006).r * .62 + texture2D(uGrain, p * 3.1 - uT * .0009).r * .38, far = smoothstep(500., 60., t);
    vec3 L = mix(uCloudB, uCloud, w), D = mix(uShadeB, uShade, w); return mix(c, mix(D * .82, mix(D, L, .62), smoothstep(.34, .68, n)), .85 * far); }`;

export async function makeDome(s: TownUniforms) {
  await fetchArt();
  const m = new ShaderMaterial({ uniforms: { ...s.u, uHigh: { value: art('high') } }, depthWrite: false, depthTest: false, toneMapped: false, side: DoubleSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = 0.; }',
    fragmentShader: `${SKY} uniform sampler2D uHigh, uGrain; uniform float uT, uDisc, uStars; uniform vec3 uSunC; ${FLOOR} varying vec3 vD;
      float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() {
        vec3 d = normalize(vD); float az = atan(d.x, d.z), el = asin(d.y), w = sunny(d), a = acos(clamp(dot(d, uSunAt), -1., 1.)); vec3 c = skyCol(d);
        // the blue of the night comes lower than in the shared sky, which only the stones mirror
        c = mix(c, uTop, (.72 + .2 * uStars) * smoothstep(.12, .50, d.y) * (1. - .5 * exp(-a * 2.2)));
        // shafts of light, slowly turning round the sun
        vec3 X = normalize(cross(vec3(0., 1., 0.), uSunAt)), Y = cross(uSunAt, X); float b = atan(dot(d, Y), dot(d, X)) / 6.2831853, ray = texture2D(uGrain, vec2(b * 6. + uT * .0012, .37)).r * texture2D(uGrain, vec2(b * 9. - uT * .0017, .81)).r; ray = smoothstep(.16, .46, ray);
        c += uGlowC * ray * uDisc * .17 * exp(-a * 1.7) * smoothstep(.03, .16, a) * smoothstep(-.02, .06, d.y);
        float body = 0.;
        if (d.y > 0.) {
          vec2 q = vec2(.5 - az / 6.2831853 + uT * .00022, clamp(el / 1.0472, .002, .998)); float v = texture2D(uHigh, q).r, up = texture2D(uHigh, q - vec2(sin(az) * .0016, -.007)).r;
          body = smoothstep(.05, .34, v) * smoothstep(.004, .05, el); float lit = smoothstep(.42, .86, v) * .75 + .45 * smoothstep(.10, -.25, up - v) - .12;
          // low they burn, high they are violet with a rosy skin
          vec3 L = mix(uCloudB, uCloud, w), D = mix(uShadeB, uShade, w); L = mix(L, uGlowC * 1.15 + .06, .55 * exp(-a * 2.6)); D = mix(D, mix(uTop, D, .55), smoothstep(.25, .75, el)); L = mix(L, mix(D, L, .72), smoothstep(.35, .95, el));
          c = mix(c, mix(D, L, clamp(lit, 0., 1.)), body * mix(.62, .90, smoothstep(.05, .3, el))); c += uGlowC * body * (1. - body) * 1.6 * exp(-a * 3.);
        } else {
          // between the banks: a floor of cloud far below, that he runs over
          c = cloudFloor(d, c);
        }
        float dark = uStars * (1. - .75 * exp(-a * 1.6)) * (1. - body) * smoothstep(.16, .42, d.y); if (dark > .01) { vec2 g = vec2(az * .92, el) * 24., i = floor(g), f = fract(g) - .5, o = vec2(h2(i), h2(i + 7.7)) - .5; float n = h2(i + 3.3); c += vec3(.88, .92, 1.) * dark * step(.66, n) * smoothstep(.10 * n, .012, length(f - o * .7)) * (.65 + .35 * sin(uT * (1. + 2. * n) + n * 40.)) * 1.5; }
        // a clear disc with a warm ring round it
        float rim = smoothstep(-.012, .004, d.y) * min(1., uDisc); c += uGlowC * rim * (.55 * exp(-a * 11.) + .16 * exp(-a * 3.6)); c = mix(c, mix(vec3(1., .80, .38), vec3(1., .97, .80), smoothstep(.066, .030, a)), rim * smoothstep(.0665, .0625, a) * (1. - .55 * body));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` });
  const o = new Mesh(new SphereGeometry(200, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; return o;
}
