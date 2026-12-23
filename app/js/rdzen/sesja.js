// Dobór ćwiczeń do lekcji i powtórki mieszanej.

import { generator, noweZiarno, tasuj } from './losowanie.js';

export const OBCYCH_W_LEKCJI = 2;
export const POWTORKA_MAX = 10;
export const POWTORKA_MIN = 8;

/** Szablony z rozpoczętych lekcji: najpierw zaległe, potem najdawniej ćwiczone. */
function kolejka(katalog, stan, dzis) {
  return katalog.cwiczenia
    .filter((c) => stan.karty.has(c.id))
    .map((c) => ({ ...c, karta: stan.karty.get(c.id) }))
    .map((c) => ({ ...c, zalegle: c.karta.termin <= dzis }))
    .sort((a, b) => b.zalegle - a.zalegle || (a.zalegle ? cmp(a.karta.termin, b.karta.termin) : cmp(a.karta.ostatni, b.karta.ostatni)));
}
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const ileZaleglych = (katalog, stan, dzis) => kolejka(katalog, stan, dzis).filter((c) => c.zalegle).length;

export function lekcja(katalog, lekcjaId, stan, dzis, ziarno = noweZiarno()) {
  const l = katalog.lekcje.find((x) => x.id === lekcjaId);
  const wlasne = katalog.cwiczenia.filter((c) => c.lekcja === lekcjaId);
  const inne = kolejka(katalog, stan, dzis).filter((c) => c.lekcja !== lekcjaId);
  // Najpierw zadania z innego tematu, bo to one wymagają rozpoznania metody.
  const obce = [...inne.filter((c) => c.temat !== l.temat), ...inne.filter((c) => c.temat === l.temat)].slice(0, OBCYCH_W_LEKCJI);
  const lista = [...wlasne];
  if (obce[0]) lista.splice(2, 0, obce[0]);
  if (obce[1]) lista.splice(5, 0, obce[1]);
  return zZiarnami(lista, ziarno, lekcjaId);
}

export function powtorka(katalog, stan, dzis, ziarno = noweZiarno()) {
  const k = kolejka(katalog, stan, dzis);
  const zal = k.filter((c) => c.zalegle).slice(0, POWTORKA_MAX);
  const lista = zal.length >= POWTORKA_MIN ? zal : k.slice(0, POWTORKA_MIN);
  return zZiarnami(rozdziel(tasuj(lista, generator(ziarno))), ziarno, null);
}

/** Ta sama lekcja nie powinna wypaść dwa razy pod rząd, bo zdradza metodę. */
function rozdziel(lista) {
  const zostalo = [...lista];
  const out = [];
  while (zostalo.length) {
    const ost = out.at(-1);
    let i = zostalo.findIndex((c) => !ost || (c.lekcja !== ost.lekcja && c.typ !== ost.typ));
    if (i < 0) i = zostalo.findIndex((c) => c.lekcja !== ost.lekcja);
    out.push(...zostalo.splice(Math.max(i, 0), 1));
  }
  return out;
}

function zZiarnami(lista, ziarno, lekcjaId) {
  const los = generator(ziarno);
  return lista.map((c) => ({ id: c.id, lekcja: c.lekcja, obce: c.lekcja !== lekcjaId, ziarno: Math.floor(los() * 2 ** 31) }));
}
