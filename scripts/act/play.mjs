#!/usr/bin/env node
/**
 * Plays the demo of the action level (level 4) in Chromium, in real time, and tells how it went. Made from scripts/joc/play.mjs.
 *   node scripts/act/play.mjs [--seed n] [--skill good|kid|clumsy] [--phase 0..2] [--shots dir] [--every ms] [--strips "strike:stab,hurt"] [--video file.mp4] [--lang ro|en] [--level 5: the dragon instead] [--page __duel: the page JOC=http://…/duel.html instead] [--size 1280x720] [--dpr 2] [--for seconds]
 *     [--story 1]  starts at the story card   [--retry 1]  goes on after losing   [--query "rewards=all"]   [--mb 24]  size limit of the film   [--master file.mkv]  the same film almost without loss   [--times file.json]  events in seconds of the film
 *   --strips  for each event `type[:attack or part]` (its first three times): 12 pictures from 0.7 s before to 0.7 s after it in one file, in --shots
 * Pictures and film come from the frames Chromium itself sends (CDP screencast), so taking them does not stop the game: a picture shows the
 * exact moment. They cost a little speed; run without --shots and --video to measure fps.
 * The film has the sound of the fight (ActAudio.tap() -> MediaRecorder). A short 12 kHz tone, written only into the recording at a known time just before and just
 * after the film, tells where the pictures belong in the sound; both tones lie outside the film.
 * Exit code 1: page errors, requests outside, or the fight was not won.
 */
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { chromiumPath } from '../browser.mjs';

const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; i += 2) opt[args[i].replace(/^--/, '')] = args[i + 1];
const [W, H] = (opt.size ?? '1280x720').split('x').map(Number), n = Number(opt.level ?? 4), base = process.env.JOC ?? 'http://127.0.0.1:5240/joc.html';
const url = `${base}?level=${n}&boss=1&mode=demo${opt.story ? '' : '&auto=1'}&lang=${opt.lang ?? 'ro'}${['phase', 'seed', 'skill'].map((k) => (opt[k] ? `&${k}=${opt[k]}` : '')).join('')}${opt.query ? `&${opt.query}` : ''}`;
const film = !!(opt.shots || opt.video || opt.master), sound = !!(opt.video || opt.master), keep = film ? mkdtempSync(join(tmpdir(), 'act-')) : '', frames = [], errors = [], outside = [];

const browser = await chromium.launch({ executablePath: chromiumPath(), args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(opt.dpr ?? 1) });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /THREE\.|model "/.test(m.text())) errors.push(`${m.type()}: ${m.text()}`); });
  page.on('requestfailed', (r) => errors.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  page.on('request', (r) => { const u = new URL(r.url()); if (/^(http|ws)/.test(u.protocol) && u.host !== new URL(base).host) outside.push(r.url()); });
  // Another page with the same handle for tests: --page __duel with JOC=…/duel.html
  if (opt.page) await page.addInitScript((k) => Object.defineProperty(window, '__joc', { get: () => { const d = window[k]; return d && { get view() { return d.view; }, get events() { return d.events; }, get frames() { return d.frames; }, get info() { return typeof d.info === 'function' ? d.info() : d.info; }, get screen() { return d.card; }, get audio() { return d.audio; } }; } }), opt.page);
  const started = Date.now();
  await page.goto(url, { timeout: 30_000 });
  await page.waitForFunction((story) => (story ? window.__joc?.screen === 'story' && window.__joc.info.built === 'act' : window.__joc?.view), !!opt.story, { timeout: 60_000 });
  const load = Date.now() - started; let cdp = null, tones = null;
  if (sound) { tones = [await page.evaluate(listen)]; await page.waitForTimeout(450); }
  if (film) {
    cdp = await page.context().newCDPSession(page);
    cdp.on('Page.screencastFrame', (f) => {
      void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
      const file = join(keep, `${String(frames.length).padStart(6, '0')}.jpg`);
      writeFileSync(file, Buffer.from(f.data, 'base64')); frames.push({ at: f.metadata.timestamp * 1000, file });
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  }
  const limit = Date.now() + Number(opt.for ?? 420) * 1000, events = new Map(), peak = { calls: 0, triangles: 0, gpu: 0, sources: 0 }, tri = [];
  let view, info, over = 0;
  while (Date.now() < limit) {
    await page.waitForTimeout(250);
    const s = await page.evaluate(() => { const j = window.__joc, v = j.view; return { v: v && { state: v.state, phase: v.phase, hearts: (v.hero ?? v.flyer).hearts, stats: { ...v.stats } }, events: j.events, info: j.info, screen: j.screen }; });
    for (const e of s.events) events.set(`${e.t}${e.type}`, e);
    view = s.v ?? view; info = s.info; peak.calls = Math.max(peak.calls, info.calls); peak.triangles = Math.max(peak.triangles, info.triangles); peak.gpu = Math.max(peak.gpu, info.gpu ?? 0); peak.sources = Math.max(peak.sources, info.sources ?? 0); if (s.v) tri.push(info.triangles);
    if (s.screen === 'won' || (s.v?.state === 'won' && !opt.story)) { over ||= Date.now(); if (Date.now() - over > 6000) break; }       // the end and its card are in the film too
    if (s.v?.state === 'lost' && !opt.retry) break;
    if (opt.retry && s.screen === 'lost') await page.keyboard.press('Enter');
  }
  if (cdp) await cdp.send('Page.stopScreencast');
  frames.sort((a, b) => a.at - b.at);                                             // after a stall two pictures may come in the wrong order
  let heard = null;
  if (sound) { const last = await page.evaluate(silence); tones.push(last.tone); heard = join(keep, 'sound.webm'); writeFileSync(heard, Buffer.from(last.data, 'base64')); }
  const ms = (await page.evaluate(() => window.__joc.frames)).slice(30).sort((a, b) => a - b), pct = (p) => ms.length ? Math.round(10000 / ms[Math.min(ms.length - 1, Math.floor(ms.length * p))]) / 10 : 0;
  const list = [...events.values()], count = {};
  for (const e of list) count[e.type] = (count[e.type] ?? 0) + 1;
  console.log(`fight: ${view?.state}  ${(view?.stats.seconds ?? 0).toFixed(1)} s  loaded in ${(load / 1000).toFixed(1)} s  hearts ${view?.hearts}  ${JSON.stringify(view?.stats)}`);
  console.log(`  events ${JSON.stringify(count)}`);
  console.log(`  fps: median ${pct(0.5)}, worst 5% ${pct(0.95)}, worst 1% ${pct(0.99)}, longest picture ${Math.round(ms.at(-1) ?? 0)} ms${film ? ' (while filming)' : ''}`);
  console.log(`  peak ${peak.triangles} triangles (median ${tri.sort((a, b) => a - b)[tri.length >> 1]}), ${peak.calls} draw calls, gpu ${peak.gpu.toFixed(1)} ms, ${peak.sources} sounds; ${JSON.stringify(info)}`);
  console.log(`  page errors: ${errors.length ? `\n    ${[...new Set(errors)].slice(0, 12).join('\n    ')}` : 'none'}\n  outside requests: ${outside.length ? [...new Set(outside)].join(' ') : 'none'}`);
  if (errors.length || outside.length || (view?.state !== 'won' && !opt.for)) code = 1;
  if (film && frames.length) {
    const near = (at) => frames.reduce((a, b) => (Math.abs(b.at - at) < Math.abs(a.at - at) ? b : a));
    if (opt.shots) {
      const dir = resolve(opt.shots), seen = {}; mkdirSync(dir, { recursive: true });
      const put = (name, at) => copyFileSync(near(at).file, join(dir, `${name}.jpg`));
      const want = { warn: 0.75, strike: 30, evade: 60, hurt: 120, hit: 60, stuck: 400, stun: 500, break: 900, epic: 300, reflect: 100, absorb: 60, dash: 150, jump: 330, duck: 200, raise: 200, phase: 900, say: 700, final: 900, won: 1500, shieldBreak: 100 };
      const name = (e) => `${e.type}${e.attack ?? e.part ?? e.why ?? ''}`;
      if (list[0]) put('00000-start', list[0].at + 300);
      for (const e of list) {
        const d = want[e.type]; if (d === undefined) continue;
        const k = seen[name(e)] = (seen[name(e)] ?? 0) + 1;
        if (k > 2) continue;
        put(`${String(Math.round(e.t / 10)).padStart(5, '0')}-${name(e)}-${k}`, e.at + (e.type === 'warn' ? e.seconds * 1000 * d : d));
      }
      for (const what of (opt.strips ?? '').split(',').filter(Boolean)) {
        const [type, of] = what.split(':');
        list.filter((e) => e.type === type && (!of || [e.attack, e.part, e.why].includes(of))).slice(0, 3).forEach((e, i) => {
          const files = Array.from({ length: 12 }, (_, k) => near(e.at - 700 + k * 1400 / 11).file);
          files.forEach((f, k) => copyFileSync(f, join(keep, `strip-${String(k).padStart(2, '0')}.jpg`)));
          ffmpeg(['-i', join(keep, 'strip-%02d.jpg'), '-vf', 'scale=640:-1,tile=4x3', '-frames:v', '1', join(dir, `strip-${what.replace(':', '-')}-${i + 1}.jpg`)]);
        });
      }
      copyFileSync(frames.at(-1).file, join(dir, '9999-card.jpg'));
      if (opt.every) for (let at = frames[0].at, i = 0; at < frames.at(-1).at; at += Number(opt.every), i++) put(`every-${String(i).padStart(3, '0')}`, at);
      console.log(`  pictures in ${dir}`);
    }
    if (sound) {
      const secs = (frames.at(-1).at - frames[0].at) / 1000, gaps = frames.slice(1).map((f, i) => f.at - frames[i].at), zero = frames[0].at;
      console.log(`  film: ${secs.toFixed(1)} s, ${(frames.length / secs).toFixed(1)} real pictures a second, longest gap ${Math.round(Math.max(...gaps))} ms, ${gaps.filter((g) => g > 40).length} gaps over 40 ms`);
      const wav = await soundtrack(heard, tones, zero, secs), size = Number(opt.mb ?? 24) * 8e6 / secs / 1000 - 168;      // kbit/s left for the picture
      const x264 = ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '120'], aac = ['-c:a', 'aac', '-b:a', '160k'], meta = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];
      const bt709 = ['-vf', 'scale=out_color_matrix=bt709:out_range=tv'], master = opt.master ? resolve(opt.master) : join(keep, 'master.mkv');
      mkdirSync(dirname(master), { recursive: true });
      await pictures(frames, secs, ['-i', wav, ...bt709, ...x264, ...meta, '-crf', '12', '-preset', 'veryfast', '-c:a', 'pcm_s16le', '-shortest', master]);
      if (opt.video) {
        const out = resolve(opt.video), end = [...aac, '-movflags', '+faststart', out]; mkdirSync(dirname(out), { recursive: true });
        ffmpeg(['-i', master, ...x264, ...meta, '-crf', '20', '-preset', 'slow', ...end]);
        if (statSync(out).size > Number(opt.mb ?? 24) * 1e6) {
          const two = (n) => [...x264, ...meta, '-b:v', `${Math.floor(size * 0.97)}k`, '-preset', 'slow', '-pass', String(n), '-passlogfile', join(keep, 'pass')];
          ffmpeg(['-i', master, ...two(1), '-an', '-f', 'null', '-']); ffmpeg(['-i', master, ...two(2), ...end]);
        }
        console.log(`  film ${out}: ${(statSync(out).size / 1e6).toFixed(1)} MB`);
      }
      if (opt.times) writeFileSync(resolve(opt.times), JSON.stringify({ secs, tones, at: frames.map((f) => Math.round((f.at - zero) * 10) / 10), events: list.map(({ at, t, ...e }) => ({ s: Math.round(at - zero) / 1000, ...e })) }, null, 1));
    }
  }
} catch (e) { code = 1; console.error(e); if (errors.length) console.error([...new Set(errors)].join('\n')); }
finally { await browser.close(); if (keep) rmSync(keep, { recursive: true, force: true }); }

// ───────────────────────── sound (the first two run in the page)
/** Starts recording and gives the time (epoch ms) of a tone that only the recording hears. */
async function listen() {
  const a = window.__joc.audio; a.unlock();
  const stream = a.tap(), { ctx } = a;
  while (ctx.state !== 'running') await new Promise((r) => setTimeout(r, 10));
  await new Promise((r) => setTimeout(r, 600));                                    // its clock jumps once when the loudspeaker starts
  const rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 }), parts = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  const tone = async () => {
    // The clock of the sound moves in small steps: the largest lead over many looks is the true one.
    let lead = -Infinity; for (let i = 0; i < 30; i++) { lead = Math.max(lead, ctx.currentTime * 1000 - performance.now()); await new Promise((r) => setTimeout(r, 3)); }
    const at = ctx.currentTime + 0.12, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 12000; g.gain.value = 0.25; o.connect(g).connect(a.film); o.start(at); o.stop(at + 0.03);
    // The recording is taken before the loudspeaker; who sits in front of the laptop hears it a little later, and so does who watches the film.
    return performance.timeOrigin + at * 1000 - lead + (ctx.baseLatency + (ctx.outputLatency || 0)) * 1000;
  };
  await new Promise((r) => { rec.onstart = r; rec.start(1000); });
  window.__rec = { rec, parts, tone };
  return tone();
}
async function silence() {
  const { rec, parts, tone } = window.__rec, at = await tone();
  await new Promise((r) => setTimeout(r, 400));
  await new Promise((r) => { rec.onstop = r; rec.stop(); });
  const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()); let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { tone: at, data: btoa(text) };
}
function ffmpeg(a) { const p = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' }); if (p.status) throw new Error(`ffmpeg ${p.status}`); }
/** Finds the two tones and cuts out the part that belongs to the pictures. */
async function soundtrack(file, tones, zero, secs) {
  const raw = join(keep, 'sound.f32'), wav = join(keep, 'sound.wav'), R = 48000;
  ffmpeg(['-i', file, '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', String(R), '-f', 'f32le', raw]);
  const b = readFileSync(raw), x = new Float32Array(b.buffer, b.byteOffset, b.length >> 2), N = 240, w = 2 * Math.PI * 12000 / R;
  const power = (i) => { let re = 0, im = 0; for (let k = 0; k < N; k++) { re += x[i + k] * Math.cos(w * k); im += x[i + k] * Math.sin(w * k); } return Math.hypot(re, im) / N * 2; };
  const find = (from, to) => {
    let max = 0; const p = []; for (let i = Math.max(0, from); i + N < Math.min(x.length, to); i += 24) { p.push([i, power(i)]); max = Math.max(max, p.at(-1)[1]); }
    if (max < 0.05) throw new Error('no tone in the recording');
    return (p.find(([, v]) => v > max / 2)[0] + N / 2) / R * 1000;                 // half of the window is in the tone: its beginning
  };
  const first = find(0, 1.2 * R), last = find(x.length - 1.2 * R, x.length), drift = (last - first) - (tones[1] - tones[0]), from = first + zero - tones[0];
  console.log(`  sound: tone found at ${first.toFixed(1)} ms, clocks differ by ${drift.toFixed(1)} ms at the end`);
  if (Math.abs(drift) > 25) { console.log('  sound: OUT OF STEP'); code = 1; }
  ffmpeg(['-i', file, '-af', `aresample=async=1:first_pts=0,atrim=start=${(from / 1000).toFixed(4)}:duration=${secs.toFixed(3)},asetpts=PTS-STARTPTS`, '-ar', String(R), '-ac', '2', wav]);
  return wav;
}
/** Pictures at an even 60 a second: each tick gets the picture that was on the screen nearest to it. */
async function pictures(frames, secs, rest) {
  const p = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '60', '-i', '-', ...rest], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => { p.on('error', no); p.on('exit', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())); });
  p.stdin.on('error', () => {});
  let i = 0, had = -1, data = null, twice = 0; const zero = frames[0].at, ticks = Math.floor(secs * 60);
  for (let k = 0; k < ticks; k++) {
    const at = zero + k * 1000 / 60;
    while (i + 1 < frames.length && Math.abs(frames[i + 1].at - at) <= Math.abs(frames[i].at - at)) i++;
    if (i !== had) { data = readFileSync(frames[i].file); had = i; } else twice++;
    if (!p.stdin.write(data)) await new Promise((r) => p.stdin.once('drain', r));
  }
  p.stdin.end(); await done;
  console.log(`  film: ${ticks} pictures at 60 a second, ${twice} of them shown twice`);
}
process.exit(code);
