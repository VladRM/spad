/** The drawing of every move, once for all: on the lamps of the bridge, beside the word, on the cards. A square of 64, thick lines, to be read from afar. */
import type { Move } from '../types.ts';
/** [path, filled] */
export const SIGNS: Record<Move, readonly (readonly [string, boolean])[]> = {
  left: [['M6 32L30 8V22H56V42H30V56Z', true]],
  right: [['M58 32L34 8V22H8V42H34V56Z', true]],
  jump: [['M32 4L54 28H41V44H23V28H10Z', true], ['M14 56Q32 46 50 56', false]],
  duck: [['M32 50L54 26H41V8H23V26H10Z', true], ['M10 58H54', false]],
  shield: [['M32 5L56 13V30Q55 49 32 60Q9 49 8 30V13Z', true]],
  raise: [['M32 2L40 14V40H24V14Z', true], ['M13 43H51', false], ['M32 45V61', false]],
  slash: [['M8 50Q34 46 56 8Q53 47 14 60Z', true], ['M8 26L20 34M22 8L30 20', false]],
};
/** As an svg; its colour is `color`. */
export const svg = (m: Move) => `<svg viewBox="0 0 64 64" aria-hidden="true">${SIGNS[m].map(([d, f]) => (f ? `<path d="${d}" fill="currentColor"/>` : `<path d="${d}" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>`)).join('')}</svg>`;
/** Into a canvas, in the square x, y, size. */
export function paint(g: CanvasRenderingContext2D, m: Move, x: number, y: number, size: number, colour: string, wide = 0) {
  g.save(); g.translate(x, y); g.scale(size / 64, size / 64); g.fillStyle = g.strokeStyle = colour; g.lineJoin = g.lineCap = 'round';
  for (const [d, f] of SIGNS[m]) { const p = new Path2D(d); if (f) g.fill(p); g.lineWidth = f ? wide : 6 + wide; if (!f || wide) g.stroke(p); } g.restore();
}
