/**
 * Camera frame -> Y, U, V planes of one common size (that of the chroma: 1280x720 -> 640x360).
 * NV12 / I420 frames are copied as they are, without a colour conversion; anything else goes through a small canvas.
 * One reader = one frame at a time: finish() (or give up through settle()) before the next begin().
 */
import type { Planes } from './types.ts';

/** Planes are never wider than about this. */
const MAX_W = 640;

type Frame = VideoFrame | ImageBitmap;
const isVideoFrame = (f: Frame): f is VideoFrame => 'codedWidth' in f;

export class PlaneReader {
  /** How the last frame was read, e.g. "NV12" or "RGB (BGRA)". */
  path = '';
  private raw = new Uint8Array(0);
  private out: Planes = { w: 0, h: 0, y: new Uint8Array(0), u: new Uint8Array(0), v: new Uint8Array(0) };
  private pending: Promise<PlaneLayout[]> | null = null;
  private src = { fmt: '' as '' | 'NV12' | 'I420', w: 0, h: 0 };
  private ctx: OffscreenCanvasRenderingContext2D | null = null;
  /** Columns picked when the camera is bigger than needed. */
  private cols = new Uint16Array(0);

  /** Starts the copy; it may run while the caller does something else. The frame must stay open until finish(). */
  begin(f: Frame) {
    const fmt = isVideoFrame(f) ? f.format : null;
    if (isVideoFrame(f) && (fmt === 'NV12' || fmt === 'I420' || fmt === 'I420A')) {
      const r = f.visibleRect!;
      const size = f.allocationSize();
      if (this.raw.length < size) this.raw = new Uint8Array(size);
      this.src = { fmt: fmt === 'NV12' ? 'NV12' : 'I420', w: r.width, h: r.height };
      this.path = fmt;
      this.pending = f.copyTo(this.raw);
      this.pending.catch(() => undefined); // reported by finish()
      return;
    }
    const W = isVideoFrame(f) ? f.displayWidth : f.width, H = isVideoFrame(f) ? f.displayHeight : f.height;
    const w = Math.min(MAX_W, (W + 1) >> 1), h = Math.max(1, Math.round((w * H) / W));
    if (!this.ctx || this.ctx.canvas.width !== w || this.ctx.canvas.height !== h) {
      // Not willReadFrequently: the GPU shrinks the picture first and only the small one is read back.
      this.ctx = new OffscreenCanvas(w, h).getContext('2d', { alpha: false })!;
      this.ctx.imageSmoothingQuality = 'low'; // bilinear at one half = 2x2 average
    }
    this.ctx.drawImage(f, 0, 0, w, h);
    this.src = { fmt: '', w, h };
    this.path = `RGB (${isVideoFrame(f) ? fmt ?? 'opaque' : 'bitmap'})`;
    this.pending = null;
  }

  /** The planes are reused: they are valid until the next begin(). */
  async finish(): Promise<Planes> {
    if (!this.src.fmt) return this.fromRgb();
    const layout = await this.pending!;
    this.pending = null;
    return this.fromYuv(layout);
  }

  /** After an error: wait until nobody writes into the buffer any more. */
  async settle() { await this.pending?.catch(() => undefined); this.pending = null; }

  private size(w: number, h: number): Planes {
    if (this.out.w !== w || this.out.h !== h)
      this.out = { w, h, y: new Uint8Array(w * h), u: new Uint8Array(w * h), v: new Uint8Array(w * h) };
    return this.out;
  }

  private fromYuv(l: PlaneLayout[]): Planes {
    const { raw, src } = this;
    const cw = (src.w + 1) >> 1, ch = (src.h + 1) >> 1;
    const nv = src.fmt === 'NV12', px = nv ? 2 : 1;
    const uo = l[1].offset, us = l[1].stride, vo = nv ? uo + 1 : l[2].offset, vs = nv ? us : l[2].stride;
    const yo = l[0].offset, ys = l[0].stride;
    // Odd picture sizes: the last chroma cell has only one luma column / row.
    const lastX = src.w - 1, lastY = src.h - 1;
    const k = cw > MAX_W * 1.1 ? cw / MAX_W : 1;
    const w = k === 1 ? cw : MAX_W, h = k === 1 ? ch : Math.round(ch / k);
    const o = this.size(w, h), Y = o.y, U = o.u, V = o.v;
    if (this.cols.length !== w) this.cols = new Uint16Array(w);
    const cols = this.cols;
    for (let x = 0; x < w; x++) cols[x] = k === 1 ? x : Math.min(cw - 1, Math.floor((x + 0.5) * k));
    for (let y = 0, i = 0; y < h; y++) {
      const cy = k === 1 ? y : Math.min(ch - 1, Math.floor((y + 0.5) * k));
      const u0 = uo + cy * us, v0 = vo + cy * vs, a = yo + 2 * cy * ys, b = 2 * cy < lastY ? a + ys : a;
      for (let x = 0; x < w; x++, i++) {
        const c = cols[x], x0 = 2 * c, x1 = x0 < lastX ? x0 + 1 : x0;
        U[i] = raw[u0 + c * px]; V[i] = raw[v0 + c * px];
        Y[i] = (raw[a + x0] + raw[a + x1] + raw[b + x0] + raw[b + x1] + 2) >> 2;
      }
    }
    return o;
  }

  /** BT.601 full range; fixed point. */
  private fromRgb(): Planes {
    const { w, h } = this.src;
    const d = this.ctx!.getImageData(0, 0, w, h).data;
    const o = this.size(w, h), Y = o.y, U = o.u, V = o.v;
    for (let i = 0, j = 0, n = w * h; i < n; i++, j += 4) {
      const r = d[j], g = d[j + 1], b = d[j + 2];
      Y[i] = (19595 * r + 38470 * g + 7471 * b + 32768) >> 16;
      U[i] = (-11059 * r - 21709 * g + 32768 * b + 8421375) >> 16;
      V[i] = (32768 * r - 27439 * g - 5329 * b + 8421375) >> 16;
    }
    return o;
  }
}

/** Mean luma, from every 7th pixel. */
export function meanLuma(p: Planes): number {
  let s = 0, n = 0;
  for (let i = 0; i < p.y.length; i += 7) { s += p.y[i]; n++; }
  return n ? s / n : 0;
}

/** Test bench: 16 black/white cells in the top-left corner (8 px at 640 wide) = frame number. */
export function readProbe(p: Planes): number {
  const cell = (8 * p.w) / 640, row = Math.floor(cell / 2) * p.w;
  let n = 0;
  for (let i = 0; i < 16; i++) n = n * 2 + (p.y[row + Math.floor((i + 0.5) * cell)] > 127 ? 1 : 0);
  return n;
}
