// Tekst z lekcji → DOM: **pogrubienie**, $wzór$, $$wzór w osobnej linii$$, akapity.

import { h, dodaj } from './dom.js';

export function wzor(tex, blok = false) {
  const el = h(blok ? 'div' : 'span', { class: blok ? 'wzor-blok' : 'wzor' });
  globalThis.katex.render(tex, el, { displayMode: blok, throwOnError: false, output: 'htmlAndMathml' });
  return el;
}

const pogrub = (t) => t.split('**').map((cz, i) => (i % 2 ? h('strong', null, cz) : cz));

/** Jedna linia: zwraca listę węzłów. */
export function linia(t) {
  const cz = String(t ?? '').split('$');
  const out = [];
  for (let i = 0; i < cz.length; i++) {
    if (i % 2 === 0) { out.push(...pogrub(cz[i])); continue; }
    // Znak przestankowy trzyma się wzoru, żeby nie zaczynał nowej linii.
    const znak = /^[.,;:?!)]+/.exec(cz[i + 1] ?? '')?.[0];
    if (znak) cz[i + 1] = cz[i + 1].slice(znak.length);
    out.push(znak ? h('span', { class: 'razem' }, wzor(cz[i]), znak) : wzor(cz[i]));
  }
  return out;
}

export function akapity(t) {
  const out = [];
  String(t).split('$$').forEach((cz, i) => {
    if (i % 2) out.push(wzor(cz, true));
    else for (const a of cz.split('\n')) if (a.trim()) out.push(h('p', null, linia(a)));
  });
  return out;
}

export const wstaw = (el, t) => dodaj(el, linia(t));
