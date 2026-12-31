/** The parts every screen is built from; how they look is in kit.css. No words, no game logic. */
import './kit.css';

export type Child = Node | string | null | false | undefined;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
}
/** Decorative drawing; what it means is always also written. */
export function art(cls: string, box: string, inner: string) {
  const e = h('span', cls);
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<svg viewBox="${box}" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  return e;
}
const PATHS = {
  sword: '<path d="M18 30 40 8" stroke-width="7"/><path d="m9 27 12 12M8 40l6-6" stroke-width="4.5"/>',
  mouse: '<rect x="13" y="6" width="22" height="36" rx="11"/><path d="M24 14v7" stroke-width="4.5"/>',
  eye: '<path d="M4 24s7-13 20-13 20 13 20 13-7 13-20 13S4 24 4 24Z"/><circle cx="24" cy="24" r="6" fill="currentColor"/>',
  space: '<circle cx="24" cy="24" r="4.500" fill="currentColor"/><path d="M24 14V5m-5 5 5-5 5 5M24 34v9m-5-5 5 5 5-5M14 24H5m5-5-5 5 5 5M34 24h9m-5-5 5 5-5 5"/>',
  alone: '<circle cx="24" cy="13" r="6"/><path d="M14 40v-8a10 10 0 0 1 20 0v8"/><path d="M5 12v24M43 12v24" stroke-dasharray="1 7"/>',
  safe: '<rect x="10" y="21" width="28" height="20" rx="4"/><path d="M16 21v-6a8 8 0 0 1 16 0v6M24 29v5"/>',
  pause: '<path d="M17 12v24M31 12v24" stroke-width="7"/>',
  play: '<path d="M16 9v30l24-15Z" fill="currentColor"/>',
  back: '<path d="M40 24H9m12-13L8 24l13 13" stroke-width="5"/>',
  again: '<path d="M39 20A16 16 0 1 0 40 28M40 9v12H28" stroke-width="5"/>',
  map: '<path d="m6 12 12-5 12 5 12-5v29l-12 5-12-5-12 5ZM18 7v29M30 12v29"/>',
  exit: '<path d="M20 8H8v32h12M18 24h23m-9-9 9 9-9 9" stroke-width="4.5"/>',
  sound: '<path d="M7 18v12h8l11 9V9l-11 9Z" fill="currentColor"/><path d="M33 17c4 4 4 10 0 14M38 11c8 8 8 18 0 26"/>',
  mute: '<path d="M7 18v12h8l11 9V9l-11 9Z" fill="currentColor"/><path d="m33 19 10 10m0-10L33 29" stroke-width="4.5"/>',
  camera: '<rect x="4" y="13" width="40" height="28" rx="6"/><path d="m16 13 3-6h10l3 6"/><circle cx="24" cy="27" r="7"/>',
  arm: '<path d="M8 38 22 24l16-14M22 24l-6-8" stroke-width="7"/>',
  more: '<circle cx="9" cy="24" r="4" fill="currentColor"/><circle cx="24" cy="24" r="4" fill="currentColor"/><circle cx="39" cy="24" r="4" fill="currentColor"/>',
  copy: '<rect x="16" y="14" width="24" height="28" rx="4"/><path d="M32 8H12a4 4 0 0 0-4 4v22"/>',
  tick: '<path d="M8 26 20 37 41 11" stroke-width="8"/>',
  alert: '<path d="M24 8v20" stroke-width="8"/><path d="M24 40v.1" stroke-width="9"/>',
  light: '<circle cx="24" cy="24" r="8" fill="currentColor"/><path d="M24 4v5M24 39v5M4 24h5M39 24h5M10 10l3 3M35 35l3 3M38 10l-3 3M13 35l-3 3" stroke-width="4.5"/>',
  clock: '<circle cx="24" cy="26" r="17"/><path d="M24 16v10l7 5M18 4h12"/>',
  target: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="6" fill="currentColor"/><path d="M24 2v9M24 37v9M2 24h9M37 24h9"/>',
};
export type IconId = keyof typeof PATHS;
export const icon = (id: IconId, cls = '') => art(`k-icon${cls && ` ${cls}`}`, '0 0 48 48', `<g stroke="currentColor" stroke-width="4">${PATHS[id]}</g>`);

/** `kind`: gold = the one thing to do now, steel = the others, plain = hardly there. `cls` = extra names for the page and its tests. */
export function btn(kind: 'gold' | 'steel' | 'plain', label: Child, on: (b: HTMLButtonElement) => void, o: { icon?: IconId; cls?: string } = {}) {
  const b = h('button', `k-btn${kind === 'steel' ? '' : ` k-${kind}`}${o.cls ? ` ${o.cls}` : ''}`, o.icon && icon(o.icon), typeof label === 'string' ? h('span', '', label) : label);
  b.type = 'button'; b.onclick = () => on(b);
  return b;
}
/** The gold button that presses itself after `ms`. Returns a stop function. */
export function auto(b: HTMLButtonElement, ms: number): () => void {
  b.style.setProperty('--auto', `${ms}ms`); b.append(h('i', 'k-auto'));
  const t = setTimeout(() => { if (b.isConnected) b.click(); }, ms);
  return () => clearTimeout(t);
}
/** One of a few. */
export function seg<T extends string>(label: string, all: readonly T[], now: T, name: (x: T) => Child, on: (x: T) => void) {
  const e = h('div', 'k-seg'); e.setAttribute('role', 'group'); e.setAttribute('aria-label', label);
  const bs = all.map((x) => { const b = h('button', '', name(x)); b.type = 'button'; b.dataset.value = x; b.onclick = () => { set(x); on(x); }; return b; });
  const set = (x: T) => bs.forEach((b, i) => b.setAttribute('aria-pressed', String(all[i] === x)));
  set(now); e.append(...bs);
  return Object.assign(e, { set });
}
export function bar() { const i = h('i'), e = h('div', 'k-bar', i); return Object.assign(e, { set: (k: number) => { const s = `scaleX(${Math.min(1, Math.max(0, k)).toFixed(3)})`; if (i.style.transform !== s) i.style.transform = s; } }); }
/** Where we are on the way: names of all steps, index of the present one (names.length = all done). */
export function steps(names: string[], now: number) {
  return h('ol', 'k-steps', ...names.map((n, i) => { const li = h('li', i < now ? 'done' : i === now ? 'now' : '', h('i', '', i < now ? icon('tick') : String(i + 1)), h('span', '', n)); li.setAttribute('aria-label', n); if (i === now) li.setAttribute('aria-current', 'step'); return li; }));
}
export function text(e: Element, s: string) { if (e.textContent !== s) e.textContent = s; }
