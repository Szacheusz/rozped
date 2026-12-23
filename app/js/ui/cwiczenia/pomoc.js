import { h } from '../dom.js';
import { wzor } from '../tekst.js';
import { ikona } from '../ikony.js';
import { liczbaPL, jednostkaPL, zaokraglij } from '../../rdzen/zapis.js';
import { symbolTex } from '../../rdzen/wyrazenia.js';

export const symbol = (s, wlasny) => wzor(wlasny ?? symbolTex(s));

/** „a = 2,5 m/s²” albo „a ≈ 1,67 m/s²” */
export const rowna = (s, w, j, wlasny) => wzor(`${wlasny ?? symbolTex(s)} ${zaokraglij(w).dokladna ? '=' : '\\approx'} ${liczbaPL(w, true)}${jednostkaPL(j, true)}`);

export const pole = (atr) => h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', ...atr });

/** Klawiatura liczbowa Androida bywa bez minusa, dlatego jest osobny przycisk. */
export const minus = (we) => h('button', {
  type: 'button', class: 'klawisz minus', 'aria-label': 'Zmień znak liczby',
  onclick: () => { we.value = /^\s*[-−]/.test(we.value) ? we.value.replace(/^\s*[-−]\s*/, '') : `-${we.value}`; we.focus(); },
}, '±');

export const zablokuj = (el) => { for (const x of el.querySelectorAll('input, button')) x.disabled = true; el.classList.add('gotowe'); };

/** Lista opcji: przyciski radiowe, więc działa klawiatura i czytnik ekranu. */
export function lista(opcje, { klasa = '', zmiana } = {}) {
  const nazwa = `o${Math.random().toString(36).slice(2)}`;
  const el = h('div', { class: `opcje ${klasa}`, role: 'radiogroup' }, opcje.map((o, i) => h('label', { class: 'opcja' },
    h('input', { type: 'radio', name: nazwa, value: i, onchange: () => { for (const x of el.children) x.classList.remove('zla'); zmiana?.(i); } }), h('span', { class: 'opcja-tresc' }, o))));
  const pola = () => [...el.querySelectorAll('input')];
  return {
    el,
    wybrana: () => { const i = pola().findIndex((x) => x.checked); return i < 0 ? null : i; },
    ustaw: (i) => { if (pola()[i]) pola()[i].checked = true; },
    zaznacz: (i, kl) => el.children[i].classList.add(kl),
    zostaw: (i) => { [...el.children].forEach((x, n) => { x.hidden = n !== i; }); el.children[i].classList.remove('zla'); el.children[i].classList.add('dobra'); el.children[i].firstChild.classList.add('ukryty'); el.children[i].prepend(ikona('ok')); zablokuj(el); },
  };
}
