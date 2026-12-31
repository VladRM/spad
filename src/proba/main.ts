/** Stage 1: does the sword tracking work in this room? Screens and wiring; the thinking is in guide.ts and metrics.ts. */
import '../ui/kit.css';
import './style.css';
import { absNow, type Band, type CalResult, type CutDir, type DebugView, type Outline, type PickResult, type SaberSource, type TrackMsg, type Vec, type ZoneReport } from '../track/types.ts';
import { addZones, css, diagText, newTry, type CalInfo, type CalTry, type Meta, type Moment } from './diag.ts';
import { beep, unlock } from './sound.ts';
import { art, bar, btn, h, icon, seg, steps, text, type Child, type IconId } from '../ui/kit.ts';
import { Coach, type CoachMove } from '../ui/coach.ts';
import { colours, COLOURS, saberCard, type End } from '../ui/sword.ts';
import { helper } from '../comun/ui/dom.ts';
import { tt } from '../comun/ui/text.ts';
import { END, Stage, type Overlay, type ZoneLabel } from './draw.ts';
import { angleOf, calOutline, DIR_DEG, roomFor, SteadyAnchor, shoulders, TOO_CLOSE, wrap } from './geom.ts';
import { Guide, hurried, sampleOf, type Sample } from './guide.ts';
import { getLang, initLang, num, setLang, t, type Key } from '../comun/i18n.ts';
import { judge, judgeCut, TARGET, type ItemKey, type Results } from './metrics.ts';
import { errorCode, exposureSupported, type ErrorCode, type Exposure, type Source } from '../comun/port.ts';
import { pageAt } from './pick.ts';
import { allGood, reportJson, reportText, reportView } from './report.ts';
import { loadPlayer, savePlayer } from '../comun/store.ts';

declare global {
  interface Window { __proba: { step: string; target: Outline | CutDir | null; phase: string; report: Results | null; clicks?: { hilt?: Vec; tip?: Vec } } }
}
type Screen = 'safety' | 'starting' | 'error' | 'calIntro' | 'calHide' | 'calOutline' | 'clickShow' | 'clickPick' | 'calResult' | 'free' | 'test' | 'report';

const query = new URLSearchParams(location.search);
const FAKE = import.meta.env.DEV && query.has('fake'), FAST = import.meta.env.DEV && query.has('fast');
const HIDE_MS = 5000, OFFER_MS = FAST ? 2500 : 8000, SHOW_MS = 5000, BANDS = ['hilt', 'tip'] as const, FOREARM_LENGTH = 1.2;

/** The game this page belongs to. */
const GAME = './joc.html';
const ARROW = '<g stroke="#2b2433" stroke-width="16"><path d="M7 24h32M26 9l15 15-15 15"/></g><g stroke="currentColor" stroke-width="8"><path d="M7 24h32M26 9l15 15-15 15"/></g>';
/** ms the word about the last cut stays; ms after the end of "NOW" until a cut that was not seen counts as missed. */
const PRAISE = 1500, LATE = 420;

class App {
  private readonly box = h('div', 'stage');
  private readonly ui = h('div', 'k ui');
  private readonly langs = h('div', 'k k-tools p-langs');
  private readonly banner = h('div', 'k-plate k-stop p-banner', h('b'), h('span'));
  /** The film of what to do; one at a time. */
  private film: Coach | null = null;
  private readonly stage: Stage;
  private player = loadPlayer();
  private source: Source | null = null;
  private screen: Screen = 'safety';
  private error: ErrorCode = 'start';
  private exposure: Exposure | null = null;
  private exposureBusy = false;
  private skeleton = false;

  private pending: { m: TrackMsg; s: Sample } | null = null;
  private seen = { body: 0, frame: 0, close: false };
  private anchor = new SteadyAnchor();
  private outline: Outline | null = null;
  private calFrom = 0;
  private calRunning = false;
  private calSeen: TrackMsg['cal'] = null;
  private result: CalResult | null = null;
  private guide: Guide | null = null;
  private report: Results | null = null;
  private lastCut: { dir: CutDir; at: number } | null = null;
  private rate: { t: number; skipped: number }[] = [];
  private lat = NaN;
  private beeped = '';
  /** Refreshes the live parts of the current screen. */
  private live: (now: number) => void = () => {};
  private hudAt = 0;
  /** Learned by 'pick' from two clicks on a frozen frame. */
  private clicks: { hilt?: Vec; tip?: Vec } = {};
  private cross: Vec | null = null;
  private picked: 'waiting' | 'error' | PickResult | null = null;
  private pickNo = 0;
  private snapAt = 0;
  private snapSeen = false;
  private showFrom = 0;
  /** The last calibration, for the diagnostics. */
  private try: CalTry | null = null;
  private tryFrom = 0;
  private sees = false;
  private debugView: DebugView | null = null;
  private recent: Moment[] = [];
  private lostSince = 0;

  constructor(root: HTMLElement) {
    this.stage = new Stage(this.box);
    this.banner.setAttribute('role', 'status');
    root.append(this.ui, this.langs);
    this.show('safety');
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('pagehide', () => this.source?.stop());
    const loop = () => { this.frame(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ───────────────────────── moving between screens
  private show(s: Screen) {
    if (s !== 'clickPick') { this.stage.thaw(); this.pickNo++; }
    this.screen = s;
    document.body.dataset.screen = s;
    this.live = () => {};
    this.hudAt = 0;
    this.film?.stop(); this.film = null;
    this.ui.replaceChildren(this.build[s]());
    // Screens without a place for the picture keep it behind them.
    if (!this.ui.contains(this.box)) this.ui.prepend(this.box);
    const pick = seg(t('langName'), ['ro', 'en'] as const, getLang(), (l) => l.toUpperCase(), (l) => { setLang(l); this.show(this.screen); });
    pick.querySelectorAll('button').forEach((b) => { b.lang = b.dataset.value!; });
    this.langs.replaceChildren(pick);
  }
  private key(e: KeyboardEvent) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); this.back(); return; }
    if (this.screen === 'clickPick' && this.aimKey(e)) { e.preventDefault(); return; }
    if (e.key !== 'Enter' || (document.activeElement && document.activeElement !== document.body && document.activeElement.closest('button,a,summary'))) return;
    e.preventDefault();
    [...this.ui.querySelectorAll<HTMLButtonElement>('button.main')].find((b) => b.checkVisibility())?.click();
  }
  back() {
    if (this.screen === 'free' && this.more) { this.more = false; this.show('free'); return; }
    const ready = this.player.mode === 'forearm' || !!this.player.profile;
    if (this.screen === 'calHide' || this.screen === 'calOutline' || this.screen === 'clickShow' || this.screen === 'clickPick' || this.screen === 'calResult') { this.endCal(); this.applyMode(); this.show('calIntro'); }
    else if (this.screen === 'calIntro' && ready) this.free();
    else if (this.screen === 'test' || this.screen === 'report') { this.guide = null; this.free(); }
    else if (this.screen !== 'safety') this.quit();
  }
  private quit() { this.drop(); this.show('safety'); }
  private drop() {
    const s = this.source; this.source = null;
    s?.stop();
    this.pending?.m.frame?.close(); this.pending = null;
    this.guide = null; this.calRunning = false; this.rate = []; this.lat = NaN; this.exposure = null; this.recent = []; this.debugView = null;
    this.stage.thaw(); this.stage.clear();
  }

  // ───────────────────────── camera
  async start() {
    unlock();
    this.drop();
    this.show('starting');
    let s: Source | null = null;
    try {
      if (FAKE) s = new (await import('./fake.ts')).FakeSource();
      else s = new (await import('../track/source.ts')).TrackSource();
      this.source = s;
      const mine = s;
      s.onProgress = (f) => { if (this.source === mine) this.loading?.set(f); };
      s.onTrack = (m) => { if (this.source === mine) this.track(m); else m.frame?.close(); };
      s.onLost = (c) => { if (this.source === mine) this.fail(c); };
      await s.start();
      if (this.source !== mine) return;
    } catch (e) {
      if (s && this.source !== s) return; // the player went back meanwhile
      this.fail(errorCode(e));
      return;
    }
    this.seen = { body: absNow(), frame: absNow(), close: false };
    this.anchor.reset();
    this.applyMode();
    s.debug(true); // so that the page can always say why there is no sword
    if (this.player.mode === 'forearm' || this.player.profile) this.free(); else this.show('calIntro');
  }
  private fail(code: ErrorCode) { this.drop(); this.error = code; this.show('error'); }
  private applyMode() { const p = this.player; this.source?.setMode(p.mode, p.mode === 'saber' ? p.profile : null, p.hand); }

  /** Every analysed frame, including those never drawn. */
  private track(m: TrackMsg) {
    const now = absNow(), s = sampleOf(m);
    this.pending?.m.frame?.close();
    this.pending = { m, s };
    this.seen.frame = now;
    if (s.body) { this.seen.body = now; this.seen.close = s.body.u > (this.seen.close ? TOO_CLOSE * 0.92 : TOO_CLOSE); }
    this.rate.push({ t: m.capture, skipped: m.skipped });
    while (this.rate[0].t < m.capture - 2000) this.rate.shift();
    if (m.cut) this.lastCut = { dir: m.cut.dir, at: now };
    this.debugView = m.debug ?? null;
    this.recent.push({ t: m.capture, source: s.source, why: s.why ?? null, luma: m.luma, u: s.body?.u ?? 0 });
    while (this.recent[0].t < m.capture - 10000) this.recent.shift();
    if (s.source !== 'none' && s.source !== 'predicted') this.lostSince = now;
    this.guide?.push(s);
    this.calibration(m, s, now);
  }

  private frame() {
    const now = absNow(), g = this.guide;
    if (g && this.screen === 'test') {
      g.tick(now);
      if (g.phase === 'done') { this.report = judge(g.log); beep.done(); this.show('report'); }
    }
    this.publish();
    const p = this.pending;
    if (this.screen === 'clickPick') { // the picture stands still; live frames are only given back
      this.pending = null; p?.m.frame?.close();
      this.drawPick();
    } else if (p) {
      this.pending = null;
      // A frame is only lent to us; if it was taken back, the next one is a few ms away.
      try { this.stage.draw(p.m, this.overlay(p)); } catch (e) { if ((e as DOMException).name !== 'InvalidStateError') throw e; } finally { p.m.frame?.close(); }
      p.s.lat = absNow() - p.m.capture;
      this.lat = Number.isNaN(this.lat) ? p.s.lat : this.lat + 0.1 * (p.s.lat - this.lat);
      this.last = p.s;
    }
    this.warn(now);
    this.live(now);
  }
  private last: Sample | null = null;
  private loading: ReturnType<typeof bar> | null = null;
  /** The panel with the numbers and the rarer buttons is open. */
  private more = false;
  /** Near enough that the ends of wide swings leave the picture: worth a hint, not a stop. */
  private cramped() { const u = this.last?.body?.u ?? 0, k = this.crampedNow ? 0.94 : 1.04; return (this.crampedNow = u > roomFor(this.player.profile?.length ?? 1.45) * k); }
  private crampedNow = false;

  private publish() {
    const g = this.guide, on = g && this.screen === 'test';
    window.__proba = {
      step: on ? g.step?.id ?? 'end' : this.screen,
      target: on ? g.target : this.screen === 'calOutline' ? this.outline : null,
      clicks: this.clicks,
      phase: on ? g.phase : this.screen === 'clickPick' ? this.pickStep() : this.screen === 'clickShow' ? 'countdown' : this.screen === 'calOutline' || this.screen === 'calHide' ? this.calSeen?.hint ?? 'wait' : '',
      report: this.report,
    };
  }

  private overlay({ s }: { s: Sample }): Overlay {
    const o: Overlay = { skeleton: this.skeleton && this.screen === 'free', dim: 0.3, sword: true }, g = this.guide;
    if (this.screen === 'calIntro' || this.screen === 'calHide' || this.screen === 'clickShow') return { dim: this.screen === 'clickShow' ? 0 : 0.2 };
    if (this.screen === 'calOutline')
      return { dim: 0.12, outline: this.outline ? { o: this.outline, kind: 'cal', good: this.calSeen?.hint === 'hold', zones: { hilt: this.zoneLabel('hilt'), tip: this.zoneLabel('tip') } } : undefined };
    const known = this.screen === 'calResult' ? this.result?.profile : this.player.profile;
    if (this.sees && known && this.debugView && this.player.mode === 'saber' && (this.screen === 'free' || this.screen === 'calResult')) o.debug = { view: this.debugView, colors: { hilt: css(known.hilt), tip: css(known.tip) } };
    if (this.screen === 'calResult' && this.result)
      o.marks = [this.result.hilt, this.result.tip].flatMap((c, i) => (c.conflict && c.at ? [{ at: c.at, color: css(this.result!.profile[i ? 'tip' : 'hilt']) }] : []));
    if (this.screen === 'test' && g) {
      if (g.target && typeof g.target === 'object') o.outline = { o: g.target, kind: 'line', good: s.confidence >= 0.5 && Math.abs(wrap(s.angle - angleOf(g.target))) < 12 };
      else if (typeof g.target === 'string') o.arrow = { dir: g.target, hot: g.phase === 'go', at: s.body };
    }
    return o;
  }

  private warn(now: number) {
    let k: 'missing' | 'close' | 'stalled' | null = null;
    if (this.source?.info && (this.screen === 'free' || this.screen === 'test')) {
      k = now - this.seen.frame > 1500 ? 'stalled' : now - this.seen.body > 700 ? 'missing' : this.seen.close ? 'close' : null;
      if (this.screen === 'test') k = this.guide?.trouble ?? null;
    } else if ((this.screen === 'calHide' || this.screen === 'calOutline') && this.seen.close && now - this.seen.body < 700) k = 'close';
    this.banner.classList.toggle('on', !!k);
    if (!k) return;
    text(this.banner.children[0], t(`warn.${k}`));
    text(this.banner.children[1], t(`warn.${k}Sub`) + (this.screen === 'test' && this.guide?.phase === 'paused' ? ` ${t('warn.resume')}` : ''));
  }

  // ───────────────────────── calibration
  startCal() {
    unlock();
    this.player.mode = 'saber';
    this.begin('outline');
    this.result = null; this.calSeen = null; this.calRunning = false; this.outline = null;
    this.source?.setMode('saber', null, this.player.hand);
    this.calFrom = absNow();
    this.show('calHide');
  }
  private endCal() { this.source?.calibrate(null); this.calRunning = false; this.calSeen = null; }
  private begin(how: 'outline' | 'click') { this.try = newTry(how); this.tryFrom = absNow(); }
  private zoneLabel(b: Band): ZoneLabel {
    const z: ZoneReport | undefined = this.calSeen?.zones?.[b];
    return { name: t(b === 'hilt' ? 'cal.ringHilt' : 'cal.ringTip'), found: z?.color ? css(z.color) : null, note: z ? t(`zone.${z.reason}`) : '', ok: z?.reason === 'ok' };
  }
  private learned(r: CalResult) {
    this.result = r;
    if (this.try) this.try.ok = true;
    this.endCal();
    this.source!.setMode('saber', r.profile, this.player.hand); // the light comes on at once
    this.lostSince = absNow();
    beep.ok();
    this.show('calResult');
  }

  // ───────────────────────── calibration by clicking on a frozen frame
  startClick() {
    unlock();
    this.endCal();
    this.player.mode = 'saber';
    this.result = null; this.clicks = {}; this.cross = null; this.picked = null;
    this.source?.setMode('saber', null, this.player.hand);
    this.begin('click');
    this.showFrom = absNow(); this.snapAt = 0; this.snapSeen = false; this.beeped = '';
    this.show('clickShow');
  }
  private pickStep() { return this.picked === 'waiting' ? 'wait' : this.picked ? 'failed' : this.clicks.hilt ? 'tip' : 'hilt'; }
  private rePick() { this.clicks = {}; this.cross = null; this.picked = null; this.show('clickPick'); }
  private drawPick() {
    const st = this.pickStep(), c = this.clicks;
    this.stage.drawShot(BANDS.flatMap((b) => (c[b] ? [{ at: c[b], color: END[b], label: t(b === 'hilt' ? 'cal.ringHilt' : 'cal.ringTip') }] : [])), st === 'hilt' || st === 'tip' ? this.cross : null, st === 'failed' ? 0.55 : 0);
  }
  private async choose(v: Vec) {
    const st = this.pickStep(), src = this.source;
    if ((st !== 'hilt' && st !== 'tip') || !src) return;
    this.cross = v;
    this.clicks = { ...this.clicks, [st]: v };
    beep.tick();
    if (st === 'hilt') return;
    this.picked = 'waiting';
    const no = ++this.pickNo, { hilt, tip } = this.clicks as { hilt: Vec; tip: Vec };
    if (this.try) this.try.phase = 'pick';
    let r: PickResult | 'error';
    try { r = await Promise.race([src.pick(hilt, tip), new Promise<never>((_, no) => setTimeout(() => no(new Error('no answer')), 5000))]); } catch (e) { console.error('[proba] pick', e); r = 'error'; }
    if (no !== this.pickNo || src !== this.source) return; // went elsewhere meanwhile
    if (this.try) { this.try.seconds = (absNow() - this.tryFrom) / 1000; if (r !== 'error') addZones(this.try, r.zones); }
    if (r !== 'error' && r.result) { this.learned(r.result); return; }
    this.picked = r;
    beep.pause();
    this.show('clickPick');
  }
  /** The crosshair from the keyboard: arrows move it (Shift = finely), Enter chooses. */
  private aimKey(e: KeyboardEvent): boolean {
    const st = this.pickStep(), d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key];
    if (st !== 'hilt' && st !== 'tip') return false;
    const a = this.stage.shotAspect, k = e.shiftKey ? 0.003 : 0.02;
    if (d) { const c = this.cross ?? { x: a / 2, y: 0.5 }; this.cross = { x: Math.min(a, Math.max(0, c.x + d[0] * k)), y: Math.min(1, Math.max(0, c.y + d[1] * k)) }; return true; }
    if (e.key === 'Enter' && this.cross) { void this.choose(this.cross); return true; }
    return false;
  }

  private calibration(m: TrackMsg, s: Sample, now: number) {
    const moved = this.anchor.push(s.body, s.t);
    if (this.try && (this.screen === 'calHide' || this.screen === 'calOutline')) {
      this.try.seconds = (now - this.tryFrom) / 1000;
      if (m.cal) { this.try.phase = m.cal.phase; this.try.hint = m.cal.hint; if (m.cal.zones) addZones(this.try, m.cal.zones); }
    }
    // A late second snapshot replaces the kept frame, so it must replace the picture too.
    if (this.screen === 'clickPick' && m.snap && !this.picked && this.stage.freeze(m)) this.clicks = {};
    if (this.screen === 'clickShow') {
      if (!m.snap || !this.snapAt) return;
      if (this.stage.freeze(m)) { this.cross = null; this.clicks = {}; this.picked = null; this.show('clickPick'); }
      else this.source!.snap(); // its picture was already taken back
    } else if (this.screen === 'calHide') {
      if (!this.calRunning) {
        if (!s.body) this.calFrom = Math.max(this.calFrom, now - HIDE_MS * 0.6); // wait until someone is there
        else if (now - this.calFrom >= HIDE_MS) { this.calRunning = true; this.source!.calibrate('background'); }
        return;
      }
      if (m.cal?.phase !== 'background') return;
      this.calSeen = m.cal;
      if (m.cal.hint === 'done') { beep.ok(); this.calSeen = null; this.calRunning = false; this.calFrom = now; this.show('calOutline'); }
    } else if (this.screen === 'calOutline') {
      if (this.anchor.at && (moved || !this.calRunning)) this.placeOutline(m.aspect);
      if (m.cal?.phase !== 'outline') return;
      this.calSeen = m.cal;
      if (m.cal.result) {
        this.learned(m.cal.result);
      }
    }
  }
  private placeOutline(aspect: number) {
    this.outline = calOutline(this.anchor.at!, this.player.hand, this.player.outline, aspect);
    this.calRunning = true;
    this.source!.calibrate('outline', this.outline);
  }
  resize(by: number) {
    this.player.outline = Math.min(3, Math.max(0.9, Math.round((this.player.outline + by) * 10) / 10));
    if (this.anchor.at && this.last) this.placeOutline(this.last.aspect);
  }
  acceptCal() {
    if (this.result) this.player.profile = { ...this.result.profile, hand: this.player.hand };
    if (this.result) this.player.how = this.try?.how;
    this.player.mode = 'saber';
    savePlayer(this.player);
    this.free();
  }
  forearm() { unlock(); this.player.mode = 'forearm'; savePlayer(this.player); this.free(); }
  saber() { this.player.mode = 'saber'; savePlayer(this.player); if (this.player.profile) this.free(); else { this.applyMode(); this.show('calIntro'); } }
  free() { this.applyMode(); this.lastCut = null; this.lostSince = absNow(); this.recent = []; this.show('free'); }

  // ───────────────────────── test
  startTest() {
    unlock();
    this.said = null;
    this.report = null; this.beeped = '';
    this.guide = new Guide({ mode: this.player.mode, hand: this.player.hand, length: this.player.mode === 'saber' ? this.player.profile?.length ?? 1.6 : FOREARM_LENGTH, timing: FAST ? hurried(0.3) : undefined });
    this.show('test');
  }

  /** Beeps on changes; `count` is the 3-2-1. */
  private sounds(g: Guide, count: number) {
    const k = `${g.index}/${g.attempt}/${g.phase}/${count}`;
    if (k === this.beeped) return;
    const phase = `${g.index}/${g.attempt}/${g.phase}/`, fresh = !this.beeped.startsWith(phase);
    this.beeped = k;
    if (fresh && g.phase === 'paused') beep.pause();
    else if (fresh && g.phase === 'go') beep.go();
    else if (fresh && g.phase === 'settle') beep.ok();
    else if (g.phase === 'ready' && count > 0 && count <= 3) beep.tick();
  }

  // ───────────────────────── parts of the screens
  /** Words on the left, the picture on the right: the same layout as learning the colours inside the game (src/joc/ui/calview.ts). */
  private cam(cls: string, side: Child[], ...over: Child[]) { return h('main', `k-cam ${cls}`.trim(), h('div', 'k-side', ...side), this.view(...over)); }
  /** The same, with something more under the picture. */
  private two(cls: string, side: Child[], ...under: Child[]) { const e = this.cam(`wide p-two ${cls}`, side); e.append(h('div', 'p-under', ...under)); return e; }
  private view(...over: Child[]) { return h('div', 'k-view', this.box, ...over, this.banner); }
  private scene(cls: string, ...kids: Child[]) { return h('div', 'k-cover', h('main', `k-scene k-out ${cls}`.trim(), ...kids)); }
  private title(s = '') { const e = h('h1', 'k-h1', s); e.setAttribute('role', 'status'); return e; }
  /** Where we are on the way: with the outline, or by clicking on a picture. */
  private way(now: number, click = false) { return steps(click ? [tt('step.bands'), t('step.photo'), t('step.click'), tt('step.done')] : [tt('step.bands'), tt('step.room'), tt('step.outline'), tt('step.done')], now); }
  private coach(move: CoachMove) {
    const p = this.player.profile;
    this.film = new Coach(move, { hand: this.player.hand, bands: p ? [css(p.hilt), css(p.tip)] : EXAMPLE });
    return this.film.el;
  }
  /** Small settings, a word and its choice on each line. */
  private set(onHand: () => void, ...more: Child[]) {
    const pick = seg(t('cal.hand'), ['left', 'right'] as const, this.player.hand, (x) => t(x), (x) => { (document.activeElement as HTMLElement | null)?.blur(); if (x !== this.player.hand) { this.player.hand = x; onHand(); } });
    return h('div', 'k-set', h('span', 'k-soft', tt('cal.handShort')), pick, ...more);
  }
  private leave(on = () => this.back()) { return act('plain', t('back'), on, 'back'); }
  private noSword() { return act('plain', t('forearm'), () => { this.endCal(); this.forearm(); }, 'arm'); }

  // ───────────────────────── screens
  readonly build = {
    safety: () => {
      const rule = (i: IconId, x: string) => h('li', 'k-tile', icon(i), h('span', '', x));
      return this.scene('p-safety', h('p', 'k-over', t('proof')), h('h1', 'k-h1', tt('safe.title')),
        h('ul', 'k-tiles p-rules', rule('sword', tt('safe.soft')), rule('space', tt('safe.space')), rule('alone', tt('safe.alone'))),
        h('p', 'k-soft p-small', icon('safe'), tt('safe.privacy')),
        h('div', 'k-row', act('gold', tt('safe.go'), () => void this.start(), 'camera'), act('steel', t('toGame'), play)));
    },
    starting: () => {
      this.loading = bar();
      return this.scene('p-message', helper(), this.title(t('start.title')), h('p', 'k-lead', t('start.sub')), this.loading, h('div', 'k-row', act('steel', t('back'), () => this.back())));
    },
    error: () => this.scene('p-message', helper(), this.title(t(`err.${this.error}`)), h('p', 'k-lead', t(`err.${this.error}.do`)),
      h('div', 'k-row', act('gold', t('err.retry'), () => void this.start(), 'again'), act('steel', t('back'), () => this.back()))),

    calIntro: () => {
      const end = (b: Band): End => ({ state: 'empty', color: EXAMPLE[b === 'hilt' ? 0 : 1], title: tt(`ready.${b}`), note: tt(`ready.${b}Note`) });
      // Under the picture: the hand, and what only a grown-up reads, once.
      return this.two('', [this.way(0), h('h1', 'k-h1', tt('ready.title')), h('p', 'k-lead', tt('ready.sub')),
        saberCard({ hilt: end('hilt'), tip: end('tip') }, { size: '10–12 cm', label: t('need.where') }).el, goodColours(tt('ready.good')), h('p', 'k-soft', tt('ready.bad')), h('div', 'k-fill'),
        h('div', 'k-row ways p-ways', act('gold', t('way.outline'), () => this.startCal()), act('steel', t('way.click'), () => this.startClick()), this.leave(), this.noSword())], this.set(() => {}), h('p', 'k-soft', `${t('need.red')} ${t('need.home')}`));
    },
    calHide: () => {
      const count = h('div', 'k-count'), sub = h('p', 'k-lead', t('cal.hideSub')), fill = bar();
      this.live = (now) => {
        const left = HIDE_MS - (now - this.calFrom), someone = now - this.seen.body < 700;
        text(count, this.calRunning || !someone ? '' : String(Math.max(1, Math.ceil(left / 1000))));
        text(sub, !someone ? t('hint.nobody') : this.calRunning ? t('hint.hide') : t('cal.hideSub'));
        sub.classList.toggle('p-warn', !someone);
        fill.set(this.calSeen?.progress ?? 0);
      };
      return this.cam('', [this.way(1), this.title(t('cal.hide')), sub, fill, this.coach('hide'), this.set(() => this.startCal()), h('div', 'k-row', this.leave(), this.noSword())], count);
    },
    calOutline: () => {
      const hint = h('p', 'k-lead'), fill = bar(), film = this.coach('outline'), diag = this.diagButton('plain'), arm = this.noSword(), gap = h('div', 'k-fill');
      const offer = h('div', 'p-offer', h('p', 'k-said', t('way.offer')), act('gold', t('way.click'), () => this.startClick(), 'target'));
      const small = (sign: string, name: string, by: number) => { const b = act('steel', sign, () => this.resize(by), undefined, 'p-size'); b.setAttribute('aria-label', name); b.title = name; return b; };
      this.live = (now) => {
        const c = this.calSeen, z = c?.zones, late = now - this.calFrom > OFFER_MS && c?.hint !== 'hold';
        // The bigger obstacle first, in full; the short words stand beside the circles.
        const worst = c && c.hint !== 'hold' && c.hint !== 'done' ? BANDS.find((b) => z && z[b].reason !== 'ok' && z[b].reason !== 'empty') : undefined;
        const nobody = now - this.seen.body > 700 || c?.hint === 'nobody';
        text(hint, nobody ? t('hint.nobody') : worst ? `${tt(`ready.${worst}`)}: ${lower(t(`fix.${z![worst].reason}`))}` : !c || c.hint === 'hide' ? t('cal.outlineSub') : t(`hint.${c.hint}`));
        hint.classList.toggle('p-good', c?.hint === 'hold'); hint.classList.toggle('p-warn', nobody || !!worst || c?.hint === 'swap' || c?.hint === 'dull'); hint.classList.toggle('long', !!worst && !nobody);
        fill.set(c?.progress ?? 0);
        offer.hidden = diag.hidden = gap.hidden = !late; film.hidden = fill.hidden = arm.hidden = late;
      };
      return this.cam('', [this.way(2), this.title(t('cal.outline')), hint, fill, film, offer, gap,
        this.set(() => this.startCal(), h('span', 'k-soft', tt('cal.size')), h('div', 'k-row', small('−', t('cal.shorter'), -0.2), small('+', t('cal.longer'), 0.2))), h('div', 'k-row', this.leave(), arm, diag)]);
    },
    clickShow: () => {
      const count = h('div', 'k-count'), title = this.title(t('click.show')), sub = h('p', 'k-lead', t('click.showSub'));
      this.live = (now) => {
        const left = SHOW_MS - (now - this.showFrom), someone = now - this.seen.body < 700, n = Math.max(1, Math.ceil(left / 1000));
        text(count, this.snapAt ? '' : String(n)); text(title, t(n <= 2 ? 'click.cheese' : 'click.show')); text(sub, someone ? t('click.showSub') : t('hint.nobody'));
        sub.classList.toggle('p-warn', !someone);
        if (String(n) !== this.beeped) { this.beeped = String(n); beep.tick(); }
        // Without a visible player it waits a little longer, then takes the picture anyway: the page must never just hang.
        if (left > 0 || (!someone && left > -4000)) return;
        if (!this.snapSeen) { this.snapSeen = true; beep.go(); }
        if (now - this.snapAt > 1500) { this.snapAt = now; this.source?.snap(); }
      };
      return this.cam('', [this.way(1, true), title, sub, this.coach('show'), this.set(() => this.startClick()), h('div', 'k-row', this.leave())], count);
    },
    clickPick: () => (this.pickStep() === 'failed' ? this.pickFailed() : this.pickScreen()),
    calResult: () => {
      const r = this.result!, bad = r.hilt.conflict || r.tip.conflict, there = BANDS.some((b) => r[b].conflict && r[b].at);
      const end = (b: Band): End => ({ state: r[b].conflict ? 'bad' : 'ok', color: css(r.profile[b]), title: `${tt(`ready.${b}`)}: ${t(`c.${r[b].name}`)}`, note: !r[b].conflict ? tt('cal.fine') : t(r[b].onBody ? 'res.body' : 'res.room') });
      const good = r.suggest.filter((c) => c !== r.hilt.name && c !== r.tip.name).slice(0, 3), sub = h('p', 'k-lead');
      this.live = (at) => {
        const lost = at - this.lostSince > 700;
        text(sub, lost ? this.whyText() : bad && there ? t('res.look') : bad ? t('why.ok') : tt('cal.yours')); sub.classList.toggle('p-warn', lost);
      };
      const side = [this.way(3, this.try?.how === 'click'), this.title(t(bad ? 'res.bad' : 'res.ok')), sub, saberCard({ hilt: end('hilt'), tip: end('tip') }).el,
        bad && good.length > 0 && colours(t('res.suggest'), good.map((id) => ({ id, name: t(`c.${id}`) }))), h('div', 'k-fill'),
        h('div', 'k-row', act('gold', t(bad ? 'res.anyway' : 'res.next'), () => this.acceptCal()), act('plain', t('res.again'), () => (this.try?.how === 'click' ? this.startClick() : this.startCal()), 'again'), this.leave(), !bad && this.seesButton('plain'))];
      return bad ? this.two('card', side, this.seesButton('steel')) : this.cam('card', side);
    },
    free: () => this.freeScreen(),
    test: () => this.testScreen(),
    report: () => this.reportScreen(),
  } satisfies Record<Screen, () => HTMLElement>;

  /** Moving the sword freely: the picture as large as it gets, one line above it, what to do next below. The rest waits behind one button. */
  private freeScreen() {
    const p = this.player, arm = p.mode === 'forearm';
    const cell = (k: Key, unit = '') => { const v = h('b'); return { root: h('li', '', h('span', '', t(k)), h('div', '', v, unit ? h('small', '', unit) : null)), v }; };
    const angle = cell('hud.angle'), fps = cell('hud.fps', t('hud.fpsUnit')), delay = cell('hud.delay', 'ms'), seen = cell('hud.seen');
    // What is recognised right now: both bands as drops of their colours, and how sure we are.
    const drop = (b: Band) => { const e = h('i', 'k-dot'); if (p.profile) e.style.background = css(p.profile[b]); return e; };
    const dots = arm ? [] : [drop('hilt'), drop('tip')], sure = bar(), hud = h('div', 'p-hud', ...(arm ? [icon('arm')] : dots), sure);
    hud.setAttribute('role', 'img'); hud.setAttribute('aria-label', t('hud.conf')); hud.title = t('hud.conf');
    const arrow = art('p-arrow', '0 0 48 48', ARROW), words = h('span'), title = h('h1', 'k-h1', arrow, words); title.setAttribute('role', 'status');
    const why = h('p', 'k-soft'), nav = h('nav', 'p-bottom'), diag = this.diagButton('steel'), warned = !!this.exposure?.applied && !arm;
    diag.hidden = true;
    let poorTill = 0;
    this.live = (now) => {
      const s = this.last, cut = this.lastCut && now - this.lastCut.at < 1600 ? this.lastCut.dir : null;
      arrow.hidden = !cut; title.classList.toggle('cut', !!cut);
      if (cut) { arrow.style.rotate = `${-DIR_DEG[cut]}deg`; text(words, t(`dir.${cut}`)); }
      if (now - this.hudAt < 160) return; // readable, not flickering
      this.hudAt = now;
      const src: SaberSource = s?.source ?? 'none', n = this.rate.length, sec = n > 1 ? (this.rate[n - 1].t - this.rate[0].t) / 1000 : 0;
      const skipped = this.rate.slice(1).reduce((a, x) => a + x.skipped, 0), here = now - this.seen.body < 700, lost = !arm && now - this.lostSince > 1500 && here;
      // Asked for in the instructions people have: at hand as long as the sword is not followed well.
      if (lost || (here && !arm && this.unsure())) poorTill = now + 8000;
      diag.hidden = this.more || now > poorTill; nav.classList.toggle('poor', !diag.hidden);
      if (!cut) text(words, lost ? this.whyText() : t(!arm && this.cramped() ? 'free.stepBack' : arm ? 'free.titleArm' : 'free.title'));
      title.classList.toggle('lost', lost && !cut);
      dots.forEach((d, i) => d.classList.toggle('none', src !== 'bands' && src !== BANDS[i]));
      sure.set(s?.confidence ?? 0); hud.classList.toggle('low', (s?.confidence ?? 0) < 0.5);
      if (!this.more) return;
      const count = (b: Band) => this.debugView?.blobs.filter((x) => x.band === b).length ?? 0;
      text(why, arm ? t('hud.delayNote') : `${this.whyText()}${this.sees ? ` ${t('sees.count', { a: count('hilt'), b: count('tip') })}` : ''}`);
      text(angle.v, src === 'none' ? '–' : `${Math.round(s!.angle)}°`);
      text(seen.v, t(`src.${src}`));
      text(fps.v, sec ? `${Math.round((n - 1 + skipped) / sec)} / ${Math.round((n - 1) / sec)}` : '–');
      text(delay.v, Number.isNaN(this.lat) ? '–' : String(Math.round(this.lat)));
    };
    const skel = act('steel', t('free.skeleton'), () => { this.skeleton = !this.skeleton; skel.setAttribute('aria-pressed', String(this.skeleton)); }, 'alone');
    skel.setAttribute('aria-pressed', String(this.skeleton));
    const more = act('steel', t('free.more'), () => { this.more = !this.more; this.show('free'); }, 'more');
    more.setAttribute('aria-pressed', String(this.more));
    delay.root.title = t('hud.delayNote');
    const panel = this.more && h('aside', 'k-plate p-more', h('ul', 'p-nums', seen.root, angle.root, fps.root, delay.root), why, warned && h('p', 'p-warn', t('exp.recal')),
      h('div', 'k-col', this.diagButton('steel'), arm ? null : this.seesButton('steel'), skel, this.exposureButton(), arm ? null : act('steel', t('forearm'), () => this.forearm(), 'arm')));
    nav.append(this.leave(() => this.quit()),
        h('div', 'k-row', act('gold', t('free.test'), () => this.startTest()), arm ? act('steel', t('saberMode'), () => this.saber(), 'sword') : act('steel', t('free.colours'), () => this.show('calIntro'), 'sword'), act('steel', t('free.play'), play, 'play')),
        h('div', 'k-row', diag, more));
    return h('main', `p-free${this.more ? ' open' : ''}`, h('header', 'p-top', hud, title), this.view(), panel, nav);
  }
  /** A good part of the last two seconds without a sword that was really seen; not in the first moments, while it is still being found. */
  private unsure() { const t0 = this.last?.t ?? 0, r = this.recent.filter((x) => x.t > t0 - 2000); return this.recent[0]?.t < t0 - 3000 && r.filter((x) => x.source === 'none' || x.source === 'predicted').length > r.length * 0.3; }
  private exposureButton() {
    if (!this.source || !exposureSupported(this.source)) return null;
    const label = () => {
      const e = this.exposure;
      if (this.exposureBusy) return t('exp.busy');
      if (!e) return t('free.exposure');
      if (e.applied) return e.exposureMs ? t('exp.on', { ms: num(e.exposureMs, 1) }) : t('exp.onPlain');
      return t(e.reason === 'alreadyShort' || e.reason === 'tooDark' ? `exp.${e.reason}` : 'exp.failed');
    };
    const b = act('steel', label(), () => {
      const src = this.source; if (!src || this.exposureBusy) return;
      this.exposureBusy = true; text(b.lastElementChild!, label());
      void src.shortenExposure().then((e) => { if (this.source === src) this.exposure = e; }, () => { this.exposure = { supported: true, applied: false, reason: 'failed' }; })
        .finally(() => { this.exposureBusy = false; if (this.screen === 'free') this.show('free'); });
    }, 'light');
    return b;
  }

  private pickScreen() {
    const title = this.title(), sub = h('p', 'k-lead'), lens = h('canvas', 'loupe'), pad = h('div', 'pad');
    lens.width = lens.height = 200;
    const at = (e: PointerEvent) => this.stage.under(e.clientX, e.clientY);
    pad.onpointermove = (e) => { this.cross = at(e); };
    pad.onpointerleave = () => { this.cross = null; };
    pad.onpointerdown = (e) => { this.cross = at(e); };
    pad.onpointerup = (e) => { const v = at(e); if (v && e.button === 0) void this.choose(v); };
    const end = (b: Band): End => { const v = this.clicks[b]; return { state: v ? 'ok' : 'empty', color: v && this.stage.frozen ? this.stage.colourAt(v) : null, title: tt(`ready.${b}`), note: t(v ? 'click.got' : this.pickStep() === b ? 'click.now' : 'click.later') }; };
    const card = saberCard({ hilt: end('hilt'), tip: end('tip') });
    this.live = () => {
      const k = this.pickStep(), c = k === 'hilt' || k === 'tip' ? this.cross : null;
      text(title, t(k === 'wait' ? 'click.wait' : k === 'tip' ? 'click.tip' : 'click.hilt')); text(sub, k === 'wait' ? '' : t('click.sub'));
      card.set({ hilt: end('hilt'), tip: end('tip') });
      card.el.querySelectorAll('.k-ends li').forEach((li, i) => li.classList.toggle('now', BANDS[i] === k));
      lens.classList.toggle('on', !!c);
      if (!c || !this.stage.frozen) return;
      this.stage.loupe(lens, c, 0.14);
      lens.style.borderColor = this.stage.colourAt(c);
      // Beside the pointer, never under it, always on the page.
      const place = this.stage.place, p = pageAt(c, place, this.stage.shotAspect), n = lens.offsetWidth, gap = n * 0.15, x = p.x + gap + n < innerWidth - 8 ? p.x + gap : p.x - gap - n, y = Math.min(innerHeight - n - 8, Math.max(place.top, p.y - n - 10));
      lens.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    };
    return this.cam('p-pick', [this.way(2, true), title, sub, card.el, h('div', 'k-fill'), h('div', 'k-row', this.leave(), act('plain', t('click.photo'), () => this.startClick(), 'camera'), this.diagButton('plain'))], pad, lens);
  }
  /** Which band is wrong, why, and what to do about it. */
  private pickFailed() {
    const p = this.picked as PickResult | 'error', kids: Child[] = [];
    let tips: HTMLElement | null = null;
    if (p === 'error') kids.push(h('p', 'k-lead', t('click.error')));
    else {
      const end = (b: Band): End => { const z = p.zones[b], ok = z.reason === 'ok'; return { state: ok ? 'ok' : 'bad', color: z.color ? css(z.color) : null, title: tt(`ready.${b}`), note: ok ? tt('cal.fine') : t(`fix.${z.reason}`) }; };
      kids.push(saberCard({ hilt: end('hilt'), tip: end('tip') }).el);
      if (BANDS.every((b) => p.zones[b].reason === 'ok')) kids.push(h('p', 'k-lead', t('click.unsure')));
      // Nothing to click better: the sword itself needs colour.
      if (BANDS.some((b) => p.zones[b].reason === 'dark' || p.zones[b].reason === 'grey')) { kids.push(goodColours(t('need.add'))); tips = h('p', 'k-soft', `${t('need.red')} ${t('need.home')}`); }
    }
    return this.two('card p-failed', [this.way(2, true), this.title(t('click.bad')), ...kids, h('div', 'k-fill'),
      h('div', 'k-row p-ways', act('gold', t('click.photo'), () => this.startClick()), p === 'error' ? null : act('steel', t('click.again'), () => this.rePick())),
      h('div', 'k-row', this.leave(), this.noSword())], this.diagButton('steel'), tips);
  }
  private whyText(): string {
    const w = this.debugView?.why ?? '', src = this.last?.source ?? 'none';
    if (!w) return t(src === 'none' || src === 'predicted' ? 'why.lost' : 'why.ok');
    return (WHY as readonly string[]).includes(w) ? t(`why.${w as (typeof WHY)[number]}`) : t('why.other', { w });
  }
  private seesButton(kind: 'steel' | 'plain') {
    const b = act(kind, t('sees.toggle'), () => { this.sees = !this.sees; this.hudAt = 0; b.setAttribute('aria-pressed', String(this.sees)); }, 'eye');
    b.setAttribute('aria-pressed', String(this.sees));
    return b;
  }
  private diagButton(kind: 'steel' | 'plain') { const b = act(kind, t('diag.copy'), () => void this.copy(b, this.diagnosis(), 'diag.copy'), 'copy'); return b; }

  /** The word about the last cut: `from` = beginning of the judged one, `at` = when it was said. */
  private said: { at: number; from: number; text: string; kind: 'ok' | 'near' | 'miss' } | null = null;
  /** Praise as soon as the right cut is seen; anything else only when it is over, judged by the same rules as the report. */
  private praise(g: Guide, now: number) {
    const r = g.log.records.at(-1);
    if (r?.step.kind === 'cut' && !r.aborted && this.said?.from !== r.from) {
      const say = (x: string, kind: 'ok' | 'near' | 'miss') => { this.said = { at: now, from: r.from, text: x, kind }; };
      if (now > r.to + LATE) {
        const c = judgeCut(r, g.log.samples, this.last?.u || 0.2);
        if (c.exact) say(t('cut.good'), 'ok'); else if (c.got) say(t('cut.saw', { dir: t(`dir.${c.got}`) }), 'near'); else say(t('cut.none'), 'miss');
      } else if (this.lastCut?.dir === r.step.dir && this.lastCut.at > r.from) say(t('cut.good'), 'ok');
    }
    return this.said && now - this.said.at < PRAISE && g.phase !== 'paused' ? this.said : null;
  }

  private testScreen() {
    const all = this.guide!.list, arm = this.player.mode === 'forearm';
    const title = h('h1', 'k-h1'), sub = h('p', 'k-lead'), fill = bar(), count = h('div', 'k-count'), say = h('div', 'p-say', title, sub, fill), step = h('p', 'k-over'), word = h('div', 'k-shout p-word');
    const dots = all.map(() => h('i')), row = h('div', 'p-dots', ...dots); row.setAttribute('aria-hidden', 'true');
    const film = arm ? null : this.coach('stand'), arrow = arm ? art('p-arrow big', '0 0 48 48', ARROW) : null;
    say.setAttribute('aria-live', 'assertive');
    const show = (move: CoachMove, dir?: CutDir) => {
      if (this.film) { if (dir) this.film.cut = DIR_DEG[dir]; this.film.play(move); }
      if (arrow) { arrow.hidden = !dir; if (dir) arrow.style.rotate = `${-DIR_DEG[dir]}deg`; }
    };
    this.live = (now) => {
      const g = this.guide; if (!g) return;
      const st = g.step, left = g.left(now), ph = g.phase;
      let a = '', b = '', n = 0, f = 0;
      if (ph === 'intro') { a = t('test.intro'); b = t(!arm && this.cramped() ? 'free.stepBack' : 'test.introSub'); n = Math.ceil(left / 1000); show('stand'); }
      else if (ph === 'finish') { a = t('test.done'); show('learned'); }
      else if (st?.kind === 'still') {
        const pose = t(`test.${st.pose}${arm ? 'Arm' : ''}` as Key);
        a = ph === 'ready' ? t(arm ? 'test.placeArm' : 'test.place') : t(ph === 'settle' ? 'test.steady' : 'test.still'); b = pose;
        if (ph === 'ready') n = Math.ceil(left / 650); if (ph === 'measure') f = 1 - left / g.T.still;
        show(st.pose === 'vertical' ? 'up' : st.pose === 'horizontal' ? 'level' : 'slant');
      } else if (st?.kind === 'cut') {
        a = ph === 'go' ? t('test.now') : t('test.cut', { dir: t(`dir.${st.dir}`) }); b = t(st.speed === 'slow' ? 'test.slow' : 'test.fast');
        if (ph === 'go') b = t('test.cut', { dir: t(`dir.${st.dir}`) });
        if (ph === 'ready') n = Math.ceil(left / 600);
        show('cut', st.dir);
      } else if (st) {
        a = t(ph === 'ready' ? 'test.hide' : 'test.hidden'); b = t(ph === 'ready' ? 'test.hideSub' : 'test.hiddenSub'); n = Math.ceil(left / 1000);
        if (ph === 'measure') f = 1 - left / (g.T.grace + g.T.hidden);
        show('hide');
      }
      const paused = ph === 'paused' || (ph === 'intro' && !!g.trouble), p = this.praise(g, now);
      say.classList.toggle('off', paused); say.dataset.phase = ph;
      text(title, a); text(sub, b); fill.set(f); fill.classList.toggle('off', ph !== 'measure');
      text(count, paused || !n || (ph === 'ready' && n > 3 && st?.kind !== 'hidden') ? '' : String(n));
      text(step, st && ph !== 'intro' ? t('test.step', { n: g.index + 1, of: g.list.length }) : t('proof'));
      dots.forEach((d, i) => { const c = `${all[i].kind}${i < g.index ? ' done' : i === g.index && ph !== 'intro' ? ' now' : ''}`; if (d.className !== c) d.className = c; });
      text(word, p?.text ?? ''); word.dataset.kind = p?.kind ?? '';
      this.sounds(g, n);
    };
    return this.cam('p-test', [step, row, say, film ?? h('div', 'p-film', arrow), h('div', 'k-row', this.leave())], count, word);
  }

  /** The verdict, five numbers, what to try; the rest is folded. */
  private reportScreen() {
    const r = this.report!, good = allGood(r), arm = r.mode === 'forearm', view = reportView(r), tips = view.find((e) => e.classList.contains('tips')), hid = r.hidden;
    const pc = (x: number) => `${Math.floor(x * 100 + 1e-6)}%`; // never rounds up past a target
    const NUM: Record<ItemKey, () => [string, string]> = {
      stillFound: () => [pc(r.stillFound), t('goal.min', { x: `${TARGET.stillFound * 100}%` })],
      stillAngle: () => [r.stillDev === null || r.still.some((s) => s.dev === null) ? '–' : `${num(r.stillDev, 1)}°`, t('goal.max', { x: `${TARGET.stillDev}°` })],
      cutFound: () => [pc(r.slow.found), t('goal.min', { x: `${TARGET.cutFound * 100}%` })],
      cutDir: () => [`${r.all.exact}/${r.all.count}`, t('goal.min', { x: Math.ceil(r.all.count * TARGET.cutDir) })],
      hidden: () => [!hid?.frames ? '–' : hid.invented ? `${num(hid.inventedMs / 1000, 1)} s` : t('tile.never'), t('goal.none')],
    };
    const tile = (k: ItemKey, ok: boolean) => { const [v, goal] = NUM[k](); return h('li', `k-tile${ok ? '' : ' warn'}`, h('b', '', v), h('span', '', t(`tile.${k}`)), h('small', '', icon(ok ? 'tick' : 'alert'), goal)); };
    const copy = act('steel', t('rep.copy'), () => void this.copy(copy, reportText(this.report!, this.meta(), this.calInfo()), 'rep.copy'), 'copy');
    const again = (kind: 'gold' | 'steel') => act(kind, t('rep.again'), () => this.startTest(), 'again');
    const learn = act('gold', t('rep.learn'), () => { this.guide = null; this.show('calIntro'); }, 'sword');
    const more = h('details', 'p-details', h('summary', 'k-btn k-plain', icon('more'), h('span', '', t('rep.details'))), h('div', 'k-plate', ...view.filter((e) => e !== tips), h('div', 'k-row', copy, act('steel', t('rep.save'), () => this.save()))));
    more.ontoggle = () => { if (more.open) more.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
    return this.scene('card p-report', h('p', 'k-over', t('proof')), this.title(t(good ? 'rep.good' : 'rep.mixed')), h('ul', 'k-tiles', ...r.items.map((i) => tile(i.key, i.ok))), tips,
      h('div', 'k-row', good ? act('gold', t('rep.play'), play, 'play') : arm ? again('gold') : learn, (good || !arm) && again('steel'), act('steel', t('rep.free'), () => this.back(), 'back')), more);
  }

  // ───────────────────────── report
  private meta(): Meta {
    const i = this.source?.info, e = this.exposure;
    return { width: i?.width ?? 0, height: i?.height ?? 0, path: i?.path ?? '?', delegate: i?.delegate ?? '?', exposure: !e ? 'auto' : e.applied ? `short ${e.exposureMs ?? '?'} ms` : `auto (${e.reason ?? '?'})`, userAgent: navigator.userAgent };
  }
  private calInfo(): CalInfo { const p = this.player.profile; return { how: p ? this.player.how ?? null : null, profile: p, last: this.try }; }
  private diagnosis(): string {
    const r = this.rate, n = r.length, sec = n > 1 ? (r[n - 1].t - r[0].t) / 1000 : NaN, skipped = r.slice(1).reduce((a, x) => a + x.skipped, 0);
    return diagText(this.meta(), this.calInfo(), {
      screen: this.screen, mode: this.player.mode, hand: this.player.hand, cameraFps: (n - 1 + skipped) / sec, analysedFps: (n - 1) / sec,
      lat: this.lat, aspect: this.last?.aspect ?? NaN, recent: this.recent, debug: this.debugView,
    });
  }
  private async copy(b: HTMLButtonElement, s: string, label: Key) {
    let ok = true;
    try { await navigator.clipboard.writeText(s); } catch { ok = false; }
    const word = b.lastElementChild!;
    text(word, t(ok ? 'rep.copied' : 'rep.copyFail'));
    if (ok) { setTimeout(() => text(word, t(label)), 1800); return; }
    const area = h('textarea'), box = h('section', 'k-plate p-paste', h('p', 'k-lead', t('rep.copyFail')), area, h('div', 'k-row', act('steel', t('close'), () => { box.remove(); text(word, t(label)); })));
    area.readOnly = true; area.value = s; area.rows = 14; this.ui.append(box); area.focus(); area.select();
  }
  private save() {
    if (!this.guide || !this.report) return;
    const a = h('a'), url = URL.createObjectURL(new Blob([reportJson(this.report, this.meta(), this.calInfo(), this.guide.log)], { type: 'application/json' }));
    a.href = url; a.download = `cavaler-proba-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

/** A button of the kit. The gold one is the page's main button: Enter presses it. */
function act(kind: 'gold' | 'steel' | 'plain', label: string, on: () => void, i?: IconId, cls = '') {
  // Without the blur, Enter would press the last clicked button again instead of the main one.
  return btn(kind, label, (b) => { on(); if (b.isConnected) b.blur(); }, { icon: i, cls: `${kind === 'gold' ? 'main ' : ''}${cls}`.trim() });
}
const play = () => { location.href = GAME; };
const goodColours = (lead: string) => colours(lead, (['green', 'blue', 'yellow', 'pink'] as const).map((id) => ({ id, name: t(`c.${id}`) })));
/** The sword of the drawings before any colour is known: hilt, tip. */
const EXAMPLE: [string, string] = [COLOURS.yellow, COLOURS.green];
const WHY = ['no-profile', 'no-hilt', 'no-tip', 'no-bands', 'too-far-from-hand', 'bad-length', 'waiting-motion', 'no-pose'] as const;
const lower = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
initLang();
new App(document.getElementById('app')!);
