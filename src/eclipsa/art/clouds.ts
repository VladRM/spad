/**
 * The sea of clouds: painted heaps and banks (public/img/joc/pod/clouds.webp) that stand on rings round the tower and face the eye. They turn with the orbit and sink a little with the height, the near ones more; so the tower always rises out of them.
 * Light: rosy where the sun is, violet in the shade, a thin burning edge near the sun, light blue where the beam ends. Sorted from far to near whenever the orbit has changed (few cards, no allocation). One draw call.
 */
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import { EYE } from './plate.ts';
import { LIGHTS, u, type Lights } from './light.ts';
import { SLIDE } from './sky.ts';
import { SOFT } from './tower-paint.ts';

/** way round (degrees), distance from the axis, foot on the plate-like height, width, 0..2 low bank / 3..6 heap, share of the height by which it sinks */ interface Cloud { a: number; r: number; y: number; w: number; kind: number; lag: number }
const TALL = (k: number) => k < 3 ? 280 / 1512 : 430 / 744, dice = (seed: number) => { let s = seed * 7919 + 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function lay() {
  const r = dice(17), o: Cloud[] = [], ring = (n: number, at: number, y: number, w: number, heap: number, lag: number) => { const t = r() * 360; for (let i = 0; i < n; i++) { const kind = r() < heap ? 3 + Math.floor(r() * 4) : Math.floor(r() * 3), far = at * (0.92 + 0.16 * r()), wide = w * (0.8 + 0.45 * r()) * (kind < 3 ? 1.75 : 1); o.push({ a: t + (i + 0.7 * r()) / n * 360, r: far, y: y - wide * TALL(kind) * 0.42 + at * 0.02 * (r() - 0.5), w: wide, kind, lag }); } };
  // from the horizon to the foot of the tower; y = middle of the cloud in the frame
  ring(15, 250, -2, 105, 0.75, 0.5); ring(15, 170, -19, 80, 0.4, 0.42); ring(14, 100, -22.5, 50, 0.3, 0.36); ring(12, 60, -18.6, 32, 0.3, 0.28); ring(9, 36, -13.6, 20, 0.45, 0.16); ring(9, 19.5, -9.4, 13, 0.55, 0.07); ring(8, 14.2, -8.9, 9.5, 0.4, 0.05); return o;
}
export class Clouds {
  readonly mesh: Mesh; private readonly list = lay(); private readonly order: Int16Array; private readonly deep: Float32Array; private readonly at: InstancedBufferAttribute; private readonly size: InstancedBufferAttribute; private orbit = NaN; private height = NaN;
  constructor(l: Lights, shape: Texture) {
    const N = this.list.length, g = new InstancedBufferGeometry(), q = new PlaneGeometry(1, 1, 6, 3).translate(0, 0.5, 0); this.order = Int16Array.from({ length: N }, (_, i) => i); this.deep = new Float32Array(N); g.index = q.index; g.setAttribute('position', q.attributes.position); this.at = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); this.size = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('size', this.size); g.instanceCount = N;
    const m = new ShaderMaterial({ uniforms: { ...l.u, uShape: u(shape) }, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: `${LIGHTS} attribute vec4 at, size; varying vec3 vBeam; varying vec2 vUv, vP; varying vec3 vW; varying float vSide, vFar, vThin, vSeed;
        void main() { vec3 c = at.xyz; float far = max(0., -c.z); c.x += (.25 + far * .008) * sin(uT * .11 + at.w * 40.); c.y += (.10 + far * .002) * sin(uT * .19 + at.w * 6.3); c.y -= 10. * smoothstep(14.2, 19., c.z); /* what comes too near sinks out of the picture */ vSide = fract(at.w * 7.7) > .5 ? 1. : -1.; vSeed = at.w;
          vec2 s = position.xy; if (size.z > 2.5) s.y *= min(1., 1.32 - 1.35 * abs(s.x)); /* heaps have no corners: less to paint */ { vec4 w = vec4(c, 1.); ${SLIDE} c = w.xyz; } vW = c + vec3(s * size.xy, 0.); vP = s; vec2 q = vec2(s.x * vSide + .5, s.y);
          vBeam = beamOn(vW, normalize(vec3(s.x * .8, .3 + .5 * s.y, .8)));
          vec4 box = size.z < 2.5 ? vec4(12., size.z * 300. + 10., 1512., 280.) : vec4(mod(size.z - 3., 2.) * 768. + 12., 910. + floor((size.z - 3.) / 2.) * 450., 744., 430.); vUv = vec2(box.x + q.x * box.z, 1800. - box.y - box.w + q.y * box.w) / vec2(1536., 1800.);
          vFar = smoothstep(20., 260., far); vThin = 1. - smoothstep(18.4, 19.4, c.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); if (vThin < .01) gl_Position = vec4(0., 0., 9., 1.); }`,
      fragmentShader: `${LIGHTS} ${SOFT} uniform sampler2D uShape; varying vec2 vUv, vP; varying vec3 vW, vBeam; varying float vSide, vFar, vThin, vSeed;
        void main() { vec4 t = texture2D(uShape, vUv, .7); if (t.a < .012) discard; float v = t.r / t.a; vec4 s = texture2D(uShape, vUv + vec2(vSide * .006, .014), 2.); float up = mix(.16, v - s.r / max(s.a, .05), smoothstep(.15, .75, s.a)), thick = texture2D(uShape, vUv, 5.).a; vec3 e = normalize(vW - cameraPosition); float to = max(0., dot(e, uSun)), near = pow(to, 9.);
          float high = smoothstep(0., .8, vP.y), l = clamp(smoothstep(.60, .98, v) * .55 + smoothstep(-.04, .20, up) * .42, 0., 1.) * (.18 + .82 * high), edge = smoothstep(.95, .42, thick) * step(.03, vP.y);
          vec3 D = mix(uCloudD, uMid, .25 * vFar), L = mix(uCloudL, uCloudL * .75 + uSunC * .55, near); vec3 c = mix(D * mix(.55, 1.05, high), L * .92, l * l * (3. - 2. * l) * .88); c = mix(c, D * .62, .55 * smoothstep(.40, .0, vP.y));
          c += uSunC * (edge * high * (.10 + 1.1 * near) + near * .08); c += (uSunC * .5 + .08) * uDawn * uDay * l * .5;
          c += (.15 + .55 * v + 1.6 * max(up, 0.)) * vBeam * (.55 + 1.1 * uGloom) * (L + .25);
          c = mix(c, mix(uCloudD, uLow, .45), vFar * .42); c = mix(c, dot(c, vec3(.4, .4, .2)) * vec3(.62, .50, 1.55), uGloom * .75); c += c * uFlash; float foot = smoothstep(.0, .20, vP.y + .06 * v); gl_FragColor = vec4(soft(c), t.a * foot * vThin);
          #include <colorspace_fragment>
        }` });
    this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  update(orbit: number, height: number) {
    if (Math.abs(orbit - this.orbit) < 1e-4 && Math.abs(height - this.height) < 1e-4) return; this.orbit = orbit; this.height = height; const { list, order, deep } = this, N = list.length, R = Math.PI / 180;
    for (let i = 0; i < N; i++) deep[i] = Math.cos((list[i].a - orbit) * R) * list[i].r;
    // the order of the last picture is nearly right
    for (let i = 1; i < N; i++) { const x = order[i], z = deep[x]; let j = i - 1; while (j >= 0 && deep[order[j]] > z) { order[j + 1] = order[j]; j--; } order[j + 1] = x; }
    for (let i = 0; i < N; i++) { const k = order[i], c = list[k]; this.at.setXYZW(i, Math.sin((c.a - orbit) * R) * c.r, EYE + c.y - EYE - height * c.lag, deep[k], (k * 0.61803) % 1); this.size.setXYZW(i, c.w, c.w * TALL(c.kind), c.kind, 0); } this.at.needsUpdate = this.size.needsUpdate = true;
  }
}
