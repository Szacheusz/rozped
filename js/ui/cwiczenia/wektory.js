import { h } from '../dom.js';
import { symbol, zablokuj } from './pomoc.js';
import { wektory as rysuj } from '../rysunki/inne.js';
import { przeciaganie } from '../rysunki/uklad.js';

const NAZWY = { lewo: 'w lewo', prawo: 'w prawo', gora: 'w górę', dol: 'w dół', zero: 'zero' };
const ZNAKI = { lewo: '←', prawo: '→', gora: '↑', dol: '↓', zero: '0' };

export default function wektory(k) {
  const pion = k.kierunki.includes('gora');
  const nazwy = k.wektory.map((w) => w.s);
  const ust = {};
  const r = rysuj(k.cialo, nazwy, pion);
  const przyciski = {};
  const ustaw = (s, d) => {
    ust[s] = d;
    for (const [n, b] of Object.entries(przyciski[s])) b.setAttribute('aria-pressed', n === d);
    wiersze[nazwy.indexOf(s)].classList.remove('zla');
    r.odswiez(ust);
  };
  const wiersze = k.wektory.map((w, i) => h('div', { class: `wiersz-wektora wektor-${i}` },
    h('span', { class: 'opis-wektora' }, symbol(w.s), ` ${w.opis}`),
    h('span', { class: 'kierunki', role: 'group', 'aria-label': w.opis }, k.kierunki.map((d) => {
      const b = h('button', { type: 'button', class: 'klawisz', 'aria-pressed': 'false', 'aria-label': NAZWY[d], onclick: () => ustaw(w.s, d) }, ZNAKI[d]);
      (przyciski[w.s] ??= {})[d] = b;
      return b;
    }))));
  let aktywny = null;
  przeciaganie(r.svg, (x, y, start) => {
    const [cx, cy] = r.srodek;
    // Pierwszy wektor leży nad środkiem (albo po lewej), drugi pod nim (po prawej).
    if (start) aktywny = nazwy.length === 1 ? nazwy[0] : nazwy[(pion ? x > cx : y > cy) ? 1 : 0];
    const d = pion ? y - cy : x - cx;
    ustaw(aktywny, Math.abs(d) < 22 ? 'zero' : pion ? (d < 0 ? 'gora' : 'dol') : d < 0 ? 'lewo' : 'prawo');
  });
  r.odswiez(ust);
  if (!pion) r.svg.classList.add('poziomo'); // w pionie palec przewija wtedy stronę
  const el = h('div', { class: 'wektory' }, r.svg, wiersze);
  return {
    el,
    odp: () => ({ ...ust }),
    ustaw: (o) => { for (const [s, d] of Object.entries(o)) ustaw(s, d); },
    popraw: (oc) => wiersze.forEach((w, i) => w.classList.toggle('zla', !oc.pola[i])),
    koniec: () => { k.wektory.forEach((w) => ustaw(w.s, w.dobry)); wiersze.forEach((w) => w.classList.add('dobra')); r.svg.classList.add('gotowe'); zablokuj(el); },
  };
}
