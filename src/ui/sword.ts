/** The player's own sword as a drawing: which hand end, which tip, and what is known about the two coloured bands. The same picture before, during and after learning the colours. */
import { h, icon, text } from './kit.ts';

export type EndState = 'empty' | 'ok' | 'bad';
export interface End { state: EndState; /** the colour on the band, null = none yet */ color: string | null; title: string; note?: string }
export interface SaberCard { el: HTMLElement; set(e: { hilt: End; tip: End }): void }
const INK = '#2b2433';

/** `list` false: only the drawing with its names. */
export function saberCard(first: { hilt: End; tip: End }, o: { list?: boolean; label?: string; size?: string } = {}): SaberCard {
  const el = h('div', 'k-saber');
  el.innerHTML = `<svg viewBox="0 0 420 ${o.size ? 98 : 66}" ${o.label ? `role="img" aria-label="${o.label}"` : 'aria-hidden="true"'} stroke-linecap="round" stroke-linejoin="round">
    <path d="M20 34H100" stroke="${INK}" stroke-width="27"/><path d="M20 34H100" stroke="#6b7199" stroke-width="17"/>
    <path d="M104 34H398" stroke="${INK}" stroke-width="34"/><path d="M104 34H398" stroke="#d3daf2" stroke-width="24"/><path d="M108 28H396" stroke="#fff" stroke-width="4" opacity=".7"/>
    <g class="hilt"><rect x="112" y="19" width="74" height="30" rx="4" stroke-width="5"/><path d="M118 27h62" stroke="#fff" stroke-width="4" opacity=".55"/></g>
    <g class="tip"><rect x="330" y="19" width="74" height="30" rx="4" stroke-width="5"/><path d="M336 27h62" stroke="#fff" stroke-width="4" opacity=".55"/></g>
    <path d="M103 13v42" stroke="${INK}" stroke-width="15"/><path d="M103 13v42" stroke="#F27530" stroke-width="8"/>
    <g stroke="${INK}" stroke-width="4.500" fill="#f2b98f"><rect x="33" y="13" width="56" height="42" rx="17"/><path d="M47 16v36M61 14v40M75 16v36" fill="none" stroke-width="3.500"/></g>
    ${o.size ? `<g fill="none" stroke="#8FF4FF" stroke-width="3"><path d="M112 60v9h74v-9M330 60v9h74v-9"/></g><g fill="#fff" font-size="17" font-weight="700" text-anchor="middle" font-family="Avenir Next,Segoe UI,system-ui,sans-serif"><text x="149" y="90">${o.size}</text><text x="367" y="90">${o.size}</text></g>` : ''}</svg>`;
  const ends = (['hilt', 'tip'] as const).map((k) => {
    const g = el.querySelector(`.${k}`)!, dot = h('span', 'k-dot'), title = h('b'), note = h('small'), li = h('li', '', dot, h('span', '', title, note));
    let was = '';
    return (e: End) => {
      const key = `${e.state}|${e.color}|${e.title}|${e.note}`; if (key === was) return li; was = key;
      const r = g.querySelector('rect')!, shine = g.querySelector('path')!;
      r.setAttribute('fill', e.color ?? '#d3daf2'); r.setAttribute('stroke', INK); r.setAttribute('stroke-dasharray', e.color ? '' : '7 8'); shine.setAttribute('visibility', e.color ? 'visible' : 'hidden');
      li.className = e.state === 'empty' ? '' : e.state; dot.className = e.color ? 'k-dot' : 'k-dot none'; dot.style.background = e.color ?? '';
      dot.replaceChildren(...(e.state === 'empty' ? [] : [icon(e.state === 'ok' ? 'tick' : 'alert')]));
      text(title, e.title); text(note, e.note ?? ''); note.hidden = !e.note;
      return li;
    };
  });
  const list = h('ul', 'k-ends'), set = (e: { hilt: End; tip: End }) => { const a = ends[0]!(e.hilt), b = ends[1]!(e.tip); if (o.list !== false && !list.isConnected && !list.children.length) list.append(a, b); };
  set(first); if (o.list !== false) el.append(list);
  return { el, set };
}
export const COLOURS = { green: '#39e85a', pink: '#ff4fae', orange: '#ff7a1a', yellow: '#ffe22e', blue: '#2f82ff', purple: '#9b45ff' } as const;
/** Names of good colours, with a drop of each. */
export function colours(lead: string, all: { id: keyof typeof COLOURS; name: string }[]) {
  return h('p', 'k-colours', lead, ...all.map((c) => { const d = h('i'); d.style.background = COLOURS[c.id]; return h('span', '', d, c.name); }));
}
