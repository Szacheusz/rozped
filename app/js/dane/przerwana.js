// Niedokończona sesja. Android potrafi zamknąć aplikację w tle, np. po przejściu
// do kalkulatora, więc zapisane są też odpowiedzi z bieżącego zadania i to, co
// jest wpisane w pola. Dziennik nauki jest osobno, w IndexedDB.

import { dzis } from './dziennik.js';

const PAMIEC = 'rozped-sesja';

export function przerwana(katalog, klucz = null) {
  try {
    const s = JSON.parse(localStorage.getItem(PAMIEC));
    const trwa = s && s.dzien === dzis() && s.nr < s.plan.length && (s.nr > 0 || s.odpowiedzi?.length > 0 || s.szkic != null);
    return trwa && (klucz === null || s.klucz === klucz) && s.plan.every((x) => katalog.cwiczenie(x.id)) ? s : null;
  } catch { return null; }
}
export const zapamietaj = (s) => { try { localStorage.setItem(PAMIEC, JSON.stringify({ ...s, dzien: dzis() })); } catch { /* bez tej pamięci lekcja też działa */ } };
export const zapomnij = () => { try { localStorage.removeItem(PAMIEC); } catch { /* jw. */ } };
