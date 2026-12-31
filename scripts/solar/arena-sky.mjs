/** Puts the painted skies of the game together into one panorama of 360 degrees -> public/img/joc/solar_sky.webp   node scripts/solar/arena-sky.mjs [picture.jpg]
 * 4096 x 1024: heights +60..-30 degrees, the sun in the middle, azimuth runs to the left. Only the drawing of the clouds is used (src/solar/art/arena-sky.ts); the colours are those of the Look. */
import { chromium } from 'playwright'; import { readFileSync, writeFileSync } from 'node:fs'; import { chromiumPath } from '../browser.mjs';
const src = Object.fromEntries(['sky_bridge', 'drum_dawn', 'sky_falls'].map((n) => [n, `data:image/webp;base64,${readFileSync(`public/img/joc/${n}.webp`).toString('base64')}`]));
const b = await chromium.launch({ executablePath: chromiumPath() }), p = await b.newPage();
const [webp, jpg] = await p.evaluate(async (src) => {
  const W = 4096, H = 1024, HZ = 683, im = {}; for (const n in src) { im[n] = new Image(); im[n].src = src[n]; await im[n].decode(); }
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, [out, o] = cv(W, H);
  /** picture n, its part above `hz` (share of its height), w wide, h high above the horizon, middle at x; soft at the sides */
  const put = (n, hz, x, w, h, soft, flip) => { const [c, g] = cv(w, h), i = im[n]; if (flip) { g.translate(w, 0); g.scale(-1, 1); } g.drawImage(i, 0, 0, i.width, i.height * hz, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; const f = g.createLinearGradient(0, 0, w, 0); f.addColorStop(0, 'transparent'); f.addColorStop(soft / w, '#000'); f.addColorStop(1 - soft / w, '#000'); f.addColorStop(1, 'transparent'); if (soft) { g.fillStyle = f; g.fillRect(0, 0, w, h); } for (const d of [-W, 0, W]) o.drawImage(c, x - w / 2 + d, HZ - h); };
  put('sky_falls', 0.8, 0, 1900, 700, 0, false); put('sky_bridge', 0.535, 2048 - 0.138 * 1850, 1850, 683, 0, false); put('drum_dawn', 0.8, 1024, 1400, 745, 330, false); put('drum_dawn', 0.8, 3072, 1400, 745, 330, true);
  const i = im.sky_bridge, y0 = i.height * 0.545; for (let k = 0; k < 4; k++) { o.save(); o.translate(k * 1024 + (k % 2 ? 1024 : 0), 0); o.scale(k % 2 ? -1 : 1, 1); o.drawImage(i, 0, y0, i.width, i.height - y0, 0, HZ, 1024, H - HZ); o.restore(); }
  return [out.toDataURL('image/webp', 0.9), out.toDataURL('image/jpeg', 0.8)];
}, src);
writeFileSync('public/img/joc/solar_sky.webp', Buffer.from(webp.split(',')[1], 'base64')); if (process.argv[2]) writeFileSync(process.argv[2], Buffer.from(jpg.split(',')[1], 'base64')); await b.close();
