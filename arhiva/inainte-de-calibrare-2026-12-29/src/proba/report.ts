/** The verdict in words: on screen, as text to paste, and as numbers to save. Never pictures, names or the camera's label. */
import type { TestLog } from './guide.ts';
import { calLines, shareText, type CalInfo, type Meta } from './diag.ts';
import { TARGET, type ItemKey, type Results } from './metrics.ts';
import { num, t, type Key } from '../comun/i18n.ts';


const pc = (x: number) => String(Math.floor(x * 100 + 1e-6)); // never rounds up past a target
const ms = (x: number | null) => (x === null ? '–' : String(Math.round(x)));
/** Short times stay visible: 33 ms is not "0.0 s". */
const span = (x: number) => (x < 1000 ? `${Math.round(x)} ms` : `${num(x / 1000, 1)} s`);
const one = (x: number | null) => (x === null ? '–' : num(x, 1));

function value(k: ItemKey, r: Results): string {
  if (k === 'stillFound') return t('rep.stillFound.v', { a: pc(r.stillFound), b: TARGET.stillFound * 100 });
  if (k === 'stillAngle')
    return r.stillDev === null || r.still.some((s) => s.dev === null) ? t('rep.noAngle') : t('rep.stillAngle.v', { a: one(r.stillDev), b: TARGET.stillDev });
  if (k === 'cutFound') return t('rep.cutFound.v', { a: pc(r.slow.found), b: TARGET.cutFound * 100 });
  if (k === 'cutDir') {
    const a = r.all;
    return t('rep.cutDir.v', { a: a.exact, n: a.count, b: Math.ceil(a.count * TARGET.cutDir) }) + (a.near > a.exact ? t('rep.near', { a: a.near, n: a.count }) : '');
  }
  const h = r.hidden!;
  if (!h.frames) return t('rep.hidden.none');
  return h.invented ? t('rep.hidden.bad', { a: span(h.inventedMs), s: Math.round(h.seconds), b: span(h.longestMs) }) : t('rep.hidden.ok', { s: Math.round(h.seconds) });
}
const label = (k: ItemKey) => t(`rep.${k}` as Key);
export const allGood = (r: Results) => r.items.every((i) => i.ok);
const delayLine = (r: Results) => (r.delayShownMed === null ? t('rep.delayNoCut', { a: ms(r.general.latMed) }) : t('rep.delay', { a: ms(r.general.latMed), b: ms(r.delayShownMed) }));
const sureLine = (r: Results) => t('rep.sure', { a: pc(r.still.length ? r.still.reduce((a, s) => a + s.sure, 0) / r.still.length : 0), b: pc(r.slow.sure), c: pc(r.fast.sure) });
const fastLine = (r: Results) => t('rep.fast', { a: pc(r.fast.found), b: r.fast.exact, n: r.fast.count });

export function reportView(r: Results): HTMLElement[] {
  const el = (tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const list = el('ul', 'verdicts');
  for (const i of r.items) {
    const li = el('li', i.ok ? 'ok' : 'weak'), body = el('div', '');
    const mark = el('span', 'mark', i.ok ? '✓' : '!'); mark.setAttribute('aria-hidden', 'true');
    body.append(el('b', '', label(i.key)), el('span', '', value(i.key, r)));
    li.append(mark, body, el('em', '', t(i.ok ? 'rep.pass' : 'rep.weak')));
    list.append(li);
  }
  const out = [list];
  if (r.tips.length) {
    const box = el('div', 'tips'), ul = el('ul', '');
    for (const k of r.tips) ul.append(el('li', '', t(`tip.${k}`)));
    box.append(el('h3', '', t('rep.try')), ul); out.push(box);
  }
  const more = el('div', 'fine');
  more.append(el('p', '', fastLine(r)), el('p', '', sureLine(r)), el('p', '', delayLine(r)), el('h3', '', t('rep.measured')), el('p', '', t('rep.honest1')), el('p', '', t('rep.honest2')));
  if (r.general.captureKnown < 0.9) more.append(el('p', '', t('rep.honest3')));
  out.push(more);
  return out;
}

export function reportText(r: Results, m: Meta, c: CalInfo): string {
  const g = r.general, L: string[] = [];
  L.push(`${t('title')} · ${t('proof')} · ${new Date().toISOString().slice(0, 16)}Z`, t(allGood(r) ? 'rep.good' : 'rep.mixed'), '');
  for (const i of r.items) L.push(`[${i.ok ? 'OK' : '!!'}] ${label(i.key)}: ${value(i.key, r)}`);
  L.push(fastLine(r), sureLine(r), delayLine(r));
  if (r.tips.length) L.push('', `${t('rep.try')}:`, ...r.tips.map((k) => `- ${t(`tip.${k}`)}`));
  L.push('', `mode=${r.mode} restarts=${r.restarts}`);
  for (const s of r.still) L.push(`${s.id}: n=${s.frames} found=${pc(s.found)}% sure=${pc(s.sure)}% dev=${one(s.dev)} p95=${one(s.devP95)} jitter=${one(s.jitter)} flipped=${pc(s.flipped)}%`);
  for (const c of r.cuts)
    L.push(`${c.id} ${c.dir}: ${c.moved ? `swing n=${c.swingFrames} seen=${pc(c.swingMeasured)}% sure=${pc(c.swingSure)}% pred=${pc(c.swingPredicted)}%` : 'NO MOVEMENT SEEN'} window seen=${pc(c.windowMeasured)}% pred=${pc(c.windowPredicted)}% got=${c.got ?? '-'} delay=${ms(c.delay)}/${ms(c.delayShown)}ms extra=${c.extra}`);
  L.push(`still, why no sure sword: ${shareText(r.stillWhy)}`, ...calLines(c));
  if (r.hidden) L.push(`hidden: n=${r.hidden.frames} invented=${r.hidden.invented} total=${ms(r.hidden.inventedMs)}ms longest=${ms(r.hidden.longestMs)}ms`);
  L.push(
    `camera ${m.width}x${m.height} ${g.cameraFps.toFixed(1)} fps, analysed ${g.analysedFps.toFixed(1)} fps, skipped ${g.skipped}/${g.analysed + g.skipped}`,
    `latency capture->draw median ${ms(g.latMed)} p95 ${ms(g.latP95)} ms, capture time known ${pc(g.captureKnown)}%`,
    `pose ${g.poseMs.toFixed(1)} read ${g.readMs.toFixed(1)} saber ${g.saberMs.toFixed(1)} ms, luma ${Math.round(g.luma)}, shoulders ${g.u.toFixed(2)}, bands seen: grip ${pc(g.hiltSeen)}% tip ${pc(g.tipSeen)}%`,
    `path ${m.path}, delegate ${m.delegate}, exposure ${m.exposure}`, m.userAgent, '', t('rep.honest1'), t('rep.honest2'),
  );
  if (g.captureKnown < 0.9) L.push(t('rep.honest3'));
  return L.join('\n');
}

const r3 = (x: number) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null);
export function reportJson(r: Results, m: Meta, c: CalInfo, log: TestLog): string {
  const t0 = log.samples[0]?.t ?? 0;
  return JSON.stringify({
    kind: 'cavaler-proba', version: 2, meta: m, calibration: c, results: r,
    steps: log.records.map((x) => ({ ...x, from: r3(x.from - t0), to: r3(x.to - t0) })),
    columns: ['t', 'source', 'confidence', 'angle', 'hiltX', 'hiltY', 'tipX', 'tipY', 'flat', 'u', 'latency', 'skipped', 'luma', 'poseMs', 'readMs', 'saberMs', 'phase', 'cut', 'why'],
    rows: log.samples.map((s) => [r3(s.t - t0), s.source, r3(s.confidence), r3(s.angle), r3(s.hilt.x), r3(s.hilt.y), r3(s.tip.x), r3(s.tip.y), r3(s.flat), r3(s.u),
      s.lat === null ? null : r3(s.lat), s.skipped, r3(s.luma), r3(s.pose), r3(s.read), r3(s.saber), s.phase,
      s.cut ? { ...s.cut, onset: r3(s.cut.onset - t0), end: r3(s.cut.end - t0), t: r3(s.cut.t - t0) } : null, s.why ?? null]),
  });
}
