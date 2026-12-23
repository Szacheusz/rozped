// Ekran lekcji i powtórki: wprowadzenie → ćwiczenia → podsumowanie.

import { h, podmien, spokojnie, liczebnik } from './dom.js';
import { akapity, linia } from './tekst.js';
import { ikona } from './ikony.js';
import { mach } from './mach.js';
import { rysunekEl } from './rysunki/index.js';
import { KROKI, PYTANIA } from './cwiczenia/index.js';
import { zapytaj, kartaWzorow } from './okno.js';
import { przygotuj, rysunek } from '../rdzen/cwiczenie.js';
import { licz } from '../rdzen/wyrazenia.js';
import { czytajLiczbe } from '../rdzen/jednostki.js';
import { RODZAJE } from '../rdzen/ocena.js';
import { nowyPrzebieg, zglos, dalej, ocenaSM2, bledyDoStatystyki, xpZa } from '../rdzen/przebieg.js';
import { porownaj } from '../rdzen/porownania.js';
import { lekcja as planLekcji, powtorka as planPowtorki } from '../rdzen/sesja.js';
import { dodajDni, seria } from '../rdzen/dni.js';
import * as dziennik from '../dane/dziennik.js';
import { przerwana, zapamietaj, zapomnij } from '../dane/przerwana.js';
import { dotyk } from './telefon.js';

const RADY = {
  wzor: 'Przed liczeniem zapisz, co się w ruchu nie zmienia: prędkość czy przyspieszenie. To wskazuje wzór.',
  znak: 'Na początku zadania narysuj oś i zaznacz jej zwrot. Każda wielkość przeciwna do osi dostaje minus.',
  jednostka: 'Zamieniaj na SI przy wypisywaniu danych, a nie w trakcie liczenia.',
  rachunek: 'Policz drugi raz w innej kolejności albo oszacuj wynik w pamięci.',
  odczyt: 'Przed liczeniem podkreśl dane w treści i sprawdź, co jest na osiach wykresu.',
  pojecie: 'Wróć do wprowadzenia lekcji i powiedz własnymi słowami, co znaczy każda wielkość.',
};

export function ekranSesji({ katalog, lekcjaId = null, idz }) {
  const lek = lekcjaId && katalog.lekcja(lekcjaId);
  const klucz = lekcjaId ?? 'powtorka';
  const stara = przerwana(katalog, klucz);
  const plan = stara?.plan ?? (lek ? planLekcji(katalog, lekcjaId, dziennik.pobierzStan(), dziennik.dzis()) : planPowtorki(katalog, dziennik.pobierzStan(), dziennik.dzis()));
  const wyniki = stara?.wyniki ?? [];
  let nr = stara?.nr ?? 0;
  let odpowiedzi = stara?.odpowiedzi ?? []; // z bieżącego zadania, w kolejności wysyłania
  let pobierzSzkic = () => null;
  const zapisz = (szkic = null) => zapamietaj({ klucz, plan, nr, wyniki, odpowiedzi, szkic });
  const seriaPrzed = seria(dziennik.pobierzStan().dni, dziennik.dzis());

  const kratki = plan.map(() => h('span'));
  const licznik = h('span', { class: 'licznik' });
  const tresc = h('main', { class: 'sesja-tresc', tabindex: '-1' });
  const dol = h('footer', { class: 'sesja-dol' });
  const el = h('div', { class: 'sesja' },
    h('header', { class: 'sesja-gora' },
      h('button', { class: 'ikonowy', 'aria-label': 'Zamknij i wróć do mapy', onclick: zamknij }, ikona('zamknij')),
      h('div', { class: 'postep', role: 'progressbar', 'aria-label': 'Postęp sesji', 'aria-valuemin': 0, 'aria-valuemax': plan.length }, kratki),
      licznik,
      h('button', { class: 'ikonowy', 'aria-label': 'Karta wzorów', onclick: kartaWzorow }, ikona('karta'))),
    tresc, dol);

  async function zamknij() {
    const wTrakcie = nr < plan.length && (nr > 0 || tresc.querySelector('.zadanie'));
    if (wTrakcie && !(await zapytaj('Przerwać?', 'Rozwiązane zadania są zapisane. Dziś można wrócić w to samo miejsce.', 'Przerwij', 'Zostaję'))) return;
    idz('#/');
  }

  const odswiezPostep = () => {
    kratki.forEach((k, i) => k.setAttribute('class', i < nr ? 'zrobiona' : i === nr ? 'biezaca' : ''));
    licznik.textContent = `${Math.min(nr + 1, plan.length)} z ${plan.length}`;
    el.querySelector('.postep').setAttribute('aria-valuenow', nr);
  };
  const przyciski = (...b) => podmien(dol, h('div', { class: 'przyciski' }, b));
  const guzik = (t, f, lekki = false) => h('button', { type: 'button', class: ['guzik', lekki && 'guzik-lekki'], onclick: () => f() }, t);
  const naGore = () => { scrollTo({ top: 0 }); tresc.focus({ preventScroll: true }); };
  const pokaz = (x) => x.scrollIntoView({ behavior: spokojnie() ? 'auto' : 'smooth', block: 'nearest' });

  // --- wprowadzenie ---

  function wstep(i) {
    const k = lek.wprowadzenie[i];
    const ost = i === lek.wprowadzenie.length - 1;
    podmien(tresc, h('article', { class: 'wstep' },
      i === 0 && h('h1', null, lek.tytul),
      h('h2', null, k.tytul),
      k.rysunek && rysunekEl(rysunek(k.rysunek, (x) => licz(x, {}), (t) => t)),
      akapity(k.tekst)));
    przyciski(i > 0 && guzik('Wstecz', () => wstep(i - 1), true), guzik(ost ? 'Zaczynam ćwiczenia' : 'Dalej', () => (ost ? cwiczenie() : wstep(i + 1))));
    naGore();
  }

  // --- ćwiczenie ---

  /** @param szkic niewysłana odpowiedź po powrocie do przerwanego zadania */
  function cwiczenie(szkic = null) {
    const doOdtworzenia = odpowiedzi;
    odpowiedzi = [];
    odswiezPostep();
    const poz = plan[nr];
    const zadanie = przygotuj(katalog.cwiczenie(poz.id), poz.ziarno);
    const p = nowyPrzebieg(zadanie);
    let aktywny = null;
    let wyslijTeraz = null;
    let czekaDalej = false;
    const figura = zadanie.rysunek && rysunekEl(zadanie.rysunek, zadanie.kroki.some((k) => k.rodzaj === 'odcinek') ? { wybierz: (i) => aktywny?.naWykresie?.(i) } : {});
    const kroki = h('div', { class: 'kroki' });
    const art = h('article', { class: 'zadanie', 'data-id': zadanie.id, 'data-ziarno': poz.ziarno }, h('div', { class: 'polecenie' }, akapity(zadanie.tresc)), figura, kroki);
    podmien(tresc, art);

    function krok() {
      const k = zadanie.kroki[p.krok];
      const wiele = zadanie.kroki.length > 1;
      const odpowiedz = h('div', { class: 'odpowiedz', 'aria-live': 'polite' });
      aktywny = KROKI[k.rodzaj](k, { zadanie, rysunek: () => figura });
      const pytanie = k.pytanie ?? PYTANIA[k.rodzaj];
      const sek = h('form', { class: 'krok', novalidate: true, onsubmit: (e) => { e.preventDefault(); enter(); } },
        pytanie && h('h2', { class: 'pytanie' }, wiele && h('span', { class: 'nr-kroku' }, `${p.krok + 1}.`), h('span', null, linia(pytanie))),
        aktywny.el, odpowiedz, h('button', { type: 'submit', class: 'ukryty', tabindex: '-1', 'aria-hidden': 'true' }));
      kroki.append(sek);
      wyslijTeraz = wyslij;
      czekaDalej = false;
      doSprawdzenia();
      if (p.krok > 0) pokaz(sek);
      if (!dotyk() || aktywny.bezKlawiatury) aktywny.fokus?.();

      /** Enter przechodzi do następnego pustego pola, a z ostatniego wysyła odpowiedź. */
      function enter() {
        const pola = [...sek.querySelectorAll('input[type=text]:not([readonly])')];
        const tu = document.activeElement;
        const puste = pola.find((x) => x !== tu && !x.value.trim());
        if (pola.includes(tu) && tu.value.trim() && !/[a-z]/i.test(tu.value) && puste) {
          if (dotyk() && puste.classList.contains('pole-jednostka')) tu.blur(); else puste.focus(); // jednostkę wygodniej wybrać przyciskiem
          return;
        }
        sprawdz();
      }

      function doSprawdzenia() { przyciski(guzik(p.proba > 1 ? 'Sprawdź jeszcze raz' : 'Sprawdź', sprawdz)); }

      function sprawdz() {
        if (sek.classList.contains('zamkniety')) return;
        const odp = aktywny.odp();
        if (dotyk()) document.activeElement?.blur?.(); // chowa klawiaturę, która zasłoniłaby wskazówkę
        // Kontrola przed wysłaniem dotyczy wpisanego wyniku, więc nie zdradza klucza.
        if (k.kontrola && czytajLiczbe(odp.liczba).ok && !sek.dataset.zgoda) { pytanieKontrolne(odp); return; }
        delete sek.dataset.zgoda;
        wyslij(odp);
      }

      function pytanieKontrolne(odp) {
        const por = porownaj(odp);
        podmien(odpowiedz, h('div', { class: 'komunikat kontrola' }, h('p', { class: 'naglowek' }, 'Czy rząd wielkości ma sens?'), h('p', null, por ? `Twój wynik: ${odp.liczba.trim()} ${odp.jednostka.trim()}. ${por}` : 'Wyobraź sobie tę sytuację. Czy taka wartość jest możliwa?')));
        przyciski(guzik('Wracam do rachunku', () => { podmien(odpowiedz); doSprawdzenia(); aktywny.fokus?.(); }, true), guzik('Ma sens', () => { sek.dataset.zgoda = '1'; sprawdz(); }));
        pokaz(odpowiedz);
      }

      function wyslij(odp) {
        const { stan, ocena } = zglos(p, odp);
        if (stan !== 'uwaga') { odpowiedzi.push(odp); zapisz(); }
        if (stan === 'uwaga') { podmien(odpowiedz, h('div', { class: 'komunikat uwaga' }, h('p', null, linia(ocena.uwaga)))); doSprawdzenia(); pokaz(odpowiedz); return; }
        if (stan === 'sprobuj') {
          aktywny.popraw(ocena);
          podmien(odpowiedz, opisBledow(ocena, false));
          doSprawdzenia();
          pokaz(odpowiedz);
          return;
        }
        aktywny.koniec(ocena);
        sek.classList.add('zamkniety');
        const jest = dalej(p);
        if (stan === 'dobrze') {
          podmien(odpowiedz);
          sek.classList.add('zaliczony');
          if (jest) krok(); else koniec();
        } else {
          podmien(odpowiedz, opisBledow(ocena, true));
          if (jest) { czekaDalej = true; przyciski(guzik('Dalej', krok)); pokaz(sek); } else koniec();
        }
      }
    }

    function opisBledow(ocena, odsloniete) {
      return h('div', { class: 'komunikat blad' }, mach(odsloniete ? 'schowany' : 'mysli', 'mach-maly'),
        h('div', null, ocena.bledy.map((b) => h('p', null, h('strong', { class: 'rodzaj' }, RODZAJE[b.blad]), ' ', linia(b.wsk))),
          odsloniete && h('p', { class: 'cicho' }, 'Wyżej jest poprawna odpowiedź. To zadanie wróci jutro z innymi liczbami.')));
    }

    async function koniec() {
      const q = ocenaSM2(p);
      const bledy = bledyDoStatystyki(p);
      const zrodlo = katalog.lekcja(poz.lekcja);
      const rozw = h('div', { class: 'rozwiazanie' }, zadanie.rozwiazanie.map((t) => h('p', null, linia(t))));
      const panel = h('section', { class: ['wynik', q < 3 && 'wynik-slaby'] },
        h('div', { class: 'wynik-gora' }, mach(q === 5 ? 'radosny' : 'zwykly', 'mach-maly'),
          h('div', null,
            h('p', { class: 'naglowek' }, q === 5 ? 'Dobrze za pierwszym razem' : q >= 3 ? 'Dobrze po poprawce' : 'Zobacz, skąd bierze się wynik'),
            h('p', { class: 'cicho' }, `+${xpZa(q)} XP`, poz.obce && `. Lekcja ${zrodlo.nr}: ${zrodlo.tytul}`))),
        q < 3 ? rozw : h('details', null, h('summary', null, 'Pokaż rozwiązanie'), rozw));
      kroki.append(panel);
      const zapis = dziennik.zapisz({ typ: 'cwiczenie', cw: zadanie.id, q, bledy });
      wyniki.push({ q, bledy });
      nr++;
      odpowiedzi = [];
      pobierzSzkic = () => null;
      zapisz();
      kratki[nr - 1].setAttribute('class', 'zrobiona');
      const dalejGuzik = guzik(nr < plan.length ? 'Następne zadanie' : 'Zakończ', () => (nr < plan.length ? cwiczenie() : podsumowanie()));
      przyciski(dalejGuzik);
      dalejGuzik.focus({ preventScroll: true });
      pokaz(panel);
      await zapis;
      if (dziennik.bladZapisu()) panel.append(h('p', { class: 'komunikat uwaga' }, `Postęp nie został zapisany: ${dziennik.bladZapisu()}`));
    }

    pobierzSzkic = () => (czekaDalej ? null : aktywny.odp());
    krok();
    for (const o of doOdtworzenia) {
      if (czekaDalej) krok();
      aktywny.ustaw(o);
      wyslijTeraz(o);
    }
    if (szkic !== null && !czekaDalej) aktywny.ustaw(szkic);
    if (doOdtworzenia.length) pokaz(kroki.lastElementChild); else naGore();
    if (!dotyk() || aktywny.bezKlawiatury) aktywny.fokus?.();
  }

  // --- podsumowanie ---

  async function podsumowanie() {
    zapomnij();
    przyciski();
    await dziennik.zapisz({ typ: 'sesja', lekcja: lekcjaId });
    navigator.storage?.persist?.().catch(() => {});
    const st = dziennik.pobierzStan();
    const ile = new Map();
    for (const w of wyniki) for (const b of w.bledy) ile.set(b, (ile.get(b) ?? 0) + 1);
    const bledy = [...ile].sort((a, b) => b[1] - a[1]);
    const jutro = [...st.karty.values()].filter((k) => k.termin <= dodajDni(dziennik.dzis(), 1)).length;
    const s = seria(st.dni, dziennik.dzis());
    const pierwsze = wyniki.filter((w) => w.q === 5).length;
    const nast = lek && katalog.lekcje[katalog.lekcje.indexOf(lek) + 1];
    podmien(tresc, h('article', { class: 'podsumowanie' },
      mach('radosny', 'mach-duzy'),
      h('h1', null, lek ? `Lekcja ${lek.nr} ukończona` : 'Powtórka ukończona'),
      h('dl', { class: 'liczby' },
        [['XP', `+${wyniki.reduce((a, w) => a + xpZa(w.q), 0)}`], ['za pierwszym razem', `${pierwsze} z ${wyniki.length}`], ['seria', `${s} ${liczebnik(s, 'dzień', 'dni', 'dni')}`]].map(([n, w]) => h('div', null, h('dd', null, w), h('dt', null, n)))),
      s > seriaPrzed && s > 1 && h('p', null, `To ${s}. dzień nauki w tej serii.`),
      bledy.length
        ? h('section', null, h('h2', null, 'Gdzie uciekły punkty'), h('ul', { class: 'lista-bledow' }, bledy.map(([b, n]) => h('li', null, h('strong', null, RODZAJE[b]), h('span', null, `${n}×`)))), h('p', null, RADY[bledy[0][0]]))
        : h('p', null, 'Bez ani jednego błędu.'),
      h('p', { class: 'cicho' }, jutro ? `Na jutro ${liczebnik(jutro, 'czeka', 'czekają', 'czeka')} w powtórce ${jutro} ${liczebnik(jutro, 'zadanie', 'zadania', 'zadań')}, z innymi liczbami.` : 'Na jutro nie ma żadnych powtórek.')));
    przyciski(nast && guzik(`Lekcja ${nast.nr}`, () => idz(`#/lekcja/${nast.id}`), true), guzik('Wróć do mapy', () => idz('#/')));
    odswiezPostep();
    naGore();
  }

  // Przejście do innej aplikacji: zapisujemy także to, co jest wpisane, ale niewysłane.
  const naBok = () => {
    if (!el.isConnected) { document.removeEventListener('visibilitychange', naBok); return; }
    if (document.visibilityState === 'hidden' && nr < plan.length && tresc.querySelector('.zadanie')) zapisz(pobierzSzkic());
  };
  document.addEventListener('visibilitychange', naBok);

  odswiezPostep();
  if (!plan.length) {
    podmien(tresc, h('article', { class: 'podsumowanie' }, mach('mysli', 'mach-duzy'), h('h1', null, 'Nie ma jeszcze czego powtarzać'), h('p', null, 'Zadania trafiają do powtórki po pierwszej lekcji.')));
    przyciski(guzik('Wróć do mapy', () => idz('#/')));
  } else if (lek && !stara) wstep(0);
  else cwiczenie(stara?.szkic ?? null);
  return el;
}
