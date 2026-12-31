/** A person at the keyboard, for page.evaluate(keysPlayer, { delay, page: '__duel' }): reads the view, strikes claws, suns and open plates, gets out of the way of the rest, `delay` ms late. */
export const keysPlayer = ({ delay, page }) => {
  const key = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })), tap = (code, hold = 90) => { key(code, 'keydown'); setTimeout(() => key(code, 'keyup'), hold); };
  const done = new Set(); let blow = 0, raised = false, side = 1;
  const AT = { claw: 0.08, sun: 0.08, coal: 0.45, wave: 0.3, tail: 0.2, breath: 0.3 };
  const go = () => {
    requestAnimationFrame(go);
    const v = window[page].view; if (!v || v.state !== 'play') return;
    const d = v.dragon.attack;
    if (d && d.stage !== 'over' && d.answered === null && d.left <= AT[d.kind] - delay / 1000 && !done.has(d.id)) {
      done.add(d.id);
      if (d.kind === 'claw' || d.kind === 'sun') tap('KeyJ');
      else if (d.kind === 'coal') { side = v.hero.x > 0.5 ? -1 : v.hero.x < -0.5 ? 1 : -side; tap(side < 0 ? 'KeyA' : 'KeyD'); }
      else if (d.kind === 'wave') tap('Space'); else if (d.kind === 'tail') tap('KeyS', 520); else tap('KeyK', 1300);
    }
    const up = !!v.great && !v.great.ready; if (up !== raised) { raised = up; key('KeyE', up ? 'keydown' : 'keyup'); }
    if ((v.dragon.act === 'open' || v.great?.ready) && performance.now() - blow > 500) { blow = performance.now(); setTimeout(() => tap('KeyJ'), 250); }
  };
  go();
};
