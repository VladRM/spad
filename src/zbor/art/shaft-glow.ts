/**
 * What is only light, water or air in the shaft; each one mesh.
 *   sky      behind everything: through torn walls the evening over the city; at the end of the fall warm light; in the rise the open sky above
 *   falls    water out of the golden mouths, that bends over the lip and falls along the wall with him
 *   glints   round lamps, and long along the way when he is fast; the breath of light in molten holes; the light that comes in through a torn wall
 *   lake     the dark mirror at the bottom (the crown of water and the ribbons of the rise are effects: src/zbor/view/fx-hoop.ts, fx-ribbon.ts)
 */
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, CircleGeometry, ShaderMaterial, SphereGeometry, type IUniform } from 'three';
import { art } from '../../pod/art/sky-dome.ts';
import { AXIS, Many, R } from './shaft-kit.ts';
import { AIR, SKYOUT, type Lights } from './shaft-paint.ts';

const END = '\n#include <colorspace_fragment>\n';
export function makeSky(l: Lights) {
  const m = new Mesh(new SphereGeometry(200, 24, 16), new ShaderMaterial({ uniforms: { ...l }, side: BackSide, depthWrite: false, toneMapped: false, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `${AIR} ${SKYOUT} uniform float uTip; varying vec3 vD; void main() { vec3 d = normalize(vD), c;
      if (uRise < .5) { float a = acos(clamp(d.z, -1., 1.)); c = mix(airAt(d), throughWall(cameraPosition, d), smoothstep(.10, .20, a)); c += vec3(1., .72, .30) * .5 * exp(-a * 26.); }
      else { /* up into the evening: from inside he looks steeply into the clouds; once he is out the sky tips and its horizon with the city comes up from below */ float p = mix(.72, .20, uTip), s = sin(p), k = cos(p); vec3 q = vec3(d.x, d.y * k + d.z * s, d.z * k - d.y * s); c = skyAt(-atan(q.x, q.z), asin(clamp(q.y, -1., 1.))); }
      gl_FragColor = vec4(c, 1.);${END}}` }));
  m.frustumCulled = false; m.renderOrder = 0.5; return m;
}
/** who: angle on the wall, z of the lip, width, length; how: chance, fall 1 / rise -1. The whole sheet is bent in the shader. */
export function makeFalls(l: Lights, most: number) {
  const cols = 6, rows = 16, pos: number[] = [], idx: number[] = []; for (const layer of [0, 1]) { const f = pos.length / 3; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { pos.push(i / cols * 2 - 1, j / rows, layer); if (i && j) { const b = f + j * (cols + 1) + i; idx.push(b - cols - 2, b - cols - 1, b, b - cols - 2, b, b - 1); } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  return new Many(g, new ShaderMaterial({ uniforms: { ...l, uRun: { value: art('water') } } as Record<string, IUniform>, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 who, how; varying vec2 vE; varying vec3 vW; varying float vDown, vLayer, vSeed, vLong; void main() { /* first straight out of the mouth, over the lip, then down */ float s = position.y, way = s * s * who.w, k = max(0., way - 1.1), out1 = .1 + min(way, 1.1) * 1.05 + 1.6 * (1. - exp(-k * .85)) + position.z * .16 + .30 * (1. - position.x * position.x) * smoothstep(1., 4., way) + .010 * way, z = who.y + how.y * (k < 1.6 ? k * k / 3.2 : k - .8), flare = 1. + .018 * way, a = who.x + position.x * who.z * .5 * flare / ${R.toFixed(1)}; float r = ${R.toFixed(1)} - out1; vE = vec2(position.x, way); vDown = way; vLayer = position.z; vSeed = how.x; vLong = who.w; vW = vec3(r * cos(a), ${AXIS.toFixed(2)} + r * sin(a), z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `${AIR} uniform sampler2D uRun; varying vec2 vE; varying vec3 vW; varying float vDown, vLayer, vSeed, vLong; void main() { float x = vE.x * .13 + vSeed * 7., y = vDown; float p = texture2D(uRun, vec2(x, y * .030 - uTime * .80)).r, q = texture2D(uRun, vec2(x * .55 + .3, y * .017 - uTime * .52)).r, k = p * .55 + q * .45, lip = smoothstep(2.6, 1.4, y) * smoothstep(.4, 1.4, y), end = smoothstep(1., .55, y / vLong), soft = smoothstep(1., .78, abs(vE.x) + (q - .45) * .25), a; vec3 c, sun = vec3(1., .62, .28) * uSunP.w * 1.2 / (1. + dot(uSunP.xyz - vW, uSunP.xyz - vW) * .004);
        if (vLayer < .5) { float white = smoothstep(.54, .78, k + .22 * lip); c = mix(mix(vec3(.05, .17, .50), vec3(.17, .46, .86), smoothstep(.25, .6, k)), vec3(.72, .88, 1.), white); c *= .80 + .3 * smoothstep(-1., 1., vE.x); a = soft * .93; } else { a = smoothstep(.58, .82, p + .15 * lip) * soft * .8; if (a < .02) discard; c = vec3(.93, .98, 1.); }
        c *= vec3(.80, .84, 1.) + sun * .5; float d = length(vW - cameraPosition); a *= mix(.35, 1., end) * smoothstep(1., .9, y / vLong) * smoothstep(1.5, 6., d); c *= 1. - .5 * uHush; a *= 1. - .35 * uHush; c = inWarm(c, vW, .8); gl_FragColor = vec4(c, a);${END}}` }), most, 1);
}
/** Capsules of light: from a place along z. at: x, y, z, radius; how: length along z, strength, kind (0 warm, 1 light blue, 2 the breath in a hole: a flat round disc across the shaft, 3 a beam from the side: `at` the hole, across the shaft), chance. */
export class Glints {
  readonly mesh: Mesh; private readonly at: InstancedBufferAttribute; private readonly how: InstancedBufferAttribute; private n = 0; private readonly g = new InstancedBufferGeometry();
  constructor(l: Lights, private readonly most: number) {
    const g = this.g; g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]); this.at = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); this.how = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...l }, transparent: true, depthWrite: false, toneMapped: false, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: `attribute vec4 at, how; varying vec2 vP; varying vec4 vH; varying float vAsp; uniform vec2 uMid; void main() { vP = position.xy; vH = how; vAsp = 0.; vec4 w;
        if (how.z > 2.5) { vec2 dir = normalize(uMid - at.xy), nrm = vec2(-dir.y, dir.x); w = vec4(at.xyz, 1.); w.xy += dir * (position.y * .5 + .5) * 26.; w.z += position.x * at.w * mix(1., 1.5, position.y * .5 + .5) + (position.y * .5 + .5) * 9.; /* a flat sheet: seen on its edge it would be a line */ vH.y *= smoothstep(.10, .45, abs(dot(normalize(w.xyz - cameraPosition), vec3(nrm, 0.)))); }
        else if (how.z > 1.5) w = vec4(at.xy + position.xy * at.w, at.z, 1.);
        else { vec4 a = viewMatrix * vec4(at.xyz, 1.), b = viewMatrix * vec4(at.xyz + vec3(0., 0., how.x), 1.); if (b.z > -.5) b = mix(a, b, clamp((-.5 - a.z) / (b.z - a.z), 0., 1.)); vec2 pa = a.xy / -a.z, pb = b.xy / -b.z, d = pb - pa; float len = length(d); d = len > 1e-5 ? d / len : vec2(1., 0.); vec4 v = position.x < 0. ? a : b; vAsp = len * -a.z / at.w; vH.y *= smoothstep(1., 5., -a.z) * mix(1., .5, smoothstep(30., 120., -a.z)); v.xy += (d * position.x + vec2(-d.y, d.x) * position.y) * at.w * (position.x < 0. ? 1. : -b.z / -a.z); v.xyz *= 1. - .6 / max(1., -v.z); gl_Position = projectionMatrix * v; return; }
        gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime; varying vec2 vP; varying vec4 vH; varying float vAsp; void main() { vec3 c = vH.z > .5 && vH.z < 1.5 ? vec3(.16, .66, 1.) : vec3(1., .56, .16); float a;
        if (vH.z > 2.5) { float y = vP.y * .5 + .5; a = (1. - vP.x * vP.x) * (1. - y) * smoothstep(0., .06, y) * (.75 + .25 * sin(vP.x * 9. + vH.w)) ; c = vec3(1., .50, .34); }
        else if (vH.z > 1.5) { float r = length(vP); if (r > 1.) discard; a = .30 + .75 * smoothstep(.45, 1., r); a *= smoothstep(1., .97, r); c = vec3(1., .55, .14); }
        else { float e = (vP.x * .5 + .5) * (vAsp + 2.) - 1., q = e < 0. ? -e : max(0., e - vAsp), r = length(vec2(q, vP.y)); if (r > 1.) discard; float k = 1. - r, tail = 1. - clamp(e / (vAsp + 1.), 0., 1.) ; a = k * k * k * tail; c = mix(c, vec3(1.), k * k * k * .5); }
        gl_FragColor = vec4(c * a * vH.y, 1.);${END}}` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
  }
  begin() { this.n = 0; }
  add(x: number, y: number, z: number, r: number, long: number, k: number, kind: 0 | 1 | 2 | 3, chance = 0) { if (this.n >= this.most || k < 0.01) return; this.at.setXYZW(this.n, x, y, z, r); this.how.setXYZW(this.n++, long, k, kind, chance); }
  end() { if (!this.n) { this.how.setXYZW(0, 0, 0, 0, 0); this.at.setXYZW(0, 0, 0, -1e5, 0.1); } this.g.instanceCount = Math.max(1, this.n); this.at.needsUpdate = this.how.needsUpdate = true; }
}
export function makeLake(l: Lights) {
  const m = new Mesh(new CircleGeometry(R + 0.5, 48), new ShaderMaterial({ uniforms: { ...l }, side: DoubleSide, toneMapped: false, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${AIR} varying vec3 vW; void main() { vec3 v = vW - cameraPosition; float far = length(v), side = sign(v.z); vec3 e = v / far; vec2 p = vW.xy - uMid; float r = length(p), near = smoothstep(150., 25., far);
        vec2 g = vec2(texture2D(uGrain, p * .035 + uTime * .02).r - texture2D(uGrain, p * .035 + vec2(.02, 0.) + uTime * .02).r, texture2D(uGrain, p * .035 + uTime * .02).r - texture2D(uGrain, p * .035 + vec2(0., .02) + uTime * .02).r) * .55; g += .025 * normalize(p + .01) * sin(r * 3.4 - uTime * 5.) * near;
        vec3 q = normalize(vec3(e.xy + g, -e.z)); /* the mirror image of the wall: rows of lit slits in the dark */
        float b = dot(p, q.xy), a = max(1e-4, dot(q.xy, q.xy)), t = (-b + sqrt(max(0., b * b + a * ${(R * R).toFixed(1)} - a * r * r))) / a, h = t * abs(q.z); vec2 hit = p + q.xy * t; float an = atan(hit.y, hit.x) / 6.2831853 * 16., cell = abs(fract(an) - .5), row = abs(fract(h / 12.) - .5), run = texture2D(uGrain, vec2(floor(an) * .37, h * .012 - uTime * .05)).r, win = exp(-cell * cell * 90.) * (.35 + .65 * smoothstep(.5, .15, row)) * smoothstep(.30, .62, run);
        vec3 c = mix(vec3(.012, .012, .055), vec3(.050, .026, .10), smoothstep(0., 70., h)); c += vec3(1., .50, .11) * win * .42 * exp(-h * .010) * smoothstep(1.5, 9., r); c = mix(c, vec3(.50, .19, .10), .30 * (1. - exp(-h * .006)));
        /* the sun in it: a broken disc and a long glitter towards him */
        vec3 s = normalize(vec3(uSunP.xy, 2. * vW.z - uSunP.z) - cameraPosition); float d = length(cross(s, normalize(vec3(e.xy + g * .55, e.z)))), size = 2.6 / max(4., distance(cameraPosition, vec3(uSunP.xy, 2. * vW.z - uSunP.z))); c += uSunP.w * (vec3(1.3, .86, .34) * smoothstep(size * 1.25, size * .75, d) + vec3(1., .42, .09) * .50 * exp(-max(0., d - size) * 9.) );
        /* small bows of light on the rings that run outwards from under him */ vec2 fs = vW.xy - uSunP.xy; float fr = length(fs), cq = texture2D(uGrain, vec2(atan(fs.y, fs.x) * .47746, fr * .05 - uTime * .06)).r, glit = smoothstep(.62, .95, sin(fr * 3.4 - uTime * 5.)) * smoothstep(.46, .60, cq) * exp(-fr * .13); c += vec3(1., .80, .40) * glit * uSunP.w * near; float shore = smoothstep(.55, .15, abs(r - 15.2 - .35 * sin(uTime * 2.))); c = mix(c, vec3(.50, .74, 1.) * .7, shore * near * .8);
        c = inWarm(c, vW, .14 * step(0., side)); gl_FragColor = vec4(c, 1.);${END}}` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 0.4; return m;
}
