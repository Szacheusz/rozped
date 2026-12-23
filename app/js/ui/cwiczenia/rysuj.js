import { h } from '../dom.js';
import { liczbaPL } from '../../rdzen/zapis.js';
import { podzialka } from '../../rdzen/ruch.js';
import { uklad, ramka, przeciaganie } from '../rysunki/uklad.js';
import { opisOsi, RZYMSKIE } from '../rysunki/wykres.js';
import { zablokuj } from './pomoc.js';

/** Wykres schodkowy: przeciągasz poziom każdego odcinka albo klikasz − i +. */
export default function rysuj(k) {
  const odc = k.ruch.odcinki;
  const w = odc.map(() => 0);
  const osT = podzialka(0, odc.at(-1).t1, 8);
  const u = uklad({ osX: osT, osY: podzialka(k.min, k.max, 8), opisX: 't [s]', opisY: opisOsi(k.os, k.j) });
  const poziomy = h('g');
  const svg = ramka('Wykres do narysowania. Wartości ustawisz też przyciskami pod nim.', u.g, poziomy);
  svg.classList.add('rysunek-dotyk');
  const napisy = odc.map(() => h('output', { class: 'wartosc' }));
  const pokaz = () => {
    poziomy.replaceChildren(...odc.flatMap((o, i) => [
      i > 0 && h('path', { class: 'skok', d: `M${u.X(o.t0)} ${u.Y(w[i - 1])}V${u.Y(w[i])}` }),
      h('path', { class: 'krzywa', d: `M${u.X(o.t0)} ${u.Y(w[i])}H${u.X(o.t1)}` }),
      h('circle', { class: 'uchwyt', cx: (u.X(o.t0) + u.X(o.t1)) / 2, cy: u.Y(w[i]), r: 7 }),
      h('text', { class: 'numer', x: (u.X(o.t0) + u.X(o.t1)) / 2, y: u.y1 + 13, 'text-anchor': 'middle' }, RZYMSKIE[i]),
    ].filter(Boolean)));
    napisy.forEach((n, i) => { n.textContent = liczbaPL(w[i]); });
  };
  const ustaw = (i, x) => {
    w[i] = Math.min(k.max, Math.max(k.min, Math.round(x / k.krok) * k.krok)) || 0;
    wiersze[i].classList.remove('zla');
    pokaz();
  };
  let akt = 0;
  przeciaganie(svg, (px, py, start) => {
    if (start) { const t = u.naT(px); akt = Math.max(0, odc.findIndex((o) => t <= o.t1)); if (t > odc.at(-1).t1) akt = odc.length - 1; }
    ustaw(akt, u.naY(py));
  });
  const wiersze = odc.map((o, i) => h('div', { class: 'stopien', role: 'group', 'aria-label': `Odcinek ${RZYMSKIE[i]}` },
    h('span', { class: 'numer-stopnia' }, RZYMSKIE[i]),
    h('button', { type: 'button', class: 'klawisz', 'aria-label': 'Mniej', onclick: () => ustaw(i, w[i] - k.krok) }, '−'),
    napisy[i],
    h('button', { type: 'button', class: 'klawisz', 'aria-label': 'Więcej', onclick: () => ustaw(i, w[i] + k.krok) }, '+')));
  pokaz();
  const el = h('div', { class: 'rysuj' }, svg, h('div', { class: 'stopnie' }, wiersze));
  return {
    el,
    odp: () => [...w],
    ustaw: (o) => o.forEach((x, i) => ustaw(i, x)),
    popraw: (oc) => wiersze.forEach((x, i) => x.classList.toggle('zla', !oc.pola[i])),
    koniec: () => { k.klucz.forEach((x, i) => { w[i] = x; }); pokaz(); wiersze.forEach((x) => { x.classList.remove('zla'); x.classList.add('dobra'); }); svg.classList.add('gotowe'); zablokuj(el); },
  };
}
