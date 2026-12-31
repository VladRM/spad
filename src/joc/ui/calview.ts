/** Learning the colours of the sword, on the page: first what the sword needs, then the big mirrored picture with what to do now beside it, and the few choices. */
import { getLang, t } from '../../comun/i18n.ts';
import { loadPlayer } from '../../comun/store.ts';
import { absNow } from '../../track/types.ts';
import { auto, bar, btn, h, seg, steps, text } from '../../ui/kit.ts';
import { Coach } from '../../ui/coach.ts';
import { colours, COLOURS, saberCard } from '../../ui/sword.ts';
import { bandColour, calWords, drawCalibration, isReady, type Calibration, type CalibrationState } from '../../comun/input/calibrate.ts';
import type { CameraInput } from '../../comun/input/sword-camera.ts';
import { tt } from '../../comun/ui/text.ts';

/** ms until colours that are not perfect are used anyway: the child stands far from the keyboard, and they mostly work. */
const ANYWAY = 9000;
/** The picture while nothing is being learned yet. */
const LOOK: CalibrationState = { step: 'hide', hint: 'wait', progress: 0, count: 0, outline: null, zones: null, result: null, bad: false, slow: false, dim: false };

/** Runs until the player is ready (true) or goes back (false). `back()` leaves from outside (Esc). */
export function calibrateView(root: HTMLElement, cam: CameraInput, force = false): { done: Promise<boolean>; back: () => void } {
  const cv = h('canvas'), g = cv.getContext('2d')!, count = h('div', 'k-count'), side = h('div', 'k-side');
  const el = h('main', 'k k-cam j-cal', side, h('div', 'k-view', cv, count));
  root.append(el);
  const known = loadPlayer(), coach = new Coach('hide', { hand: known.hand, bands: [COLOURS.yellow, COLOURS.green] });
  /** Null while the sword is being got ready; learning starts when somebody says so. */
  let cal: Calibration | null = null;
  /** Somebody said which hand it is. Otherwise the one that held the sword in the outline decides: hero, pictures and shield follow it. */
  let told = false;
  let raf = 0, made = '', stopAuto = () => {}, finish!: (ok: boolean) => void;
  const done = new Promise<boolean>((r) => { finish = (ok) => { cancelAnimationFrame(raf); stopAuto(); coach.stop(); el.remove(); r(ok); }; });
  const back = () => { cal?.cancel(); finish(false); };
  const begin = () => { cal = cam.calibrate({ force }); };
  const title = h('h1', 'k-h1'), sub = h('p', 'k-lead'), fill = bar();
  title.setAttribute('role', 'status');
  const way = (now: number) => steps([tt('step.bands'), tt('step.room'), tt('step.outline'), tt('step.done')], now);
  const hand = (on: (x: 'left' | 'right') => void) => [h('span', 'k-soft', tt('cal.handShort')), seg(t('cal.hand'), ['left', 'right'] as const, cal?.player.hand ?? known.hand, (x) => t(x), on)];
  const leave = () => btn('plain', tt('back'), back, { icon: 'back' }), forearm = () => btn('plain', t('forearm'), () => cal!.forearm(), { icon: 'arm' });
  const small = (label: string, name: string, on: () => void) => { const b = btn('steel', label, on, { cls: 'j-size' }); b.setAttribute('aria-label', name); b.title = name; return b; };

  /** What the sword needs. A grown-up is still at the keyboard. */
  function ready() {
    el.classList.add('wide');
    const go = btn('gold', tt('ready.go'), begin, { cls: 'j-main' });
    side.replaceChildren(way(0), h('h1', 'k-h1', tt('ready.title')), h('p', 'k-lead', tt('ready.sub')),
      saberCard({ hilt: { state: 'empty', color: COLOURS.yellow, title: tt('ready.hilt'), note: tt('ready.hiltNote') }, tip: { state: 'empty', color: COLOURS.green, title: tt('ready.tip'), note: tt('ready.tipNote') } }, { size: '10–12 cm' }).el,
      colours(tt('ready.good'), (['green', 'blue', 'yellow', 'pink'] as const).map((id) => ({ id, name: t(`c.${id}`) }))), h('p', 'k-soft', tt('ready.bad')),
      h('div', 'k-fill'), h('div', 'k-row', go, btn('steel', t('forearm'), () => { begin(); cal!.forearm(); }, { icon: 'arm' }), leave()));
    go.focus({ preventScroll: true });
  }
  const trial = () => btn('plain', tt('ready.trial'), () => { location.href = './index.html'; }, { icon: 'target' });
  /** The nearest of the good colours to a red guard is pink: dark and on the orange side of it, it is called what the child sees. */
  const named = (r: NonNullable<CalibrationState['result']>, b: 'hilt' | 'tip') => r[b].name === 'pink' && r.profile[b].u < 0 && r.profile[b].y < 100 ? tt('c.red') : t(`c.${r[b].name}`);
  function build(s: CalibrationState) {
    el.classList.remove('wide');
    const c = cal!, result = s.step === 'result' && s.result;
    stopAuto();
    if (result) {
      const end = (b: 'hilt' | 'tip') => ({ state: result[b].conflict ? 'bad' as const : 'ok' as const, color: bandColour(result, b), title: `${tt(`ready.${b}`)}: ${named(result, b)}`, note: !result[b].conflict ? tt('cal.fine') : t(result[b].onBody ? 'res.body' : 'res.room') });
      coach.bands = [bandColour(result, 'hilt'), bandColour(result, 'tip')]; coach.play(s.bad ? 'show' : 'learned');
      const go = btn('gold', t(s.bad ? 'res.anyway' : 'res.next'), () => c.accept(), { cls: 'j-main' });
      side.replaceChildren(way(3), title, sub, saberCard({ hilt: end('hilt'), tip: end('tip') }).el, s.bad ? '' : fill, h('div', 'k-fill'), h('div', 'k-row', go, btn('plain', t('res.again'), () => c.again(), { icon: 'again' }), leave(), ...(s.bad || s.slow ? [trial()] : [])));
      if (s.bad) stopAuto = auto(go, ANYWAY);
      return;
    }
    coach.hand = c.player.hand; coach.play(s.step === 'hide' ? 'hide' : 'outline');
    side.replaceChildren(way(s.step === 'hide' ? 1 : 2), title, sub, fill, coach.el, h('div', 'k-set', ...hand((x) => { told = true; c.setHand(x); }), ...(s.step === 'outline' ? [h('span', 'k-soft', tt('cal.size')), h('div', 'k-row', small('−', t('cal.shorter'), () => c.resize(-0.1)), small('+', t('cal.longer'), () => c.resize(0.1)))] : [])),
      h('div', 'k-row', leave(), forearm()),
      ...(s.slow ? [trial()] : []));
  }

  const tick = () => {
    const now = absNow(), c = cal;
    cam.poll(now, null);                                        // empties the queue and moves the cartoon player of ?fake
    if (!cam.source) return finish(false);
    const seen = c?.state.result?.profile.hand;
    if (c && seen && !told) c.player.hand = seen;
    const poor = !!c && c.state.step === 'result' && c.state.bad;
    c?.tick(now);
    if (c?.done) return finish(true);
    raf = requestAnimationFrame(tick);
    const k = Math.min(devicePixelRatio || 1, 1.5), box = cv.parentElement!, a = cam.last?.aspect ?? 4 / 3, wide = Math.floor(Math.min(box.clientWidth, box.clientHeight * a));
    if (cv.style.width !== `${wide}px`) { cv.style.width = `${wide}px`; cv.style.height = `${Math.floor(wide / a)}px`; }
    const w = Math.round(cv.clientWidth * k), hh = Math.round(cv.clientHeight * k);
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
    const s = c?.state ?? LOOK;
    if (w && hh) drawCalibration(g, cam.last, s);
    const key = c ? `${s.step}|${s.bad}|${s.slow}|${c.player.hand}|${getLang()}` : `ready|${getLang()}`;
    if (made !== key) { made = key; if (c) build(s); else ready(); }
    if (!c) return;
    const words = calWords(s);
    text(title, words.title); text(sub, s.slow ? t('cal.slow') : poor ? `${words.sub} ${tt('cal.anyway')}` : s.step === 'result' ? tt('cal.yours') : words.sub);
    text(count, s.count && s.hint === 'wait' ? String(s.count) : '');
    fill.set(s.progress);
  };
  if (!force && isReady(known)) begin();
  raf = requestAnimationFrame(tick);
  return { done, back };
}
