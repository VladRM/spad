/** A person at the keyboard, for page.evaluate(keysPlayer, { delay, page: '__dragon' | '__joc' }): reads the view, strikes the suns, gets out of the way of the things, `delay` ms late. */
export const keysPlayer = ({ delay, page }) => {
  const key = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })), tap = (code, hold = 90) => { key(code, 'keydown'); setTimeout(() => key(code, 'keyup'), hold); };
  const KEY = { coal: 'KeyA', wave: 'Space', tail: 'KeyS', fire: 'KeyK' }, done = new Set(); let blow = 0, raised = false, side = 1;
  const go = () => {
    requestAnimationFrame(go);
    const v = window[page].view; if (!v || v.state !== 'play') return;
    for (const s of v.suns) if (s.state === 'in' && s.left <= 0.06 - delay / 1000 + 0.02 && !done.has(`s${s.id}.${s.hits}`)) { done.add(`s${s.id}.${s.hits}`); tap('KeyJ'); }
    for (const d of v.dangers) {
      const at = d.kind === 'coal' ? 0.45 : d.kind === 'fire' ? 0.3 : d.kind === 'tail' ? 0.2 : 0.3;
      if (d.state === 'over' || d.left > at - delay / 1000 || done.has(`d${d.id}`)) continue;
      done.add(`d${d.id}`);
      if (d.kind === 'coal') { side = v.hero.x > 0.5 ? -1 : v.hero.x < -0.5 ? 1 : -side; tap(side < 0 ? 'KeyA' : 'KeyD'); } else tap(KEY[d.kind], d.kind === 'fire' ? 1100 : d.kind === 'tail' ? 520 : 90);
    }
    const up = !!v.great && !v.great.ready; if (up !== raised) { raised = up; key('KeyE', up ? 'keydown' : 'keyup'); }
    if ((v.open !== null || v.great?.ready) && performance.now() - blow > 300) { blow = performance.now(); tap('KeyJ'); }
  };
  go();
};
