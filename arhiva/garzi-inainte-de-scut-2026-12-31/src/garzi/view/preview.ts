/**
 * The picture of the guards on chosen moments (development only). garzi-fx.html?…
 * A · one blow after another, answered by somebody who knows them all (../fake.ts):
 *   blow=low,high,thrust,slam,quake,spin,arrow,heavy   wind=1 (seconds)  from=-1|1  two=1  deg=-35  still=1 (nobody answers)  then=smash|legs|flank|return|special|none  charge=0..3
 * B · the real rules, played by the bot:  bot=good|kid|clumsy  round=0..3  seed=4
 * C · one act held still:  act=enter|idle|warn|strike|after|open|hurt|stunned|beaten  blow=slam (or guard=lance|hammer|bow)  k=0.5  by=smash  plates=3
 *     hero=move|dash|jump|duck|slash|raise|special|hurt|down|won  chance=smash|legs|flank|return|burst  len=1 (seconds of the act)
 * Live (default): keys: space = pause, N = one picture;  speed=0.5
 *   strip=12 from_=-1 to=1  a film strip; A: seconds around the touch of the first blow (at 0.5 + wind); B: around the n-th event mark=hit:special (type[:by | blow | answer | perfect]) n=1, or at=SECONDS
 *   cols=4 cell=640x360;  t=1.2 one picture of A or C at that moment;  aside=1
 *   LAB=http://127.0.0.1:5240/garzi-fx.html node scripts/act/shot.mjs "blow=slam&strip=12&t=1" a.png 1920 1080
 */
import { CLUMSY, GOOD, GuardsBot, KID } from '../bot.ts';
import { BLOWS, FakeFight, FAR, OWNER } from '../fake.ts';
import { Guards } from '../sim.ts';
import type { Blow, GuardAct, GuardsEvent, GuardsView, HeroAct, Kind, Riposte } from '../types.ts';
import { GuardsShow, missing } from './stage.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), STEP = 1 / 60;
interface Run { view: GuardsView; tick(dt: number): GuardsEvent[] }
function fake(): Run { return new FakeFight({ blows: (q.get('blow')?.split(',') as Blow[]) ?? BLOWS, wind: num('wind', 1), still: q.has('still'), then: (q.get('then') as Riposte) ?? null, from: num('from', 1) < 0 ? -1 : 1, two: q.has('two'), deg: num('deg', -35), hint: false, charge: num('charge', 1) }); }
function played(): Run { const skill = { good: GOOD, kid: KID, clumsy: CLUMSY }[q.get('bot')!] ?? GOOD, seed = num('seed', 4), g = new Guards({ seed, round: num('round', 0) as 0 }), b = new GuardsBot({ seed, skill }); let now = 1e6; g.start(now); return { view: g.view, tick(dt) { now += dt * 1000; for (const i of b.poll(now, g.view)) g.push(i); g.tick(now); return g.drain(); } }; }
/** One act, again and again, or stopped at k. */
function still(): Run {
  const act = (q.get('act') ?? 'idle') as GuardAct, blow = (q.get('blow')?.split(',')[0] ?? null) as Blow | null, kind = (q.get('guard') ?? (blow ? OWNER[blow] : 'lance')) as Kind, f = new FakeFight({ blows: [BLOWS.find((b) => OWNER[b] === kind)!], wind: 9, still: true, then: 'none', from: num('from', 1) < 0 ? -1 : 1, two: false, deg: num('deg', -35), hint: false, charge: num('charge', 1) }), v = f.view, len = num('len', 1.2); let t = 0, was = 0;
  return { view: v, tick(dt) {
    t += dt; v.time += dt; v.now += dt * 1000; const g = v.guards[0], h = v.hero, k = q.has('k') ? num('k', 0) : t / len % 1, d = num('d', FAR[kind]); g.act = act; g.k = k; g.since = k * len; g.blow = blow; g.left = act === 'warn' ? (1 - k) * len : 0; g.plates = num('plates', 3); g.hp = g.plates / 3; g.x = g.z = g.yaw = 0; g.hurt.by = (q.get('by') ?? 'flank') as Riposte; g.hurt.since = act === 'hurt' || act === 'beaten' ? k * len * 1000 : 9999; g.hurt.power = 0.9;
    h.act = (q.get('hero') ?? 'move') as HeroAct; h.k = k; h.since = k * num('hlen', 0.6); h.riposte = (q.get('by') as Riposte) ?? null; h.shield = q.has('shield'); h.x = 0; h.z = d; h.y = num('y', 0); h.yaw = Math.PI; if (q.has('chance')) v.chance = { what: q.get('chance') as Riposte, left: 1 - k, k: 1 - k }; const out: GuardsEvent[] = k < was && act === 'beaten' ? [{ type: 'retry' }] : []; was = k; return out;
  } };
}
const begin = q.has('bot') ? played : q.has('act') || q.has('hero') ? still : fake;
const is = (e: GuardsEvent, mark: string) => { const [type, of] = mark.split(':'); return e.type === type && (!of || 'by' in e && e.by === of || 'blow' in e && e.blow === of || 'answer' in e && (e.answer === of || of === 'perfect' && e.perfect)); };
const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, W = window as any;
const meshes = (s: GuardsShow) => { let n = 0, tri = 0; s.fx.root.traverseVisible((o) => { const m = o as any; if (m.isMesh) { n++; const g = m.geometry, c = g.index ? Math.min(g.index.count, g.drawRange.count) : g.attributes.position.count; tri += c / 3 * (g.instanceCount && g.instanceCount !== Infinity ? g.instanceCount : 1); } }); return { n, tri }; };

async function strip(n: number) {
  const [cw, ch] = (q.get('cell') ?? '640x360').split('x').map(Number), cols = num('cols', Math.ceil(Math.sqrt(n * 0.9))), out = document.querySelector<HTMLCanvasElement>('#strip')!, c = out.getContext('2d')!; let at = num('at', NaN);
  if (Number.isNaN(at)) { if (q.has('bot')) { const mark = q.get('mark') ?? 'hit', r = begin(); let left = num('n', 1); at = 0; for (let i = 1; i < 60 * 240 && left > 0; i++) for (const e of r.tick(STEP)) if (left > 0 && is(e, mark) && --left === 0) at = i * STEP; if (left > 0) throw new Error(`no ${mark}`); } else at = 0.5 + num('wind', 1); }
  canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`; const show = W.__show = new GuardsShow(canvas); await show.load({ hand: q.get('hand') === 'left' ? 'left' : 'right', rewards: (q.get('wear') ?? '').split(',').filter(Boolean) }); show.renderer.setPixelRatio(1); show.resize(); show.aside(q.has('aside'));
  out.width = cols * cw; out.height = Math.ceil(n / cols) * ch; out.style.display = 'block'; c.font = '14px monospace'; const from = num('from_', -1), to = num('to', 1), r = begin(), max = { calls: 0, tri: 0, fx: 0, fxTri: 0 }; let k = 0, i = 0, last = '';
  while (k < n) {
    const events = r.tick(STEP), t = ++i * STEP - at; for (const e of events) if (!['say', 'warn'].includes(e.type)) last = e.type; show.step(r.view, events, STEP); if (t + 0.004 < from + (to - from) * k / Math.max(1, n - 1)) continue;
    show.renderer.render(show.scene, show.view.camera); const s = show.cost, m = meshes(show); max.calls = Math.max(max.calls, s.calls); max.tri = Math.max(max.tri, s.triangles); max.fx = Math.max(max.fx, m.n); max.fxTri = Math.max(max.fxTri, m.tri);
    const x = k % cols * cw, y = Math.floor(k / cols) * ch, g = r.view.guards.find((g) => g.id === r.view.focus); c.drawImage(canvas, x, y, cw, ch); if (cw > 330) { c.fillStyle = '#0009'; c.fillRect(x, y, 260, 20); c.fillStyle = '#fff'; c.fillText(`${t.toFixed(2)}s ${g?.act} ${g?.blow ?? ''}/${r.view.hero.act} ${last}`, x + 4, y + 14); } k++;
  }
  canvas.style.display = 'none'; W.__stats = `most: ${max.calls} draw calls (effects ${max.fx}), ${max.tri} triangles (effects ${Math.round(max.fxTri)}); stand-ins: ${[...missing].join(' ') || 'none'}`;
}
async function live() {
  const show = W.__show = new GuardsShow(canvas); await show.load({ hand: q.get('hand') === 'left' ? 'left' : 'right', rewards: (q.get('wear') ?? '').split(',').filter(Boolean), onProgress: (k) => { info.textContent = `${Math.round(k * 100)}%`; } }); show.aside(q.has('aside')); addEventListener('resize', () => show.resize());
  let r = begin(), last = performance.now(), hold = false, one = false, n = 0; const run = () => { for (let t = num('t', 0); t > 0; t -= STEP) show.step(r.view, r.tick(STEP), STEP); }; if (q.has('t')) { run(); hold = true; one = true; }
  window.addEventListener('keydown', (e) => { if (e.key === ' ') hold = !hold; if (e.key === 'n') one = true; });
  const tell = () => { const s = show.cost, m = meshes(show); info.textContent = `${s.calls} calls (fx ${m.n})  ${s.triangles} triangles (fx ${Math.round(m.tri)})  gpu ${s.gpu?.toFixed(1) ?? '?'} ms  ratio ${s.ratio.toFixed(2)}${missing.size ? `  stand-ins: ${[...missing].join(' ')}` : ''}`; W.__stats = info.textContent; };
  const loop = () => { requestAnimationFrame(loop); const p = performance.now(), dt = Math.min(0.05, (p - last) / 1000) * num('speed', 1); last = p; if (hold) { if (one && !q.has('t')) show.step(r.view, r.tick(STEP), STEP); one = false; show.draw(); } else { const e = r.tick(dt); show.render(r.view, e, dt); if (r.view.state === 'lost' && r.view.hero.since > 2) { r = begin(); show.reset(); } } if (++n % 30 === 2) tell(); };
  loop(); tell();
}
(q.has('strip') ? strip(num('strip', 12)) : live()).then(() => { W.__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); W.__error = String(e?.message ?? e); });
