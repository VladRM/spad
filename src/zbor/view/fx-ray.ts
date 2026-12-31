/**
 * The ray: light straight ahead from the blade, a white core in a mantle of light blue, rings that run along it. A true tube, seen along its length: what counts for its softness is only how far across it one looks, never how steeply.
 * The rings show how far it reaches (2.4 wide); the light itself is slimmer, else, seen from behind, it would be a ball and not a beam. It opens right behind the blade and then keeps its width, so that it runs together towards the point where the way vanishes; he stands before it and stays visible. It ends at the first wall.
 */
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector3, type IUniform } from 'three';
import { light, u } from '../../comun/fx/glsl.ts';

const SIDES = 20, LONG = 12, RINGS = 4, AXES = `uniform vec3 from, way; uniform float len, k, time; vec3 ax() { return normalize(cross(way, vec3(0., 1., 0.))); } float open(float z) { return .40 + .60 * smoothstep(0., 3., z); }`;
export class Ray {
  readonly tube: Mesh; readonly rings: Mesh; private readonly un: { from: IUniform<Vector3>; way: IUniform<Vector3>; len: IUniform<number>; k: IUniform<number>; hit: IUniform<number>; time: IUniform<number> };
  constructor(time: IUniform<number>) {
    this.un = { from: u(new Vector3()), way: u(new Vector3(0, 0, 1)), len: u(60), k: u(0), hit: u(0), time }; const p: number[] = [], idx: number[] = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i <= LONG; i++) for (let j = 0; j <= SIDES; j++) { p.push((i / LONG) ** 1.8, j / SIDES, s); if (i && j) { const a = (s * (LONG + 1) + i) * (SIDES + 1) + j; idx.push(a - 1, a, a - SIDES - 2, a, a - SIDES - 1, a - SIDES - 2); } } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx);
    // position: along 0..1, round 0..1, shell (0 mantle, 1 core)
    this.tube = new Mesh(g, light(this.un, `${AXES} varying vec3 n, w; varying vec2 q; varying float shell, z; void main() { z = position.x * len; shell = position.z; q = position.xy; vec3 x = ax(), y = cross(x, way); float a = position.y * TAU, r = mix(.82, .36 + .04 * sin(time * 47. + z * .7), shell) * open(z) * mix(.55, 1., k); n = x * cos(a) + y * sin(a); w = from + way * z + n * r; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
      uniform vec3 way; uniform float k, time, hit, len; varying vec3 n, w; varying vec2 q; varying float shell, z;
      void main() {
        vec3 v = normalize(cameraPosition - w); v = normalize(v - way * dot(v, way)); float f = dot(normalize(n), v); if (f <= 0.) discard; float end = mix(smoothstep(1., .70, q.x), 1., hit), near = smoothstep(0., .8, z), run = n2(vec2(q.y * 14., z * .22 - time * 13.)), thread = smoothstep(.62, .86, run); vec4 o = vec4(0.);
        if (shell < .5) { over(o, vec3(.02, .20, .66), .42 * smoothstep(0., .22, f) * smoothstep(.75, .1, f)); over(o, BLUE, .80 * smoothstep(0., .5, f)); over(o, ICE, .80 * smoothstep(.15, .95, f) + .5 * thread * smoothstep(.1, .5, f)); }
        else { over(o, ICE, smoothstep(0., .35, f)); over(o, vec3(1.), smoothstep(.25, .7, f)); }
        gl_FragColor = o * end * near * smoothstep(0., .25, k); }`)); this.tube.frustumCulled = false; this.tube.renderOrder = 6; this.tube.visible = false;
    const r = new InstancedBufferGeometry(), b = new PlaneGeometry(2, 2); r.index = b.index; r.setAttribute('position', b.attributes.position); r.setAttribute('id', new InstancedBufferAttribute(new Float32Array(Array.from({ length: RINGS }, (_, i) => i / RINGS)), 1)); r.instanceCount = RINGS;
    this.rings = new Mesh(r, light(this.un, `${AXES} attribute float id; varying vec2 q; varying float a1; void main() { q = position.xy; float x = fract(id + time * .95), z = x * len; vec3 e = ax(), y = cross(e, way); a1 = smoothstep(0., .06, x) * smoothstep(1., .75, x) * k; vec3 w = from + way * z + (e * q.x + y * q.y) * 1.42 * open(z); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
      varying vec2 q; varying float a1; void main() { float r = length(q); if (r > 1.) discard; float aa = fwidth(r), d = abs(r - .88); vec4 o = vec4(0.); over(o, NIGHT, .35 * smoothstep(.14, .02, d)); over(o, ICE, smoothstep(.036 + aa, .018, d)); over(o, vec3(1.), smoothstep(.012 + aa, .004, d)); gl_FragColor = o * min(.8, a1 * 1.3); }`)); this.rings.frustumCulled = false; this.rings.renderOrder = 7; this.rings.visible = false;
  }
  /** k 0..1 how strong; `hit`: it ends at something. */
  update(k: number, from: Vector3, way: Vector3, len: number, hit: boolean) { const n = this.un; this.tube.visible = this.rings.visible = k > 0.01; if (k <= 0.01) return; n.from.value.copy(from); n.way.value.copy(way); n.len.value = len; n.k.value = k; n.hit.value = hit ? 1 : 0; }
  clear() { this.tube.visible = this.rings.visible = false; }
}
