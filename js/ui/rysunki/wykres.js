import { h } from '../dom.js';
import { naOdcinku } from '../../rdzen/ruch.js';
import { liczbaPL, jednostkaPL } from '../../rdzen/zapis.js';
import { uklad, ramka } from './uklad.js';

export const RZYMSKIE = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const NAZWY = { x: 'położenia', v: 'prędkości', a: 'przyspieszenia' };
export const opisOsi = (os, j) => `${os} [${jednostkaPL(j).trim()}]`;

function sciezka(o, os, u, od = true) {
  const { X, Y } = u;
  const p = (t) => `${X(t)} ${Y(naOdcinku(o, os, t))}`;
  const start = od ? `M${p(o.t0)}` : `L${p(o.t0)}`;
  if (os !== 'x' || o.a === 0) return `${start}L${p(o.t1)}`;
  // Parabola to dokładnie krzywa Béziera 2. stopnia o wierzchołku na przecięciu stycznych.
  const s = (o.t0 + o.t1) / 2;
  return `${start}Q${X(s)} ${Y(o.x0 + (o.v0 * (o.t1 - o.t0)) / 2)} ${p(o.t1)}`;
}

function opis(r) {
  const t = `Wykres zależności ${NAZWY[r.os]} od czasu`;
  if (r.bezLiczb) return `${t}, bez wartości na osiach.`;
  const pkt = r.ruchy.map((ruch) => `${ruch.nazwa ? `${ruch.nazwa}: ` : ''}${ruch.odcinki.map((o) => `od (${liczbaPL(o.t0)}; ${liczbaPL(naOdcinku(o, r.os, o.t0))}) do (${liczbaPL(o.t1)}; ${liczbaPL(naOdcinku(o, r.os, o.t1))})`).join(', ')}`);
  return `${t}. ${pkt.join('. ')}.`;
}

/** @param r rysunek przygotowany przez rdzen/cwiczenie.js; `wybierz(i)` włącza klikanie odcinków. */
export function wykres(r, { wybierz = null } = {}) {
  const u = uklad({ osX: r.osT, osY: r.osY, opisX: r.bezLiczb ? 't' : 't [s]', opisY: r.bezLiczb ? r.os : opisOsi(r.os, r.j), bezLiczb: r.bezLiczb });
  const linie = r.ruchy.map((ruch, i) => {
    const kl = i === 0 ? 'krzywa' : 'krzywa krzywa-b';
    const ost = ruch.odcinki.at(-1);
    return h('g', null,
      ruch.odcinki.map((o, n) => {
        const nast = ruch.odcinki[n + 1];
        const a = naOdcinku(o, r.os, o.t1);
        const b = nast && naOdcinku(nast, r.os, nast.t0);
        return [
          r.pole && h('path', { class: 'pole', d: `M${u.X(o.t0)} ${u.zero}${sciezka(o, r.os, u, false)}L${u.X(o.t1)} ${u.zero}z` }),
          nast && Math.abs(a - b) > 1e-9 && h('path', { class: 'skok', d: `M${u.X(o.t1)} ${u.Y(a)}V${u.Y(b)}` }),
          h('path', { class: kl, 'data-odcinek': n, d: sciezka(o, r.os, u) }),
        ];
      }),
      ruch.nazwa && h('text', { class: ['nazwa', i > 0 && 'nazwa-b'], x: u.X(ost.t1) + 5, y: u.Y(naOdcinku(ost, r.os, ost.t1)) + 5 }, ruch.nazwa));
  });
  const odc = r.ruchy[0].odcinki;
  const numery = r.numery && odc.map((o, i) => [
    i > 0 && h('path', { class: 'granica', d: `M${u.X(o.t0)} ${u.y0}V${u.y1}` }),
    h('text', { class: 'numer', x: (u.X(o.t0) + u.X(o.t1)) / 2, y: u.y1 + 13, 'text-anchor': 'middle' }, RZYMSKIE[i]),
  ]);
  const chwila = r.chwila !== null && h('path', { class: 'chwila', d: `M${u.X(r.chwila)} ${u.y0}V${u.y1}` });
  const pola = wybierz && odc.map((o, i) => h('rect', { class: 'pole-klik', x: u.X(o.t0), y: u.y1, width: u.X(o.t1) - u.X(o.t0), height: u.y0 - u.y1, onclick: () => wybierz(i) }));
  return ramka(opis(r), u.g, numery, chwila, linie, pola);
}
