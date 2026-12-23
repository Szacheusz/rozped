import { h, podmien, liczebnik } from './dom.js';
import { ikona } from './ikony.js';
import { slad } from './slad.js';
import { bledy, tydzien, najslabsze, slad as danySlad } from '../rdzen/statystyka.js';
import { RODZAJE } from '../rdzen/ocena.js';
import { seria } from '../rdzen/dni.js';
import { xpZa } from '../rdzen/przebieg.js';
import { liczbaPL } from '../rdzen/zapis.js';
import { kopia, czytajKopie } from '../rdzen/dziennik.js';
import * as dziennik from '../dane/dziennik.js';
import { instalacja } from './telefon.js';

const CO_ZNACZY = {
  wzor: 'zły wzór albo zgubiony współczynnik', znak: 'zły znak lub zwrot', jednostka: 'zła jednostka albo brak zamiany',
  rachunek: 'dobra metoda, zła liczba', odczyt: 'zła dana z treści lub wykresu', pojecie: 'błędna intuicja',
};

function wykresBledow(b) {
  if (!b.suma) return h('p', { class: 'cicho' }, b.cwiczenia ? 'W tym temacie nie ma jeszcze żadnych błędów.' : 'Tu pojawi się podział błędów po pierwszych ćwiczeniach.');
  const maks = b.lista[0].n;
  return h('ul', { class: 'slupki' }, b.lista.map((x, i) => h('li', { class: i === 0 ? 'najwiekszy' : '' },
    h('span', { class: 'slupek-nazwa' }, RODZAJE[x.rodzaj], h('small', null, CO_ZNACZY[x.rodzaj])),
    h('span', { class: 'slupek-tlo' }, h('span', { class: 'slupek', style: { width: `${(100 * x.n) / maks}%` } })),
    h('span', { class: 'slupek-liczba' }, x.n ? `${x.n} (${Math.round(100 * x.udzial)}%)` : '0'))));
}

function zdanieTygodnia(t) {
  if (t.teraz === null) return 'Porównanie tygodni pojawi się, gdy w bieżącym i poprzednim tygodniu będzie po co najmniej 5 ćwiczeń.';
  const teraz = `W tym tygodniu ${liczbaPL(Math.round(t.teraz * 10) / 10)} błędu na 10 ćwiczeń`;
  if (t.przed === null) return `${teraz}. Za tydzień będzie z czym porównać.`;
  const r = t.teraz - t.przed;
  return `${teraz}, w poprzednim ${liczbaPL(Math.round(t.przed * 10) / 10)}. ${Math.abs(r) < 0.5 ? 'Prawie bez zmian.' : r < 0 ? 'Błędów jest mniej.' : 'Błędów jest więcej.'}`;
}

const trescKopii = () => JSON.stringify(kopia(dziennik.pobierzZdarzenia()), null, 1);
// Android udostępnia pliki .txt, a .json odrzuca. Zawartość jest ta sama.
const plikDoWyslania = () => new File([trescKopii()], `rozped-${dziennik.dzis()}.txt`, { type: 'text/plain' });
const moznaWyslac = () => { try { return !!navigator.canShare?.({ files: [plikDoWyslania()] }); } catch { return false; } };

function zapiszKopie() {
  const adres = URL.createObjectURL(new Blob([trescKopii()], { type: 'application/json' }));
  h('a', { href: adres, download: `rozped-${dziennik.dzis()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(adres), 10000);
}

export function ekranPostepow({ katalog, odswiez }) {
  const stan = dziennik.pobierzStan();
  const dzis = dziennik.dzis();
  const s = seria(stan.dni, dzis);
  const wykres = h('div');
  const tematy = [[null, 'Wszystko'], ...katalog.tematy.map((t) => [t.id, t.nazwa])];
  const filtry = tematy.map(([id, n]) => h('button', { type: 'button', class: 'klawisz', 'aria-pressed': String(id === null), onclick: () => ustaw(id) }, n));
  const ustaw = (id) => { filtry.forEach((f, i) => f.setAttribute('aria-pressed', String(tematy[i][0] === id))); podmien(wykres, wykresBledow(bledy(stan, katalog, id))); };
  ustaw(null);
  const slabe = najslabsze(stan, katalog);
  const wynikImportu = h('p', { class: 'wynik-importu', role: 'status' });
  const plik = h('input', {
    type: 'file', accept: 'application/json,text/plain,.json,.txt', class: 'ukryty', id: 'plik-kopii', onchange: async () => {
      const f = plik.files[0];
      if (!f) return;
      const k = czytajKopie(await f.text());
      plik.value = '';
      if (!k.ok) { wynikImportu.textContent = k.blad; return; }
      const ile = await dziennik.scal(k.zdarzenia);
      if (dziennik.bladZapisu()) { wynikImportu.textContent = `Nie udało się zapisać kopii: ${dziennik.bladZapisu()}`; return; }
      odswiez(ile ? `Dodano ${ile} ${liczebnik(ile, 'wpis', 'wpisy', 'wpisów')} z kopii. Dotychczasowy postęp został.` : 'Wszystkie wpisy z tej kopii już tu są.');
    },
  });
  const wyslijKopie = async () => {
    try { await navigator.share({ files: [plikDoWyslania()], title: 'Kopia postępu z Rozpędu' }); } catch (e) {
      if (e.name !== 'AbortError') wynikImportu.textContent = 'Nie udało się wysłać pliku. Użyj przycisku „Zapisz kopię”.';
    }
  };
  const cw = stan.wyniki.length;
  return h('main', { class: 'postepy' },
    h('h1', null, 'Postępy'),
    h('dl', { class: 'liczby' }, [[`${s} ${liczebnik(s, 'dzień', 'dni', 'dni')}`, 'seria'], [`${stan.xp}`, 'XP'], [`${cw}`, liczebnik(cw, 'ćwiczenie', 'ćwiczenia', 'ćwiczeń')], [`${stan.lekcje.size} z ${katalog.lekcje.length}`, 'lekcji']].map(([w, n]) => h('div', null, h('dd', null, w), h('dt', null, n)))),
    slad(danySlad(stan, dzis, 14, xpZa)),
    h('p', { class: 'cicho' }, 'Jeden dzień przerwy w tygodniu nie zrywa serii.'),
    h('section', null, h('h2', null, 'Gdzie uciekają punkty'),
      h('div', { class: 'klawisze', role: 'group', 'aria-label': 'Temat' }, filtry), wykres,
      cw > 0 && h('p', { class: 'cicho' }, zdanieTygodnia(tydzien(stan, dzis)))),
    slabe.length > 0 && h('section', null, h('h2', null, 'Do poćwiczenia'),
      h('ul', { class: 'slabe' }, slabe.map((x) => h('li', null, h('a', { href: `#/lekcja/${x.id}` }, h('strong', null, `${x.nr} ${x.tytul}`), h('span', { class: 'cicho' }, `${x.zaPierwszym} z ${x.razem} za pierwszym razem`)))))),
    h('section', null, h('h2', null, 'Kopia postępu'),
      h('p', null, 'Postęp jest zapisany tylko w tej przeglądarce. Plik kopii przenosi go na drugie urządzenie, np. przez Dysk Google albo wiadomość do siebie. Wczytanie dokłada brakujące wpisy i niczego nie kasuje.'),
      h('div', { class: 'przyciski' },
        moznaWyslac() && h('button', { type: 'button', class: 'guzik guzik-lekki', onclick: wyslijKopie }, ikona('wyslij'), 'Wyślij kopię'),
        h('button', { type: 'button', class: 'guzik guzik-lekki', onclick: zapiszKopie }, ikona('plik'), 'Zapisz kopię'),
        h('button', { type: 'button', class: 'guzik guzik-lekki', onclick: () => plik.click() }, ikona('wczytaj'), 'Wczytaj kopię'), plik),
      wynikImportu),
    instalacja({ zInstrukcja: true }));
}
