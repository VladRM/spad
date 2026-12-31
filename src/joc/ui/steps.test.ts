import { expect, test } from 'vitest';
import { mirrorLevel } from '../core/battle.ts';
import { LEVELS } from '../levels/index.ts';
import type { Beat } from '../types.ts';
import { upcoming } from '../../comun/ui/dom.ts';
import { pickVoice } from './voice.ts';

const say = (who: 'helper' | 'enemy'): Beat => ({ kind: 'say', who, text: { ro: '', en: '' }, ms: 1000 });
const block = (line: number): Beat => ({ kind: 'block', attack: 'beam', line, windup: 2000 });

test('the drawings in a bubble: up to the next speech or through the first cut', () => {
  const beats: Beat[] = [say('helper'), block(0), say('helper'), { kind: 'rest', ms: 500 }, block(90), { kind: 'cut', dirs: ['left', 'right'], window: 3000 }, block(45)];
  expect(upcoming(beats, 0)).toEqual([{ kind: 'block', line: 0 }]);
  expect(upcoming(beats, 2)).toEqual([{ kind: 'block', line: 90 }, { kind: 'cut', dir: 'left' }, { kind: 'cut', dir: 'right' }]);
  expect(upcoming([{ kind: 'block', attack: 'bolt', line: 0, windup: 2000, turn: { line: 90, at: 0.5 } }, { kind: 'hold', attack: 'fire', line: 90, windup: 2000, hold: 2000, sweep: -45 }], -1))
    .toEqual([{ kind: 'block', line: 90, from: 0 }, { kind: 'block', line: 90, sweep: -45 }]);
});
test('every line of the helper has a drawing, for both hands', () => {
  for (const l of LEVELS) for (const m of [l, mirrorLevel(l)]) for (const p of m.phases) p.beats.forEach((b, i) => { if (b.kind === 'say' && b.who === 'helper') expect(upcoming(p.beats, i).length, `${l.id}/${p.id}: ${b.text.ro}`).toBeGreaterThan(0); });
});
test('voices: only those of this computer, in the right language, no joke voices first', () => {
  const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false });
  const all = [v('Albert', 'en-US'), v('Google română', 'ro-RO', false), v('Samantha', 'en-US'), v('Ioana', 'ro-RO')];
  expect(pickVoice(all, 'ro')?.name).toBe('Ioana'); expect(pickVoice(all, 'en')?.name).toBe('Samantha');
  expect(pickVoice(all.slice(0, 3), 'ro')).toBeNull();
});
