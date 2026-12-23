// Przejście przez ćwiczenie: dwie próby na krok, potem odsłonięcie i dalej.

import { ocen } from './ocena.js';

export const PROBY_NA_KROK = 2;
const LEKKIE = new Set(['rachunek', 'jednostka', 'znak', 'odczyt']);

export function nowyPrzebieg(cw) {
  return { cw, krok: 0, proba: 1, wpisy: [], koniec: false };
}

/** Zwraca { stan: 'dobrze' | 'sprobuj' | 'odsloniete' | 'uwaga', ocena }. */
export function zglos(p, odp) {
  const ocena = ocen(p.cw.kroki[p.krok], odp);
  if (ocena.uwaga) return { stan: 'uwaga', ocena };
  for (const b of ocena.bledy) p.wpisy.push({ krok: p.krok, proba: p.proba, blad: b.blad });
  if (ocena.ok) return { stan: 'dobrze', ocena };
  if (p.proba >= PROBY_NA_KROK) {
    for (const x of p.wpisy) if (x.krok === p.krok && x.proba === p.proba) x.odsloniete = true;
    return { stan: 'odsloniete', ocena };
  }
  p.proba++;
  return { stan: 'sprobuj', ocena };
}

export function dalej(p) {
  p.krok++;
  p.proba = 1;
  if (p.krok >= p.cw.kroki.length) p.koniec = true;
  return !p.koniec;
}

/** Ocena SM-2: 5 od razu, 4 sama jednostka, 3 za drugim razem, 2 i 1 po odsłonięciu. */
export function ocenaSM2(p) {
  if (!p.wpisy.length) return 5;
  const ods = p.wpisy.filter((x) => x.odsloniete);
  if (ods.length) return ods.every((x) => LEKKIE.has(x.blad)) ? 2 : 1;
  return p.wpisy.every((x) => x.blad === 'jednostka') ? 4 : 3;
}
/** Jeden wpis na rodzaj błędu w kroku, żeby dwie próby nie liczyły się podwójnie. */
export function bledyDoStatystyki(p) {
  return [...new Set(p.wpisy.map((x) => `${x.krok}|${x.blad}`))].map((x) => x.split('|')[1]);
}
export const xpZa = (q) => (q === 5 ? 15 : 10);
