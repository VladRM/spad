/** From the outline to play, in many conditions. */
import { describe, expect, it } from 'vitest';
import { BLUE, GREEN, PALE_GREEN, PALE_ORANGE, PALE_PINK, PALE_YELLOW, PINK, RED, SALMON, TOY, YELLOW } from './synth';
import { trial, type Cond } from './trial';

const wander = (hue: number, sat: number) => (t: number) => ({ hue: hue * Math.sin(t * 0.9), sat: 1 + sat * Math.sin(t * 0.7) });
const CONDITIONS: Record<string, Cond> = {
  'neon, as before': {},
  'TOY green + yellow': { ...TOY, tipRgb: GREEN, hiltRgb: YELLOW }, 'TOY blue + pink': { ...TOY, tipRgb: BLUE, hiltRgb: PINK },
  'TOY blue + yellow': { ...TOY, tipRgb: BLUE, hiltRgb: YELLOW }, 'TOY green + pink': { ...TOY, tipRgb: GREEN, hiltRgb: PINK },
  'TOY green + pink, washed': { ...TOY, tipRgb: PALE_GREEN, hiltRgb: PALE_PINK },
  'TOY green + red handle': { ...TOY, tipRgb: GREEN, hiltRgb: RED, hiltLen: 0.27, grip: 0.23 },
  'TOY green, no hilt tape': { ...TOY, tipRgb: GREEN, bare: 'hilt' },
  'washed pink + green': { tipRgb: PALE_PINK, hiltRgb: PALE_GREEN },
  'salmon + green': { tipRgb: SALMON, hiltRgb: PALE_GREEN },
  'washed orange + green': { tipRgb: PALE_ORANGE, hiltRgb: PALE_GREEN },
  'salmon hilt at the fist': { hiltRgb: SALMON, tipRgb: PALE_GREEN, grip: 0.2 },
  'pale yellow + washed pink': { tipRgb: PALE_PINK, hiltRgb: PALE_YELLOW },
  'burnt out, coloured rim': { washed: 0.6, bandWidth: 0.2, hiltLen: 0.4, tipLen: 0.4 },
  'washed, warm light': { tipRgb: PALE_PINK, hiltRgb: PALE_GREEN, light: 'warm' },
  'washed, dim light': { tipRgb: PALE_PINK, hiltRgb: PALE_GREEN, light: 'dim' },
  'fist over half the band': { grip: 0.13 },
  'thin bands, 3 cm': { hiltLen: 0.12, tipLen: 0.12, bandWidth: 0.12, w: 640, h: 360 },
  'long bands, 15 cm': { hiltLen: 0.5, tipLen: 0.5, bandWidth: 0.12, length: 2 },
  'blue blade': { bladeRgb: [50, 90, 220] }, 'red blade': { bladeRgb: RED },
  'blue blade, orange grip': { bladeRgb: [50, 90, 220], gripRgb: [240, 120, 30] },
  'tilted +25': { tilt: 25 }, 'tilted -25': { tilt: -25 }, 'held beside': { beside: 0.5 },
  'colours reversed': { hiltRgb: PINK, tipRgb: GREEN },
  'long sword 2.4 u': { length: 2.4, u: 0.15 }, 'short sword 1.1 u': { length: 1.1 },
  'left hand, washed': { hand: 'left', tipRgb: PALE_PINK, hiltRgb: PALE_GREEN },
  'far away, 3.5 m': { u: 0.115, w: 640, h: 360, bandWidth: 0.12, hiltLen: 0.2, tipLen: 0.2 },
  'drift hue 15': { drift: wander(15, 0) }, 'drift chroma 40 %': { drift: wander(0, 0.4) },
  'washed, drift both': { tipRgb: PALE_PINK, hiltRgb: PALE_GREEN, drift: wander(15, 0.4) },
  'light down 60 %': { drift: t => ({ gain: 1 - 0.6 * Math.max(0, Math.sin(t * 0.8)) }) },
  'sword not hidden first': { noHide: true, tipRgb: PALE_PINK, hiltRgb: PALE_GREEN },
  'very steady hand': { tremor: 0.15, tipRgb: PALE_PINK, hiltRgb: PALE_GREEN },
};

describe('real toys and webcams', () => {
  for (const [k, c] of Object.entries(CONDITIONS)) it(k, () => {
    const r = trial(c);
    console.log(`${k.padEnd(26)} cal ${r.cal.padEnd(6)} ${r.calS.toFixed(1)} s  usable ${r.first.toFixed(2)} s  right ${(r.right * 100).toFixed(0)}%  wrong ${(r.wrong * 100).toFixed(0)}%  ${r.st.result ? `L ${r.st.result.profile.length.toFixed(2)} ${r.st.result.hilt.name}/${r.st.result.tip.name}` : JSON.stringify(r.st.zones ?? '')}`);
    expect(r.cal).toBe('done');
    expect(r.first).toBeLessThan(0.75);
    expect(r.right).toBeGreaterThan(0.85); expect(r.wrong).toBeLessThan(0.05);
  });
});
