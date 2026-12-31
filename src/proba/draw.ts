/** The mirrored picture and everything painted on it, always from one and the same frame. */
import type { Band, CutDir, DebugView, Outline, SaberState, TrackMsg, Vec } from '../track/types.ts';
import { DIR_DEG, type Anchor } from './geom.ts';
import { sceneAt } from './pick.ts';

export interface Overlay {
  sword?: boolean; skeleton?: boolean;
  /** How much the picture is darkened, 0..1, so the light stands out. */
  dim?: number;
  /** Calibration outline, or the line of a still pose. */
  outline?: { o: Outline; kind: 'cal' | 'line'; good?: boolean; zones?: Record<Band, ZoneLabel> };
  arrow?: { dir: CutDir; hot: boolean; at: Anchor | null };
  marks?: { at: Vec; color: string }[];
  /** What the tracker found, in the learned colours. */
  debug?: { view: DebugView; colors: Record<Band, string> };
}
/** Beside a calibration circle: which end, the colour found there (null = none yet) and what is wrong with it. */
export interface ZoneLabel { name: string; found: string | null; note: string; ok: boolean }
const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
/** Colours of the interface (src/ui/kit.css): light = yours and recognised, cream = still waiting, warn = something is missing. */
const LIGHT = '#8FF4FF', CREAM = '#FFF7E8', WARN = '#FFB27A', FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
/** The two ends in drawings. Deliberately not band colours: those are the player's choice. */
export const END: Record<Band, string> = { hilt: LIGHT, tip: LIGHT };
const still = matchMedia('(prefers-reduced-motion: reduce)');

export class Stage {
  readonly canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d', { alpha: false })!;
  private aspect = 4 / 3;
  private trail: { t: number; hilt: Vec; tip: Vec }[] = [];
  private k = 1;

  constructor(private readonly box: HTMLElement) {
    this.canvas.className = 'picture';
    box.append(this.canvas);
    new ResizeObserver(() => this.fit()).observe(box);
  }
  private fit() {
    const w = this.box.clientWidth, h = this.box.clientHeight;
    if (!w || !h) return;
    const ch = Math.min(h, w / this.aspect), cw = ch * this.aspect, r = Math.min(devicePixelRatio || 1, 1.5);
    this.canvas.style.width = `${cw}px`; this.canvas.style.height = `${ch}px`;
    const W = Math.round(cw * r), H = Math.round(ch * r);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    this.k = H;
  }
  clear() { this.trail = []; this.g.fillStyle = '#070B24'; this.g.fillRect(0, 0, this.canvas.width, this.canvas.height); }

  private p(v: Vec): [number, number] { return [v.x * this.k, (1 - v.y) * this.k]; }

  // ───────────────────────── the frozen frame (memory only)
  private shot: { c: HTMLCanvasElement; px: ImageData; aspect: number } | null = null;
  get frozen() { return !!this.shot; }
  /** Keeps this frame, mirrored, at its own size. False when its picture is gone. */
  freeze(m: TrackMsg): boolean {
    const f = m.frame;
    if (!f) return false;
    const w = 'displayWidth' in f ? f.displayWidth : f.width, h = 'displayHeight' in f ? f.displayHeight : f.height;
    if (!w || !h) return false;
    const c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false, willReadFrequently: true })!;
    c.width = w; c.height = h;
    g.translate(w, 0); g.scale(-1, 1);
    try { g.drawImage(f, 0, 0, w, h); } catch { return false; }
    this.shot = { c, px: g.getImageData(0, 0, w, h), aspect: m.aspect };
    return true;
  }
  thaw() { if (this.shot) this.shot.c.width = this.shot.c.height = 0; this.shot = null; }
  get shotAspect() { return this.shot?.aspect ?? this.aspect; }
  /** The element the picture is centred in, on the page. */
  get place() { return this.box.getBoundingClientRect(); }
  /** Scene position under a page position, or null outside the picture. */
  under(x: number, y: number): Vec | null { return this.shot && sceneAt(x, y, this.place, this.shot.aspect); }
  /** Average colour of a few pixels of the frozen frame. */
  colourAt(v: Vec): string {
    const { px, aspect } = this.shot!, w = px.width, h = px.height, cx = Math.round(v.x / aspect * w - 0.5), cy = Math.round((1 - v.y) * h - 0.5), r = Math.max(1, Math.round(h / 240)), s = [0, 0, 0];
    let n = 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) { const i = (y * w + x) * 4; for (let k = 0; k < 3; k++) s[k] += px.data[i + k]; n++; }
    return `rgb(${s.map((x) => Math.round(x / Math.max(1, n))).join()})`;
  }
  drawShot(marks: { at: Vec; color: string; label: string }[], cross: Vec | null, dim: number) {
    const s = this.shot, g = this.g;
    if (!s) return;
    if (Math.abs(s.aspect - this.aspect) > 0.001) { this.aspect = s.aspect; this.fit(); }
    const W = this.canvas.width, H = this.canvas.height;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.drawImage(s.c, 0, 0, W, H);
    if (dim) { g.fillStyle = `rgba(7,11,40,${dim})`; g.fillRect(0, 0, W, H); }
    for (const m of marks) { this.ring(m.at, 0.045, m.color); this.tag(m.at, 0.045, { name: m.label, found: null, note: '', ok: true }, m.color); }
    if (!cross) return;
    const [x, y] = this.p(cross), gap = 0.03 * H;
    for (const [w, c] of [[0.011, 'rgba(6,10,34,.75)'], [0.0045, '#fff']] as const) {
      g.strokeStyle = c; g.lineWidth = w * H; g.beginPath();
      g.moveTo(0, y); g.lineTo(x - gap, y); g.moveTo(x + gap, y); g.lineTo(W, y); g.moveTo(x, 0); g.lineTo(x, y - gap); g.moveTo(x, y + gap); g.lineTo(x, H); g.stroke();
      g.beginPath(); g.arc(x, y, gap, 0, 7); g.stroke();
    }
  }
  /** Magnifies the frozen frame around a point; `span` = visible part, in image heights. */
  loupe(c: HTMLCanvasElement, v: Vec, span: number) {
    const { c: shot, aspect } = this.shot!, g = c.getContext('2d')!, w = shot.width, h = shot.height, d = span * h, x = v.x / aspect * w, y = (1 - v.y) * h, n = c.width;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#070B24'; g.fillRect(0, 0, n, n);
    g.drawImage(shot, x - d / 2, y - d / 2, d, d, 0, 0, n, n);
    for (const [lw, col] of [[5, 'rgba(6,10,34,.7)'], [2, '#fff']] as const) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(n / 2 - 16, n / 2); g.lineTo(n / 2 + 16, n / 2); g.moveTo(n / 2, n / 2 - 16); g.lineTo(n / 2, n / 2 + 16); g.stroke(); }
  }

  private ring(v: Vec, r: number, color: string, thick = 0.009) {
    const g = this.g, [x, y] = this.p(v);
    g.beginPath(); g.arc(x, y, r * this.k, 0, 7);
    g.strokeStyle = 'rgba(6,10,34,.65)'; g.lineWidth = this.k * (thick + 0.009); g.stroke();
    g.strokeStyle = color; g.lineWidth = this.k * thick; g.stroke();
  }
  /** A pill beside a circle: name, colour found, short reason. Away from the player when there is room. */
  private tag(v: Vec, ring: number, z: ZoneLabel, color: string) {
    const g = this.g, [x, y] = this.p(v), W = this.canvas.width, dpr = W / (this.canvas.clientWidth || W), s = Math.max(0.038 * this.k, 17 * dpr), pad = s * 0.55;
    g.save();
    g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `800 ${s}px ${FONT}`; const a = g.measureText(z.name).width;
    g.font = `600 ${s * 0.86}px ${FONT}`; const b = z.note ? g.measureText(z.note).width : 0;
    const dot = z.note ? s * 1.15 : 0, w = pad * 2 + Math.max(a, (dot ? dot + s * 0.4 : 0) + b), h = z.note ? s * 2.75 : s * 1.6, off = (ring + 0.02) * this.k;
    const fits = (left: number) => left > 4 && left + w < W - 4, right = x + off, left = x - off - w;
    const tx = Math.max(4, Math.min(W - w - 4, x > W / 2 ? (fits(right) ? right : left) : (fits(left) ? left : right))), ty = Math.max(4, Math.min(this.canvas.height - h - 4, y - h / 2));
    g.beginPath(); const q = s * 0.45; g.moveTo(tx + q, ty); for (const [a, b] of [[w - q, 0], [w, q], [w, h - q], [w - q, h], [q, h], [0, h - q], [0, q]]) g.lineTo(tx + a, ty + b); g.closePath(); g.fillStyle = 'rgba(11,16,48,.9)'; g.fill();
    g.strokeStyle = color; g.lineWidth = s * 0.09; g.stroke();
    g.font = `800 ${s}px ${FONT}`; g.fillStyle = color; g.fillText(z.name, tx + pad, ty + s * 0.85);
    if (z.note) {
      const cy = ty + s * 1.95, r = dot / 2;
      g.beginPath(); g.arc(tx + pad + r, cy, r, 0, 7);
      if (z.found) { g.fillStyle = z.found; g.fill(); } else g.setLineDash([s * 0.2, s * 0.2]);
      g.strokeStyle = '#fff'; g.lineWidth = s * 0.1; g.stroke();
      g.font = `600 ${s * 0.86}px ${FONT}`; g.fillStyle = z.ok ? '#D8FBFF' : z.found ? '#FFD9B8' : '#E3EAFF'; g.fillText(z.note, tx + pad + dot + s * 0.4, cy);
    }
    g.restore();
  }
  private blobs({ view, colors }: NonNullable<Overlay['debug']>) {
    const g = this.g;
    for (const b of view.blobs) { g.globalAlpha = b.used ? 1 : 0.75; this.ring(b.at, Math.max(0.012, b.r), colors[b.band], b.used ? 0.013 : 0.004); }
    g.globalAlpha = 1;
  }

  draw(m: TrackMsg, o: Overlay) {
    if (Math.abs(m.aspect - this.aspect) > 0.001) { this.aspect = m.aspect; this.fit(); }
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (m.frame) { g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(m.frame, 0, 0, W, H); g.restore(); }
    else { g.fillStyle = '#0B1136'; g.fillRect(0, 0, W, H); }
    if (o.dim) { g.fillStyle = `rgba(7,11,40,${o.dim})`; g.fillRect(0, 0, W, H); }
    if (o.skeleton) this.skeleton(m);
    if (o.outline) this.outline(o.outline);
    if (o.arrow) this.arrow(o.arrow);
    if (o.sword) this.sword(m.saber); else this.trail = [];
    if (o.debug) this.blobs(o.debug);
    for (const k of o.marks ?? []) this.mark(k.at, k.color);
  }

  private skeleton(m: TrackMsg) {
    const l = m.lm, g = this.g, W = this.canvas.width, H = this.canvas.height;
    if (!l) return;
    const at = (i: number): [number, number] => [(1 - l[i * 4]) * W, l[i * 4 + 1] * H];
    g.strokeStyle = 'rgba(120,190,255,.75)'; g.lineWidth = H * 0.006; g.lineCap = 'round';
    g.beginPath();
    for (const [a, b] of BONES) if (l[a * 4 + 3] >= 0.4 && l[b * 4 + 3] >= 0.4) { g.moveTo(...at(a)); g.lineTo(...at(b)); }
    g.stroke();
  }

  private line(a: Vec, b: Vec, w: number, style: string) {
    const g = this.g;
    g.strokeStyle = style; g.lineWidth = w * this.k; g.beginPath(); g.moveTo(...this.p(a)); g.lineTo(...this.p(b)); g.stroke();
  }

  private sword(s: SaberState) {
    const g = this.g;
    if (s.source === 'none') { this.trail = []; return; }
    const dx = s.tip.x - s.hilt.x, dy = s.tip.y - s.hilt.y, c = Math.min(1, Math.max(0.15, s.confidence)), guess = s.source === 'predicted';
    const a = { x: s.hilt.x - dx * 0.12, y: s.hilt.y - dy * 0.12 }, b = { x: s.tip.x + dx * 0.14, y: s.tip.y + dy * 0.14 };
    const w = Math.max(0.012, Math.min(0.03, (s.u || 0.2) * 0.1));
    g.save();
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    if (this.trail.length && s.t < this.trail[this.trail.length - 1].t) this.trail = [];
    if (!guess && !still.matches) {
      this.trail.push({ t: s.t, hilt: a, tip: b });
      while (this.trail.length && this.trail[0].t < s.t - 150) this.trail.shift();
      const fast = Math.min(1, Math.max(0, (Math.hypot(s.tipV.x, s.tipV.y) - 0.8) / 2));
      for (let i = 1; fast > 0 && i < this.trail.length; i++) {
        const p = this.trail[i - 1], q = this.trail[i];
        g.fillStyle = `rgba(90,200,255,${(0.34 * fast * c * i / this.trail.length).toFixed(3)})`;
        const mid = (z: typeof p): Vec => ({ x: z.hilt.x + (z.tip.x - z.hilt.x) * 0.35, y: z.hilt.y + (z.tip.y - z.hilt.y) * 0.35 });
        g.beginPath(); g.moveTo(...this.p(mid(p))); g.lineTo(...this.p(p.tip)); g.lineTo(...this.p(q.tip)); g.lineTo(...this.p(mid(q))); g.fill();
      }
    } else this.trail = [];
    if (guess) { g.setLineDash([this.k * 0.03, this.k * 0.035]); g.globalAlpha = 0.6; }
    const glow = (v: number) => (v * c).toFixed(3);
    for (let i = 0; i < 16; i++) this.line(a, b, w * (7.4 - i * 0.35), `rgba(${30 + i * 3},${165 + i * 4},255,${glow(0.012 + i * i * 0.0004)})`);
    g.globalCompositeOperation = 'source-over';
    this.line(a, b, w * 1.35, `rgba(143,244,255,${(0.25 + 0.7 * c).toFixed(3)})`);
    this.line(a, b, w * 0.75, `rgba(244,255,255,${(0.2 + 0.8 * c).toFixed(3)})`);
    g.restore();
  }

  private outline({ o, kind, good, zones }: NonNullable<Overlay['outline']>) {
    const g = this.g, dx = o.tip.x - o.hilt.x, dy = o.tip.y - o.hilt.y, len = Math.hypot(dx, dy) || 1;
    const a = { x: o.hilt.x - dx * 0.12, y: o.hilt.y - dy * 0.12 }, b = { x: o.tip.x + dx * 0.14, y: o.tip.y + dy * 0.14 };
    const w = Math.max(0.03, Math.min(0.06, o.r * 0.55)), nx = -dy / len * w / 2, ny = dx / len * w / 2;
    g.save();
    g.lineCap = 'round'; g.lineJoin = 'round';
    // A capsule around the blade.
    const shape = () => {
      const [ax, ay] = this.p(a), [bx, by] = this.p(b), r = w / 2 * this.k, t = Math.atan2(by - ay, bx - ax);
      g.beginPath(); g.arc(ax, ay, r, t + Math.PI / 2, t - Math.PI / 2); g.lineTo(bx + nx * this.k, by - ny * this.k); g.arc(bx, by, r, t - Math.PI / 2, t + Math.PI / 2); g.closePath();
    };
    const col = good ? '143,244,255' : '201,214,255';
    shape(); g.fillStyle = `rgba(${col},.16)`; g.fill();
    g.strokeStyle = `rgba(${col},.25)`; g.lineWidth = this.k * 0.022; g.stroke();
    g.strokeStyle = `rgba(${good ? '190,250,255' : '255,247,232'},.95)`; g.lineWidth = this.k * 0.005;
    if (kind === 'line') g.setLineDash([this.k * 0.022, this.k * 0.016]);
    g.stroke(); g.setLineDash([]);
    if (kind === 'cal') {
      const ring = Math.min(o.r, 0.062);
      for (const b of ['hilt', 'tip'] as const) {
        const z = zones?.[b], c = !z || z.ok ? (z ? LIGHT : CREAM) : z.found ? WARN : CREAM;
        this.ring(o[b], ring, c, z?.ok ? 0.013 : 0.009);
        if (z) this.tag(o[b], ring, z, c);
      }
    } else { // Which end is the tip.
      const [x, y] = this.p(b);
      g.beginPath(); g.arc(x, y, this.k * 0.017, 0, 7); g.fillStyle = `rgba(${good ? '190,250,255' : '255,247,232'},.95)`; g.fill();
    }
    g.restore();
  }

  private arrow({ dir, hot, at }: NonNullable<Overlay['arrow']>) {
    const g = this.g, k = this.k, L = 0.62 * k, W = this.canvas.width, H = this.canvas.height;
    const clamp = (v: number, m: number) => Math.min(m - 0.36 * k, Math.max(0.36 * k, v));
    const [x, y] = at ? this.p({ x: at.x, y: at.y - 0.3 * at.u }) : [W / 2, H / 2];
    g.save();
    g.translate(clamp(x, W), clamp(y, H)); g.rotate(-DIR_DEG[dir] * Math.PI / 180);
    const b = 0.05 * k, hw = 0.125 * k, hl = 0.17 * k;
    g.beginPath();
    g.moveTo(-L / 2, -b * 0.55); g.lineTo(L / 2 - hl, -b); g.lineTo(L / 2 - hl, -hw); g.lineTo(L / 2, 0); g.lineTo(L / 2 - hl, hw); g.lineTo(L / 2 - hl, b); g.lineTo(-L / 2, b * 0.55);
    g.closePath(); g.lineJoin = 'round';
    g.strokeStyle = 'rgba(6,10,34,.55)'; g.lineWidth = 0.03 * k; g.stroke();
    const f = g.createLinearGradient(-L / 2, 0, L / 2, 0);
    f.addColorStop(0, hot ? 'rgba(238,154,28,.5)' : 'rgba(255,192,44,.12)'); f.addColorStop(1, hot ? 'rgba(255,192,44,.97)' : 'rgba(255,192,44,.45)');
    g.fillStyle = f; g.fill();
    g.strokeStyle = hot ? 'rgba(255,240,189,.98)' : 'rgba(255,224,138,.9)'; g.lineWidth = 0.007 * k; g.stroke();
    g.beginPath(); g.arc(-L / 2, 0, 0.034 * k, 0, 7); g.fillStyle = hot ? '#FFF0BD' : '#FFE08A'; g.fill(); // start here
    g.restore();
  }

  private mark(v: Vec, color: string) {
    const g = this.g, [x, y] = this.p(v), r = 0.07 * this.k;
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = 'rgba(6,10,34,.7)'; g.lineWidth = 0.022 * this.k; g.stroke();
    g.strokeStyle = WARN; g.lineWidth = 0.01 * this.k; g.stroke();
    g.beginPath(); g.arc(x + r * 0.72, y - r * 0.72, r * 0.34, 0, 7); g.fillStyle = color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.005 * this.k; g.stroke();
    g.restore();
  }
}
