/** Small drawings of the water slide for hud and cards: the crab's face (shared with src/cascada), the pearl, a medallion for each move with the robot of the duels in it. */
import { Move, type Big } from '../../garzi/ui/picto.ts';
import { h } from '../../comun/ui/dom.ts';
import { art } from '../../ui/kit.ts';
export { crab } from '../../cascada/ui/art.ts';
const INK = '#12262b';
export const pearl = (cls = '') => art(`tb-pearl${cls && ` ${cls}`}`, '0 0 64 64', `<circle cx="32" cy="32" r="25" fill="#f4eef2" stroke="${INK}" stroke-width="4"/><path d="M13 40A20.500 20.500 0 0 0 51 40A24 24 0 0 1 13 40Z" fill="#cdbbe0"/><path d="M17 42A17 17 0 0 0 47 42" fill="none" stroke="#a9dcec" stroke-width="3" stroke-linecap="round"/><ellipse cx="24" cy="22" rx="8" ry="6" transform="rotate(-35 24 22)" fill="#fff"/>`);
export type Sign = Extract<Big, 'jump' | 'duck' | 'side' | 'shield' | 'strike'>;
/** The robot doing the move, in a medallion of dark glass; stands still. */
export const sign = (what: Sign) => { const m = new Move(what, { size: 200 }); m.dir = 1; m.draw(0.1); return h('div', 'tb-sign', m.el); };
