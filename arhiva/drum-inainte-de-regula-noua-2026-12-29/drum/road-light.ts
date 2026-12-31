/**
 * The light of the open gate: grows from it until it fills the picture, the scene behind it is changed, then it melts away. Slow and warm, no flash.
 * Only opacity and transform move, so it stays smooth while the next scene takes over the graphics card.
 */
import { h } from '../ui/kit.ts';

const GROW = 1100, MELT = 1200;
const ORB = 'position:absolute;left:0;top:0;width:200vmax;height:200vmax;margin:-100vmax;border-radius:50%;background:radial-gradient(closest-side,#FFFDF2 0,#FFF3CE 34%,#FFE3A0CC 58%,#FFD27A55 80%,#FFD27A00);will-change:transform,opacity';
const VEIL = 'position:absolute;inset:0;background:#FFF1CC;will-change:opacity';

export class GateLight {
  private readonly orb = h('i'); private readonly veil = h('i'); private readonly el = h('div', '', this.orb, this.veil); private run = 0;
  constructor(root: HTMLElement) { this.el.style.cssText = 'position:fixed;inset:0;z-index:25;overflow:hidden;pointer-events:none'; this.orb.style.cssText = ORB; this.veil.style.cssText = VEIL; this.el.dataset.light = '1'; this.el.hidden = true; root.append(this.el); }
  get on() { return !this.el.hidden; }
  /** Fills the picture from the point (css px) on. */
  async grow(at: { x: number; y: number }) {
    this.run++; for (const a of this.el.getAnimations({ subtree: true })) a.cancel(); this.el.hidden = false; this.el.style.opacity = '1';
    this.orb.style.left = `${at.x}px`; this.orb.style.top = `${at.y}px`;
    this.orb.animate([{ transform: 'scale(.04)', opacity: 0 }, { transform: 'scale(.14)', opacity: 0.85, offset: 0.35 }, { transform: 'scale(1.6)', opacity: 1 }], { duration: GROW, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
    await this.veil.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: GROW, fill: 'forwards' }).finished.catch(() => {});
  }
  /** Melts away. The new picture has been drawn before: two frames of patience. */
  async melt() {
    if (this.el.hidden) return; const mine = ++this.run; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (mine !== this.run) return;
    await this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MELT, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {});
    if (mine === this.run) { this.el.hidden = true; for (const a of this.el.getAnimations({ subtree: true })) a.cancel(); }
  }
}
