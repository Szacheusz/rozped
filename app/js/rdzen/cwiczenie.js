// Szablon z pliku lekcji + ziarno → konkretne ćwiczenie.
// Wariant, którego wynik jest niefizyczny albo mylący, jest losowany ponownie.

import { generator, losujWartosc, tasuj } from './losowanie.js';
import { licz, czytajWzor } from './wyrazenia.js';
import { jednostka } from './jednostki.js';
import { podstaw } from './zapis.js';
import { zbudujRuch, wartoscRuchu, podzialka } from './ruch.js';

const PROBY = 600;
export const TOLERANCJA = 0.02;
export const JEDNOSTKI_OSI = { x: 'm', v: 'm/s', a: 'm/s^2' };

export function przygotuj(cw, ziarno) {
  let powod = '';
  for (let i = 0; i < PROBY; i++) {
    const r = zbuduj(cw, generator(ziarno + i * 7919));
    if (!r.odrzut) return { ...r, ziarno, losowania: i + 1 };
    powod = r.odrzut;
  }
  throw new Error(`${cw.id}: żaden z ${PROBY} losowań nie przeszedł (${powod}).`);
}

function zbuduj(szablon, los) {
  const wariant = szablon.warianty ? Math.floor(los() * szablon.warianty.length) : 0;
  const cw = szablon.warianty ? { ...szablon, ...szablon.warianty[wariant] } : szablon;

  const w = {};
  const zakres = {};
  for (const [n, opis] of Object.entries(cw.losuj ?? {})) {
    w[n] = { w: losujWartosc(opis, los), j: opis.j ?? '', los: true };
    if (typeof w[n].w === 'number') zakres[n] = w[n].w;
  }
  for (const [n, opis] of Object.entries(cw.oblicz ?? {})) {
    const x = licz(opis['='], zakres);
    if (typeof x !== 'number' || !Number.isFinite(x)) return { odrzut: `${n} nie jest liczbą` };
    w[n] = { w: Number(x.toPrecision(12)), j: opis.j ?? '' };
    zakres[n] = w[n].w;
  }
  for (const [n, [min, max]] of Object.entries(cw.granice ?? {})) {
    if (zakres[n] < min - 1e-9 || zakres[n] > max + 1e-9) return { odrzut: `${n} = ${zakres[n]} poza zakresem` };
  }
  for (const war of cw.warunki ?? []) if (licz(war, zakres) !== true) return { odrzut: `warunek ${war}` };

  const ile = (x) => (typeof x === 'number' ? x : licz(x, zakres));
  const txt = (t) => (t === undefined ? undefined : podstaw(t, w));
  const rys = cw.rysunek ? rysunek(cw.rysunek, ile, txt) : null;

  const kroki = [];
  for (const k of cw.kroki) {
    const g = krok(k, { w, ile, txt, los });
    if (g.odrzut) return g;
    kroki.push(g);
  }
  return {
    id: szablon.id, typ: szablon.typ, wariant, wartosci: w, tresc: txt(cw.tresc), rysunek: rys, kroki,
    rozwiazanie: (cw.rozwiazanie ?? []).map(txt), wynik: cw.wynik ?? null, realizm: cw.realizm ?? null,
  };
}

function krok(k, { w, ile, txt, los }) {
  const baza = { rodzaj: k.rodzaj, pytanie: txt(k.pytanie), domyslny: k.domyslny };
  switch (k.rodzaj) {
    case 'dane':
      return { ...baza, pola: k.pola.map((p) => ({ s: p.s, opis: txt(p.opis), klucz: w[p.s].w, j: w[p.s].j })) };
    case 'liczba': {
      const { w: klucz, j } = w[k.szukane];
      if (j && j !== '%') jednostka(j); // literówka w pliku lekcji ma wyjść od razu
      const tol = k.tol ?? TOLERANCJA;
      const prog = k.tolAbs ?? tol * Math.abs(klucz);
      const bledy = (k.bledy ?? []).map((b) => ({ w: ile(b.w), blad: b.blad, wsk: txt(b.wsk) }));
      for (const b of bledy) {
        if (!Number.isFinite(b.w)) return { odrzut: 'reguła błędu nie daje liczby' };
        if (Math.abs(b.w - klucz) <= 3 * prog) return { odrzut: `błąd ${b.w} za blisko klucza ${klucz}` };
      }
      if (klucz === 0 && k.tolAbs === undefined) return { odrzut: 'wynik zero' };
      return { ...baza, s: k.szukane, symbol: k.symbol, klucz, j, tol, tolAbs: k.tolAbs, bledy, tylkoTa: !!k.tylkoTa, kontrola: !!k.kontrola };
    }
    case 'wyrazenie': {
      for (const wz of [k.wzor, ...(k.bledy ?? []).map((b) => b.w)]) {
        const r = czytajWzor(wz, k.symbole);
        if (!r.ok) throw new Error(`Wzór „${wz}”: ${r.blad}`);
      }
      return { ...baza, szukana: k.szukana, symbole: k.symbole, wzor: k.wzor, z: k.z, bledy: (k.bledy ?? []).map((b) => ({ w: b.w, blad: b.blad, wsk: txt(b.wsk) })) };
    }
    case 'wybor': { // „kryterium” czyta kontrola w Pythonie, nie aplikacja
      const opcje = k.opcje.map((o) => ({ t: txt(o.t), wykres: o.wykres ? rysunek({ typ: 'wykres', bezLiczb: true, ...o.wykres }, ile, txt) : undefined, ok: !!o.ok, blad: o.blad, wsk: txt(o.wsk) }));
      return { ...baza, kryterium: k.kryterium, opcje: k.mieszaj === false ? opcje : tasuj(opcje, los) };
    }
    case 'wektory':
      return { ...baza, cialo: k.cialo, kierunki: k.kierunki, wektory: k.wektory.map((x) => ({ ...x })), bledy: (k.bledy ?? []).map((b) => ({ ...b, wsk: txt(b.wsk) })) };
    case 'odcinek':
      return { ...baza, dobry: k.dobry, kryterium: k.kryterium, wsk: Object.fromEntries(Object.entries(k.wsk ?? {}).map(([i, t]) => [i, txt(t)])) };
    case 'rysuj': {
      const ruch = zbudujRuch(k.ruch, ile);
      const klucz = ruch.odcinki.map((o) => (k.os === 'v' ? o.v0 : o.a));
      return { ...baza, os: k.os, j: JEDNOSTKI_OSI[k.os], ruch, klucz, min: k.min, max: k.max, krok: k.krok, wsk: txt(k.wsk) };
    }
    case 'prosta': {
      const punkty = k.punkty.map(([x, y]) => [ile(x), ile(y)]);
      const du = ile(k.du);
      const osX = podzialka(0, Math.max(...punkty.map((p) => p[0])), 6);
      const osY = podzialka(0, Math.max(...punkty.map((p) => p[1])) + du, 6);
      return { ...baza, punkty, du, osX: { ...osX, opis: k.osX }, osY: { ...osY, opis: k.osY } };
    }
    case 'linia':
      return { ...baza, linie: k.linie.map(txt), bledna: k.bledna, blad: k.blad, wsk: txt(k.wsk) };
    default:
      throw new Error(`Nieznany rodzaj kroku „${k.rodzaj}”`);
  }
}

export function rysunek(r, ile, txt) {
  switch (r.typ) {
    case 'wykres': {
      const ruchy = (r.ruchy ?? [r.ruch]).map((x) => zbudujRuch(x, ile));
      const kraniec = Math.max(...ruchy.map((x) => x.odcinki.at(-1).t1));
      const wart = ruchy.flatMap((x) => x.odcinki.flatMap((o) => [0, 0.25, 0.5, 0.75, 1].map((u) => wartoscOdc(o, r.os, u))));
      const osT = podzialka(0, kraniec, 8);
      const osY = podzialka(Math.min(0, ...wart, ile(r.min ?? 0)), Math.max(0, ...wart, ile(r.max ?? 0)), 6);
      return { typ: 'wykres', os: r.os, j: JEDNOSTKI_OSI[r.os], ruchy, osT, osY, numery: !!r.numery, bezLiczb: !!r.bezLiczb, pole: !!r.pole, chwila: r.chwila === undefined ? null : ile(r.chwila), podpis: txt(r.podpis) };
    }
    case 'strobo': {
      const ruch = zbudujRuch(r.ruch, ile);
      const T = ruch.odcinki.at(-1).t1;
      const n = r.n ?? 6;
      return { typ: 'strobo', x: Array.from({ length: n }, (_, i) => wartoscRuchu(ruch, 'x', (T * i) / (n - 1))), podpis: txt(r.podpis) };
    }
    case 'tor':
      return { typ: 'tor', punkty: r.punkty.map((p) => ({ n: txt(p.n), x: ile(p.x) })), strzalki: (r.strzalki ?? []).map((s) => ({ z: ile(s.z), do: ile(s.do), n: txt(s.n) })), podpis: txt(r.podpis) };
    case 'tabela':
      return { typ: 'tabela', wiersze: r.wiersze.map((x) => x.map(txt)) };
    default:
      throw new Error(`Nieznany rysunek „${r.typ}”`);
  }
}

function wartoscOdc(o, os, u) {
  const d = (o.t1 - o.t0) * u;
  return os === 'x' ? o.x0 + o.v0 * d + (o.a * d * d) / 2 : os === 'v' ? o.v0 + o.a * d : o.a;
}
