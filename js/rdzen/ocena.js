// Ocena jednego kroku i rozpoznanie rodzaju błędu.
// Wynik: { ok, bledy: [{ blad, wsk }] } albo { uwaga } – wtedy próba się nie liczy.

import { czytajWzor, rownowazne } from './wyrazenia.js';
import { czytajJednostke, czytajLiczbe, jednostka, tenSamWymiar, przelicz, mnoznikSI } from './jednostki.js';

export const RODZAJE = {
  wzor: 'Zły wzór', znak: 'Znak', jednostka: 'Jednostka', rachunek: 'Rachunek', odczyt: 'Odczyt danych', pojecie: 'Pojęcie',
};
const OGOLNE = {
  wzor: 'Sprawdź, czy ten wzór pasuje do sytuacji.',
  znak: 'Sprawdź znak: w którą stronę skierowana jest oś i czy wielkość rośnie, czy maleje?',
  jednostka: 'Sprawdź zamianę jednostek przed podstawieniem.',
  rachunek: 'Rodzaj zadania jest dobrze rozpoznany, ale liczba się nie zgadza. Policz jeszcze raz, krok po kroku.',
  odczyt: 'Wróć do treści albo rysunku i odczytaj dane jeszcze raz.',
  pojecie: 'Zastanów się jeszcze raz, co dokładnie znaczy ta wielkość.',
};
const blad = (b, wsk) => ({ blad: b, wsk: wsk || OGOLNE[b] });
const blisko = (x, y, prog) => Math.abs(x - y) <= prog + 1e-12;

export function ocen(krok, odp) {
  return OCENY[krok.rodzaj](krok, odp);
}

const OCENY = {
  dane(k, odp) {
    const pola = k.pola.map((p, i) => {
      const r = czytajLiczbe(odp[i]);
      if (!r.ok) return { uwaga: `${p.opis}: ${r.blad}` };
      if (r.jednostka) return { uwaga: 'Jednostka jest już podana obok pola. Wpisz samą liczbę.' };
      return { w: r.w, ok: blisko(r.w, p.klucz, 0.01 * Math.abs(p.klucz)) };
    });
    const uwaga = pola.find((p) => p.uwaga);
    if (uwaga) return { uwaga: uwaga.uwaga };
    const bledy = [];
    pola.forEach((p, i) => {
      if (p.ok) return;
      const kl = k.pola[i].klucz;
      if (kl !== 0 && blisko(p.w, -kl, 0.01 * Math.abs(kl))) bledy.push(blad('znak'));
      else if (mnoznikJednostki(p.w, kl)) bledy.push(blad('jednostka', 'Jedna z wartości nie jest zamieniona na jednostkę podaną obok pola.'));
      else bledy.push(blad('odczyt', 'Jedna z wartości nie zgadza się z treścią zadania.'));
    });
    return { ok: !bledy.length, bledy, pola: pola.map((p) => p.ok) };
  },

  liczba(k, odp) {
    const l = czytajLiczbe(odp.liczba);
    if (!l.ok) return { uwaga: l.blad };
    if (k.j === '%' || k.j === '') {
      return zlacz(ocenLiczbe(k, l.w), true, []);
    }
    const tekstJ = l.jednostka && !String(odp.jednostka ?? '').trim() ? l.jednostka : odp.jednostka;
    const j = czytajJednostke(tekstJ);
    if (!j.ok && !j.brak) return { uwaga: j.blad };
    const wzorcowa = jednostka(k.j);
    if (j.brak) return zlacz(ocenLiczbe(k, l.w), false, [blad('jednostka', 'Brakuje jednostki. Na maturze jest częścią wyniku.')]);
    if (!tenSamWymiar(j.jedn, wzorcowa)) {
      return zlacz(ocenLiczbe(k, l.w), false, [blad('jednostka', 'Ta jednostka nie pasuje do szukanej wielkości. Podstaw jednostki do wzoru.')]);
    }
    const taSama = Math.abs(mnoznikSI(j.jedn) / mnoznikSI(wzorcowa) - 1) < 1e-9;
    if (k.tylkoTa && !taSama) return { uwaga: `Podaj wynik w jednostce z polecenia.` };
    const wprost = ocenLiczbe(k, l.w);
    if (taSama) return zlacz(wprost, true, []);
    const poPrzeliczeniu = ocenLiczbe(k, przelicz(l.w, j.jedn, wzorcowa));
    if (poPrzeliczeniu.ok) return zlacz(poPrzeliczeniu, true, []);
    if (wprost.ok) return zlacz(wprost, false, [blad('jednostka', 'Liczba i jednostka nie pasują do siebie. W jakiej jednostce wychodzi ten wynik?')]);
    return zlacz(poPrzeliczeniu, true, []);
  },

  wyrazenie(k, odp) {
    const r = czytajWzor(odp, k.symbole, k.szukana);
    if (!r.ok) return { uwaga: r.blad };
    const wz = (t) => czytajWzor(t, k.symbole);
    if (rownowazne(r, wz(k.wzor), k.symbole)) return { ok: true, bledy: [] };
    const pasuje = k.bledy.filter((b) => rownowazne(r, wz(b.w), k.symbole));
    if (pasuje.length) return { ok: false, bledy: pasuje.map((b) => blad(b.blad, b.wsk)) };
    if (rownowazne(r, wz(`-(${k.wzor})`), k.symbole)) return { ok: false, bledy: [blad('znak', 'Wzór ma przeciwny znak. Sprawdź przenoszenie na drugą stronę.')] };
    return { ok: false, bledy: [blad('wzor', 'Przekształcenie się nie zgadza. Wykonuj jedno działanie naraz po obu stronach równania.')] };
  },

  wybor(k, odp) {
    const o = k.opcje[odp];
    if (!o) return { uwaga: 'Wybierz odpowiedź.' };
    return o.ok ? { ok: true, bledy: [] } : { ok: false, bledy: [blad(o.blad ?? 'pojecie', o.wsk)] };
  },

  wektory(k, odp) {
    if (k.wektory.some((w) => !odp[w.s])) return { uwaga: 'Ustaw kierunek każdego wektora.' };
    const zle = k.wektory.filter((w) => odp[w.s] !== w.dobry);
    const bledy = zle.map((w) => {
      const r = k.bledy.find((b) => b.s === w.s && (!b.gdy || b.gdy === odp[w.s]));
      return blad(r?.blad ?? 'pojecie', r?.wsk);
    });
    return { ok: !zle.length, bledy, pola: k.wektory.map((w) => odp[w.s] === w.dobry) };
  },

  odcinek(k, odp) {
    if (!Number.isInteger(odp)) return { uwaga: 'Wskaż odcinek wykresu.' };
    return odp === k.dobry ? { ok: true, bledy: [] } : { ok: false, bledy: [blad(k.domyslny ?? 'odczyt', k.wsk[odp])] };
  },

  rysuj(k, odp) {
    const pola = k.klucz.map((w, i) => blisko(odp[i], w, 1e-6));
    if (pola.every(Boolean)) return { ok: true, bledy: [], pola };
    const zle = k.klucz.filter((_, i) => !pola[i]);
    const znaki = k.klucz.every((w, i) => pola[i] || (w !== 0 && blisko(odp[i], -w, 1e-6)));
    return { ok: false, pola, bledy: [znaki && zle.length ? blad('znak', 'Wartości są dobre, ale któryś odcinek ma zły znak.') : blad(k.domyslny ?? 'odczyt', k.wsk)] };
  },

  prosta(k, odp) {
    const [y0, y1] = odp;
    const x1 = k.osX.max;
    const poza = k.punkty.filter(([x, y]) => Math.abs(y0 + ((y1 - y0) * x) / x1 - y) > k.du * 1.02);
    if (!poza.length) return { ok: true, bledy: [] };
    return { ok: false, bledy: [blad('odczyt', 'Prosta powinna przejść przez wszystkie odcinki niepewności. Nie musi trafiać w środki punktów.')] };
  },

  linia(k, odp) {
    if (!Number.isInteger(odp)) return { uwaga: 'Wskaż linię z pierwszym błędem.' };
    if (odp === k.bledna) return { ok: true, bledy: [] };
    return { ok: false, bledy: [blad(k.domyslny ?? 'pojecie', odp > k.bledna ? 'Ta linia wynika z wcześniejszej pomyłki. Szukaj pierwszego błędu wyżej.' : (k.wsk || 'Ta linia jest poprawna. Sprawdź następne.'))] };
  },
};

function zlacz(liczba, jednostkaOk, bledyJ) {
  return { ok: liczba.ok && jednostkaOk, liczbaOk: liczba.ok, jednostkaOk, bledy: [...liczba.bledy, ...bledyJ] };
}

function mnoznikJednostki(w, klucz) {
  if (!w || !klucz) return false;
  const q = w / klucz;
  if (q <= 0) return false;
  for (const m of [3.6, 60, 3600]) if (Math.abs(q / m - 1) < 0.01 || Math.abs(q * m - 1) < 0.01) return true;
  const n = Math.round(Math.log10(q));
  return n !== 0 && Math.abs(n) <= 6 && Math.abs(q / 10 ** n - 1) < 0.005;
}

function ocenLiczbe(k, w) {
  const prog = k.tolAbs ?? k.tol * Math.abs(k.klucz);
  if (blisko(w, k.klucz, prog)) return { ok: true, bledy: [] };
  const zle = (...b) => ({ ok: false, bledy: b });
  if (k.klucz !== 0 && blisko(w, -k.klucz, prog)) return zle(blad('znak'));
  // Dwie przyczyny mogą dać tę samą liczbę. Pokazujemy obie, zamiast zgadywać.
  const pasuje = k.bledy.filter((b) => blisko(w, b.w, k.tolAbs ?? k.tol * Math.abs(b.w)));
  if (pasuje.length) return zle(...pasuje.map((b) => blad(b.blad, b.wsk)));
  if (mnoznikJednostki(w, k.klucz)) return zle(blad('jednostka'));
  return zle(blad(k.domyslny ?? 'rachunek'));
}
