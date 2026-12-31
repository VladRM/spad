/** The place of the fight: sky with the black sun, sea of clouds, sleeping city, sun tower, golden mirrors. Everything turns by `orbit` and sinks by `height` before the eye that never moves (plate.ts). */
// first: the curve of tone and colour that all shaders share
import '../../pod/view/grade.ts';
import { Group } from 'three';
import { City } from './city.ts';
import { Clouds } from './clouds.ts';
import type { Lights } from './light.ts';
import { Mirrors } from './mirrors.ts';
import { loadArt, Sky } from './sky.ts';
import { Tower } from './tower.ts';
import type { Texture } from 'three';
import type { Air, Part } from '../view/part.ts';
import type { EclipseView } from '../types.ts';

export class Place implements Part {
  readonly root = new Group(); private readonly sky: Sky; private readonly clouds: Clouds; private readonly city: City; private readonly tower: Tower; private readonly mirrors: Mirrors;
  constructor(private readonly l: Lights, high: Texture, shapes: Texture) { this.sky = new Sky(l, high); this.clouds = new Clouds(l, shapes); this.city = new City(l); this.tower = new Tower(l); this.mirrors = new Mirrors(l); this.root.add(this.tower.root, this.mirrors.root, this.city.root, this.sky.mesh, this.clouds.mesh); }
  update(v: EclipseView, a: Air, dt: number) { const s = a.stage; this.l.u.uShift.value.set(s.farX, s.farY); this.sky.update(v.orbit, v.eclipse, s); this.clouds.update(v.orbit, v.height); this.city.update(v.orbit, v.height); this.tower.update(v.orbit, v.height, dt, s); this.mirrors.root.position.set(s.x, s.y, s.z); this.mirrors.update(v, a, dt); }
  reset() { this.tower.reset(); this.mirrors.reset(); }
  warm(on: boolean) { this.tower.warm(on); this.mirrors.warm(on); }
}
export async function makePlace(l: Lights): Promise<Part> { const [high, shapes] = await Promise.all([loadArt('high'), loadArt('clouds')]); return new Place(l, high, shapes); }
