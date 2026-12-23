// Układ współrzędnych na papierze milimetrowym: wspólny dla wykresów do
// odczytu, do rysowania i do dopasowania prostej.

import { h } from '../dom.js';
import { liczbaPL } from '../../rdzen/zapis.js';

export const W = 360;
export const H = 236;
const M = { l: 42, p: 20, g: 26, d: 36 };

const kreski = (os, krok) => {
  const out = [];
  for (let i = 0; i <= Math.round((os.max - os.min) / krok); i++) out.push(Number((os.min + i * krok).toFixed(9)));
  return out;
};

export function uklad({ osX, osY, opisX, opisY, bezLiczb = false }) {
  const X = (t) => M.l + ((t - osX.min) / (osX.max - osX.min)) * (W - M.l - M.p);
  const Y = (y) => H - M.d - ((y - osY.min) / (osY.max - osY.min)) * (H - M.g - M.d);
  const naT = (px) => osX.min + ((px - M.l) / (W - M.l - M.p)) * (osX.max - osX.min);
  const naY = (py) => osY.min + ((H - M.d - py) / (H - M.g - M.d)) * (osY.max - osY.min);
  const [x0, x1, y0, y1] = [X(osX.min), X(osX.max), Y(osY.min), Y(osY.max)];
  const siatka = (krokX, krokY, klasa) => h('path', {
    class: klasa,
    d: kreski(osX, krokX).map((t) => `M${X(t)} ${y0}V${y1}`).join('') + kreski(osY, krokY).map((y) => `M${x0} ${Y(y)}H${x1}`).join(''),
  });
  const zero = Y(Math.min(Math.max(0, osY.min), osY.max));
  const g = h('g', null,
    !bezLiczb && siatka(osX.maly, osY.maly, 'siatka-mala'),
    siatka(osX.krok, osY.krok, 'siatka-duza'),
    h('path', { class: 'os', d: `M${x0} ${y0}V${y1 - 14}M${x0 - 3.5} ${y1 - 8}l3.5-6 3.5 6M${x0} ${zero}H${x1 + 14}M${x1 + 8} ${zero - 3.5}l6 3.5-6 3.5` }),
    !bezLiczb && kreski(osX, osX.krok).map((t) => h('text', { class: 'liczba', x: X(t), y: y0 + 15, 'text-anchor': 'middle' }, liczbaPL(t))),
    !bezLiczb && kreski(osY, osY.krok).map((y) => h('text', { class: 'liczba', x: x0 - 6, y: Y(y) + 4, 'text-anchor': 'end' }, liczbaPL(y))),
    h('text', { class: 'opis-osi', x: x0 + 8, y: y1 - 9 }, opisY),
    h('text', { class: 'opis-osi', x: x1 + 12, y: H - 5, 'text-anchor': 'end' }, opisX));
  return { g, X, Y, naT, naY, zero, x0, x1, y0, y1 };
}

export const ramka = (opis, ...dzieci) => h('svg', { class: 'rysunek', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opis }, dzieci);

/** Położenie wskaźnika we współrzędnych rysunku. */
export function punkt(svg, ev) {
  const r = svg.getBoundingClientRect();
  const v = svg.viewBox.baseVal;
  return [((ev.clientX - r.left) / r.width) * v.width, ((ev.clientY - r.top) / r.height) * v.height];
}

/** Przeciąganie palcem i myszą. `ruch(x, y, start)` dostaje współrzędne rysunku. */
export function przeciaganie(svg, ruch) {
  let trwa = false;
  svg.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || svg.classList.contains('gotowe')) return;
    if (ruch(...punkt(svg, e), true) === false) return;
    trwa = true;
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener('pointermove', (e) => { if (trwa) ruch(...punkt(svg, e), false); });
  for (const z of ['pointerup', 'pointercancel']) svg.addEventListener(z, () => { trwa = false; });
}
