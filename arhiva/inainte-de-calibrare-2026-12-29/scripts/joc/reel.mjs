#!/usr/bin/env node
/**
 * One short film from the films of the five levels: of each level its new idea explained, blocked and cut, and its best moment.
 *   for each n: node scripts/joc/play.mjs --level n --story 1 --master dir/master<n>.mkv --times dir/times<n>.json
 *   node scripts/joc/reel.mjs dir docs/demo/toate-nivelurile.mp4
 * Pieces are named by events of the fight, so they stay right when a level is filmed again.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** level, [event, which one (from 0, or from the end when negative), seconds after it] of the beginning and of the end */
const PIECES = [
  [1, ['say', 0, -0.2], ['blocked', 0, 0.9]], [1, ['say', 4, -0.1], ['cut', 0, 1]], [1, ['blocked', -1, -0.9], ['won', 0, 2.3]],
  [2, ['say', 2, -0.1], ['cut', 2, 0.9]], [2, ['blocked', -1, -1.9], ['won', 0, 2.9]],
  [3, ['say', 1, -0.1], ['cut', 1, 0.9]], [3, ['open', -3, -0.3], ['won', 0, 2.2]],
  [4, ['say', 1, -0.1], ['blocked', 1, 0.7]], [4, ['windup', -1, 0], ['won', 0, 2.3]],
  [5, ['say', 2, -0.1], ['holdEnd', 1, 0.5]], [5, ['open', -5, -0.3], ['won', 0, 7]],
];
const INSIDE = 0.3, BETWEEN = 0.6;                                // seconds of cross-fade inside a level / to the next one
const [dir, out] = process.argv.slice(2), times = {};
const at = (n, [type, i, plus]) => {
  times[n] ??= JSON.parse(readFileSync(join(dir, `times${n}.json`), 'utf8'));
  const e = times[n].events.filter((x) => x.type === type).at(i); if (!e) throw new Error(`level ${n}: no ${type} ${i}`);
  return Math.round(Math.min(times[n].secs - 0.1, e.s + plus) * 60) / 60;
};
const cuts = PIECES.map(([n, a, b]) => { const from = at(n, a); return { n, from, long: Math.round((at(n, b) - from) * 60) / 60 }; });
const input = cuts.flatMap((c) => ['-ss', c.from.toFixed(4), '-t', c.long.toFixed(4), '-i', join(dir, `master${c.n}.mkv`)]);
const f = cuts.map((_, i) => `[${i}:v]settb=1/60,setpts=PTS-STARTPTS,format=yuv420p[v${i}];[${i}:a]asetpts=PTS-STARTPTS[a${i}]`);
let v = 'v0', a = 'a0', total = cuts[0].long;
cuts.slice(1).forEach((c, k) => {
  const i = k + 1, d = c.n === cuts[k].n ? INSIDE : BETWEEN;
  f.push(`[${v}][v${i}]xfade=transition=fade:duration=${d}:offset=${(total - d).toFixed(4)}[x${i}]`, `[${a}][a${i}]acrossfade=d=${d}:c1=qsin:c2=qsin[y${i}]`);
  v = `x${i}`; a = `y${i}`; total += c.long - d;
});
f.push(`[${v}]fade=t=out:st=${(total - 0.5).toFixed(3)}:d=0.5[v]`, `[${a}]afade=t=out:st=${(total - 1).toFixed(3)}:d=1[a]`);
const p = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...input, '-filter_complex', f.join(';'), '-map', '[v]', '-map', '[a]', '-r', '60', '-c:v', 'libx264', '-crf', '19', '-maxrate', '3400k', '-bufsize', '6800k', '-preset', 'slow',
  '-pix_fmt', 'yuv420p', '-g', '120', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', resolve(out)], { stdio: 'inherit' });
if (p.status) process.exit(1);
let t = 0; for (const [i, c] of cuts.entries()) { console.log(`${t.toFixed(1).padStart(6)} s  level ${c.n}  ${c.from.toFixed(1)} + ${c.long.toFixed(1)} s`); t += c.long - (cuts[i + 1]?.n === c.n ? INSIDE : BETWEEN); }
console.log(`${total.toFixed(1)} s in all: ${resolve(out)}`);
