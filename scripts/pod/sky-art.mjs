/** The painted grey pictures of clouds and water (scripts/pod/sky-raw) -> what the shaders read, public/img/joc/pod/:   node scripts/pod/sky-art.mjs [DIR for a look at them]
 *   clouds.webp  1536 x 1800: three long low banks (rows of 300), below them four heaps (2 x 2 of 768 x 450); grey = light on the cloud, alpha = cloud; taken out of the green
 *   high.webp    4096 x 1024: clouds of the high sky all round, heights 0..60 degrees, the gap in the middle at the sun; grey
 *   water.webp   512 x 1024: strands of falling water, joins itself on all sides; grey
 * Colour is given by the Look of each stretch (src/pod/art/town-look.ts). */
import { chromium } from 'playwright'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { chromiumPath } from '../browser.mjs';
const src = Object.fromEntries(['bank', 'low', 'high-1', 'high-2', 'water'].map((n) => [n, `data:image/webp;base64,${readFileSync(`scripts/pod/sky-raw/${n}.webp`).toString('base64')}`]));
const b = await chromium.launch({ executablePath: chromiumPath() }), p = await b.newPage();
const out = await p.evaluate(async (src) => {
  const im = {}, res = {}; for (const n in src) { im[n] = new Image(); im[n].src = src[n]; await im[n].decode(); }
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  /** grey g over green with share a: r = b = a g, green = a g + 1 - a */
  const cut = (img) => { const [c, g] = cv(img.width, img.height); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), q = d.data; for (let i = 0; i < q.length; i += 4) { const m = (q[i] + q[i + 2]) / 2, a = Math.min(1, Math.max(0, (1 - (q[i + 1] - m) / 255 - 0.06) / 0.9)), v = a > 0.01 ? Math.min(255, m / Math.max(a, 0.2)) : 0; q[i] = q[i + 1] = q[i + 2] = v; q[i + 3] = a * 255; } g.putImageData(d, 0, 0); return [c, q]; };
  const boxes = (c, q, cells) => cells.map(([x0, y0, w, h]) => { let a = 1e9, b = -1, e = 1e9, f = -1; for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (q[(y * c.width + x) * 4 + 3] > 20) { a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } return [a, e, b - a + 1, f - e + 1]; });
  { const [c, g] = cv(1536, 1800), [low, ql] = cut(im.low), [bank, qb] = cut(im.bank), W = low.width, H = low.height;
    // rows of the low banks: cut where nothing is
    const full = Array.from({ length: H }, (_, y) => { let n = 0; for (let x = 0; x < W; x += 3) if (ql[(y * W + x) * 4 + 3] > 40) n++; return n > 3; }), rows = []; let from = -1; full.forEach((f, y) => { if (f && from < 0) from = y; if (!f && from >= 0) { if (y - from > 60) rows.push([0, from, W, y - from]); from = -1; } });
    if (rows.length !== 3) throw new Error(`low banks: ${rows.length} rows`);
    boxes(low, ql, rows).forEach(([x, y, w, h], i) => g.drawImage(low, x, y, w, h, 12, i * 300 + 10, 1512, 280));
    boxes(bank, qb, [0, 1, 2, 3].map((i) => [(i % 2) * bank.width / 2, (i >> 1) * bank.height / 2, bank.width / 2, bank.height / 2])).forEach(([x, y, w, h], i) => g.drawImage(bank, x, y, w, h, (i % 2) * 768 + 12, 900 + (i >> 1) * 450 + 10, 744, 430)); res.clouds = c.toDataURL('image/webp', 0.9); }
  { const [c, g] = cv(4096, 1024), S = 4096 / 3, soft = 1536 - S; g.fillRect(0, 0, 4096, 1024); g.globalCompositeOperation = 'lighter';
    const put = (n, x, flip) => { const [t, o] = cv(1536, 1024); if (flip) { o.translate(1536, 0); o.scale(-1, 1); } o.drawImage(im[n], 0, 0, 1536, 1024); o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'destination-in'; const f = o.createLinearGradient(0, 0, 1536, 0); f.addColorStop(0, 'transparent'); f.addColorStop(soft / 1536, '#000'); f.addColorStop(1 - soft / 1536, '#000'); f.addColorStop(1, 'transparent'); o.fillStyle = f; o.fillRect(0, 0, 1536, 1024); for (const k of [-4096, 0, 4096]) g.drawImage(t, x + k, 0); };
    put('high-2', 2048 - 768, false); put('high-1', 2048 - 768 + S, false); put('high-1', 2048 - 768 - S, true); res.high = c.toDataURL('image/webp', 0.86); }
  { // joined to itself by laying the overlap softly over the other end
    const w = 512, h = 1024, ex = 64, ey = 160, [big, o] = cv(w + ex, h + ey); o.drawImage(im.water, 0, 0, w + ex, h + ey); const s = o.getImageData(0, 0, w + ex, h + ey).data, at = (x, y) => s[(y * (w + ex) + x) * 4], [c, g] = cv(w, h), d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const kx = x < ex ? 1 - x / ex : 0, ky = y < ey ? 1 - y / ey : 0, a = at(x, y) * (1 - kx) + at(x + (kx ? w : 0), y) * kx, e = ky ? at(x, y + h) * (1 - kx) + at(x + (kx ? w : 0), y + h) * kx : 0, v = a * (1 - ky) + e * ky, i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); res.water = c.toDataURL('image/webp', 0.86); }
  return res;
}, src);
mkdirSync('public/img/joc/pod', { recursive: true }); for (const n in out) { const f = Buffer.from(out[n].split(',')[1], 'base64'); writeFileSync(`public/img/joc/pod/${n}.webp`, f); if (process.argv[2]) writeFileSync(`${process.argv[2]}/${n}.webp`, f); console.log(n, f.length); } await b.close();
