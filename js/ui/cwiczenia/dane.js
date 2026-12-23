import { h } from '../dom.js';
import { linia } from '../tekst.js';
import { jednostkaPL, liczbaPL } from '../../rdzen/zapis.js';
import { pole, minus, symbol, zablokuj } from './pomoc.js';

export default function dane(k) {
  const pola = k.pola.map((p, i) => pole({ inputmode: 'decimal', enterkeyhint: i < k.pola.length - 1 ? 'next' : 'done', class: 'pole-liczba', 'aria-label': `${p.opis} w ${jednostkaPL(p.j).trim()}` }));
  const wiersze = k.pola.map((p, i) => h('div', { class: 'wiersz-danych' },
    h('span', { class: 'opis-danych' }, linia(p.opis)),
    h('span', { class: 'rownanie' }, symbol(p.s), h('span', null, '='), pola[i], minus(pola[i]), h('span', { class: 'jednostka' }, jednostkaPL(p.j).trim()))));
  const el = h('div', { class: 'dane' }, wiersze);
  return {
    el,
    odp: () => pola.map((x) => x.value),
    ustaw: (o) => pola.forEach((x, i) => { x.value = o[i] ?? ''; }),
    fokus: () => pola[0].focus({ preventScroll: true }),
    popraw: (oc) => wiersze.forEach((w, i) => { w.classList.toggle('zla', !oc.pola[i]); w.classList.toggle('dobra', oc.pola[i]); }),
    koniec: () => { pola.forEach((x, i) => { x.value = liczbaPL(k.pola[i].klucz); }); wiersze.forEach((w) => { w.classList.remove('zla'); w.classList.add('dobra'); }); zablokuj(el); },
  };
}
