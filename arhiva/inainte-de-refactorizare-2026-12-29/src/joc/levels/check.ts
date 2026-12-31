/** Is a level humanly playable? Rules of thumb for a six-year-old, and a trial run with the bot. */
import type { Hand } from '../../track/types.ts';
import type { BattleView, Level, Stats, SwordSample } from '../types.ts';
import { Battle, DIR_DEG, TIMES, directed, undirected } from '../core/battle.ts';
import { Bot, type BotSkill } from '../core/bot.ts';

/** Seconds a level lasts when nothing goes wrong; about 1.1 s to see a plate and cut it. */
export function estimate(level: Level): number {
  let ms = TIMES.intro;
  for (const p of level.phases) {
    ms += TIMES.phase;
    for (const [i, b] of p.beats.entries()) {
      const next = p.beats[i + 1]?.kind;
      if (b.kind === 'say') ms += b.ms + TIMES.afterSay;
      else if (b.kind === 'rest') ms += b.ms;
      else if (b.kind === 'cut') ms += TIMES.stagger + b.dirs.length * (1100 + TIMES.cut) + TIMES.breath;
      // Blows in a row follow each other quickly, but not in level 1.
      else if (b.kind === 'block' && level.n > 1 && (next === 'block' || next === 'hold')) ms += b.windup + TIMES.pair;
      else ms += b.windup + (b.kind === 'hold' ? b.hold : 0) + TIMES.blocked + TIMES.breath;
    }
  }
  return ms / 1000;
}

/** Problems in plain words; empty = fine. */
export function checkLevel(level: Level): string[] {
  const out: string[] = [], least = level.n === 1 ? 1500 : 1100;
  let plates = 0, row = 0;
  level.phases.forEach((p, pi) => p.beats.forEach((b, bi) => {
    const say = (m: string) => out.push(`${level.id} ${p.id || pi + 1} #${bi + 1} ${b.kind}: ${m}`);
    if (b.kind === 'block' || b.kind === 'hold') {
      if (++row === 4) say('more than 3 blocks in a row without a rest, a cut or a line of speech');
      if (b.windup < least) say(`windup ${b.windup} ms, at least ${least}`);
      let line = b.line;
      if (b.kind === 'block' && b.turn) {
        line = b.turn.line;
        const left = b.windup * (1 - b.turn.at);
        if (left < 900) say(`${Math.round(left)} ms left after the turn, at least 900`);
      }
      if (![0, 45, 90, 135].some(g => undirected(line + 90, g) <= 10)) say(`guard ${(((line + 90) % 180) + 180) % 180} is not near 0, 45, 90 or 135`);
      if (b.kind === 'hold') {
        if (b.hold < 1000 || b.hold > 5000) say(`hold ${b.hold} ms, must be 1000..5000`);
        const speed = Math.abs(b.sweep) / b.hold * 1000;
        if (speed > 35) say(`line turns ${Math.round(speed)} deg/s, at most 35`);
      }
      return;
    }
    row = 0;
    if (b.kind === 'cut') {
      plates += b.dirs.length;
      if (!b.dirs.length) say('no directions');
      if (b.window < 1500) say(`window ${b.window} ms, at least 1500`);
      // The same way twice means carrying the sword all the way back first.
      for (let i = 1; i < b.dirs.length; i++) if (directed(DIR_DEG[b.dirs[i]], DIR_DEG[b.dirs[i - 1]]) < 1) say(`${b.dirs[i]} twice in a row cannot be linked`);
    } else if (b.kind === 'say') for (const l of ['ro', 'en'] as const) {
      if (!b.text[l].trim()) say(`no text in ${l}`);
      if ([...b.text[l]].length > 60) say(`${[...b.text[l]].length} characters in ${l}, at most 60`);
    }
  }));
  const s = estimate(level);
  if (s < 45 || s > 150) out.push(`${level.id}: about ${Math.round(s)} s, must be 45..150`);
  if (plates < 3 || plates > 14) out.push(`${level.id}: ${plates} plates, must be 3..14`);
  return out;
}

/** Plays the level to the end at 30 fps, every sample arriving 60 ms after its capture. Retries up to 5 times when lost. */
export function simulate(level: Level, skill: BotSkill, seed: number, hand: Hand = 'right'): { state: BattleView['state']; seconds: number; stats: Stats } {
  const t0 = 1e6, battle = new Battle(level, { hand }), bot = new Bot({ hand, seed, skill }), late: SwordSample[] = [];
  let now = t0, tries = 0;
  battle.start(now);
  for (let i = 1; now - t0 < 900_000; i++) {
    now = t0 + i * 1000 / 30;
    late.push(...bot.poll(now, battle.view));
    while (late.length && late[0].t + 60 <= now) battle.push(late.shift()!);
    battle.tick(now); battle.drain();
    const { state } = battle.view;
    if (state === 'won') break;
    if (state === 'lost') { if (tries++ >= 5) break; battle.retry(now); }
  }
  const v = battle.view;
  return { state: v.state, seconds: (now - t0) / 1000, stats: v.stats };
}
