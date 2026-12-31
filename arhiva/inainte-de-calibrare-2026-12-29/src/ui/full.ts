/** The full screen button: one for the whole page, top right, beside the pause button while there is one. Esc leaves full screen (the browser's own rule). */
import { getLang } from '../comun/i18n.ts';
import { art, h } from './kit.ts';
import './full.css';

type Doc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }; type Root = HTMLElement & { webkitRequestFullscreen?: () => void };
const IN = '<path d="M18 7H7v11M30 7h11v11M18 41H7V30M30 41h11V30" stroke-width="5.5"/>', OUT = '<path d="M7 18h11V7M41 18H30V7M7 30h11v11M41 30H30v11" stroke-width="5.5"/>';

export function fullButton() {
  const d = document as Doc, r = document.documentElement as Root, go = r.requestFullscreen ?? r.webkitRequestFullscreen; if (!go || document.querySelector('.k-full')) return;
  const open = art('k-icon', '0 0 48 48', `<g stroke="currentColor">${IN}</g>`), close = art('k-icon', '0 0 48 48', `<g stroke="currentColor">${OUT}</g>`), b = h('button', 'k-btn k-steel k-full', open, close), box = h('div', 'k k-fullbox', b); b.type = 'button';
  const is = () => !!(d.fullscreenElement ?? d.webkitFullscreenElement);
  const paint = () => { const on = is(), ro = getLang() === 'ro'; open.hidden = on; close.hidden = !on; b.title = on ? (ro ? 'Ieși din ecran complet' : 'Leave full screen') : ro ? 'Ecran complet' : 'Full screen'; b.setAttribute('aria-label', b.title); };
  // Never keeps the focus: Space jumps and Enter takes the golden button of a card.
  b.addEventListener('pointerdown', (e) => e.preventDefault()); b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', () => { b.blur(); if (is()) void (d.exitFullscreen ?? d.webkitExitFullscreen)?.call(d); else void Promise.resolve(go.call(r)).catch(() => {}); });
  for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, paint);
  b.addEventListener('pointerenter', paint); paint(); document.body.append(box);
}
