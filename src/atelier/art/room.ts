/**
 * The workshop in the evening after the light was stolen: the round room of blender/arena_workshop.py (src/joc/arena/workshop.ts brings its sky, dust and lamps), dimmed, with what this level needs: the stand on which the robot grows, the helper's machine that throws the crystals.
 * `wave` 0..1 at the end: the lamps come on one after the other, beginning at the robot, then the windows of the city behind the glass.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, ShaderMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material, type Object3D } from 'three';
import { bump, clamp01, damp, springy, srgb } from '../../comun/load.ts';
import { random } from '../../comun/util.ts';
import makeWorkshop from '../../joc/arena/workshop.ts';
import type { AtelierEvent, AtelierView } from '../types.ts';
import { PLACE } from '../tuning.ts';
import { join, makeSkin, tint } from './skin.ts';

export interface Room { root: Group; haze: Color; fog: { near: number; far: number }; /** 0 dark .. 1 every lamp burns */ lit: number; /** menu picture: all is light */ bright: boolean; /** where the crystals come out */ mouth: Vector3; update(v: AtelierView, t: number, dt: number, side: number): void; onEvent(e: AtelierEvent): void; reset(): void }
/** Only the room is dark while he plays, so that the sword, the gold and the white lines are the brightest things; hero, robot and crystals keep their light. At the end the light runs out from the robot over floor and shelves. */
const DUSK = `float woke = smoothstep(0., 5., uLit * 27. - distance(vAt, vec3(0., 1.5, -4.))); outgoingLight *= mix(vec3(.64, .63, .8), vec3(1.22, 1.14, 1.04), woke);
#include <opaque_fragment>`;
export async function makeRoom(): Promise<Room> {
  const arena = await makeWorkshop(), root = new Group(), wave = { value: 0 }, lit = { value: 0 }; root.add(arena.root as Object3D);
  // the lamps of the room are painted light: each now waits for the wave; the sky is later, the glow of its lamps goes with them
  const seen = new Set<Material>(); arena.root.traverse((o) => {
    const m = (o as Mesh).material as Material | undefined; if (!m || seen.has(m)) return; seen.add(m); const name = m.name, was = m.onBeforeCompile, key = m.customProgramCacheKey();
    if (name === 'glow') { const own = (m as MeshBasicMaterial).clone(); lampSkin(own); arena.root.traverse((q) => { if ((q as Mesh).material === m) (q as Mesh).material = own; }); return; }
    if ((m as MeshStandardMaterial).isMeshStandardMaterial) {
      m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uWave = wave; s.uniforms.uLit = lit; if (s.fragmentShader.includes('varying vec3 vAt;')) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;').replace('#include <opaque_fragment>', DUSK); s.fragmentShader = s.fragmentShader.replace('vec3 lampLight(vec3 p) {', 'uniform float uWave; vec3 lampLight(vec3 p) { float turn = 0.;').replace(/d = p - vec3\(([^)]*)\); k \+= ([\d.]+) \//g, (_, at: string, reach: string) => `turn += .07; d = p - vec3(${at}); k += smoothstep(turn, turn + .1, uWave + .12 * step(turn, .15)) * ${reach} /`); }; m.customProgramCacheKey = () => `atelier-${key}`; m.needsUpdate = true;
    } else if ((m as MeshBasicMaterial).isMeshBasicMaterial && !(m as MeshBasicMaterial).fog && (m as MeshBasicMaterial).map && !m.transparent) skyMat = m as MeshBasicMaterial;
    if ((o as Points).isPoints && (m as PointsMaterial).size > 2) halos = m as PointsMaterial;
  });
  function lampSkin(m: MeshBasicMaterial) { m.onBeforeCompile = (s) => { s.uniforms.uWave = wave; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWave;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .1 + .9 * smoothstep(.1, .5, uWave);'); }; m.customProgramCacheKey = () => 'atelier-lamp'; }

  // ── lights of the far city, on the islands and in the painting behind them: dark until the end
  const rnd = random(8), P: number[] = [], S: number[] = [], C: number[] = []; for (let i = 0; i < 150; i++) { const left = i % 2; P.push((left ? -11 : 12.5) + (rnd() - 0.5) * (left ? 7 : 8), (left ? 7.4 : 8) + rnd() * rnd() * 5, -44 - 12 * rnd()); S.push(rnd()); C.push(rnd()); }
  const windows = new BufferGeometry(); windows.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); windows.setAttribute('seed', new BufferAttribute(new Float32Array(S), 1)); const town = { value: 0 }, clock = { value: 0 };
  const lights = new Points(windows, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { town, t: clock }, vertexShader: 'attribute float seed; uniform float town, t; varying float a; void main() { a = smoothstep(seed * .8, seed * .8 + .12, town) * (.8 + .2 * sin(t * 3. + seed * 40.)); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = (300. + 260. * fract(seed * 7.)) / -p.z; }', fragmentShader: 'varying float a; void main() { vec2 q = abs(gl_PointCoord - .5) * 2.; float w = smoothstep(.55, .35, max(q.x * 1.5, q.y)), g = exp(-dot(q, q) * 3.) * .5; gl_FragColor = vec4(vec3(1., .5, .1) * (w * 1.5 + g * 1.3) * a, 1.);\n#include <colorspace_fragment>\n}' })); lights.frustumCulled = false; root.add(lights);

  // ── two ribbons of gold from his heart past the hanging lanterns: the light runs along them and wakes the lamps
  const run = { value: 0 }, ribbons = new Group(), gold_ = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { run, t: clock }, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float run, t; varying vec2 q; void main() { float a = smoothstep(run, run - .06, q.x) * (.35 + .65 * exp(-max(0., run - q.x) * 2.2)) * smoothstep(3.1, 2.3, run); gl_FragColor = vec4(vec3(1.5, .72, .14) * a * (.8 + .2 * sin(q.x * 60. - t * 9.)), 1.);\n#include <colorspace_fragment>\n}` }); root.add(ribbons);
  for (const s of [-1, 1]) for (const r of [0.035, 0.12]) { const c = new CatmullRomCurve3([[0, 1.9, -3.6], [s * 1.7, 3.4, -4.6], [s * 3.9, 4.1, -7.6], [s * 6.2, 6.6, -11], [s * 7.6, 7.4, -11.4], [s * 11, 6.4, -9], [s * 14, 8, -5]].map(([x, y, z]) => new Vector3(x, y, z))), m_ = r > 0.1 ? gold_.clone() : gold_; if (r > 0.1) { m_.uniforms = gold_.uniforms; m_.fragmentShader = gold_.fragmentShader.replace('vec3(1.5, .72, .14)', 'vec3(.3, .12, .02)'); } ribbons.add(new Mesh(new TubeGeometry(c, 60, r, 5), m_)); }
  // ── the stand
  const bronze = new MeshStandardMaterial({ color: '#7a5038', metalness: 0.35, roughness: 0.5 }), stand = new Group(), plate = new Mesh(new LatheGeometry([[0, 0.36], [1.55, 0.36], [1.62, 0.33], [1.66, 0.27], [1.9, 0.24], [1.98, 0.18], [2, 0.0]].map(([x, y]) => new Vector2(x, y)), 44), bronze), light = new MeshBasicMaterial({ color: srgb('#58dcf5') }), arcs = new Group(); plate.receiveShadow = plate.castShadow = true;
  for (let i = 0; i < 4; i++) { const a = new Mesh(new TorusGeometry(1.4, 0.028, 5, 16, 1.05), light); a.rotation.x = Math.PI / 2; a.rotation.z = i * Math.PI / 2; a.position.y = 0.37; arcs.add(a); } stand.add(plate, arcs); root.add(stand);
  // ── the machine: a copper barrel on legs with a wide mouth, looking up at the hero
  const machine = new Group(), body = new Group(), copper = tint('#b06a3c'), iron = tint('#4d4550'), gold = tint('#e2a63e'), cream = tint('#e9dcc6'), skin = makeSkin();
  const m = (g: BufferGeometry) => ({ g, code: 1 }), at = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => g.rotateX(rx).rotateZ(rz).translate(x, y, z);
  const drum = new Mesh(join([{ ...m(at(new CylinderGeometry(0.72, 0.62, 1.5, 18), 0, 0, 0)), code: 0.8, tint: copper }, { ...m(at(new TorusGeometry(0.72, 0.1, 8, 20), 0, 0.75, 0, Math.PI / 2)), code: 0.8, tint: gold }, { ...m(at(new TorusGeometry(0.67, 0.05, 6, 20), 0, -0.1, 0, Math.PI / 2)), code: 0.8, tint: gold }, { ...m(at(new CylinderGeometry(0.16, 0.16, 0.5, 10), 0.72, 0.1, 0.1)), code: 0.6, tint: iron }, { ...m(at(new CylinderGeometry(0.16, 0.16, 0.5, 10), -0.72, 0.1, 0.1)), code: 0.6, tint: iron }]), skin); drum.castShadow = true;
  const foot = new Mesh(join([{ ...m(at(new CylinderGeometry(0.95, 1.1, 0.4, 14), 0, 0.2, 0)), tint: cream }, { ...m(at(new CylinderGeometry(0.4, 0.55, 0.5, 12), 0, 0.6, 0)), code: 0.6, tint: iron }, { ...m(at(new TorusGeometry(1.0, 0.07, 6, 18), 0, 0.36, 0, Math.PI / 2)), tint: tint('#F27530') }]), skin); foot.castShadow = foot.receiveShadow = true;
  const throat = new Mesh(new CylinderGeometry(0.62, 0.62, 0.05, 18), new MeshBasicMaterial({ color: srgb('#2b1a24') })); throat.position.y = 0.72; const eye = new Mesh(new TorusGeometry(0.5, 0.04, 6, 24), light.clone()); eye.rotation.x = Math.PI / 2; eye.position.y = 0.76; body.add(drum, throat, eye); body.position.y = 1.35; machine.add(foot, body); root.add(machine);
  const kick = springy(0, 260, 9); let turnAt = 0, on = 0;
  const room: Room = {
    root, haze: arena.haze as Color, fog: arena.fog, lit: 0, bright: false, mouth: new Vector3(),
    onEvent(e) { if (e.type === 'block' && e.piece !== 'heart') kick.kick(-6); },
    reset() { on = 0; wave.value = town.value = 0; },
    update(v, t, dt, side) {
      arena.update(t, 0.016); clock.value = t; ribbons.visible = v.scene === 'light' && v.part === 2; ribbons.position.x = v.robot.x * 0.5; run.value = v.sceneSince / 1.5; const end = room.bright ? 1 : v.scene === 'light' ? clamp01(v.sceneSince / 2.4) : v.state === 'won' && v.part === 2 ? 1 : 0; on = room.bright ? 1 : damp(on, end, 6, dt); room.lit = lit.value = on; wave.value = 0.02 + 1.14 * on; town.value = room.bright ? 1 : v.scene === 'light' || v.part === 2 && v.state === 'won' ? clamp01((v.sceneSince - 1.5) / 2.2) : 0;
      if (skyMat) { const day = room.bright ? 1 : 0; skyMat.color.setRGB(0.3 + 0.52 * day - 0.04 * on, 0.26 + 0.48 * day - 0.04 * on, 0.4 + 0.46 * day); } /* it stays evening outside: there the windows shine */; if (halos) halos.opacity = 0.42 * clamp01((on - 0.2) * 1.4) + 0.05;
      stand.position.set(side * PLACE.robot.x, 0, PLACE.robot.z); arcs.rotation.y = t * 0.35; light.color.setRGB(0.1, 0.6, 0.85).multiplyScalar(v.part < 2 ? 1 + 0.3 * Math.sin(t * 2.4) : 0.5);
      machine.position.set(-side * PLACE.machine.x, 0, PLACE.machine.z); const wild = v.part === 1 && v.scene === 'work' ? 1 : 0; turnAt = damp(turnAt, wild, 4, dt); const k = kick.to(0, dt); body.rotation.set(0.5 + 0.03 * Math.sin(t * 31) * turnAt, 0, side * -0.5 + 0.05 * Math.sin(t * 23) * turnAt); body.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5); body.position.y = 1.35 + 0.05 * turnAt * Math.abs(Math.sin(t * 17)); (eye.material as MeshBasicMaterial).color.setRGB(0.1 + 0.9 * turnAt, 0.6, 0.85 - 0.75 * turnAt).multiplyScalar(0.7 + 0.5 * bump((t * (1 + 2 * turnAt)) % 1)); body.updateWorldMatrix(true, false); room.mouth.set(0, 0.9, 0).applyMatrix4(body.matrixWorld);
    },
  };
  return room;
}
let skyMat: MeshBasicMaterial | null = null, halos: PointsMaterial | null = null;
