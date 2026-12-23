import { h, podmien } from '../dom.js';
import { pole, minus, symbol, rowna, zablokuj } from './pomoc.js';

// Zawsze ten sam zestaw, żeby podpowiedzi nie zdradzały jednostki.
const JEDNOSTKI = ['m', 'km', 's', 'min', 'm/s', 'km/h', 'm/s²'];

export default function liczba(k) {
  const bezJ = k.j === '' || k.j === '%';
  const wl = pole({ inputmode: 'decimal', class: 'pole-liczba', 'aria-label': 'Wynik', placeholder: 'liczba' });
  const wj = pole({ class: 'pole-jednostka', 'aria-label': 'Jednostka', placeholder: 'jednostka' });
  const el = h('div', { class: 'liczba-krok' },
    h('div', { class: 'rownanie rownanie-wynik' }, symbol(k.s, k.symbol), h('span', null, '='), wl, minus(wl), bezJ ? k.j && h('span', { class: 'jednostka' }, k.j) : wj),
    !bezJ && h('div', { class: 'klawisze', role: 'group', 'aria-label': 'Podpowiedzi jednostek' }, JEDNOSTKI.map((j) => h('button', { type: 'button', class: 'klawisz', onclick: () => { wj.value = j; wj.classList.remove('zla'); } }, j))));
  for (const x of [wl, wj]) x.addEventListener('input', () => x.classList.remove('zla'));
  return {
    el,
    odp: () => ({ liczba: wl.value, jednostka: wj.value }),
    ustaw: (o) => { wl.value = o.liczba; wj.value = o.jednostka; },
    fokus: () => wl.focus({ preventScroll: true }),
    // Dobra liczba ze złą jednostką: do poprawy zostaje tylko jednostka.
    popraw: (oc) => {
      wl.classList.toggle('zla', !oc.liczbaOk);
      wl.classList.toggle('dobra', oc.liczbaOk);
      wl.readOnly = oc.liczbaOk;
      wj.classList.toggle('zla', !oc.jednostkaOk);
      (oc.liczbaOk ? wj : wl).select();
    },
    koniec: () => { podmien(el, h('p', { class: 'gotowy-wynik' }, rowna(k.s, k.klucz, k.j, k.symbol))); zablokuj(el); },
  };
}
