/**
 * Where the pieces of his body are when he does not coil round the tower: seen on the plate from the middle of his body (`Dragon.px, py`), he looks at us.
 * Shared by the rules (what the beam meets) and the picture (where the model must be), so that both agree. The PICTURE owns the numbers: his body is laid through exactly these points (art/dragon-rig.ts); the rules only read them.
 * `brow` is the middle of his face: his mouth lies half a unit under it.
 * The numbers are places in his own space, units of the world: x to the right of the screen, y up, z towards us when he faces us. Turned, he shows his side: the whole body turns, so the pieces behind stream out to the other side.
 */
import type { PatchName } from './types.ts';
export type Stance = 'coil' | 'air' | 'top' | 'sun';
export type Free = Exclude<Stance, 'coil'>;
type Body = Record<PatchName, readonly [number, number, number]>;
export const BODY: Record<Free, Body> = {
  // stretched out in flight, the tail streams behind him and to one side
  air: { brow: [0, 1.5, 3.6], neck: [0, 1.4, 1.9], chest: [0, 0, 0.4], back: [0, 0.5, -1.7], belly: [0.1, -0.2, -3.3], hip: [0.4, -0.3, -5], legL: [-1.1, -1.5, -5.6], legR: [1.7, -1.5, -5.6], armL: [-2.0, -1.5, -0.4], armR: [2.0, -1.5, -0.4], wingL: [-6, 1.2, -0.8], wingR: [6, 1.2, -0.8], tail: [2.6, 0.1, -7.2], tailTip: [5.8, 1.1, -9] },
  // reared on his hind legs on the roof, the tail round its edge
  top: { brow: [0, 3.0, 2.1], neck: [0, 2.4, 0.9], chest: [0, 0.7, 0.6], back: [0.1, -0.7, -0.7], belly: [0.3, -1.3, -0.5], hip: [0.7, -2.1, -0.7], legL: [-1.8, -3.1, 0.7], legR: [2.0, -3.1, 0.7], armL: [-3.0, 1.3, 1.5], armR: [3.0, 1.3, 1.5], wingL: [-6, 2.9, -0.9], wingR: [6, 2.9, -0.9], tail: [3.3, -2.9, 0.1], tailTip: [6.1, -2.3, 0.8] },
  // hovering, head low, claws open, the tail in a long bow
  sun: { brow: [0, 2.5, 2.3], neck: [0, 1.9, 1.0], chest: [0, 0, 0.5], back: [0.1, -1.2, -0.7], belly: [0.5, -1.9, -0.9], hip: [1.3, -2.5, -1.2], legL: [-0.7, -3.2, -0.2], legR: [2.2, -3.6, -0.6], armL: [-2.9, -1.2, 1.1], armR: [2.9, -1.2, 1.1], wingL: [-5.9, 1.9, -0.7], wingR: [5.9, 1.9, -0.7], tail: [4.0, -2.9, -1.6], tailTip: [7.0, -1.3, -1.8] },
};
/** Radians he turns when `turn` is 1. */ export const YAW: Record<Free, number> = { air: 1.25, top: 0.7, sun: 0.6 };
/** Before the sun he is farther away than `Dragon.size` says, so that the black disc is seen round him. */ export const AWAY: Record<Free, number> = { air: 1, top: 1, sun: 0.8 };
/** From the eye to the plate (art/plate.ts FAR): what lies behind him is seen a little smaller. */ const EYE = 27.7;
/** `turn` -1 .. 1: how far he is turned to the left / right of the screen. Writes into `out`, allocates nothing. `z` (for the picture): how much nearer than the middle of his body. */
export function place(name: PatchName, stance: Free, turn: number, size: number, out: { x: number; y: number; z?: number }) {
  size *= AWAY[stance]; const [x, y, z] = BODY[stance][name], a = Math.sign(turn) * Math.abs(turn) ** 0.7 * YAW[stance], c = Math.cos(a), s = Math.sin(a), far = z * c - x * s, k = size / (1 - far * size / EYE);
  // seen from the side the near wing is lifted, so that it does not hide him
  const up = name === 'wingL' || name === 'wingR' ? 1.5 * Math.abs(s) : 0; out.x = (x * c + z * s) * k; out.y = (y + up) * k; if (out.z !== undefined) out.z = far; return out;
}
