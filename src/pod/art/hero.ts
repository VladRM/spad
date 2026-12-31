/**
 * The hero of level 4's road (src/drum-nou/art/hero.ts), unchanged: he only knows the things there, so each thing of this road is told to him as the one with the same answer.
 * The low sun stands before him: a warm seam of light runs round armour and cape, seen from behind (`sunlit`); golden, then deep orange over the great bridge; the fire of his sword makes it stronger.
 * His steps: his clock is told faster and his speed slower by the same factor (STEPS), so that his feet are on the eighths of this song and a step is as long as the ground that goes by under it.
 * Added here, on the whole figure, so that no other move of his is disturbed: he leans into the blaze behind his shield, is pushed back by it and comes up again; the caught fire lights him.
 */
import { BufferAttribute, Color, DoubleSide, Matrix4, Vector3, type BufferGeometry, type Mesh, type MeshStandardMaterial, type PointLight } from 'three';
import make from '../../drum-nou/art/hero.ts';
import type { RoadView as OldView, ThingKind as OldKind } from '../../drum-nou/types.ts';
import { FEET as THERE } from '../../drum-nou/view/audio-song.ts';
import { clamp01, damp, material } from '../../comun/load.ts';
import type { MakeRoadHero } from '../look.ts';
import { FEET } from '../view/audio-song.ts';
import type { ThingKind } from '../types.ts';

const AS: Partial<Record<ThingKind, OldKind>> = { pup: 'bug', puff: 'spider', dragon: 'thief', wheel: 'barrel', trolley: 'cart', column: 'log', girder: 'beam' };
/** Radians he leans forward, units he is pushed back; seconds before the touch from which he waits for it, after it until he lets go. */
const LEAN = 0.24, BACK = 0.34, SOON = 0.5, HELD = 0.36;
const STEPS = FEET / THERE;
const ICE = new Color('#8FF4FF'), FIRE = new Color('#FFB23C');
const SUN = [new Color('#FFC27A'), new Color('#FFB878'), new Color('#FF8E5E')], DIR = new Vector3(-0.25, 0.45, 0.86).normalize(), /** the sun stands on the side of the last column of the cape */ SUNNY = true;
/** Adds the seam to a material of his alone; one that the whole game shares is copied first. */
function sunlit(root: { traverse(f: (o: Mesh) => void): void }, rim: { value: Color }) {
  const done = new Map<MeshStandardMaterial, MeshStandardMaterial>(); root.traverse((o) => {
    const m = o.material as MeshStandardMaterial | undefined; if (!o.isMesh || !m?.isMeshStandardMaterial) return; let own = done.get(m);
    if (!own) {
      own = ['paint', 'joint', 'metal', 'gloss'].includes(m.name) && material(m.name as 'paint') === m ? m.clone() : m; const mine = own, before = m.onBeforeCompile, key = m.customProgramCacheKey();
      mine.onBeforeCompile = (s, r) => { before.call(mine, s, r); s.uniforms.rim = rim; s.uniforms.sunTo = { value: DIR }; s.vertexShader = 'attribute float hem; varying float vHem;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHem = hem;'); s.fragmentShader = 'uniform vec3 rim, sunTo; varying float vHem;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 E = normalize(vViewPosition), T = normalize((viewMatrix * vec4(sunTo, 0.)).xyz); float e = 1. - saturate(dot(normal, E)), to = dot(normal, T), k = max(.9 * smoothstep(.32, .66, e) * smoothstep(-.40, .15, to), 0.); outgoingLight = mix(outgoingLight, rim * 1.25, k) + rim * vec3(1., .62, .45) * .62 * vHem + rim * .16 * smoothstep(-.35, .5, to); }\n#include <opaque_fragment>`); };
      mine.customProgramCacheKey = () => `${key}|sunlit`; mine.needsUpdate = true; done.set(m, mine);
    }
    if (own.side === DoubleSide) hem(o.geometry); o.material = own;
  });
}
/** How much of the low sun lies on the cape: most along its edge on the side of the sun, falling off inwards over a third of its width, a breath of it on the same side of the other tail. Its cloth: two sheets of rows and columns, one after the other. */
function hem(g: BufferGeometry) {
  const ix = g.index, n = g.attributes.position.count; if (!ix) return; const cols = ix.getX(1) - ix.getX(0), sheet = n / 2, on = new Float32Array(n);
  for (let i = 0; i < n; i++) { const c = (i % sheet) % cols / (cols - 1), w = clamp01(((SUNNY ? c : 1 - c) - 0.35) / 0.65); on[i] = w * w * ((i < sheet) === SUNNY ? 0.3 : 1); } g.setAttribute('hem', new BufferAttribute(on, 1));
}
const makeHero: MakeRoadHero = async () => {
  const hero = await make(), told = hero.update.bind(hero), { root } = hero, was = new Matrix4(), now = new Matrix4(); let light: PointLight | null = null, lean = 0, back = 0, warm = 0; root.traverse((o) => { if ((o as PointLight).isPointLight) light ??= o as PointLight; }); const rim = { value: SUN[0].clone() }; sunlit(root as never, rim); const lamp = light as PointLight | null, own = lamp ? lamp.color.clone() : ICE;
  return Object.assign(hero, {
    update(v: Parameters<Awaited<ReturnType<MakeRoadHero>>['update']>[0], t: number, dt: number) {
      const h = v.hero; let near = 0, held = 0; if (v.at === 'run' && h.stumble <= 0) for (const o of v.things) if (o.kind === 'blaze' && o.state !== 'hit' && o.left < SOON && o.left > -HELD) { near = 1; if (o.left < 0.09) held = 1; }
      // the shield stays up until the fire is past, whatever the hand does by then
      const up = held && !h.shield && (h.act === 'move' || h.act === 'dash'), k = dt * Math.min(1, v.pace);
      root.rotation.set(0, root.rotation.y, 0); told({ ...v, time: v.time * STEPS, hero: { ...h, speed: h.speed / STEPS, shield: h.shield || up }, things: v.things.filter((o) => AS[o.kind]).map((o) => ({ ...o, kind: AS[o.kind]! })) } as unknown as OldView, t, dt);
      const shield = h.shield || up; lean = damp(lean, near && shield ? (held ? 1 : 0.4) : 0, held ? 26 : 9, k); back = damp(back, held && shield ? 1 : 0, held ? 20 : 5, k); warm = damp(warm, clamp01(h.fire * 6), 9, k); if (lamp) lamp.color.copy(own).lerp(FIRE, warm * 0.75); rim.value.lerp(SUN[v.part], 1 - Math.exp(-2 * k)).lerp(FIRE, warm * 0.04);
      if (lean < 0.004 && back < 0.004) return; const push = held ? 1 + 0.14 * Math.sin(t * 61) : 1;
      // about his feet; what others ask him for goes the same way
      was.copy(root.matrixWorld).invert(); root.rotateX(-LEAN * lean * push); root.position.z -= BACK * back; root.updateWorldMatrix(true, true); now.multiplyMatrices(root.matrixWorld, was); for (const p of [hero.hilt, hero.tip, hero.guard, hero.chest]) p.applyMatrix4(now);
    },
  });
};
export default makeHero;
