/** Light of the arena: a high key light with the only shadow map (it follows the fight, not the camera), a rim light that always comes from beyond the boss,
 *  soft sky light that jumps with every flash, and the one point light of the scene, on the sword. Hues as in src/joc/view/lights.ts, 'storm'. */
import { Color, DirectionalLight, HemisphereLight, PointLight, type Object3D, type Scene } from 'three';

export const EXPOSURE = 1.05, ENV = 0.3;
const HALF = 8.5, TEXEL = HALF * 2 / 1536;
export class ActLights {
  private readonly scene: Scene; private readonly key = new DirectionalLight('#D3DEFF', 2.3); private readonly rim = new DirectionalLight('#FFC772', 2); private readonly sky = new HemisphereLight('#A3B2EA', '#3C3E58', 0.7); private readonly own = new PointLight('#8FF4FF', 1.6, 5, 1.8);
  private sword = this.own; private readonly cool = new Color('#8FF4FF'); private readonly warm = new Color('#FFC02C'); private readonly calm = new Color('#A3B2EA'); private readonly white = new Color('#EAF2FF');
  constructor(scene: Scene) {
    this.scene = scene; const { key } = this; key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.035; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 40 });
    scene.add(key, key.target, this.rim, this.rim.target, this.sky, this.own);
  }
  /** The hero may carry a light in his sword: then that one is used. */
  adopt(hero: Object3D) { let l: PointLight | null = null; hero.traverse((o) => { if ((o as PointLight).isPointLight) l ??= o as PointLight; }); this.sword = l ?? this.own; if (l) this.scene.remove(this.own); else this.scene.add(this.own); }
  /** (x, z): middle of the fight; yaw: direction from the hero to the camera; gold, flash 0..1; (sx, sy, sz): the sword, for the light without a carrier. */
  update(x: number, z: number, yaw: number, gold: number, flash: number, sx: number, sy: number, sz: number) {
    x = Math.round(x / TEXEL / 8) * TEXEL * 8; z = Math.round(z / TEXEL / 8) * TEXEL * 8;             // in steps, so that the edges of the shadows do not crawl
    this.key.position.set(x + 6, 15, z + 5); this.key.target.position.set(x, 0, z); const s = Math.sin(yaw), c = Math.cos(yaw); this.rim.position.set(x - s * 12 - c * 6, 8, z - c * 12 + s * 6); this.rim.target.position.set(x, 1, z);
    this.sky.intensity = 0.7 + 2.4 * flash; this.sky.color.lerpColors(this.calm, this.white, flash); this.key.intensity = 2.3 + 1.2 * flash; this.sword.color.lerpColors(this.cool, this.warm, gold * 0.75); if (this.sword === this.own) this.own.position.set(sx, sy, sz);
  }
  dispose() { this.scene.remove(this.key, this.key.target, this.rim, this.rim.target, this.sky, this.own); this.key.shadow.dispose(); this.key.dispose(); this.rim.dispose(); this.own.dispose(); this.sky.dispose(); }
}
