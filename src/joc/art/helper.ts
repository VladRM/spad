/**
 * Șurubel / Bolty, the little helper of the workshop. Origin = middle of the body, faces +z, about 0.7 across, hovers around the
 * place where `root` is put. He has no mouth: when he talks his eyes stretch in the rhythm of syllables and the wrench helps.
 */
import { Group, type Object3D } from 'three';
import { bump, damp, loadModel, pose, springy } from '../../comun/load.ts';

export type HelperMood = 'calm' | 'happy' | 'worried';
export interface Helper { root: Object3D; update(t: number, dt: number, talking: boolean, mood: HelperMood): void }
const REST = { tall: 1, wide: 1, slant: 0, tilt: 0, nod: 0, ear: 0, arm: 0, free: 0, glad: 0, up: 0 };

export default async function makeHelper(): Promise<Helper> {
  const m = await loadModel('helper'), n = Object.fromEntries(m.names.map((k) => [k, m.part(k)]));
  const root = new Group(); root.add(m.root);
  const p = pose(REST), ear = springy(0, 140, 7), rest = m.rest('body');
  let was: HelperMood = 'calm', spoke = false;
  return {
    root,
    update(t, dt, talking, mood) {
      if (mood !== was) { ear.kick(mood === 'worried' ? -5 : 5); was = mood; }
      if (talking !== spoke) { ear.kick(3); spoke = talking; }
      const say = talking ? Math.abs(Math.sin(t * 9.5)) * (0.6 + 0.4 * Math.sin(t * 3.7)) : 0, want: Partial<typeof REST> = {}, happy = mood === 'happy', sad = mood === 'worried';
      want.tall = sad ? 1.12 : 1 + 0.28 * say; want.wide = 1 + 0.14 * say; want.slant = sad ? 0.34 : 0; want.glad = happy ? 1 : 0;
      want.tilt = 0.07 * Math.sin(t * 1.3) + (talking ? 0.09 * Math.sin(t * 2.9) : 0) + (happy ? 0.12 * Math.sin(t * 6) : 0); want.nod = (talking ? 0.07 * Math.sin(t * 4.7) : 0) + (sad ? 0.1 : 0);
      want.ear = sad ? -0.55 : happy ? 0.25 : 0; want.arm = talking || happy ? 0.35 + 0.3 * Math.sin(t * (happy ? 9 : 4.7)) : 0.04 * Math.sin(t * 2); want.free = sad ? 0.7 : happy ? 0.5 + 0.2 * Math.sin(t * 9) : 0.1 * say;
      want.up = happy ? 0.07 * Math.abs(Math.sin(t * 5)) : 0;
      p.to(want, 16, dt); const c = p.now, blink = bump((t % 3.4) / 0.16), e = ear.to(c.ear + 0.05 * Math.sin(t * 2.2), dt);
      m.root.position.set(0.03 * Math.sin(t * 0.9), 0.05 * Math.sin(t * 2.1) + c.up + (sad ? 0.006 * Math.sin(t * 30) : 0), 0);
      n.body.position.copy(rest); n.body.rotation.set(c.nod, 0.12 * Math.sin(t * 0.7), c.tilt);
      const glad = c.glad > 0.5, shut = 1 - 0.92 * blink;
      n.eye_R.visible = n.eye_L.visible = !glad; n.glad_R.visible = n.glad_L.visible = glad;
      n.eye_R.scale.set(c.wide, c.tall * shut, 1); n.eye_L.scale.copy(n.eye_R.scale); n.eye_R.rotation.z = c.slant; n.eye_L.rotation.z = -c.slant;
      n.glad_R.scale.set(c.wide, c.tall, 1); n.glad_L.scale.copy(n.glad_R.scale);
      n.ear.rotation.z = e; n.arm_L.rotation.z = -c.arm; n.wrench.rotation.z = -c.arm * 0.6; n.arm_R.rotation.z = c.free;
      const j = 1 + 0.12 * Math.sin(t * 23) + 0.05 * Math.sin(t * 41); n.jet.scale.set(1, damp(n.jet.scale.y, j * (1 + c.up * 6), 30, dt), 1);
    },
  };
}
