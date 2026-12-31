/** Small drawings for hud and cards: the head of the beetle (shared with the fight), the torch, a medallion for each move with the robot of the duels in it. */
import { h } from '../../comun/ui/dom.ts';
import { Move, type Big } from '../../garzi/ui/picto.ts';
import { art } from '../../ui/kit.ts';
export { beetle } from '../../carabus/ui/hud.ts';
const INK = '#1c1526';
export const torch = () => art('pt-pearl', '0 0 64 64', `<path d="M28 34L36 34L34 61H30Z" fill="#8a5a3c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M22 30H42L38 40H26Z" fill="#e0a63a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M32 3C42 13 44 19 41 30H23C19 20 27 17 26 9C30 11 32 8 32 3Z" fill="#ff9a34" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M32 15C37 21 37 25 35 30H28C26 25 31 22 32 15Z" fill="#fff1c0"/>`);
export type Sign = Extract<Big, 'jump' | 'duck' | 'side' | 'shield' | 'strike' | 'down'>;
/** The robot doing the move, in a medallion of dark glass; stands still. `down`: gathers for the epic leap. */
export const sign = (what: Sign) => { const m = new Move(what === 'down' ? 'duck' : what, { size: 200 }); m.dir = 1; m.draw(0.1); return h('div', 'pt-sign', m.el); };
