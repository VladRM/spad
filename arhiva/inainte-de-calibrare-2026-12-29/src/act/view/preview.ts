/**
 * The picture of the fight on chosen moments, played by the real rules with a scripted player. act-fx.html?…  (development only)
 *   attack=stab|sweep|wave|roll|bolt|charge|claw   the boss does only this;  do=dash|left|jump|duck|shield|reflect|none   how the player answers (default: the right way)
 *   lead=0.2   seconds before the blow at which he dashes or ducks (late = perfect)
 *   then=slash|epic|none   what he does with the opening;  phase=0..2  seed=1  hand=left  wear=a,b
 *   rel=1.4   the first attack finds the hero this far round (radians, + = at the side R)
 *   show=intro|break|final|won|run|combo|raise     moments that belong to no attack (weak batteries, a running hero, …)
 *   bot=good|kid|clumsy   the bot plays a whole fight instead
 * Live (default): repeats; keys: space = pause, N = one picture.
 *   strip=12 from=-1.4 to=1 mark=strike:stab   a film strip: 12 pictures around the first event `type[:attack]` (or at=SECONDS from the start); cols=4 cell=640x360
 *   LAB=http://127.0.0.1:5240/act-fx.html node scripts/act/shot.mjs "attack=stab&strip=12&t=1" a.png 1920 1080
 */
import { ActBot, CLUMSY, GOOD, KID } from '../sim/bot.ts';
import { Fight } from '../sim/sim.ts';
import { ATTACK } from '../sim/tuning.ts';
import type { ActEvent, ActInput, ActView, AttackId, Intent } from '../types.ts';
import { ActStage } from './stage.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => q.has(k) ? Number(q.get(k)) : d, FRAME = 1000 / 60;
const show = q.get('show'), attack = (q.get('attack') ?? (show ? null : 'stab')) as AttackId | null;
const RIGHT: Record<AttackId, string> = { stab: 'dash', sweep: 'duck', wave: 'jump', roll: 'jump', bolt: 'reflect', charge: 'dash', claw: 'left' };

/** Somebody who knows what is coming. */
class Script implements ActInput {
  readonly kind = 'bot'; private from = NaN; private next = 0; private n = 0; private jumped = 0; private readonly answer: string; private readonly then: string;
  constructor() { this.answer = q.get('do') ?? (attack ? RIGHT[attack] : 'none'); this.then = q.get('then') ?? (show === 'raise' || show === 'final' || show === 'won' ? 'epic' : 'slash'); }
  start() { return Promise.resolve(); } stop() {}
  poll(t: number, v: ActView): Intent[] {
    const i: Intent = { t, lean: 0, move: 0, duck: false, shield: false, raise: false, dash: null, jump: null, slash: null, sword: null, trouble: null }; if (v.state !== 'fight') return [i];
    if (Number.isNaN(this.from)) this.from = t; const a = v.boss.attack, s = (t - this.from) / 1000, how = this.answer, warn = a?.stage === 'warn', left = warn ? a.left : 9;
    if (show === 'run') { i.move = Math.floor(s / 2.4) % 2 ? -1 : 1; if (s % 2.4 < 0.02) i.dash = { dir: i.move as 1, ago: 0 }; }
    if (how === 'dash' || how === 'left') { const dir = how === 'left' ? -1 : 1; if (left < num('lead', 0.4) && this.next < t) { i.dash = { dir, ago: 0 }; this.next = t + 700; } if (this.next > t && this.next - t < 640 && this.next - t > 200) i.move = dir; }
    if (how === 'duck') i.duck = left < num('lead', 0.35) || a?.stage === 'hit' && a.id === 'sweep';
    if (how === 'shield') i.shield = left < 0.5 || a?.stage === 'hit' || v.hazards.some((h) => h.kind === 'bolt' && !h.mine);
    if (how === 'reflect') i.shield = v.hazards.some((h) => h.kind === 'bolt' && !h.mine && Math.hypot(h.x - v.hero.x, h.z - v.hero.z) < 2.6);
    if (how === 'jump' && t > this.jumped) for (const h of v.hazards) { const d = h.kind === 'ring' ? Math.hypot(h.x - v.hero.x, h.z - v.hero.z) - h.r : h.kind === 'barrel' ? Math.hypot(h.x - v.hero.x, h.z - v.hero.z) : 99; if (d > 0 && d < (h.kind === 'ring' ? ATTACK.ringSpeed : ATTACK.barrelSpeed) * 0.34) { i.jump = { ago: 0 }; this.jumped = t + 800; } }
    const free = !a && (['stuck', 'open', 'stunned'].includes(v.boss.act) && v.boss.since > 0.35 || show === 'combo' || show === 'break' || v.boss.act === 'final' && v.boss.since > 0.8 || show === 'raise' && s > 0.5);
    if (free && this.then === 'slash' && t > this.next && t - this.jumped > -500) { i.slash = { degrees: [-40, -145, 80][this.n++ % 3], power: 0.8, ago: 0 }; this.next = t + 420; }
    if (this.then === 'epic' && free) { if (!this.n) { this.n = 1; this.next = t + 1100; } i.raise = t < this.next; if (t >= this.next && this.n === 1) { this.n = 2; i.slash = { degrees: -90, power: 1, ago: 0 }; } }
    return [i];
  }
}
interface Run { fight: Fight; input: ActInput; now: number }
/** A fresh fight, wound up to the moment where the chosen thing begins. */
function begin(): Run {
  const phase = num('phase', show === 'final' || show === 'won' ? 2 : 0) as 0 | 1 | 2, fight = new Fight({ seed: num('seed', 1), hand: q.get('hand') === 'left' ? 'left' : 'right', phase }), skill = { good: GOOD, kid: KID, clumsy: CLUMSY }[q.get('bot') ?? ''];
  const input = skill ? new ActBot({ seed: num('seed', 1), skill }) : new Script(); let now = 1e6; fight.start(now);
  if (!skill) {
    const d = fight.director; if (attack) d.next = () => { d.drop(); return attack; }; else (fight.boss as unknown as { start(): void }).start = () => {};
    if (show !== 'intro') { for (let i = 0; i < 1200 && fight.view.state === 'intro'; i++) fight.tick(now += FRAME); fight.drain(); }
    if (show === 'break') { fight.boss.parts.batteryR = 0.12; fight.boss.yaw = fight.hero.theta - 1.5; } if (show === 'combo') fight.boss.yaw = fight.hero.theta - 1.5; if (show === 'final' || show === 'won') { d.stand = 2; fight.boss.parts.core = 0.01; fight.boss.cleft(); }          // the last stand is behind him, or the core would be filled up for it
    if (q.has('rel')) { fight.boss.yaw = fight.hero.theta - num('rel', 0); fight.boss.calm = 0; }
    if (show === 'raise' || q.get('then') === 'epic') fight.hero.gain(1); if (show === 'won') for (let i = 0; i < 600 && fight.boss.act !== 'final'; i++) fight.tick(now += FRAME);
  }
  return { fight, input, now };
}
function tick(r: Run, ms: number): ActEvent[] { r.now += ms; for (const i of r.input.poll(r.now, r.fight.view)) r.fight.push(i); r.fight.tick(r.now); return r.fight.drain(); }
const is = (e: ActEvent, mark: string) => { const [type, of] = mark.split(':'); return e.type === type && (!of || 'attack' in e && e.attack === of || 'part' in e && e.part === of || 'why' in e && e.why === of); };

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, info = document.querySelector<HTMLElement>('#info')!, W = window as any;
async function strip(n: number) {
  const mark = q.get('mark') ?? (attack ? `strike:${attack}` : 'none'), [cw, ch] = (q.get('cell') ?? '640x360').split('x').map(Number), cols = num('cols', Math.ceil(Math.sqrt(n * 0.9))), out = document.querySelector<HTMLCanvasElement>('#strip')!, g = out.getContext('2d')!;
  let at = num('at', NaN); if (Number.isNaN(at)) { const r = begin(), t0 = r.now; at = 0; for (let i = 0, found = false; i < 60 * 200 && !found; i++) { for (const e of tick(r, FRAME)) if (!found && is(e, mark)) { found = true; at = (r.now - t0) / 1000; } } }
  canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`; const stage = W.__stage = new ActStage(canvas); stage.renderer.setPixelRatio(1); await stage.load({ hand: q.get('hand') === 'left' ? 'left' : 'right', rewards: (q.get('wear') ?? '').split(',').filter(Boolean) }); stage.resize();
  out.width = cols * cw; out.height = Math.ceil(n / cols) * ch; out.style.display = 'block'; g.font = '14px monospace';
  const from = num('from', -1.4), to = num('to', 1), r = begin(), t0 = r.now, max = { calls: 0, triangles: 0, fx: 0 }; let k = 0, last = '';
  while (k < n) {
    const events = tick(r, FRAME), t = (r.now - t0) / 1000 - at; for (const e of events) if (!['say', 'warn'].includes(e.type)) last = e.type; stage.step(r.fight.view, events, FRAME / 1000);
    if (t + 0.004 >= from + (to - from) * k / Math.max(1, n - 1)) {
      stage.renderer.render(stage.scene, stage.view.camera); const c = stage.cost; max.calls = Math.max(max.calls, c.calls); max.triangles = Math.max(max.triangles, c.triangles); let fx = 0; stage.fx.root.traverseVisible((o) => { if ((o as { isMesh?: boolean }).isMesh) fx++; }); max.fx = Math.max(max.fx, fx);
      const x = k % cols * cw, y = Math.floor(k / cols) * ch; g.drawImage(canvas, x, y, cw, ch); g.fillStyle = '#0009'; if (cw > 330) { g.fillRect(x, y, 250, 20); g.fillStyle = '#fff'; g.fillText(`${t.toFixed(2)}s ${r.fight.view.boss.act}/${r.fight.view.hero.act} ${last}`, x + 4, y + 14); } k++;
    }
  }
  canvas.style.display = 'none'; W.__stats = `most: ${max.calls} draw calls (effects ${max.fx}), ${max.triangles} triangles`;
}
async function live() {
  const stage = W.__stage = new ActStage(canvas); await stage.load({ hand: q.get('hand') === 'left' ? 'left' : 'right', rewards: (q.get('wear') ?? '').split(',').filter(Boolean), onProgress: (k) => { info.textContent = `${Math.round(k * 100)}%`; } });
  addEventListener('resize', () => stage.resize()); let r = begin(), last = performance.now(), hold = false, one = false, n = 0; W.__run = () => r;
  window.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === ' ') hold = !hold; if (e.key === 'n') one = true; }); const long = q.has('bot') ? 1e9 : num('loop', attack ? 9 : 7) * 1000; let from = r.now;
  stage.renderer.setAnimationLoop(() => {
    const p = performance.now(), ms = Math.min(50, p - last); last = p; if (hold && !one) return; one = false;
    if (r.now - from > long || r.fight.view.state === 'won' && r.now - from > long || r.fight.view.state === 'lost') { r = begin(); from = r.now; stage.fx.reset(); stage.view.snap(); }
    stage.render(r.fight.view, tick(r, ms), ms / 1000); if (++n % 30 === 0) { const c = stage.cost; info.textContent = `${c.calls} calls  ${c.triangles} triangles  gpu ${c.gpu?.toFixed(1) ?? '?'} ms  ratio ${c.ratio.toFixed(2)}`; }
  });
  W.__stats = 'live';
}
(q.has('strip') ? strip(num('strip', 12)) : live()).then(() => { W.__ready = true; }, (e) => { info.textContent = String(e?.stack ?? e); W.__error = String(e?.message ?? e); });
