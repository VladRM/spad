/**
 * The hero of the duel: the robot knight of src/garzi (its rig and all its moves), told in its own words what the DuelView wants of him. What is added here:
 * his run on the bridge (he stays at his place in the world, his legs do not know), the leap at a plate with another blow for every plate, the batter's swing that throws the fire,
 * a calmer sword while he only stands (lower, shorter, slimmer: the middle of the picture belongs to the dragon), and a thin crescent for its way.
 */
import { Color, Group, Vector3, type IUniform, type Mesh, type Object3D, type ShaderMaterial } from 'three';
import makeRig from '../../garzi/art/hero.ts';
import type { GuardsHeroRig } from '../../garzi/look.ts';
import { BURST, RIPOSTES, SPECIAL } from '../../garzi/tuning.ts';
import type { GuardsView, GuardView, Riposte } from '../../garzi/types.ts';
import { Ribbon } from '../../garzi/view/fx/ribbon.ts';
import { clamp, damp, ease, HUE, lerp } from '../../comun/fx/glsl.ts';
import { ADVANCE, GREAT, LEAP } from '../tuning.ts';
import type { DuelView } from '../types.ts';
import type { Spots } from './parts.ts';

const guard = (id: number): GuardView => ({ id, kind: 'hammer', x: 0, z: -7, yaw: 0, act: 'idle', since: 9, k: 0, blow: null, nth: 1, of: 1, left: 0, from: 1, hp: 1, plates: 3, hurt: { since: 9999, power: 0, by: 'burst' } });
/** Which of his blows opens which plate: somersault, whirl, from below ... never the same twice in a row. */
const LEAPS: readonly Riposte[] = ['flank', 'smash', 'return', 'smash', 'flank', 'smash', 'flank', 'smash'];
const NIGHT = new Color(0.05, 0.12, 0.3), FIRE = new Color(1, 0.62, 0.16), DEEP = new Color(0.95, 0.3, 0.05), BLUE = new Color(0.12, 0.5, 0.95);
/** How the sword rests while nothing happens: this much of the player's own angle is seen, around this one. */
const REST = { angle: 40, share: 0.62, long: 0.8, slim: 0.62 };

export class DuelHero {
  readonly root = new Group(); readonly trail: Ribbon; readonly fireTrail: Ribbon; private readonly place = new Group(); private cape: Object3D | null = null; private readonly shift = { value: 0 }; private ran = 0; private thrown = 0; private calm = 0; private readonly foe = guard(1); private readonly core: Object3D | null; private readonly halos: { len: IUniform<number>; wide: IUniform<number>; boost: IUniform<number>; tint: IUniform<Color> }[] = []; private readonly guard: Object3D | null = null; private clock = NaN; private readonly A = new Vector3(); private readonly sword = { angle: 0 } as Record<string, unknown>;
  private readonly view: GuardsView = { now: 0, time: 0, pace: 1, state: 'play', why: null, round: 1, guards: [this.foe], focus: 1, hero: { x: 0, y: 0, z: 0, yaw: Math.PI, act: 'move', since: 0, k: 0, dir: 1, shield: false, riposte: null, degrees: 30, hearts: 5, maxHearts: 5, safe: false, lean: 0 }, shots: [], chance: null, chain: 0, charge: 0, hint: null, sword: null, stats: { seconds: 0, links: 0, best: 0, perfect: 0, heartsLost: 0, specials: 0, friends: 0, retries: 0 } };
  private side: 1 | -1 = 1;
  constructor(readonly rig: GuardsHeroRig, time: IUniform<number>) {
    this.trail = new Ribbon(time, HUE.ice, BLUE, NIGHT, 0.13); this.fireTrail = new Ribbon(time, FIRE, DEEP, new Color(0.25, 0.05, 0.02), 0.26); this.place.add(rig.root); this.root.add(this.place); let core: Object3D | null = null, shield: Object3D | null = null;
    rig.root.traverse((o) => { const u1 = ((o as Mesh).material as ShaderMaterial | undefined)?.uniforms; if (u1?.boost && u1.len) { this.halos.push(u1 as never); core = o.parent!.children[0]; } if (u1?.burst && u1.rise) shield = o; }); this.core = core; this.guard = shield;
    // cape and dust reckon in the world, but do not know of the hidden parent that carries him on the spot while he runs: they are told
    for (const o of rig.root.children) { const m = o as Mesh, g = m.geometry; if (!g) continue; if (g.attributes.puff) { const dust = m.material as ShaderMaterial; dust.uniforms.ran = this.shift; dust.vertexShader = `uniform float ran; ${dust.vertexShader}`.replace('vec4(puff.xyz, 1.)', 'vec4(puff.xy, puff.z + ran, 1.)'); } else if (g.attributes.position?.count === 77) this.cape = m; }
  }
  wear(r: string[]) { this.rig.wear(r); }
  hand(h: 'left' | 'right') { this.side = h === 'left' ? -1 : 1; this.rig.hand(h); }
  reset() { this.ran = this.thrown = 0; this.calm = 0; this.clock = NaN; this.trail.clear(); this.fireTrail.clear(); this.place.position.set(0, 0, 0); }
  /** dt: real seconds; the fight's own time is in v.time. */
  update(v: DuelView, dt: number, s: Spots) {
    const o = this.view, h = o.hero, H = v.hero, g = this.foe, step = Number.isNaN(this.clock) || v.time < this.clock ? 0 : Math.min(0.1, v.time - this.clock); this.clock = v.time; o.now = v.now; o.time = v.time; o.pace = v.pace; o.state = v.state === 'won' ? 'won' : v.state === 'lost' ? 'lost' : v.state; o.why = v.why; o.sword = v.sword;
    h.x = H.x; h.y = H.y; h.z = H.z; h.since = H.since; h.k = H.k; h.dir = H.dir; h.shield = H.shield; h.degrees = H.degrees; h.hearts = H.hearts; h.maxHearts = H.maxHearts; h.safe = H.safe; h.lean = H.lean; h.riposte = null; o.charge = H.lit ? 3 : 0; o.chance = null; let cut = false, calm = 0;
    g.kind = 'hammer'; g.act = v.dragon.act === 'open' || v.dragon.act === 'thrown' ? 'open' : 'warn'; g.left = v.dragon.attack && v.dragon.act === 'attack' && v.dragon.attack.left > 0 ? v.dragon.attack.left : 9; if (g.left > 5 && g.act === 'warn') g.act = 'idle'; g.x = H.x; g.z = H.z - 2.4; g.hurt.since = 9999;
    switch (H.act) {
      case 'stand': h.act = 'move'; calm = H.shield ? 0 : 1; break;
      case 'run': h.act = 'move'; this.ran -= 5.4 * ease(Math.min(H.since, ADVANCE - H.since) / 0.25) * step; break;
      case 'slash': { h.act = 'slash'; cut = H.since > 0.02 && H.since < 0.24; g.act = 'open'; const to = H.blow === 'parry' ? 0.1 : BURST.land; h.since = H.since < to ? H.since / to * BURST.land : BURST.land + H.since - to; g.hurt.since = h.since > BURST.land ? 0 : 9999; break; }
      case 'counter': case 'jump': case 'dash': case 'duck': case 'hurt': case 'down': case 'raise': case 'won': {
        if (H.act !== 'counter') { h.act = H.act; break; }
        const what = H.blow === 'throw' ? 'return' : LEAPS[Math.max(0, v.dragon.chance?.plate ?? v.dragon.off) % LEAPS.length], land = RIPOSTES[what].land, on = LEAP.out + LEAP.stay; h.act = H.since < on + 0.05 ? 'slash' : 'move'; h.riposte = h.act === 'slash' ? what : null; h.since = H.since < LEAP.out ? H.since / LEAP.out * land : land + (H.since - LEAP.out) * 0.62; cut = H.since > 0.05 && H.since < 0.3; g.act = 'open'; g.hurt.since = H.since > LEAP.out ? 0 : 9999; g.z = H.z - 2.1; g.x = s.plate.x; if (H.blow === 'throw') { g.kind = 'bow'; g.z = H.z - 9; g.x = 0; } break;
      }
    }
    if (H.blow === 'sun' && H.act === 'slash') { h.riposte = 'return'; g.kind = 'bow'; g.z = H.z - 9; }
    if (v.great === null && H.act === 'slash' && v.dragon.act === 'friend') { h.act = 'special'; h.since = Math.min(SPECIAL.len, H.since * SPECIAL.land / Math.max(0.1, GREAT.launch * 0.2)); }
    // the sword at rest: only a share of the player's angle, so that it stays low and beside the picture
    this.calm = damp(this.calm, calm, calm ? 5 : 22, dt); const w = v.sword; if (w && this.calm > 0.01) { const rest = this.side > 0 ? REST.angle : 180 - REST.angle, d = Math.atan2(Math.sin((w.angle - rest) * R), Math.cos((w.angle - rest) * R)) / R; Object.assign(this.sword, w); this.sword.angle = rest + d * lerp(1, REST.share, this.calm); o.sword = this.sword as never; }
    // hit: thrown up and back, over the fire on the floor, never down into it
    const back = H.act === 'hurt' || H.act === 'down' ? 1 : 0; this.thrown = damp(this.thrown, back, back ? 18 : 5, step); if (this.thrown > 0.005) { h.z += 1.15 * this.thrown; h.y += H.act === 'hurt' ? 0.95 * Math.sin(Math.PI * Math.min(1, H.since / 0.5)) : 0; }
    this.place.position.z = -this.ran; h.z += this.ran; g.z += this.ran; this.rig.update(o, v.time, dt); const yaw = this.rig.root.rotation.y; this.cape?.position.set(-this.ran * Math.sin(yaw), 0, this.ran * Math.cos(yaw)); this.shift.value = -this.ran; if (this.guard) this.guard.visible = false;      // the shield of light is drawn by the fire, which has to break on it
    // slimmer and shorter while he waits; amber when the caught fire burns on it
    const slim = lerp(1, REST.slim, this.calm), long = lerp(1, REST.long, this.calm); if (this.core) { this.core.scale.x *= slim; this.core.scale.z *= slim; this.core.scale.y *= long; } for (const q of this.halos) { q.wide.value *= lerp(1, 0.6, this.calm); q.len.value *= long; q.boost.value *= lerp(0.85, 0.6, this.calm); q.tint.value.copy(H.lit ? AMBER : ICE); }
    s.hero.set(H.x, H.y, H.z); s.hilt.copy(this.rig.hilt); s.tip.lerpVectors(this.rig.hilt, this.rig.tip, long); s.guard.copy(this.rig.guard);
    const t = H.lit || H.blow === 'throw' ? this.fireTrail : this.trail, off = t === this.trail ? this.fireTrail : this.trail; this.A.lerpVectors(s.hilt, s.tip, 0.84); t.push(this.A, s.tip, cut || H.act === 'counter' && H.since < 0.3 ? 1 : 0); off.push(this.A, s.tip, 0); this.trail.flush(); this.fireTrail.flush();
  }
}
const R = Math.PI / 180, ICE = new Color().setStyle('#8FF4FF'), AMBER = new Color().setStyle('#FFB43C'); void clamp;
