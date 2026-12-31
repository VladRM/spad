/** The great dragon under the shadow: which mood holds him how, what he does when the light finds him, and the state of his skin. The body itself is in dragon-rig.ts, the skin in dragon-coat.ts. */
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp, rnd } from '../../comun/fx/glsl.ts';
import type { Air, Part } from '../view/part.ts';
import { PATCHES, type EclipseEvent, type EclipseView, type Mood } from '../types.ts';
import { Coat } from './dragon-coat.ts';
import { makeRig, REST, type Pose, type Rig } from './dragon-rig.ts';
import type { Lights } from './light.ts';
import type { Free } from '../pose.ts';
import { at, HERO_Z } from './plate.ts';

const MOODS: Record<Mood, Partial<Pose>> = {
  arrive: { wu: 0.95, wf: 0.95, wo: 1, jaw: 0.75, hp: -0.25, lean: 0.05, beat: 0.8, brow: 0.45 }, cling: {}, climb: { wu: 0.8, wf: 0.5, wo: 0.75, beat: 1.2, jaw: 0.25, lean: 0.35, writhe: 1, look: 0.4 },
  shield: { wu: 0.8, lid: 0.55, low: 0.35, brow: 0.5, hr: 0.16, hp: 0.12, jaw: 0.2, lean: 0.3 }, hide: { wu: 0.35, wf: -0.2, wo: 0.3, lean: 0.35, lid: 0.35, beat: 0.15 },
  inhale: { wu: 1.05, wf: 0.95, wo: 1, ws: -0.3, jaw: 0.35, hp: -0.42, hz: -0.7, hy: 0.9, lean: -0.12, swell: 1, lid: 0.42, brow: 0.5, beat: 0.2, writhe: 0.8 }, breath: { wu: 0.75, wf: 0.55, wo: 1, ws: 0.5, jaw: 0.95, hp: -0.06, hz: 0.5, hy: 1.15, lean: 0.3, swell: 0.45, lid: 0.4, brow: 0.55, beat: 0.6, look: 1, writhe: 1 },
  swarm: { wu: 1.05, wf: 1, wo: 1, jaw: 0.85, hp: -0.4, hy: 0.15, lean: -0.05, brow: 0.5, beat: 1.4, look: 0.45 }, dark: { wu: 0.5, wf: 0.2, wo: 0.7, lid: 0.16, brow: 0.42, jaw: 0.05, beat: 0.2 },
  startled: { wu: 1.0, wf: 1.05, wo: 1, jaw: 0.6, hp: -0.25, hz: -0.35, lid: -0.1, low: -0.05, brow: -0.5, lean: 0, beat: 0.5, look: 0.6, grip: 1.2 }, friend: { wu: 0.75, wf: 0.7, wo: 1, jaw: 0.38, lid: -0.1, low: 0.12, brow: -0.42, hp: -0.34, hr: 0.18, lean: 0.12, beat: 0.45, look: 0.85, writhe: 0.7 },
};
/** What a stance adds to the mood: body and wings, never the face. */
const BODIES: Record<Free, Partial<Pose>> = { air: { lean: 0.95, wu: 0.42, wf: 0.35, wo: 1, ws: -0.1, beat: 1, look: 0.8, grip: 0.9, hy: 0 }, top: { lean: -0.08, wu: 0.95, wf: 0.85, wo: 1, ws: 0.1, beat: 0.45, look: 0.9, grip: 0.5 }, sun: { lean: 0.3, wu: 0.5, wf: 0.38, wo: 1, ws: 0.05, beat: 0.62, look: 0.9, grip: 0.45 } }, FREE = ['air', 'top', 'sun'] as const;
const H = new Vector3();
export class ShadowDragon implements Part {
  readonly root; private readonly pose: Pose = { ...REST }; private readonly flash = new Float32Array(14); private readonly open = new Float32Array(14); private squint = 0; private rage = 1; private free = 0; private shut = 0; private readonly eyesTo = { x: 0, y: 0 };
  constructor(private readonly rig: Rig, private readonly coat: Coat) { this.root = rig.root; }
  /** Where a piece of him is in the frame. */ patch(i: number, o: Vector3) { return o.copy(this.rig.pieces[i]); }
  onEvent(e: EclipseEvent, v: EclipseView) {
    const j = this.rig.jolt; if (e.type === 'lit') { this.flash[PATCHES.indexOf(e.patch)] = 1; j.vy += 5; j.vz -= 6; j.vr += rnd(-2, 2); this.rig.flap(4); } else if (e.type === 'push') { j.vz -= e.strong ? 12 : 6; j.vy += 3; j.vr += rnd(-2, 2); } else if (e.type === 'clashWon') { j.vz -= 18; j.vy += 12; j.vr += 5; this.rig.flap(9); } else if (e.type === 'eyes') { j.vz -= 14; j.vy += 9; j.vr -= 4; this.rig.flap(7); } else if (e.type === 'behind') { j.vx += v.dragon.x > 0 ? -6 : 6; j.vy += 6; } else if (e.type === 'mood' && (e.mood === 'swarm' || e.mood === 'arrive')) this.rig.flap(-6); else if (e.type === 'clash') { j.vz += 7; j.vy -= 3; } else if (e.type === 'leap') { j.vy -= 10; this.rig.flap(9); } else if (e.type === 'step') { j.vz -= 14; j.vy += 7 + 3 * e.step; j.vr += rnd(-4, 4); this.rig.flap(8); } else if (e.type === 'pass') this.rig.flap(6);
  }
  update(v: EclipseView, a: Air, dt: number) {
    const d = v.dragon, t = a.t, p = Object.assign(this.pose, REST, MOODS[d.mood]), k = d.k, g = v.patches;
    if (d.mood === 'arrive') { const o = ease(clamp(k * 2.2)); p.wo = lerp(0.35, 1, o); p.wu = lerp(0.2, p.wu, o); p.jaw *= Math.sin(Math.PI * clamp(k * 1.4 - 0.2)); } else if (d.mood === 'inhale') { p.swell = ease(k); p.hz *= ease(k); } else if (d.mood === 'swarm') p.jaw *= Math.sin(Math.PI * clamp(k * 1.5)); else if (d.mood === 'startled') { p.hw = 0.12 * Math.sin(t * 17) * (1 - k); p.hr = 0.2 * Math.sin(t * 3); } else if (d.mood === 'friend') p.hr += 0.08 * Math.sin(t * 1.8);
    const st = a.stage; for (const s of FREE) { const w = st[s]; if (w > 0) if (w > 0.5) p.hy = 0; if (w > 0) for (const n in BODIES[s]) { const i = n as keyof Pose; p[i] = lerp(p[i], BODIES[s][i]!, w); } }
    // his head goes after the light, a little late
    if (v.beam.on && d.mood !== 'dark' && d.mood !== 'friend') { this.eyesTo.x = damp(this.eyesTo.x, clamp((a.beam.end.x - d.x) / 12, -0.55, 0.55), 2.6, dt); this.eyesTo.y = damp(this.eyesTo.y, clamp((d.y - a.beam.end.y - 3) / 14, -0.18, 0.4), 2.6, dt); } else { this.eyesTo.x = damp(this.eyesTo.x, 0, 2, dt); this.eyesTo.y = damp(this.eyesTo.y, 0, 2, dt); } const watch = d.mood === 'breath' ? 0.3 : 1; p.hw += this.eyesTo.x * watch; p.hp += this.eyesTo.y * watch; p.hr += 0.05 * Math.sin(t * 0.8) - 0.18 * this.eyesTo.x;
    // light near his eyes: he squints and turns his head away
    const br = g[13], near = v.beam.on ? clamp(1 - (Math.hypot(a.beam.end.x - br.x, a.beam.end.y - br.y) - 1.2) / 3) : 0; this.squint = damp(this.squint, d.mood === 'friend' || d.mood === 'startled' ? 0 : near, 9, dt); p.lid = lerp(p.lid, 0.72, this.squint * 0.8); p.low += 0.35 * this.squint; p.hw += (br.x > v.hero.x ? 0.4 : -0.4) * this.squint * (d.mood === 'breath' ? 0 : 1); p.hr += 0.14 * this.squint; p.jaw = Math.max(p.jaw, 0.3 * this.squint);
    const eyes = d.mood === 'dark' ? d.eyes ?? 1 : 1; this.shut = damp(this.shut, 1 - eyes, 16, dt); p.lid = lerp(p.lid, 1.25, this.shut);
    at(H, d.look.x, d.look.y, HERO_Z); this.rig.update(v, p, H, st, t, dt);
    // where the light burns he twitches
    const j = this.rig.jolt; let burn = 0; for (let i = 0; i < 14; i++) burn = Math.max(burn, g[i].glow); if (burn > 0.2 && dt > 0 && Math.random() < dt * 5) { j.vy += rnd(1, 2.4); j.vx += rnd(-1.6, 1.6); j.vr += rnd(-0.8, 0.8); }
    for (let i = 0; i < 14; i++) { const q = g[i], w = this.coat.how[i]; this.flash[i] = Math.max(0, this.flash[i] - dt * 1.3); this.open[i] = damp(this.open[i], q.open && q.lit < 1 && !q.covered ? 1 : 0, 5, dt); w.set(q.lit, q.glow, this.open[i], this.flash[i]); }
    this.rage = damp(this.rage, d.mood === 'inhale' ? 1 + 2.2 * k : d.mood === 'breath' ? 2.6 : d.mood === 'swarm' ? 1.8 : d.mood === 'startled' ? 0.4 : 1, 6, dt); this.coat.rage.value = this.rage; this.free = damp(this.free, d.mood === 'friend' ? 1 : 0, 3, dt); const w = 1 + 0.12 * Math.sin(t * 7); this.rig.mats.eye.color.setRGB(lerp(1.5 * w, 1.6, this.free), lerp(0.78 * w, 1.35, this.free), lerp(0.16, 0.9, this.free)); this.rig.mats.glow.color.setRGB(lerp(1.2, 1, this.free), lerp(0.5, 0.9, this.free), lerp(0.1, 0.6, this.free)).multiplyScalar(0.06 + 0.94 * (1 - v.gloom));
    const o = a.dragon; this.rig.mouth(o.mouth); this.rig.headOf(o.head); this.rig.chestOf(o.chest); this.rig.eye('R', o.eyeR); this.rig.eye('L', o.eyeL); o.eyes = eyes * (1 - 0.6 * this.squint); o.shown = d.front;
  }
  reset() { this.rig.reset(); this.flash.fill(0); this.open.fill(0); this.squint = this.shut = this.free = 0; this.rage = 1; }
}
export async function makeDragon(l: Lights) { const coat = new Coat(l); return new ShadowDragon(await makeRig(coat), coat); }
