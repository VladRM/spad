/**
 * Simulated webcam: a photographed person with a jointed sword arm, a room, light, noise and real motion blur.
 * Load before the page's own code (script tag, or Playwright addInitScript). Starts when the page asks for the camera.
 * The picture is NOT mirrored, like a real camera. Poses and truth are in scene space (src/track/types.ts).
 *
 *   __sim.set({ fps, exposure, noise, light, clutter, hand, person, exposureControl })   any subset
 *   __sim.pose({ hilt, tip } | { fist, angle, flat? }, ms = 500)     move there (hilt/tip = band centres, e.g. an on-screen outline)
 *   __sim.cut('down-left', ms = 350)                                 move to the start of the cut if needed, then cut
 *   __sim.hide() / __sim.show()                                      sword out of the picture
 *   __sim.script([{ to, ms, hold } | { cut, ms, hold, pre } | { hide: ms }])   queue; returns { start, end } (absolute ms)
 *   __sim.truth  Map frame number -> { n, t, at, hilt, tip, angle, flat, visible, moving, tag }   t = drawn, at = middle of the exposure
 *   __sim.events [{ kind: 'cut' | 'still' | 'hide', t0, t1, dir?, degrees? }]
 * Initial parameters may be given in window.__simParams.
 */
(() => {
  if (window.__sim) return;
  const W = 1280, H = 720, ASPECT = W / H;
  const P = {
    fps: 30,
    /** seconds */
    exposure: 1 / 100,
    /** rough standard deviation, 8-bit levels */
    noise: 4,
    /** multiplies R, G, B */
    light: [1, 1, 1],
    /** 0 plain wall, 1 furnished, 2 with green and pink objects */
    clutter: 1,
    hand: 'right',
    /** source pixels -> 1280x720 pixels, and the middle of the shoulders in the picture */
    scale: 0.7, cx: 640, cy: 325,
    green: [85, 228, 62], pink: [246, 58, 150], // bands: grip side, tip
    grip: [48, 46, 52],
    /** pretend the camera has manual exposure */
    exposureControl: false,
    person: '/scripts/sim/person.png',
    ...window.__simParams,
  };
  const absNow = () => performance.timeOrigin + performance.now();

  // ───────────────────────── the person (source pixels of person.png)
  const MID = { x: 764, y: 222 };
  const ARM = {
    // the person's right arm is on the left of the raw picture
    right: { s: { x: 660, y: 222 }, e: { x: 515, y: 226 }, f: { x: 357, y: 226 }, out: -1 },
    left: { s: { x: 868, y: 222 }, e: { x: 1018, y: 226 }, f: { x: 1174, y: 229 }, out: 1 },
  };
  /** Shoulder width as the pose model sees it, about: joint to joint. */
  const SHOULDERS = 208;
  /** Band centres measured from the fist, in shoulder widths. */
  const HILT_AT = 0.42, TIP_AT = 1.82, BAND = 0.26, THICK = 0.15;
  const u = () => (SHOULDERS * P.scale) / H; // in image heights

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const out = canvas(W, H), ctx = out.getContext('2d', { alpha: false });
  const still = canvas(W, H), sctx = still.getContext('2d', { alpha: false });
  const sub = canvas(W, H), bctx = sub.getContext('2d', { alpha: false });
  const parts = {};
  let noiseTile = null;

  function cutParts(img) {
    const piece = (paint) => { const c = canvas(img.width, img.height), g = c.getContext('2d'); paint(g); g.drawImage(img, 0, 0); return c; };
    for (const [name, a] of Object.entries(ARM)) {
      const span = (g, x0, x1) => g.rect(Math.min(x0, x1), 178, Math.abs(x1 - x0), 96);
      const disc = (g, p, r) => { g.moveTo(p.x + r, p.y); g.arc(p.x, p.y, r, 0, 7); };
      parts[`${name}Upper`] = piece((g) => { g.beginPath(); span(g, a.s.x, a.e.x); disc(g, a.s, 40); disc(g, a.e, 30); g.clip(); });
      parts[`${name}Fore`] = piece((g) => { g.beginPath(); span(g, a.e.x, a.f.x + a.out * 60); disc(g, a.e, 30); g.clip(); });
      parts[`${name}Fist`] = piece((g) => { g.beginPath(); span(g, a.f.x - a.out * 30, a.f.x + a.out * 60); g.clip(); });
    }
    const body = piece(() => {}), g = body.getContext('2d');
    g.clearRect(0, 170, 650, 130); g.clearRect(878, 170, 700, 130);
    parts.body = body;
  }

  // ───────────────────────── the room
  function room(g) {
    const wall = g.createLinearGradient(0, 0, W, H);
    wall.addColorStop(0, '#d9d2c6'); wall.addColorStop(1, '#b5ac9e');
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    g.fillStyle = '#8d6f52'; g.fillRect(0, 600, W, 120);
    g.fillStyle = '#eee9e0'; g.fillRect(0, 586, W, 14);
    if (P.clutter < 1) return;
    g.fillStyle = '#5d4632'; g.fillRect(60, 120, 250, 330); // book case
    const books = ['#7c3b32', '#31507a', '#c9a24a', '#e6dfd0', '#46604a', '#2b2b33', '#a85f3a', '#6e5a86'];
    for (let r = 0; r < 3; r++) {
      g.fillStyle = '#39291c'; g.fillRect(72, 132 + r * 106, 226, 94);
      for (let i = 0, x = 74; x < 285; i++) { const w = 12 + ((i * 7 + r * 5) % 11); g.fillStyle = books[(i * 3 + r * 2) % 8]; g.fillRect(x, 146 + r * 106 + ((i * 13) % 17), w, 80 - ((i * 13) % 17)); x += w + 1; }
    }
    g.fillStyle = '#4b5a6e'; g.fillRect(830, 420, 450, 190); g.fillStyle = '#56677d'; g.fillRect(850, 380, 430, 110); // sofa
    g.fillStyle = '#f4f7fb'; g.fillRect(960, 60, 210, 230); g.fillStyle = '#bcd6ee'; g.fillRect(972, 72, 90, 206); g.fillRect(1070, 72, 90, 206); // window
    g.fillStyle = '#b5543a'; g.fillRect(330, 480, 60, 60); // plant
    g.fillStyle = '#3f7a35';
    for (let i = 0; i < 9; i++) { g.save(); g.translate(360, 480); g.rotate(-1.3 + i * 0.32); g.beginPath(); g.ellipse(0, -48, 11, 48, 0, 0, 7); g.fill(); g.restore(); }
    if (P.clutter < 2) return;
    const shade = (c, k) => `rgb(${c.map((v) => Math.round(v * k)).join()})`;
    g.fillStyle = shade(P.pink, 0.9); g.fillRect(1120, 400, 100, 72);               // cushion
    g.fillStyle = shade(P.green, 0.95); g.beginPath(); g.arc(452, 590, 34, 0, 7); g.fill(); // ball
    g.fillStyle = shade(P.pink, 1); g.fillRect(330, 170, 34, 26);                     // two small ones near the sword arm
    g.fillStyle = shade(P.green, 1); g.fillRect(884, 120, 30, 34);
    g.fillStyle = '#e2453c'; g.fillRect(200, 470, 70, 60);
  }

  function makeNoise() {
    // Coarse and coloured, like the noise of a small sensor after its own processing.
    const w = 720, h = 420, c = canvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = Math.random() * 256; d.data[i + 1] = Math.random() * 256; d.data[i + 2] = Math.random() * 256; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    return c;
  }

  // ───────────────────────── drawing
  const toImg = (p) => ({ x: W - p.x * H, y: (1 - p.y) * H });
  const shoulder = (hand) => ({ x: P.cx + (ARM[hand].s.x - MID.x) * P.scale, y: P.cy + (ARM[hand].s.y - MID.y) * P.scale });

  function limb(g, part, from, axis, len, at, dir) {
    g.save();
    // Shorter than the real limb when it points towards or away from the camera: squeeze it along its own axis.
    g.translate(at.x, at.y); g.rotate(Math.atan2(dir.y, dir.x)); g.scale(Math.max(0.35, Math.min(1, Math.hypot(dir.x, dir.y) / (len * P.scale))), 1);
    g.rotate(-axis); g.scale(P.scale, P.scale);
    g.drawImage(parts[part], -from.x, -from.y);
    g.restore();
  }
  /** Joint positions for a fist position (image pixels). */
  function solve(hand, fist) {
    const a = ARM[hand], s = shoulder(hand), l1 = Math.hypot(a.e.x - a.s.x, a.e.y - a.s.y) * P.scale, l2 = Math.hypot(a.f.x - a.e.x, a.f.y - a.e.y) * P.scale;
    let dx = fist.x - s.x, dy = fist.y - s.y, d = Math.hypot(dx, dy) || 1;
    const max = (l1 + l2) * 0.999, min = Math.abs(l1 - l2) * 1.05 + 1, r = Math.min(max, Math.max(min, d));
    dx /= d; dy /= d; d = r;
    const f = { x: s.x + dx * d, y: s.y + dy * d };
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    // The elbow stays below a level arm and outside a raised or hanging one. Between these it swings through the depth.
    const nx = a.out < 0 ? dy : -dy, ny = a.out < 0 ? -dx : dx;
    let phi = (Math.atan2(-dy, dx * a.out) * 180) / Math.PI; // 0 = outwards, 90 = up
    if (phi < -90) phi += 360;
    const c = phi < 60 ? 2 * ease((phi + 80) / 70) - 1 : 1 - 2 * ease((phi - 120) / 70);
    return { s, e: { x: s.x + dx * along + nx * off * c, y: s.y + dy * along + ny * off * c }, f };
  }
  const dist = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
  const axisOf = (p, q) => Math.atan2(q.y - p.y, q.x - p.x);
  function upper(g, hand, j) { const a = ARM[hand]; limb(g, `${hand}Upper`, a.s, axisOf(a.s, a.e), dist(a.s, a.e), j.s, { x: j.e.x - j.s.x, y: j.e.y - j.s.y }); }
  function fore(g, hand, j) { const a = ARM[hand]; limb(g, `${hand}Fore`, a.e, axisOf(a.e, a.f), dist(a.e, a.f), j.e, { x: j.f.x - j.e.x, y: j.f.y - j.e.y }); }

  function fist(g, hand, j) { const a = ARM[hand]; limb(g, `${hand}Fist`, a.e, axisOf(a.e, a.f), dist(a.e, a.f), j.e, { x: j.f.x - j.e.x, y: j.f.y - j.e.y }); }

  function sword(g, fist, angle, flat) {
    const k = u() * H, t = THICK * k, rad = (angle * Math.PI) / 180;
    g.save(); g.translate(fist.x, fist.y); g.rotate(Math.atan2(-Math.sin(rad), -Math.cos(rad)));
    const bar = (a, b, c, th = t) => {
      const s = g.createLinearGradient(0, -th / 2, 0, th / 2), f = (m) => `rgb(${c.map((v) => Math.min(255, Math.round(v * m))).join()})`;
      s.addColorStop(0, f(0.82)); s.addColorStop(0.4, f(1.05)); s.addColorStop(1, f(0.62));
      g.fillStyle = s; g.fillRect(a * k * flat, -th / 2, (b - a) * k * flat, th);
    };
    bar(-0.28, 0.24, P.grip, t * 0.8);
    bar(0.24, TIP_AT + BAND / 2 + 0.03, [196, 201, 212]);
    bar(HILT_AT - BAND / 2, HILT_AT + BAND / 2, P.green);
    bar(TIP_AT - BAND / 2, TIP_AT + BAND / 2, P.pink);
    g.restore();
  }

  function paintStill() {
    room(sctx);
    sctx.save(); sctx.translate(P.cx, P.cy); sctx.scale(P.scale, P.scale); sctx.drawImage(parts.body, -MID.x, -MID.y); sctx.restore();
    const other = P.hand === 'right' ? 'left' : 'right', o = ARM[other].out, s = shoulder(other), k = 150 * P.scale;
    const j = { s, e: { x: s.x + o * 0.2 * k, y: s.y + 0.98 * k }, f: { x: s.x + o * 0.24 * k, y: s.y + 2.02 * k } };
    upper(sctx, other, j); fore(sctx, other, j);
  }

  function paintScene(g, st, visible) {
    g.drawImage(still, 0, 0);
    const j = solve(P.hand, toImg(st.fist));
    upper(g, P.hand, j); fore(g, P.hand, j);
    if (visible) { sword(g, j.f, st.angle, st.flat); fist(g, P.hand, j); } // held in front of the arm
    return j.f;
  }

  // ───────────────────────── movement
  const sideX = () => (P.hand === 'right' ? 1 : -1);
  const rest = () => ({ fist: { x: ASPECT - P.cx / H + sideX() * 1.0 * u(), y: 0.5 }, angle: 90 - sideX() * 20, flat: 1 });
  const lowered = () => ({ fist: { x: ASPECT - P.cx / H + sideX() * 0.75 * u(), y: 0.28 }, angle: -80, flat: 1 });
  let segs = [], hides = [], events = [];

  function target(o) {
    if (o.fist) return { fist: o.fist, angle: o.angle, flat: o.flat ?? 1 };
    // Band centres asked for; the sword has its own length, so match the middle and the angle.
    const angle = (Math.atan2(o.tip.y - o.hilt.y, o.tip.x - o.hilt.x) * 180) / Math.PI, c = Math.cos((angle * Math.PI) / 180), s = Math.sin((angle * Math.PI) / 180);
    const m = ((HILT_AT + TIP_AT) / 2) * u();
    return { fist: { x: (o.hilt.x + o.tip.x) / 2 - c * m, y: (o.hilt.y + o.tip.y) / 2 - s * m }, angle, flat: o.flat ?? 1 };
  }
  const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 - 15 * x + 6 * x * x));
  const mix = (a, b, k) => a + (b - a) * k;
  function at(seg, t) {
    const k = ease((t - seg.t0) / Math.max(1, seg.t1 - seg.t0)), { a, b } = seg;
    const fist = { x: mix(a.fist.x, b.fist.x, k), y: mix(a.fist.y, b.fist.y, k) };
    if (seg.kind === 'cut') { // the tip travels on a straight line; the sword looks shorter on the way, as in reality
      const L = TIP_AT * u(), v = (q) => ({ x: Math.cos((q.angle * Math.PI) / 180) * q.flat * L, y: Math.sin((q.angle * Math.PI) / 180) * q.flat * L });
      const p = v(a), q = v(b), x = mix(p.x, q.x, k), y = mix(p.y, q.y, k);
      return { fist, angle: (Math.atan2(y, x) * 180) / Math.PI, flat: Math.min(1, Math.hypot(x, y) / L) };
    }
    const turn = ((((b.angle - a.angle) % 360) + 540) % 360) - 180;
    return { fist, angle: a.angle + turn * k, flat: mix(a.flat, b.flat, k) };
  }
  const segAt = (t) => { let s = segs[0]; for (const q of segs) if (q.t0 <= t) s = q; else break; return s; };
  const stateAt = (t) => (segs.length ? at(segAt(t), t) : rest());
  const hiddenAt = (t) => { let h = false; for (const q of hides) if (q.t <= t) h = q.on; else break; return h; };

  const DIRS = { right: 0, 'up-right': 45, up: 90, 'up-left': 135, left: 180, 'down-left': -135, down: -90, 'down-right': -45 };
  function cutPoses(dir) {
    const r = (DIRS[dir] * Math.PI) / 180, d = { x: Math.cos(r), y: Math.sin(r) }, k = u();
    // The fist passes beside the tip's path: under it, or on the side of the sword hand.
    const n1 = { x: -d.y, y: d.x }, n2 = { x: d.y, y: -d.x }, score = (n) => n.x * sideX() - 1.1 * n.y, n = score(n1) > score(n2) ? n1 : n2;
    const mid = { x: ASPECT - P.cx / H + sideX() * 0.1 * k, y: 0.64 };
    const pose = (z) => {
      const tip = { x: mid.x + d.x * z * 1.15 * k, y: mid.y + d.y * z * 1.15 * k }, fist = { x: mid.x + n.x * 1.05 * k + d.x * z * 0.4 * k, y: mid.y + n.y * 1.05 * k + d.y * z * 0.4 * k };
      const x = tip.x - fist.x, y = tip.y - fist.y;
      return { fist, angle: (Math.atan2(y, x) * 180) / Math.PI, flat: Math.min(1, Math.hypot(x, y) / (TIP_AT * k)) };
    };
    return [pose(-1), pose(1)];
  }

  function script(steps, start = absNow() + 50) {
    let t = start, cur = stateAt(t);
    segs = segs.filter((s) => s.t0 < t);
    hides = hides.filter((q) => q.t < t);
    const go = (b, ms, kind = 'move', tag = '') => { segs.push({ t0: t, t1: t + ms, a: cur, b, kind, tag }); t += ms; cur = b; };
    for (const s of steps) {
      if (s.cut) {
        const [a, b] = cutPoses(s.cut);
        const far = Math.hypot(a.fist.x - cur.fist.x, a.fist.y - cur.fist.y) + Math.abs(((((a.angle - cur.angle) % 360) + 540) % 360) - 180) / 300;
        go(a, s.pre ?? (far < 0.05 ? 100 : 700)); t += s.ready ?? 200;
        events.push({ kind: 'cut', dir: s.cut, degrees: DIRS[s.cut], ms: s.ms ?? 350, t0: t, t1: t + (s.ms ?? 350) });
        go(b, s.ms ?? 350, 'cut', s.cut); t += s.hold ?? 300;
      } else if (s.hide) {
        go(lowered(), 400);
        hides.push({ t, on: true }, { t: t + s.hide, on: false });
        events.push({ kind: 'hide', t0: t, t1: t + s.hide });
        t += s.hide;
      } else {
        go(target(s.to), s.ms ?? 500);
        events.push({ kind: 'still', t0: t, t1: t + (s.hold ?? 500) });
        t += s.hold ?? 500;
      }
    }
    return { start, end: t };
  }

  // ───────────────────────── camera clock
  const truth = new Map();
  let n = 0, last = -1e9, ready = null, running = false;
  const tracks = new Set();
  function frame(t) {
    const exp = P.exposure * 1000, a = stateAt(t - exp), b = stateAt(t), k = u();
    const tipOf = (s) => ({ x: s.fist.x + Math.cos((s.angle * Math.PI) / 180) * s.flat * TIP_AT * k, y: s.fist.y + Math.sin((s.angle * Math.PI) / 180) * s.flat * TIP_AT * k });
    const p = tipOf(a), q = tipOf(b), travel = Math.hypot(q.x - p.x, q.y - p.y) * H;
    const N = Math.max(1, Math.min(14, Math.ceil(travel / 5)));
    const at0 = t - exp / 2, visible = !hiddenAt(at0);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < N; i++) {
      paintScene(bctx, stateAt(t - exp + (exp * (i + 0.5)) / N), visible);
      ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(sub, 0, 0);
    }
    ctx.globalAlpha = 1;
    if (P.light.some((v) => v !== 1)) {
      const up = Math.max(1, ...P.light);
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${P.light.map((v) => Math.round((v / up) * 255)).join()})`; ctx.fillRect(0, 0, W, H);
      if (up > 1) { ctx.globalCompositeOperation = 'color-dodge'; const g = Math.round((1 - 1 / up) * 255); ctx.fillStyle = `rgb(${g},${g},${g})`; ctx.fillRect(0, 0, W, H); }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (P.noise > 0) {
      ctx.globalAlpha = Math.min(0.5, P.noise / 74); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(noiseTile, Math.random() * 70, Math.random() * 50, W / 2, H / 2, 0, 0, W, H);
      ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 1;
    }
    n = (n + 1) & 0xffff;
    for (let i = 0; i < 16; i++) { ctx.fillStyle = (n >> (15 - i)) & 1 ? '#fff' : '#000'; ctx.fillRect(i * 16, 0, 16, 16); }

    const st = stateAt(at0), r = (st.angle * Math.PI) / 180, f = solve(P.hand, toImg(st.fist)).f, fs = { x: (W - f.x) / H, y: 1 - f.y / H };
    const on = (m) => ({ x: fs.x + Math.cos(r) * m * st.flat * k, y: fs.y + Math.sin(r) * m * st.flat * k });
    const hilt = on(HILT_AT), tip = on(TIP_AT), inside = (v) => v.x > 0 && v.x < ASPECT && v.y > 0 && v.y < 1;
    truth.set(n, {
      n, t: absNow(), at: at0, hilt, tip, angle: (((st.angle % 360) + 540) % 360) - 180, flat: st.flat,
      visible: visible && inside(hilt) && inside(tip), shown: visible, moving: travel / (exp / 1000) > 0.6 * H, tag: segAt(at0)?.tag ?? '',
    });
    if (truth.size > 20000) truth.delete(truth.keys().next().value);
  }
  function loop() {
    requestAnimationFrame(loop);
    if (![...tracks].some((t) => t.readyState === 'live')) { tracks.clear(); }
    if (!tracks.size) return;
    const t = absNow();
    if (t - last < 1000 / P.fps - 6) return;
    last = t;
    frame(t);
    for (const tr of tracks) tr.requestFrame();
  }

  function load() {
    return ready ??= new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(`sim: cannot load ${P.person}`)); i.src = P.person; })
      .then((img) => { cutParts(img); noiseTile = makeNoise(); paintStill(); });
  }
  async function getUserMedia() {
    await load();
    const stream = out.captureStream(0), track = stream.getVideoTracks()[0];
    // Look like a webcam to the code under test.
    let expo = { exposureMode: 'continuous', exposureTime: Math.round(P.exposure * 10000) };
    const auto = { exposure: P.exposure, light: P.light };
    let constraints = {};
    track.getSettings = () => ({ width: W, height: H, frameRate: P.fps, deviceId: 'sim', ...(P.exposureControl ? expo : {}) });
    track.getCapabilities = () => ({
      width: { min: 1, max: W }, height: { min: 1, max: H }, frameRate: { min: 1, max: P.fps }, deviceId: 'sim',
      ...(P.exposureControl ? { exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 2500, step: 1 } } : {}),
    });
    track.getConstraints = () => constraints;
    track.applyConstraints = async (c) => {
      constraints = c ?? {};
      const e = c?.advanced?.[0];
      if (!P.exposureControl || !e?.exposureMode) return;
      if (e.exposureMode === 'manual') {
        expo = { exposureMode: 'manual', exposureTime: e.exposureTime };
        P.exposure = e.exposureTime / 10000;
        P.light = auto.light.map((v) => v * Math.min(1, P.exposure / auto.exposure)); // no gain to compensate
      } else { expo = { exposureMode: e.exposureMode, exposureTime: Math.round(auto.exposure * 10000) }; Object.assign(P, auto); }
    };
    if (!segs.length) segs.push({ t0: 0, t1: 1, a: rest(), b: rest(), kind: 'move', tag: '' });
    tracks.add(track);
    if (!running) { running = true; loop(); }
    return stream;
  }
  const md = navigator.mediaDevices ?? {};
  md.getUserMedia = getUserMedia;
  md.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'sim', groupId: '', label: 'sim', toJSON() { return this; } }];
  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: md });

  window.__sim = {
    params: P, truth, get events() { return events; }, canvas: out,
    set(p) { Object.assign(P, p); if (parts.body) paintStill(); },
    script,
    pose(o, ms = 500) { return script([{ to: o, ms, hold: 0 }]); },
    cut(dir, ms = 350) { return script([{ cut: dir, ms }]); },
    hide() { hides = [{ t: 0, on: true }]; },
    show() { hides = []; },
    clear() { truth.clear(); events = []; },
    /** Where the sword is now (scene space), as drawn. */
    now: () => truth.get(n),
  };
})();
