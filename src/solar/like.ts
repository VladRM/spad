/** The view and the events of the dragon told in the words of level 4, for its hud, its hero and its camera. */
import type { ActEvent, ActView, AttackId as ActAttack, BossView } from '../act/types.ts';
import type { AttackId, SolarEvent, SolarView } from './types.ts';

export const ALIKE: Record<AttackId, ActAttack> = { stab: 'stab', sweep: 'sweep', wave: 'wave', bolt: 'bolt', charge: 'charge', claw: 'claw', breath: 'bolt', scythe: 'wave', rain: 'stab' };
const attack = {} as NonNullable<BossView['attack']>, boss = {} as BossView, view = {} as ActView;
/** ONE object, written again and again. */
export function likeAct(v: SolarView): ActView {
  Object.assign(view, v); Object.assign(boss, v.boss); view.boss = boss; view.hazards = v.hazards as ActView['hazards'];
  if (v.boss.attack) { Object.assign(attack, v.boss.attack); attack.id = ALIKE[v.boss.attack.id]; boss.attack = attack; } return view;
}
/** null = level 4 has no word for it. */
export function eventLikeAct(e: SolarEvent): ActEvent | null {
  if (e.type === 'parry' || e.type === 'ignite' || e.type === 'fireOut' || e.type === 'takeoff' || e.type === 'touchdown') return null;
  if (e.type === 'stun') return { type: 'stun', why: e.why === 'parry' ? 'reflect' : e.why };
  return 'attack' in e ? ({ ...e, attack: ALIKE[e.attack] } as ActEvent) : (e as ActEvent);
}
