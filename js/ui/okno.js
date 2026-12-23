import { h } from './dom.js';
import { wzor } from './tekst.js';
import { ikona } from './ikony.js';

function pokaz(klasa, ...tresc) {
  const d = h('dialog', { class: `okno ${klasa}`, onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } }, tresc);
  document.body.append(d);
  d.showModal();
  return d;
}

/** Pytanie z dwoma przyciskami. Zwraca Promise<boolean>. */
export function zapytaj(pytanie, opis, tak, nie) {
  return new Promise((ok) => {
    let wynik = false;
    const d = pokaz('okno-pytanie', h('h2', null, pytanie), h('p', null, opis),
      h('div', { class: 'przyciski' },
        h('button', { class: 'guzik', autofocus: true, onclick: () => d.close() }, nie),
        h('button', { class: 'guzik guzik-lekki', onclick: () => { wynik = true; d.close(); } }, tak)));
    d.addEventListener('close', () => ok(wynik));
  });
}

const WIERSZE = [
  ['prędkość', '\\vec v = \\frac{\\Delta \\vec r}{\\Delta t}'],
  ['przyśpieszenie', '\\vec a = \\frac{\\Delta \\vec v}{\\Delta t}'],
  ['prędkość w ruchu jednostajnie zmiennym prostoliniowym', '\\vec v = \\vec v_0 + \\vec a t'],
  ['droga w ruchu jednostajnie zmiennym prostoliniowym', 's = v_0 t + \\frac{1}{2} a t^2'],
];

export function kartaWzorow() {
  const d = pokaz('okno-karta',
    h('div', { class: 'okno-gora' }, h('h2', null, 'Karta wzorów'), h('button', { class: 'ikonowy', 'aria-label': 'Zamknij', onclick: () => d.close() }, ikona('zamknij'))),
    h('table', { class: 'karta' }, WIERSZE.map(([n, w]) => h('tr', null, h('th', { scope: 'row' }, n), h('td', null, wzor(w))))),
    h('p', { class: 'cicho' }, 'To wiersze z działu „Kinematyka” karty CKE, potrzebne w tych lekcjach. Wzoru ', wzor('v^2 = v_0^2 + 2as'), ' na karcie nie ma.'));
}
