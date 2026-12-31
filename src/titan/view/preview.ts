/**
 * The picture of Spinarea on chosen moments, played by the real rules with a scripted player. titan-fx.html?…  (development only)
 *   threat=zap|crate|wave|tail|flea|fall   only this comes;  do=dash|left|jump|duck|shield|steal|cut|none   how the player answers (default: the right way);  lead=0.3 seconds before the touch
 *   show=raise|throw|tilt|over|lurch|final|won|intro|run|stand   moments that belong to no threat;  held=1..3 how much he throws;  deg=60 direction of blows
 *   part=0..2  mast=A..D  side=L|R  x=-3 (where he stands)  lean=0.15 (tilt)  seed=1  hand=left  wear=a,b  stand=1 (stand-ins instead of the art, to judge the effects alone)
 *   bot=…  the bot of src/titan/sim plays the whole way (when there is one)
 * Live (default): repeats; keys: space = pause, N = one picture.
 *   strip=12 from=-1.4 to=1 mark=strike:zap   a film strip: 12 pictures around the first event `type[:threat|mast|what]` (or at=SECONDS from the start); cols=4 cell=640x360; real=1 leaves the player's seconds between the pictures as they are
 *   LAB=http://127.0.0.1:5240/titan-fx.html node scripts/titan/shot.mjs "threat=zap&strip=12&t=1" a.png 1920 1080
 */
import { PLATE } from '../frame.ts';
import { Titan } from '../sim/sim.ts';
import type { ActInput, Intent, MastId, Side, ThreatId, TitanEvent, TitanView } from '../types.ts';
import { TitanStage } from './stage.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => q.has(k) ? Number(q.get(k)) : d, FRAME = 1000 / 60;
const threat = q.get('threat') as ThreatId | null, show = q.get('show') ?? (threat ? null : 'raise'), RIGHT: Record<ThreatId, string> = { zap: 'dash', crate: 'jump', wave: 'jump', tail: 'duck', flea: 'cut', fall: 'cut' };
/** Somebody who knows what is coming. */
class Script {
  private n = 0; private jumped = -9; private readonly how = q.get('do') ?? (threat ? RIGHT[threat] : 'none');
  poll(t: number, s: number, r: Titan): Intent[] {
    const v = r.view, i: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }; if (v.state !== 'play') return [i];
    const due = r.threats.soonest, lead = num('lead', this.how === 'jump' ? 0.36 : this.how === 'steal' ? 0.8 : this.how === 'shield' ? 0.4 : 0.3), near = due < lead, deg = num('deg', 60), held = num('held', 3), once = (k: number) => { if (this.n !== k) return false; this.n++; return true; };
    if (this.how === 'dash' || this.how === 'left') { if (near && once(0)) i.dash = { dir: this.how === 'left' ? -1 : 1, ago: 0 }; }
    else if (this.how === 'jump') { if (near && s - this.jumped > 0.9) { i.jump = { ago: 0 }; this.jumped = s; } } else if (this.how === 'duck') i.duck = near || due < 9 && due > 8 || v.threats.some((x) => x.kind === 'tail' && x.stage !== 'warn');
    else if (this.how === 'shield') i.shield = near || v.threats.some((x) => x.stage !== 'warn'); else if (this.how === 'steal') i.raise = near || v.storm.held > 0 && s < 9;
    else if (this.how === 'cut') { const f = v.threats.find((x) => x.kind === 'fall'), ready = f?.kind === 'fall' ? f.angle > num('angle', 0.45) : due < 0.32; if (ready && once(0)) i.slash = { degrees: num('deg', -35), power: 1, ago: 0 }; }
    if (show === 'raise' || show === 'throw' || show === 'lurch' || show === 'final' || show === 'won') { if (v.storm.held < held && this.n === 0 && s > 0.5) i.raise = true; else if (this.n === 0 && v.storm.held >= held) { i.raise = s < num('until', show === 'raise' ? 3.6 : 0); if (!i.raise && show !== 'raise') { this.n = 1; i.slash = { degrees: deg, power: 1, ago: 0 }; } } }
    if (show === 'lurch' || show === 'final' || show === 'won') { const f = v.threats.find((x) => x.kind === 'fall'); if (f?.kind === 'fall' && f.angle > num('angle', 0.6) && this.n === 1 && !(show === 'final' && s < 7)) { this.n = 2; i.slash = { degrees: -30, power: 1, ago: 0 }; } }
    if (show === 'run') { i.move = Math.floor(s / 1.6) % 2 ? -1 : 1; if (s % 1.6 < 0.018) i.dash = { dir: i.move as 1, ago: 0 }; }
    return [i];
  }
}
interface Run { rules: Titan; now: number; from: number; script: Script; bot: ActInput | null; made: number }
const bots = import.meta.glob<Record<string, unknown>>('../sim/bot.ts'); let makeBot: (() => ActInput) | null = null;
/** A fresh game, wound up to the moment where the chosen thing begins. */
function begin(): Run {
  const part = num('part', show === 'final' || show === 'won' ? 2 : threat === 'tail' ? 2 : threat === 'crate' || threat === 'wave' ? 1 : 0) as 0 | 1 | 2, rules = new Titan({ seed: num('seed', 1), hand: q.get('hand') === 'left' ? 'left' : 'right', part }); let now = 1e6; rules.start(now);
  if (!makeBot) {
    const d = rules.director as unknown as Record<string, unknown>; d.plan = d.floor = () => {}; if (show !== 'intro') { for (let i = 0; i < 600 && rules.view.state === 'intro'; i++) rules.tick(now += FRAME); rules.drain(); }
    rules.hero.x = num('x', 0); if (q.has('sky')) rules.storm.sky = num('sky', 1); if (show === 'lurch' || show === 'final' || show === 'won') for (const m of rules.masts.all) if (m.part === part) m.hp = 1;
    if (show === 'lurch' && part === 1) rules.masts.get('B').view.state = 'gone'; if (show === 'over') { rules.hero.x = PLATE.edge - 0.5; rules.tilt.lean(0.2); } if (q.has('lean') || show === 'tilt' || threat === 'crate') rules.tilt.lean(num('lean', threat === 'crate' && q.get('side') === 'R' ? -0.17 : 0.17));
  }
  return { rules, now, from: now, script: new Script(), bot: makeBot?.() ?? null, made: 0 };
}
function tick(r: Run, ms: number): TitanEvent[] {
  r.now += ms; const v = r.rules, s = (r.now - r.from) / 1000; if (r.bot) { for (const i of r.bot.poll(r.now, v.view as never)) v.push(i); }
  else {
    if (threat && !r.made && s > num('wait', threat === 'crate' ? 0.9 : 0.5)) { r.made = 1; const mast = (q.get('mast') ?? 'ABD'[v.part]) as MastId, side = (q.get('side') ?? (threat === 'crate' ? 'L' : 'R')) as Side; if (threat === 'fall') { v.masts.get(mast).hp = 0; v.masts.get(mast).view.state = 'dead'; } else v.threats.begin(threat, { mast, side }); if (q.has('twin')) v.threats.begin('zap', { mast, dx: num('twin', 2.7) }); }
    for (const i of r.script.poll(r.now, s, v)) v.push(i);
  }
  v.tick(r.now); return v.drain();
}
const is = (e: TitanEvent, mark: string) => { const [type, of] = mark.split(':'); return e.type === type && (!of || ['threat', 'mast', 'what', 'held', 'index', 'part'].some((k) => String((e as unknown as Record<string, unknown>)[k]) === of)); };

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, W = window as any;
const wear = () => ({ hand: q.get('hand') === 'left' ? 'left' as const : 'right' as const, rewards: (q.get('wear') ?? '').split(',').filter(Boolean) });
const MARK: Record<string, string> = { raise: 'catch:3', throw: 'throw', lurch: 'lurch', final: 'cut', won: 'cut', over: 'hurt', tilt: 'tilt', intro: 'none', run: 'none', stand: 'none' };
async function strip(n: number) {
  const mark = q.get('mark') ?? (q.has('bot') ? 'none' : threat ? (threat === 'flea' || threat === 'fall' ? 'cut' : threat === 'crate' || threat === 'tail' ? 'evade' : `strike:${threat}`) : MARK[show!] ?? 'none'), [cw, ch] = (q.get('cell') ?? '640x360').split('x').map(Number), cols = num('cols', Math.ceil(Math.sqrt(n * 0.9))), out = document.querySelector<HTMLCanvasElement>('#strip')!, g = out.getContext('2d')!;
  let at = num('at', NaN); if (Number.isNaN(at)) { const r = begin(), t0 = r.now; at = 0; for (let i = 0, found = false; i < 60 * 200 && !found && mark !== 'none'; i++) for (const e of tick(r, FRAME)) if (!found && is(e, mark)) { found = true; at = (r.now - t0) / 1000; } }
  canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`; const stage = W.__stage = new TitanStage(canvas); stage.renderer.setPixelRatio(1); await stage.load({ ...wear(), plain: q.has('stand') }); stage.resize();
  out.width = cols * cw; out.height = Math.ceil(n / cols) * ch; out.style.display = 'block'; g.font = '14px monospace';
  const from = num('from', -1.4), to = num('to', 1), r = begin(), t0 = r.now, max = { calls: 0, triangles: 0, fx: 0, fxT: 0, turn: 0 }; let k = 0, last = '', cpu = 0, frames = 0;
  while (k < n) {
    const events = tick(r, FRAME), v = r.rules.view, t = (r.now - t0) / 1000 - at; for (const e of events) if (!['say', 'warn'].includes(e.type)) last = e.type; const c0 = performance.now(); stage.step(v, events, FRAME / 1000); cpu += performance.now() - c0; frames++; max.turn = Math.max(max.turn, stage.view.turning);
    if (t + 0.004 >= from + (to - from) * k / Math.max(1, n - 1)) {
      stage.renderer.render(stage.scene, stage.view.camera); const c = stage.cost; max.calls = Math.max(max.calls, c.calls); max.triangles = Math.max(max.triangles, c.triangles); const f = weigh(stage); max.fx = Math.max(max.fx, f[0]); max.fxT = Math.max(max.fxT, f[1]);
      const x = k % cols * cw, y = Math.floor(k / cols) * ch; g.drawImage(canvas, x, y, cw, ch); g.fillStyle = '#0009'; if (cw > 330) { g.fillRect(x, y, 260, 20); g.fillStyle = '#fff'; g.fillText(`${t.toFixed(2)}s ${v.hero.act} ${v.threats.map((z) => `${z.kind}/${z.stage}`).join(' ')} ${last}`, x + 4, y + 14); } k++;
    }
  }
  canvas.style.display = 'none'; W.__stats = `most: ${max.calls} draw calls (effects ${max.fx}), ${max.triangles} triangles (effects ${Math.round(max.fxT)}); fastest turn ${max.turn.toFixed(2)} rad/s; ${(cpu / frames).toFixed(2)} ms a step`;
}
function weigh(stage: TitanStage) { let c = 0, n = 0; stage.fx.root.traverseVisible((o) => { const m = o as any; if (m.isMesh) { c++; n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3 * (m.geometry.instanceCount && Number.isFinite(m.geometry.instanceCount) ? m.geometry.instanceCount : 1); } }); return [c, n]; }
async function live() {
  const stage = W.__stage = new TitanStage(canvas); await stage.load({ ...wear(), plain: q.has('stand'), onProgress: (k) => { info.textContent = `${Math.round(k * 100)}%`; } });
  addEventListener('resize', () => stage.resize()); let r = begin(), last = performance.now(), hold = false, one = false, n = 0; W.__run = () => r;
  window.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === ' ') hold = !hold; if (e.key === 'n') one = true; }); const long = makeBot ? 1e9 : num('loop', 8) * 1000;
  stage.renderer.setAnimationLoop(() => {
    const p = performance.now(), ms = Math.min(50, p - last); last = p; if (hold && !one) return; one = false; const state: TitanView['state'] = r.rules.view.state;
    if (r.now - r.from > long || state === 'lost' || state === 'won' && makeBot && r.now - r.from > 1e6) { r = begin(); stage.fx.reset(); stage.view.snap(); }
    stage.render(r.rules.view, tick(r, ms), ms / 1000); if (++n % 30 === 0) { const c = stage.cost; info.textContent = `${c.calls} calls  ${c.triangles} triangles  gpu ${c.gpu?.toFixed(1) ?? '?'} ms  ratio ${c.ratio.toFixed(2)}`; }
  });
  W.__stats = 'live';
}
async function main() {
  if (q.has('bot')) {
    const m = await bots['../sim/bot.ts']?.() as Record<string, any> | undefined, Bot = m && Object.values(m).find((x) => typeof x === 'function' && /^class/.test(String(x))) as (new (o: unknown) => ActInput) | undefined; if (!Bot) throw new Error('src/titan/sim/bot.ts is not there yet');
    const skill = m![(q.get('bot') || 'good').toUpperCase()] ?? m!.GOOD; makeBot = () => new Bot({ seed: num('seed', 1), skill });
  }
  await (q.has('strip') ? strip(num('strip', 12)) : live());
}
main().then(() => { W.__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); W.__error = String(e?.message ?? e); });
