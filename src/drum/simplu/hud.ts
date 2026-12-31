/** Words and signs of the road, read from 3 m. One big text at a time: the word that says what to do goes before everything else. */
import { getLang } from '../../comun/i18n.ts';
import type { Ask, RoadView, Text } from './types.ts';

export const L = (ro: string, en: string): Text => ({ ro, en }), say = (t: Text) => t[getLang()];
export const PARTS = [L('Globurile', 'The globes'), L('Firele', 'The wires'), L('Hoțul', 'The thief')];
const WORDS: Record<Ask, Text> = { jump: L('SARI!', 'JUMP!'), duck: L('JOS!', 'DOWN!'), left: L('PAS!', 'STEP!'), right: L('PAS!', 'STEP!'), side: L('PAS!', 'STEP!'), shield: L('SCUT!', 'SHIELD!'), slash: L('TAIE!', 'CUT!'), special: L('SABIA SUS!', 'SWORD UP!') };
const pic = (d: string) => `<svg viewBox="0 0 100 100" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#1b2145" stroke-width="24">${d}</g><g stroke="currentColor" stroke-width="12">${d}</g></svg>`;
const ICONS: Record<Ask, string> = {
  jump: pic('<path d="M50 74V14M24 38L50 12L76 38M22 90H78"/>'), duck: pic('<path d="M50 10V66M24 44L50 70L76 44M22 90H78"/>'), left: pic('<path d="M90 50H14M42 20L12 50L42 80"/>'), right: pic('<path d="M10 50H86M58 20L88 50L58 80"/>'), side: pic('<path d="M12 50H88M34 26L10 50L34 74M66 26L90 50L66 74"/>'),
  shield: pic('<path d="M50 10L84 22V50C84 70 68 84 50 92C32 84 16 70 16 50V22Z"/>'), slash: pic('<path d="M84 14L40 60M28 48L52 72M36 64L18 82"/>'), special: pic('<path d="M50 8V62M32 62H68M50 62V88"/><path d="M14 40V14M14 14L6 24M14 14L22 24M86 40V14M86 14L78 24M86 14L94 24"/>'),
};
const HEART = '<svg viewBox="0 0 100 92"><path d="M50 88C10 58 4 40 4 27C4 12 15 4 27 4C38 4 46 10 50 19C54 10 62 4 73 4C85 4 96 12 96 27C96 40 90 58 50 88Z" fill="currentColor" stroke="#1b2145" stroke-width="9"/></svg>';
/** A sword lying down; its blade is the bar. */
const BLADE = 'M112 22H452L486 40L452 58H112Z', SWORD = `<svg viewBox="0 0 500 80"><defs><clipPath id="d-blade"><path d="${BLADE}"/></clipPath></defs><path d="M20 30H88V8H112V72H88V50H20Z" fill="#dfe7ff" stroke="#1b2145" stroke-width="9" stroke-linejoin="round"/><path d="${BLADE}" fill="#2c3568" stroke="#1b2145" stroke-width="14" stroke-linejoin="round"/><g clip-path="url(#d-blade)"><rect class="d-fill" x="112" y="20" width="376" height="40" fill="#8ff4ff"/></g><path d="${BLADE}" fill="none" stroke="#dfe7ff" stroke-width="4" stroke-linejoin="round"/></svg>`;
const clamp = (x: number) => Math.min(1, Math.max(0, x)), el = (cls: string, to: HTMLElement, tag = 'div') => { const e = document.createElement(tag); e.className = cls; to.append(e); return e; };

export class Hud {
  private readonly root: HTMLElement; private readonly hearts: HTMLElement; private readonly sword: HTMLElement; private readonly fill: SVGElement; private readonly hint: HTMLElement; private readonly shout: HTMLElement; private readonly bubble: HTMLElement; private readonly red: HTMLElement; private readonly white: HTMLElement;
  private hinted: Ask | null = null; private said = { rank: 0, left: 0, age: 0 }; private talk = 0; private flashed = 0; private hurt = 0; private light = 0; private bump = 0; private calm = 0; private wait = 0;
  constructor(root: HTMLElement) {
    const h = this.root = el('d-hud', root); this.white = el('d-white', h); this.red = el('d-hurt', h); this.hearts = el('d-hearts', h); this.sword = el('d-sword', h); this.sword.innerHTML = SWORD; this.fill = this.sword.querySelector('.d-fill')!;
    this.hint = el('d-hint', h); el('', this.hint, 'span'); el('d-word', this.hint, 'b'); this.shout = el('d-shout d-word', h); this.bubble = el('d-bubble', h);
  }
  reset() { this.said = { rank: 0, left: 0, age: 0 }; this.wait = this.calm = this.talk = this.flashed = this.hurt = this.light = 0; this.hinted = null; this.hint.classList.remove('on'); this.shout.style.opacity = '0'; this.bubble.classList.remove('on'); }
  show(on: boolean) { this.root.hidden = !on; }
  tell(text: Text, rank: number, seconds: number, cls = '') { if (this.said.left > 0 && rank < this.said.rank) return; this.said = { rank, left: seconds, age: 0 }; this.shout.textContent = say(text); this.shout.className = `d-shout d-word ${cls}`; }
  /** The title of a piece is read first. */
  speak(text: Text, ms: number) { this.wait = this.said.rank >= 4 ? Math.max(0, this.said.left) : 0; this.talk = ms / 1000; this.bubble.textContent = say(text); }
  get talking() { return this.talk > 0; }
  /** Never more than three a second. */
  flash(k: number) { if (this.calm > 0) return; this.calm = 0.36; this.flashed = Math.max(this.flashed, k * 0.6); }
  wound() { this.hurt = 1; }
  gain() { this.bump = 1; }
  /** at: where the speaker's head is on the screen, px. */
  render(v: RoadView, dt: number, at: { x: number; y: number } | null) {
    const now = v.state === 'play' ? v.hint : null; if (now !== this.hinted) { this.hinted = now; if (now) { this.hint.children[0].innerHTML = ICONS[now]; this.hint.children[1].textContent = say(WORDS[now]); this.hint.className = `d-hint${now === 'slash' || now === 'special' ? ' mine' : ''}${say(WORDS[now]).length > 7 ? ' long' : ''}`; void this.hint.offsetWidth; } this.hint.classList.toggle('on', !!now); }
    const s = this.said; s.age += dt; s.left -= dt; this.shout.style.opacity = s.left > 0 && !now && (this.talk <= 0 || this.wait > 0) ? String(clamp(s.left / 0.15)) : '0'; this.shout.style.setProperty('--z', String(1 + 0.45 * Math.exp(-s.age * 16)));
    this.calm -= dt; if (this.wait > 0) this.wait -= dt; else this.talk -= dt; const open = this.talk > 0 && this.wait <= 0 && !!at && v.state === 'play'; this.bubble.classList.toggle('on', open); if (open) { const w = innerWidth, half = this.bubble.offsetWidth / 2 + 12; this.bubble.style.transform = `translate(${Math.min(w - half, Math.max(half, at!.x)).toFixed(1)}px, ${Math.max(this.bubble.offsetHeight + innerHeight * 0.13, at!.y).toFixed(1)}px) translate(-50%, -100%)`; }
    const fight = v.at === 'fight', h = v.hero; this.hearts.classList.toggle('on', fight); if (this.hearts.childElementCount !== h.maxHearts) { this.hearts.replaceChildren(); for (let i = 0; i < h.maxHearts; i++) el('', this.hearts, 'i').innerHTML = HEART; } [...this.hearts.children].forEach((c, i) => c.classList.toggle('gone', i >= h.hearts));
    this.light += (v.light - this.light) * (1 - Math.exp(-dt * 7)); this.bump *= Math.exp(-dt * 7); this.fill.style.transform = `translateX(${((this.light - 1) * 376).toFixed(1)}px)`; this.sword.classList.toggle('full', v.light >= 0.995); this.sword.style.scale = String(1 + 0.12 * this.bump);
    this.hurt *= Math.exp(-dt * 4); this.red.style.opacity = this.hurt.toFixed(2); this.flashed *= Math.exp(-dt * 9); this.white.style.opacity = this.flashed.toFixed(2);
  }
}
