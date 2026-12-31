import { getLang } from '../comun/i18n.ts';
import type { LeapReport } from './leap.ts';
import { misread } from './leap.ts';
const T = {
  title: ['Saltul epic', 'The epic leap'], loading: ['Aprindem felinarele…', 'Lighting the lamps…'],
  lead: ['Alergi pe podul rupt. La cercul de lumină ghemuiește-te, apoi ridică-te: zbori peste gol.', 'You run along the broken bridge. At the ring of light crouch, then stand up: you fly over the gap.'],
  keys: ['Tastatură', 'Keyboard'], camera: ['Cu camera', 'With the camera'], demo: ['Privește', 'Watch'], how: ['W = sari peste buștean · S = jos sub grindă · la cerc: ține S, apoi dă-i drumul', 'W = jump the log · S = down under the timber · at the ring: hold S, then let go'],
  jump: ['Sari!', 'Jump!'], duck: ['Jos!', 'Down!'], charge: ['Jos!', 'Down!'], up: ['Sus!', 'Up!'],
  again: ['Încă o dată', 'Once more'], menu: ['Înapoi', 'Back'], go: ['Continuă', 'Go on'], pause: ['Pauză', 'Pause'], done: ['Ai ajuns la poartă!', 'You reached the gate!'], passed: ['Feriri normale reușite: {a} din {b}', 'Ordinary dodges: {a} of {b}'],
} satisfies Record<string, [string, string]>;
export type Key = keyof typeof T;
export const w = (k: Key, v: Record<string, string | number> = {}) => T[k][getLang() === 'ro' ? 0 : 1].replace(/\{(\w+)\}/g, (_, n: string) => String(v[n] ?? ''));
/** What the camera read, in plain words. */
export function told(r: LeapReport): string {
  const ro = getLang() === 'ro', s = (ms: number) => { const x = (ms / 1000).toFixed(2); return `${ro ? x.replace('.', ',') : x} s`; }, out: string[] = [], n = misread(r), why: string[] = [];
  if (r.from === 'jump') out.push(ro ? 'fără ghemuit, a pornit din săritură directă' : 'no crouch, set off by a plain jump');
  else { out.push(ro ? `ghemuit ${s(r.squatMs)}, a pornit din ridicare` : `down for ${s(r.squatMs)}, set off by standing up`); if (r.waitMs > 40) out.push(ro ? `a mai așteptat ${s(r.waitMs)}` : `waited another ${s(r.waitMs)}`); out.push(r.jumpMs === null ? (ro ? 'nicio săritură citită după' : 'no jump read afterwards') : (ro ? `săritura citită după ${s(r.jumpMs)}, ignorată` : `jump read after ${s(r.jumpMs)}, ignored`)); }
  if (r.early) why.push(ro ? `${r.early} × ghemuit prea devreme` : `${r.early} × crouched too early`); if (r.again) why.push(ro ? `${r.again} × ghemuit citit în zbor` : `${r.again} × crouch read in the air`); if (r.knees) why.push(ro ? `${r.knees} × genunchi îndoiți la aterizare` : `${r.knees} × bent knees at the landing`);
  out.push(n ? `${ro ? 'confuzii' : 'misread'}: ${n} (${why.join(', ')})` : ro ? 'confuzii: 0' : 'misread: 0'); return out.join(' · ');
}
