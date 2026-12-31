/** Tiny helpers for building the DOM and the drawn icons. No game logic. */
import type { Beat, CutDir, EnemyId, Hand, Level } from '../../joc/types.ts';

import { art, h, type Child } from '../../ui/kit.ts';
export { art, h, type Child };
/** A button of the kit; `cls` says which: j-main = gold, j-quiet = plain, else steel. */
export function button(cls: string, on: () => void, ...kids: Child[]) {
  const b = h('button', `k-btn ${/\bj-main\b/.test(cls) ? 'k-gold ' : /\bj-quiet\b/.test(cls) ? 'k-plain ' : ''}${cls}`.trim(), ...kids.map((x) => (typeof x === 'string' ? h('span', '', x) : x)));
  b.type = 'button';
  b.onclick = on;
  return b;
}

export const DIR_DEG: Record<CutDir, number> = { right: 0, 'up-right': 45, up: 90, 'up-left': 135, left: 180, 'down-left': -135, down: -90, 'down-right': -45 };
export const ENEMY_COLOR: Record<EnemyId, string> = { dummy: '#a86a2c', crab: '#0a7565', beetle: '#6B3FA0', scorpion: '#3a459c', dragon: '#A3243B' };

const n = (x: number) => x.toFixed(1);
const at = (deg: number, r: number, cx = 60, cy = 60): [number, number] => [cx + r * Math.cos(deg * Math.PI / 180), cy - r * Math.sin(deg * Math.PI / 180)];
const seg = (deg: number, a: number, b: number) => `M${at(deg, a).map(n)}L${at(deg, b).map(n)}`;
const INK = '#2b2433';
const inked = (d: string, color: string, w: number, more = '') => `<path d="${d}" stroke="${INK}" stroke-width="${w + 5}" ${more}/><path d="${d}" stroke="${color}" stroke-width="${w}" ${more}/>`;
const tri = (x: number, y: number, deg: number, size: number, color: string) => {
  const p = (d: number) => at(deg + d, size, x, y).map(n).join(' ');
  return `<path d="M${p(0)}L${p(135)}L${p(225)}Z" fill="${color}" stroke="${INK}" stroke-width="3"/>`;
};
const head = (deg: number, r: number, size: number, color: string) => tri(...at(deg, r), deg, size, color);
/** Arrow along a circle around the middle, from one angle to another. */
const bend = (from: number, to: number, r: number, color: string) => {
  const a = at(from, r), b = at(to, r), ccw = to > from;
  return inked(`M${a.map(n)}A${r} ${r} 0 0 ${ccw ? 0 : 1} ${b.map(n)}`, color, 4) + tri(...b, to + (ccw ? 96 : -96), 9, color);
};
/** The sword as a drawing, middle of the blade in the centre, held from below; a flat one from the side of the hand. */
function sword(deg: number, hand: Hand) {
  let d = ((deg % 180) + 180) % 180;                       // tip up...
  if (d < 5 || d > 175) d = hand === 'left' ? 0 : 180;
  const [gx, gy] = at(d, -26), g = (a: number) => at(d + a, 9, gx, gy).map(n).join(' ');
  return inked(seg(d, -44, -28), '#6c6f80', 6) + inked(seg(d, -22, 48), '#58dcf5', 9) + `<path d="${seg(d, -16, 44)}" stroke="#e9feff" stroke-width="3"/>` + inked(`M${g(90)}L${g(-90)}`, '#F27530', 5);
}
const spark = (() => {
  let s = '';
  for (let i = 0; i < 16; i++) s += `${i ? 'L' : 'M'}${at(i * 22.5 + 11, i % 2 ? 6 : 15).map(n)}`;
  return `<path class="j-spark" d="${s}Z" fill="#fff3b8" stroke="#d98a00" stroke-width="2.5"/>`;
})();

/** Golden line and the sword across it. `from`: the line was there first and turned. `sweep`: it keeps turning while held. */
export function blockArt(line: number, o: { from?: number; sweep?: number; hand?: Hand } = {}) {
  let s = '';
  if (o.from !== undefined) s += `<path d="${seg(o.from, -54, 54)}" stroke="#c98a10" stroke-width="5" stroke-dasharray="3 10"/>`;
  s += inked(seg(line, -54, 54), '#FFC02C', 7) + sword(line + 90, o.hand ?? 'right') + spark;
  if (o.from !== undefined) s += bend(o.from, line > o.from ? line - 8 : line + 8, 46, '#FFC02C');
  if (o.sweep) s += bend(line + 90 + Math.sign(o.sweep) * 8, line + 90 + Math.sign(o.sweep) * 52, 50, '#58dcf5');
  return art('j-move', '-6 -6 132 132', s);
}
/** Golden plate with the white line, and the way the sword goes. */
export function cutArt(dir: CutDir) {
  const d = DIR_DEG[dir];
  let hex = '', dots = '';
  for (let i = 0; i < 8; i++) {
    hex += `${i ? 'L' : 'M'}${at(i * 45 + 22.5, 38).map(n)}`;
    if (i % 2 === 0 && Math.abs(((i * 45 + 22.5 - d) % 180 + 180) % 180 - 90) < 80) { const [x, y] = at(i * 45 + 22.5, 28); dots += `<circle cx="${n(x)}" cy="${n(y)}" r="3" fill="#a86a00"/>`; }
  }
  return art('j-move', '-6 -6 132 132', `<path d="${hex}Z" fill="#FFC02C" stroke="${INK}" stroke-width="5"/>${dots}`
    + inked(seg(d, -58, -34), '#58dcf5', 8) + `<path d="${seg(d, -28, 28)}" stroke="#a86a00" stroke-width="11"/><path d="${seg(d, -28, 28)}" stroke="#fff" stroke-width="7"/>`
    + inked(seg(d, 34, 46), '#58dcf5', 8) + head(d, 50, 13, '#58dcf5'));
}
/** One move as a drawing: `from` = a feint that began there, `sweep` = it turns while held. */
export type Step = { kind: 'block'; line: number; from?: number; sweep?: number } | { kind: 'cut'; dir: CutDir };
/** The moves that come after beat number `i`: up to the next speech or through the first cut. */
export function upcoming(beats: Beat[], i: number): Step[] {
  const out: Step[] = [];
  for (const b of beats.slice(i + 1)) {
    if (b.kind === 'say') break;
    if (b.kind === 'block') out.push(b.turn ? { kind: 'block', line: b.turn.line, from: b.line } : { kind: 'block', line: b.line });
    else if (b.kind === 'hold') out.push({ kind: 'block', line: b.line, sweep: b.sweep });
    else if (b.kind === 'cut') { out.push(...b.dirs.map((dir): Step => ({ kind: 'cut', dir }))); break; }
  }
  return out.slice(0, 5);
}
export const stepArt = (s: Step, hand: Hand) => (s.kind === 'cut' ? cutArt(s.dir) : blockArt(s.line, { ...s, hand }));
/** How the mouse works: the blade points from the knight to the pointer; one long stroke cuts. */
export function mouseArt() {
  const pointer = (x: number, y: number, more = '') => `<path transform="translate(${x} ${y}) scale(1.5)" d="M0 0V17L4.500 13 8 20.500 11.500 19 8 12H13.500Z" fill="#fff" stroke="${INK}" stroke-width="2.500" ${more}/>`;
  return art('j-mouseart', '0 0 236 104', `<path d="M22 74C6 84 6 96 4 100L40 98Z" fill="#CA282E" stroke="${INK}" stroke-width="4"/><path d="M20 100V84a14 14 0 0 1 28 0v16Z" fill="#EFE3D0" stroke="${INK}" stroke-width="4"/><circle cx="34" cy="58" r="16" fill="#EFE3D0" stroke="${INK}" stroke-width="4"/><path d="M24 45q10-12 20 0" stroke="#F27530" stroke-width="7"/>`
    + inked('M48 80 86 34', '#58dcf5', 8) + inked('M46 72 58 82', '#F27530', 4) + `<path d="M88 30 96 20" stroke="${INK}" stroke-width="3" stroke-dasharray="1 7"/>` + pointer(96, 6)
    + pointer(136, 10, 'opacity=".35"') + inked('M146 28 204 72', '#58dcf5', 9) + tri(209, 76, -38, 14, '#58dcf5') + pointer(208, 70));
}
export type Lesson = { key: 'move.block' | 'move.turn' | 'move.hold' | 'move.cut' | 'move.combo'; pics: HTMLElement[] };
/** The two movements drawn on the story card: the newest kind of guard the level holds, and its cut. `level` as played: mirrored for the left hand. */
export function lessons(level: Level, hand: Hand = 'right'): Lesson[] {
  const beats = level.phases.flatMap((p) => p.beats), out: Lesson[] = [], basic = level.n === 1;
  const block = beats.find((b) => b.kind === 'block'), turn = beats.find((b) => b.kind === 'block' && !!b.turn), hold = beats.find((b) => b.kind === 'hold' && b.sweep !== 0);
  const cut = beats.find((b) => b.kind === 'cut'), combo = beats.find((b) => b.kind === 'cut' && b.dirs.length > 1);
  if (!basic && hold?.kind === 'hold') out.push({ key: 'move.hold', pics: [blockArt(hold.line, { sweep: hold.sweep, hand })] });
  else if (!basic && turn?.kind === 'block' && turn.turn) out.push({ key: 'move.turn', pics: [blockArt(turn.turn.line, { from: turn.line, hand })] });
  else if (block?.kind === 'block') out.push({ key: 'move.block', pics: [blockArt(block.line, { hand })] });
  if (level.n > 2 && combo?.kind === 'cut') out.push({ key: 'move.combo', pics: combo.dirs.slice(0, 2).map(cutArt) });
  else if (cut?.kind === 'cut' && cut.dirs[0]) out.push({ key: 'move.cut', pics: [cutArt(cut.dirs[0])] });
  return out;
}

/** Red heart in a metal frame; the red part fades when it is lost. */
export const heart = () => art('j-heart', '0 0 64 60', `<path d="M32 56C12 42 4 31 4 19 4 10 11 4 19 4c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 6 15 15 0 12-8 23-28 37Z" fill="#23232c" stroke="#2b2b35" stroke-width="7"/>
<path d="M32 55C13 42 5 31 5 19 5 11 11 5 19 5c6 0 10 3 13 8 3-5 7-8 13-8 8 0 14 6 14 14 0 12-8 23-27 36Z" stroke="#c9ccd8" stroke-width="4"/>
<g class="j-red"><path d="M32 49C16 38 10 29 10 20c0-6 4-10 9-10 6 0 10 4 13 10 3-6 7-10 13-10 5 0 9 4 9 10 0 9-6 18-22 29Z" fill="#E2323A"/><path d="M16 23c0-5 2-7 5-7" stroke="#ffc2c0" stroke-width="4"/></g>`);
/** One plate still on the enemy. */
export const plate = () => art('j-plate', '0 0 40 40', '<path class="j-gold" d="M20 3 35 11.500V28.500L20 37 5 28.500V11.500Z" fill="#FFC02C" stroke="#5d3a00" stroke-width="4"/><path class="j-slit" d="M13 26 27 14" stroke="#fff" stroke-width="4.500"/>');
export const star = (on: boolean) => art(`j-star${on ? ' on' : ''}`, '0 0 64 64', `<path d="M32 5 40 24 60 26 45 39 50 59 32 48 14 59 19 39 4 26 24 24Z" fill="${on ? '#ffc62e' : '#fff8'}" stroke="${INK}" stroke-width="4.500" ${on ? '' : 'stroke-dasharray="5 7"'}/>${on ? '<path d="m24 30-6 1m9 8-4 8m13-23-3-8m9 18 7-3" stroke="#e59400" stroke-width="3"/>' : ''}`);
export const tick = () => art('j-tick', '0 0 48 48', `<path d="M9 26 20 37 40 11" stroke="${INK}" stroke-width="12"/><path d="M9 26 20 37 40 11" stroke="#43b85c" stroke-width="7"/>`);
/** The helper robot's face. */
export const helper = () => art('j-helper', '0 0 96 88', `<path d="M48 14V5" stroke="${INK}" stroke-width="5"/><circle cx="48" cy="6" r="5" fill="#F27530" stroke="${INK}" stroke-width="3"/><circle cx="10" cy="48" r="8" fill="#F27530" stroke="${INK}" stroke-width="4"/><circle cx="86" cy="48" r="8" fill="#F27530" stroke="${INK}" stroke-width="4"/>
<rect x="12" y="13" width="72" height="68" rx="32" fill="#f6efe2" stroke="${INK}" stroke-width="5"/><rect x="21" y="28" width="54" height="38" rx="18" fill="#232838"/><path d="M32 47c2-6 9-6 11 0M53 47c2-6 9-6 11 0" stroke="#8FF4FF" stroke-width="5"/><path d="M42 56c4 4 8 4 12 0" stroke="#8FF4FF" stroke-width="3.500"/>`);

/** What was won, one drawing for each enemy. */
const GEAR: Record<EnemyId, string> = {
  dummy: `<path d="M50 4 60 38 96 50 60 62 50 96 40 62 4 50 40 38Z" fill="#58dcf5" stroke="${INK}" stroke-width="5"/><path d="M50 30 55 45 70 50 55 55 50 70 45 55 30 50 45 45Z" fill="#f2ffff"/>`,
  crab: `<path d="M50 8c22 0 36 8 36 8 2 36-8 62-36 76C22 78 12 52 14 16c0 0 14-8 36-8Z" fill="#0E8A78" stroke="${INK}" stroke-width="5"/><path d="M50 22c12 0 22 4 22 4 0 24-6 38-22 50Z" fill="#E6DCC8"/><circle cx="50" cy="46" r="9" fill="#8FF4FF" stroke="${INK}" stroke-width="4"/>`,
  beetle: `<path d="M20 70C4 44 14 18 36 10c-8 14-8 26 2 34 4 8 20 8 24 0 10-8 10-20 2-34 22 8 32 34 16 60Z" fill="#8a55c8" stroke="${INK}" stroke-width="5"/><path d="M16 68h68v18H16Z" fill="#D9A23A" stroke="${INK}" stroke-width="5"/>`,
  scorpion: `<path d="M22 84C4 60 20 44 40 48s32-4 24-18" stroke="${INK}" stroke-width="25"/><path d="M22 84C4 60 20 44 40 48s32-4 24-18" stroke="#4A55B0" stroke-width="15"/><path d="M50 34 58 6 84 22 72 40Z" fill="#FDC02C" stroke="${INK}" stroke-width="5"/><path d="M14 62h16M36 40v16" stroke="#FDC02C" stroke-width="6"/>`,
  dragon: `<path d="M12 84C8 40 30 14 90 10 76 22 78 30 84 38c-12 0-18 6-18 16-10-2-18 4-20 14-10-2-24 4-34 16Z" fill="#E0A040" stroke="${INK}" stroke-width="5"/><path d="M12 84C16 54 40 26 90 10M24 58l42-4M18 70l28-2" stroke="#A3243B" stroke-width="6"/>`,
};
export const gear = (id: EnemyId) => art('j-gear', '0 0 100 100', GEAR[id]);
