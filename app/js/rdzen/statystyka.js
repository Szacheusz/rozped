// „Gdzie najczęściej tracę punkty”: liczone z dziennika, bez osobnych liczników.

import { RODZAJE } from './ocena.js';
import { dodajDni, poniedzialek } from './dni.js';

function policz(wyniki) {
  const ile = Object.fromEntries(Object.keys(RODZAJE).map((r) => [r, 0]));
  for (const w of wyniki) for (const b of w.bledy) if (b in ile) ile[b]++;
  const suma = Object.values(ile).reduce((a, b) => a + b, 0);
  return {
    suma, cwiczenia: wyniki.length,
    lista: Object.entries(ile).map(([rodzaj, n]) => ({ rodzaj, n, udzial: suma ? n / suma : 0 })).sort((a, b) => b.n - a.n),
  };
}

export function bledy(stan, katalog, temat = null) {
  return policz(stan.wyniki.filter((w) => !temat || katalog.cwiczenie(w.cw)?.temat === temat));
}

/** Błędy na 10 ćwiczeń w tym i poprzednim tygodniu; null, gdy za mało danych. */
export function tydzien(stan, dzis) {
  const pon = poniedzialek(dzis);
  const poprz = dodajDni(pon, -7);
  const na10 = (w) => (w.length >= 5 ? (10 * w.reduce((s, x) => s + x.bledy.length, 0)) / w.length : null);
  const teraz = stan.wyniki.filter((w) => w.dzien >= pon);
  const przed = stan.wyniki.filter((w) => w.dzien >= poprz && w.dzien < pon);
  return { teraz: na10(teraz), przed: na10(przed), cwTeraz: teraz.length, cwPrzed: przed.length };
}

/** Lekcje z najniższą średnią oceną z ostatnich podejść (co najmniej 3 ćwiczenia). */
export function najslabsze(stan, katalog, ile = 3) {
  const ost = new Map();
  for (const w of stan.wyniki) ost.set(w.cw, w.q); // zostaje najnowsza ocena każdego zadania
  return katalog.lekcje
    .map((l) => ({ l, q: l.cwiczenia.map((c) => ost.get(c.id)).filter(Boolean) }))
    .filter((x) => x.q.length >= 3)
    .map(({ l, q }) => ({ id: l.id, nr: l.nr, tytul: l.tytul, srednia: q.reduce((a, b) => a + b, 0) / q.length, zaPierwszym: q.filter((x) => x === 5).length, razem: q.length }))
    .filter((x) => x.zaPierwszym < x.razem)
    .sort((a, b) => a.srednia - b.srednia)
    .slice(0, ile);
}

/** Ostatnie dni: ile XP przybyło każdego dnia. */
export function slad(stan, dzis, ile = 14, xpZa) {
  const xp = new Map();
  for (const w of stan.wyniki) xp.set(w.dzien, (xp.get(w.dzien) ?? 0) + xpZa(w.q));
  return Array.from({ length: ile }, (_, i) => dodajDni(dzis, i - ile + 1)).map((d) => ({ dzien: d, xp: xp.get(d) ?? 0 }));
}
