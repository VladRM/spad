/**
 * Everything that is far away or stands at the side: sky, sea of clouds, the city he flies through, the light on all figures. Stone, bronze, clouds and falls are those of the great bridge (src/pod/art/town*.ts, sky-*.ts); they are laid anew here, for one who flies:
 *   chapter 0  first open sky, islands and far arches; then the city closes in on both sides of the tube, a valley of towers and falls
 *   chapter 1  higher and wider: the city has sunk into the clouds, only spires, islands and long arches come by; dusk
 *   chapter 2  no horizon any more: pit.ts draws the way down. Until then the sky tips over (`tip`)
 *   the end    evening over the city, every lamp and window lit
 * What stands at a place is a number made of the place. Nothing here hurts: it begins outside |x| = 13.
 */
import { Color, DirectionalLight, Group, HemisphereLight, Matrix4, Quaternion, ShaderMaterial, Vector3, type PerspectiveCamera, type Material, type Object3D } from 'three';
import { STRETCH, townUniforms } from '../../pod/art/town-look.ts';
import { clamp01, damp, ease, lerp, loadModel, srgb } from '../../comun/load.ts';
import { hash, Herd } from '../../drum-nou/art/town-paint.ts';
import { copyLook, towards } from '../../solar/art/arena-look.ts';
import { melt, stone, SWAP } from '../../pod/art/town-paint.ts';
import { fallHerd, farClouds, Halos, makeDome, makeEmbers, NearClouds } from '../../pod/art/town-sky.ts';
import type { FlightView } from '../types.ts';
import { LIFT } from '../view/part.ts';

const UP = new Vector3(0, 1, 0), WHITE = new Color(1, 1, 1), COOL = srgb('#8EA0FF'), CELL = 21, AHEAD = 150, BACK = 16, ISLE = 30;
type Lip = readonly [number, number, number, number, number, 0 | 1];
/** Lips from which water falls, in the axes of each piece (as in src/pod/art/town.ts). */
const LIPS: Record<string, readonly Lip[]> = {
  city1: [[0, 1.16, 0.5, 5.2, 17, 1]], city2: [[0, 7.4, -3.9, 3.2, 6.6, 0], [0, 0.86, -0.9, 5, 16, 0]],
  citadel: [[0, 6.18, 9.9, 6.2, 18, 1], [-17, 1.9, 8.6, 2.2, 14, 0], [18.4, 2.4, 8.2, 2.4, 14, 0]], falls: [[0, 12.2, 4.3, 4.8, 22, 0], [-12.2, 9.7, 5.3, 2.9, 19, 0], [12.4, 10.6, 4.7, 3.3, 20, 0], [21.8, 7.2, 7.3, 1.7, 16, 0]],
  hall: [[0, 2.35, 4.5, 4.2, 15, 1], [-11, -1.1, 7.2, 1.5, 11, 0]], dishes: [[4, 0.2, 5.4, 1.6, 12, 0]], towers: [[1.4, 0.1, 4.1, 1.3, 12, 0]],
};
/** Islands: piece, how far aside, size, height. */
const ISLES: readonly (readonly [string, number, number, number])[] = [['falls', 52, 1.05, -5], ['towers', 34, 1.3, -4], ['arches', 60, 1.3, -4], ['citadel', 66, 1, -5], ['dishes', 44, 1.4, -4], ['hall', 48, 1.25, -4], ['towers', 56, 1.7, -5], ['arches', 46, 1.15, -4], ['falls', 74, 1.2, -6], ['hall', 70, 1.4, -5]];
/** Light of the three chapters and of the end. */
const LOOK = [STRETCH[0], STRETCH[1], (() => { const o = copyLook(STRETCH[1]); towards(o, STRETCH[2], 0.55); o.stars = 0.7; o.lamp = 1.15; return o; })(), (() => { const o = copyLook(STRETCH[2]); towards(o, STRETCH[1], 0.35); o.lamp = 1.6; o.stars = 1; o.high = 0.03; return o; })()];

export type World = Awaited<ReturnType<typeof makeWorld>>;
export async function makeWorld() {
  const s = townUniforms(), { u, now } = s, [near, far, old, dome] = await Promise.all([loadModel('pod/town'), loadModel('solar_far'), loadModel('duel_far'), makeDome(s as never)]), root = new Group(); root.name = 'world';
  const put = <T extends Object3D>(o: T) => { o.frustumCulled = o.castShadow = o.receiveShadow = false; root.add(o); return o; };
  const towers = stone(s, { NEAR: 1 }, [96, 150], 1), simple = stone(s, { NEAR: 1 }, [96, 150], -1), isle = stone(s, {}, [130, 190]), herds: Herd[] = [], herd = (name: string, most: number, m: Material, from = near) => { const h = new Herd(melt(from, name), m, most); herds.push(h); put(h.mesh); return h; };
  const KINDS = 6, city = Array.from({ length: KINDS }, (_, i) => herd(`city${i}`, 4, towers)), cityFar = Array.from({ length: KINDS }, (_, i) => herd(`city${i}_far`, 6, simple)), isles = new Map(['citadel', 'falls', 'hall', 'dishes', 'towers', 'arches'].map((n) => [n, herd(n, 6, isle, far.has(n) ? far : old)] as const)), falls = fallHerd(s, 50); herds.push(falls); put(falls.mesh);

  // ───── sky: the dome may tip over (the way down comes before him)
  const tip = { value: 0 }, fade = { value: 1 }; { const m = dome.material as ShaderMaterial; m.depthTest = true; m.uniforms.uTip = tip; /* the sun is stolen: no disc in the sky, only the dusk it left on the horizon, broad and low */ { const old = m.fragmentShader, i = old.indexOf('float rim = smoothstep(-.012'), j = old.indexOf('gl_FragColor', i); if (i < 0 || j < 0) console.error('zbor world: the disc of the sky was not found'); else m.fragmentShader = `${old.slice(0, i)}c += uGlowC * min(1., uDisc) * .20 * smoothstep(-.02, .01, d.y) * exp(-d.y * 9.) * exp(-abs(az) * 1.3);\n        ${old.slice(j)}`; } m.vertexShader = `uniform float uTip; ${m.vertexShader.replace('gl_Position.z = 0.;', 'gl_Position.z = gl_Position.w * .99999;').replace('vD = position;', 'float c_ = cos(uTip), s_ = sin(uTip); vD = vec3(position.x, position.y * c_ - position.z * s_, position.y * s_ + position.z * c_);')}`; }
  const clouds = put(farClouds(s)), passing = new NearClouds(s), halos = new Halos(s, 40), embers = makeEmbers(s); put(dome); dome.renderOrder = 0.5; put(passing.mesh); passing.mesh.renderOrder = 2.1; put(halos.mesh); put(embers); clouds.renderOrder = 2;
  for (const m of [clouds, passing.mesh]) { const x = m.material as ShaderMaterial; x.uniforms.uFade = fade; x.fragmentShader = `uniform float uFade;\n${x.fragmentShader.replace('t.a * foot * vThin', 't.a * foot * vThin * uFade')}`; }

  // ───── light on hero, dragons, pups
  const key = new DirectionalLight(WHITE, 3), fill = new DirectionalLight(WHITE, 2), rim = new DirectionalLight(WHITE, 2), sky = new HemisphereLight(WHITE, WHITE, 0.9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4.5, bottom: -4.5, near: 1, far: 34 }); root.add(key, key.target, fill, fill.target, rim, rim.target, sky);
  const m = new Matrix4(), m2 = new Matrix4(), q = new Quaternion(), p = new Vector3(), size = new Vector3(), haze = new Color(), hero = u.uHero.value as Vector3, sunAt = u.uSunAt.value as Vector3, sunDir = u.uSunDir.value as Vector3, front = u.uFrontDir.value as Vector3; let clock = 0, fresh = true, laid = NaN, was: string = '', lit = 0, warm = 3, begin = NaN;
  const pour = (name: string, own: number) => { for (const [x, y, z, w, deep, gold] of LIPS[name] ?? []) falls.add(m2.makeTranslation(x, y, z).premultiply(m), w, deep, gold, own); };
  /** How near the city stands at z: 0 = only islands, 1 = a valley. */
  const close = (z: number, chapter: number, end: boolean) => end ? 0 : chapter === 1 ? 0 : chapter ? 0 : ease((z - begin - 95) / 130);
  const layout = (z: number, chapter: number, end: boolean) => {
    for (const h of herds) h.begin(); const high = chapter === 1 && !end;
    if (chapter < 2 || end) for (let c = Math.floor((z - BACK) / CELL); c * CELL < z + AHEAD; c++) for (const side of [-1, 1]) {
      const at = (c + (side > 0 ? 0.5 : 0.1)) * CELL, i = c * 2 + (side > 0 ? 1 : 0), k = close(at, chapter, end), r = hash(i + 0.7); if (r > 0.25 + 0.65 * k) continue; const kind = (((c * 5 + (side > 0 ? 2 : 0)) % KINDS) + KINDS) % KINDS, x = lerp(36, 14.4, k) + (high ? 4 : 5 + 5 * (1 - k)) * hash(i + 0.1), big = 1.18 + 0.3 * hash(i + 0.2), y = (high ? -13 : lerp(-7, -2, k)) - 5 * hash(i + 0.5);
      m.compose(p.set(side * x, y, at), q.setFromAxisAngle(UP, -side * Math.PI / 2 + side * 0.5 * (hash(i + 0.9) - 0.2)), size.setScalar(big)); const d = Math.abs(at - z); if (d < SWAP[1] + 5) city[kind].add(m, 0, hash(i), 0, 0); if (d > SWAP[0] - 5) cityFar[kind].add(m, 0, hash(i), 0, 0); pour(`city${kind}`, hash(i));
    }
    if (chapter < 2 || end) for (let c = Math.floor((z - 10) / ISLE); c * ISLE < z + 185; c++) for (const side of [-1, 1]) {
      const at = (c + (side > 0 ? 0.5 : 0)) * ISLE, [name, x, k, y] = ISLES[(((c * 3 + (side > 0 ? 4 : 0)) % ISLES.length) + ISLES.length) % ISLES.length], d = hash(c * 2 + side + 77), aside = x + 8 * d + 14 * close(at, chapter, end); m.compose(p.set(side * aside, y - 2 * d - (high ? 5 : 0), at), q.setFromAxisAngle(UP, Math.atan2(-side, name === 'arches' ? -0.2 : -0.75)), size.setScalar(k * 1.15)); isles.get(name)!.add(m, 0, d, 0, 0); pour(name, d);
    }
    for (const h of herds) h.end(warm > 0);
  };
  return {
    root, s, haze, halos, fog: { near: 60, far: 300 }, /** the way down is drawn by somebody else: everything with a horizon is hidden */ down: false, /** 0..1 how far the sky has tipped over */ tip: 0, /** the last scene: the city is lit */ end: false, bright: false,
    reset() { fresh = true; laid = NaN; begin = NaN; lit = 0; },
    update(v: FlightView, camera: PerspectiveCamera, dt: number) {
      clock += dt; const f = v.flyer, z = f.z, y = f.y + LIFT, quick = fresh || warm > 0; if (Number.isNaN(begin)) begin = v.chapter === 0 ? z : -999; hero.set(f.x, 0, z); u.uT.value = clock; const chapter = this.end ? 1 : v.chapter, key0 = `${chapter}${this.end}`, cell = Math.floor(z / 7); if (cell !== laid || key0 !== was || warm > 0) { laid = cell; was = key0; layout(z, chapter, this.end); }
      const sky0 = !this.down || warm > 0; dome.visible = clouds.visible = passing.mesh.visible = sky0; for (const h of herds) if (this.down && !warm) h.mesh.visible = false; tip.value = -this.tip * 1.35; fade.value = 1 - clamp01(this.tip * 3);
      // ───── light and air
      lit = damp(lit, this.end || this.bright ? 1 : 0, 1.5, dt); const a = this.end ? LOOK[3] : LOOK[v.chapter], b = v.chapter === 0 && !this.end ? LOOK[1] : a; if (quick) towards(now, a, 1); else { const k = 1 - Math.exp(-dt * 0.7); towards(now, a, k); if (b !== a) towards(now, b, k * clamp01(v.progress * 1.4 - 0.3)); }
      u.uHaze.value = now.haze * 0.72; u.uDisc.value = now.disc; u.uLamp.value = now.lamp * (1 + 0.8 * lit); u.uStars.value = now.stars; u.uWet.value = now.wet; u.uSunK.value = now.gleam; u.uVeinK.value = 1; u.uEmbers.value = now.embers * (v.chapter === 1 ? 1 : 0.6); u.uEdge.value = 0; haze.copy(now.low).lerp(now.mid, 0.55);
      sunAt.set(-0.24, now.high + 0.035, 1).normalize(); sunDir.set(-0.34, 0.80 + now.high, 0.72).normalize(); front.set(0.40, 0.62, -0.72).normalize();
      const lz = Math.round(z * 50) / 50; key.target.position.set(f.x, y, lz); key.position.set(f.x, y, lz).addScaledVector(sunDir, 16); key.color.copy(now.sun).lerp(WHITE, 0.3); key.intensity = now.sunK * 0.9; fill.target.position.set(f.x, y, z); fill.position.set(f.x, y, z).addScaledVector(front, 14); fill.color.copy(now.front).lerp(WHITE, 0.6); fill.intensity = now.fillK * 1.25;
      rim.target.position.set(f.x, y, z); rim.position.set(f.x + 6, y + 6, z + 12); rim.color.copy(now.sun).lerp(COOL, 0.25); rim.intensity = now.rimK * 1.1; sky.color.copy(now.up).lerp(WHITE, 0.25); sky.groundColor.copy(now.down); sky.intensity = now.skyK * 1.1;
      passing.update(z); void camera; fresh = false; if (warm > 0) warm--;
    },
  };
}
