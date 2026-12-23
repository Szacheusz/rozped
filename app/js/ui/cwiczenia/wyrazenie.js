import { h, podmien } from '../dom.js';
import { wzor } from '../tekst.js';
import { czytajWzor, symbolTex } from '../../rdzen/wyrazenia.js';
import { pole, symbol, zablokuj } from './pomoc.js';

const DZIALANIA = [['+', '+', 'plus'], ['−', '-', 'minus'], ['·', '*', 'razy'], ['/', '/', 'podzielić'], ['x²', '^2', 'do kwadratu'], ['√', '√(', 'pierwiastek'], ['(', '(', 'nawias otwierający'], [')', ')', 'nawias zamykający']];

export default function wyrazenie(k) {
  const we = pole({ class: 'pole-wzor', 'aria-label': `Wzór na ${k.szukana}`, placeholder: 'wpisz wzór' });
  const podglad = h('div', { class: 'podglad', 'aria-live': 'polite' });
  const pokaz = () => {
    we.classList.remove('zla');
    const r = we.value.trim() ? czytajWzor(we.value, k.symbole, k.szukana) : null;
    if (r?.ok) podmien(podglad, wzor(`${symbolTex(k.szukana)} = ${r.tex}`, true));
    else podmien(podglad, h('span', { class: 'cicho' }, r ? r.blad : 'Tu zobaczysz podgląd wzoru.'));
  };
  const wstaw = (t) => {
    const [a, b] = [we.selectionStart ?? we.value.length, we.selectionEnd ?? we.value.length];
    we.setRangeText(t, a, b, 'end');
    we.focus();
    pokaz();
  };
  we.addEventListener('input', pokaz);
  pokaz();
  const el = h('div', { class: 'wyrazenie' },
    h('div', { class: 'rownanie' }, symbol(k.szukana), h('span', null, '='), we),
    h('div', { class: 'klawisze' },
      k.symbole.map((s) => h('button', { type: 'button', class: 'klawisz', 'aria-label': `Wstaw ${s}`, onclick: () => wstaw(s) }, symbol(s))),
      DZIALANIA.map(([t, w, o]) => h('button', { type: 'button', class: 'klawisz klawisz-dzialanie', 'aria-label': o, onclick: () => wstaw(w) }, t))),
    podglad);
  return {
    el,
    odp: () => we.value,
    fokus: () => we.focus(),
    popraw: () => we.classList.add('zla'),
    koniec: () => { podmien(el, wzor(`${symbolTex(k.szukana)} = ${czytajWzor(k.wzor, k.symbole).tex}`, true)); zablokuj(el); },
  };
}
