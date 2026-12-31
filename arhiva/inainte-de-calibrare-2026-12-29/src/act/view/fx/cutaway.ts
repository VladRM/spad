/** Whatever part of the boss stands between the camera and the hero is cut out like in an X-ray (soft edge by alpha-to-coverage), so that the player never loses himself behind a claw. No extra draw calls. */
import { damp } from '../../../comun/fx/glsl.ts';
import { Vector3, type Camera, type Material, type Mesh, type Object3D } from 'three';

export class Cutaway {
  /** Middle of the hero as the camera sees him. */
  private readonly at = { value: new Vector3(0, 0, -1) }; private readonly wide = { value: 1.5 };
  /** The weak place he can strike now, seen by the camera, and how far it is laid open. */
  private readonly goal = { value: new Vector3(0, 0, -1) }; private readonly open = { value: 0.01 };
  /** Prepares all materials of `root`; those that `others` use too are copied first, so only the boss is cut. */
  apply(root: Object3D, others: readonly Object3D[]) {
    const shared = new Set<Material>(), done = new Map<Material, Material>(); for (const o of others) o.traverse((x) => { const m = (x as Mesh).material; if (m) for (const y of [m].flat()) shared.add(y); });
    const cut = (m: Material): Material => {
      let c = done.get(m); if (c) return c; c = shared.has(m) ? m.clone() : m; if (c !== m) c.name = m.name; done.set(m, c); const before = m.onBeforeCompile, key = before.toString().length + (m.customProgramCacheKey?.() ?? '').length;
      c.onBeforeCompile = (s, gl) => {
        before.call(c!, s, gl); if (!s.vertexShader.includes('#include <project_vertex>') || !s.fragmentShader.includes('#include <clipping_planes_fragment>')) return; s.uniforms.uHeroAt = this.at; s.uniforms.uHeroWide = this.wide; s.uniforms.uGoalAt = this.goal; s.uniforms.uGoalWide = this.open;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeen;').replace('#include <project_vertex>', '#include <project_vertex>\nvSeen = mvPosition.xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeen; uniform vec3 uHeroAt; uniform float uHeroWide; uniform vec3 uGoalAt; uniform float uGoalWide;\nfloat cutKeep(vec3 to, float wide, float near) { float k = dot(vSeen, to) / dot(to, to); if (k > near) return 1.; return mix(1., smoothstep(.88, 1., distance(vSeen, to * k) / (wide * k)), smoothstep(near, near - .08, k)); }').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = cutA;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float cutA = 1.; { float keep = min(cutKeep(uHeroAt, uHeroWide, .975), cutKeep(uGoalAt, uGoalWide, .80));
            if (keep < .02) discard; cutA = keep >= .99 ? 1. : clamp(keep + (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) - .5) * .25, 0., 1.); }`);
      };
      c.customProgramCacheKey = () => `cut${key}${m.name}`; if (!c.transparent) c.alphaToCoverage = true; c.needsUpdate = true; return c;
    };
    root.traverse((o) => { const x = o as Mesh; if (x.material) x.material = Array.isArray(x.material) ? x.material.map(cut) : cut(x.material); });
  }
  /** goal: the weak place in reach, or null; whole: nothing is cut around the hero, he is in front of everything (thrown by a charge). */
  update(x: number, y: number, z: number, goal: Vector3 | null, camera: Camera, dt: number, whole = false) {
    this.wide.value = Math.max(0.01, damp(this.wide.value, whole ? 0 : 1.5, whole ? 30 : 8, dt));
    this.at.value.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); if (goal) this.goal.value.copy(goal).applyMatrix4(camera.matrixWorldInverse); this.open.value = Math.max(0.01, damp(this.open.value, goal ? 1.35 : 0, 9, dt));
  }
}
