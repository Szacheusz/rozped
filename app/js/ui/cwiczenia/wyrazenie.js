import { h, podmien } from '../dom.js';
import { wzor } from '../tekst.js';
import { czytajWzor, symbolTex } from '../../rdzen/wyrazenia.js';
import { pole, symbol, zablokuj } from './pomoc.js';
import { dotyk } from '../telefon.js';

const DZIALANIA = [['+', '+', 'plus'], ['−', '-', 'minus'], ['·', '*', 'razy'], ['/', '/', 'podzielić'], ['x²', '^2', 'do kwadratu'], ['√', '√(', 'pierwiastek'], ['(', '(', 'nawias otwierający'], [')', ')', 'nawias zamykający']];

export default function wyrazenie(k) {
  // Klawiatura telefonu zasłoniłaby symbole i podgląd, a litery i tak są na przyciskach.
  const wlasna = dotyk();
  const we = pole({ class: 'pole-wzor', inputmode: wlasna ? 'none' : null, 'aria-label': `Wzór na ${k.szukana}`, placeholder: wlasna ? 'ułóż wzór' : 'wpisz wzór' });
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
    we.focus({ preventScroll: true });
    pokaz();
  };
  const usun = () => {
    let [a, b] = [we.selectionStart, we.selectionEnd];
    if (a === b) a = Math.max(0, a - (we.value.slice(0, a).endsWith('√(') ? 2 : 1));
    we.setRangeText('', a, b, 'end');
    we.focus({ preventScroll: true });
    pokaz();
  };
  const przesun = (d) => { const i = Math.max(0, we.selectionStart + d); we.setSelectionRange(i, i); we.focus({ preventScroll: true }); };
  const klawisz = (t, opis, f, klasa = 'klawisz-dzialanie') => h('button', { type: 'button', class: `klawisz ${klasa}`, 'aria-label': opis, onclick: f }, t);
  we.addEventListener('input', pokaz);
  pokaz();
  const symbole = k.symbole.map((x) => h('button', { type: 'button', class: 'klawisz', 'aria-label': `Wstaw ${x}`, onclick: () => wstaw(x) }, symbol(x)));
  const dzialanie = (t) => { const [, w, o] = DZIALANIA.find((d) => d[0] === t); return klawisz(t, o, () => wstaw(w)); };
  const cyfra = (c) => klawisz(c, c === ',' ? 'przecinek' : c, () => wstaw(c), c === '0' ? 'szeroki' : '');
  const rownanie = h('div', { class: 'rownanie' }, symbol(k.szukana), h('span', null, '='), we);
  const el = h('div', { class: 'wyrazenie' }, rownanie, wlasna
    ? [podglad, h('div', { class: 'klawiatura-symbole' }, symbole), h('div', { class: 'klawiatura' },
      [...'789'].map(cyfra), ['/', 'x²', '√'].map(dzialanie),
      [...'456'].map(cyfra), ['·', '(', ')'].map(dzialanie),
      [...'123'].map(cyfra), dzialanie('−'), klawisz('←', 'kursor w lewo', () => przesun(-1)), klawisz('→', 'kursor w prawo', () => przesun(1)),
      [...'0,'].map(cyfra), dzialanie('+'), klawisz('⌫', 'usuń znak', usun, 'klawisz-dzialanie szeroki'))]
    : [h('div', { class: 'klawisze' }, symbole, DZIALANIA.map((d) => dzialanie(d[0]))), podglad]);
  return {
    el,
    odp: () => we.value,
    ustaw: (o) => { we.value = o; pokaz(); },
    bezKlawiatury: wlasna,
    fokus: () => we.focus({ preventScroll: true }),
    popraw: () => we.classList.add('zla'),
    koniec: () => { podmien(el, wzor(`${symbolTex(k.szukana)} = ${czytajWzor(k.wzor, k.symbole).tex}`, true)); zablokuj(el); },
  };
}
