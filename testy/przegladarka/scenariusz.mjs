// Test całej aplikacji w Firefoksie. Uruchomienie: npm run przegladarka
// Każda część ma własny serwer, przeglądarkę i profil, więc idą równolegle.
// Zrzuty ekranu: zmienna ZRZUTY=katalog.

import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { launchFirefox } from './bidi.mjs';
import { serwer } from './serwer.mjs';
import * as U from './uczen.js';

const KAT = mkdtempSync(`${process.env.CLAUDE_JOB_DIR ? `${process.env.CLAUDE_JOB_DIR}/tmp` : tmpdir()}/rozped-test-`);
const ZRZUTY = process.env.ZRZUTY;
if (ZRZUTY) mkdirSync(ZRZUTY, { recursive: true });
const spij = (ms) => new Promise((r) => setTimeout(r, ms));
const UCZEN = `async (nazwa, ...a) => { const F = { ${['klucz', 'wpisz', 'guzik', 'guziki', 'przejdz'].map((n) => `${n}: null`).join(', ')} };
${['klucz', 'wpisz', 'guzik', 'guziki', 'przejdz'].map((n) => { const s = U[n].toString(); return s.startsWith('async function') || s.startsWith('function') ? `${s}\nF.${n} = ${n};` : `const ${n} = ${s};\nF.${n} = ${n};`; }).join('\n')}
return F[nazwa](...a); }`;

let port = 9500 + (process.pid % 300);
const DOTYK = { 'ui.primaryPointerCapabilities': 1, 'ui.allPointerCapabilities': 1 };
async function przegladarka(nazwa, { szer = 390, wys = 844, prefs = {} } = {}) {
  const s = await serwer(0);
  const pobrane = `${KAT}/${nazwa}-pobrane`;
  mkdirSync(pobrane);
  const f = await (await launchFirefox({ profileDir: `${KAT}/${nazwa}`, port: port++, downloadDir: pobrane, prefs })).init();
  const bledy = [];
  const zadania = [];
  await f.send('session.subscribe', { events: ['log.entryAdded', 'network.beforeRequestSent'] });
  f.onEvent((m) => {
    if (m.method === 'log.entryAdded' && m.params.level === 'error') bledy.push(m.params.text);
    if (m.method === 'network.beforeRequestSent') zadania.push(m.params.request.url);
  });
  // Przesunięty zegar: localStorage „test-dni” dodaje dni do daty.
  await f.preload(`() => { let o = 0; try { o = Number(localStorage.getItem('test-dni') || 0) * 864e5; } catch {}
    if (o) { const D = Date; globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + o); } static now() { return D.now() + o; } }; } }`);
  await f.viewport(szer, wys);
  const p = {
    f, s, pobrane, bledy,
    uczen: (n, ...a) => f.eval(UCZEN, n, ...a),
    idz: async (h) => { await f.eval('(h) => { location.hash = h; }', h); await spij(120); },
    otworz: async () => { await f.navigate(`${s.adres}/`); await p.czekaj(() => !!document.querySelector('.mapa')); },
    czekaj: async (warunek, ile = 80) => { for (let i = 0; i < ile; i++) { if (await f.eval(warunek.toString())) return; await spij(100); } throw new Error(`nie doczekano: ${warunek}`); },
    offline: async () => { await p.czekaj(async () => !!(await navigator.serviceWorker.ready).active && !!navigator.serviceWorker.controller); s.stop(); },
    tekst: (sel) => f.eval('(s) => document.querySelector(s)?.innerText ?? null', sel),
    zdjecie: async (n, origin) => { if (!ZRZUTY) return; await f.eval('async () => { await document.fonts.ready; }'); await f.screenshot(`${ZRZUTY}/${n}.png`, origin); },
    dni: async (n) => { await f.eval('(n) => localStorage.setItem("test-dni", n)', n); await f.reload(); await p.czekaj(() => !!document.querySelector('.mapa, .postepy, .sesja')); },
    // Jedno wybrane zadanie w środku lekcji.
    jedno: async (id) => {
      await f.eval(`(id) => { localStorage.setItem('rozped-sesja', JSON.stringify({ klucz: id.slice(0, 7), dzien: new Date().toLocaleDateString('sv'), plan: [0, 1, 2].map(() => ({ id, lekcja: id.slice(0, 7), obce: false, ziarno: 1 })), nr: 1, wyniki: [] })); location.hash = '#/'; }`, id);
      await spij(100);
      await p.idz(`#/lekcja/${id.slice(0, 7)}`);
    },
    sprawdzCzysto: () => {
      assert.deepEqual(bledy, [], 'błędy w konsoli');
      const obce = zadania.filter((u) => /^https?:/.test(u) && !u.startsWith(s.adres));
      assert.deepEqual(obce, [], 'zapytania poza aplikację');
    },
  };
  return p;
}

const CZESCI = {};

// Trzy tematy: wszystkie lekcje od wprowadzenia do podsumowania, bez serwera.
for (const [i, szer] of [[1, 390], [2, 360], [3, 360], [3, 1280]]) {
  CZESCI[`temat ${i}, offline, ${szer} px${szer < 500 ? ', dotyk' : ''}`] = async () => {
    const p = await przegladarka(`temat${i}-${szer}`, { szer, wys: szer === 360 ? 640 : 844, prefs: szer < 500 ? DOTYK : {} });
    try {
      await p.otworz();
      await p.offline();
      await p.f.reload();
      await p.czekaj(() => !!document.querySelector('.mapa'));
      let razem = 0;
      let kontrole = 0;
      for (let n = 1; n <= 5; n++) {
        await p.idz(`#/lekcja/kin-${i}-${n}`);
        const r = await p.uczen('przejdz', p.s.adres, 'nic');
        assert.deepEqual([...new Set(r.uklad)], []);
        assert.equal(r.zadania.length, n === 1 ? 6 : 8, `liczba zadań w lekcji ${i}.${n}`);
        assert.match(r.tekst, /Bez ani jednego błędu/);
        razem += r.zadania.length;
        kontrole += r.kontrola;
      }
      assert.ok(kontrole > 0, 'pytanie o rząd wielkości się pojawia');
      await p.idz('#/');
      assert.equal(await p.f.eval('() => document.querySelectorAll(".stacja.zrobiona").length'), 5);
      assert.match(await p.tekst('.dzis-opis'), new RegExp(`${razem * 15} XP`));
      await p.zdjecie(`mapa-po-temacie-${i}-${szer}`);
      p.sprawdzCzysto();
      return `${razem} zadań, ${kontrole} pytań kontrolnych`;
    } finally { await p.f.close(); }
  };
}

CZESCI['błędy, statystyka, powtórki, przerwanie'] = async () => {
  const p = await przegladarka('bledy');
  try {
    await p.otworz();
    await p.idz('#/lekcja/kin-2-4');
    const r = await p.uczen('przejdz', p.s.adres, 'raz');
    assert.equal(r.podpowiedzi, 6, 'po pierwszym błędzie jest wskazówka');
    assert.match(r.tekst, /Gdzie uciekły punkty/);
    await p.zdjecie('podsumowanie');
    await p.idz('#/lekcja/kin-1-2');
    await p.uczen('przejdz', p.s.adres, 'dwa');
    await p.idz('#/postepy');
    assert.match(await p.tekst('.slupki'), /Zły wzór/);
    assert.ok(await p.f.eval('() => document.querySelectorAll(".slabe li").length') >= 1);
    await p.zdjecie('postepy-tel');

    // Przerwana lekcja wraca w to samo miejsce.
    await p.idz('#/lekcja/kin-1-1');
    const cz = await p.uczen('przejdz', p.s.adres, 'nic', 2);
    assert.equal(cz.koniec, undefined);
    await p.uczen('guzik', 'Następne zadanie');
    await p.f.eval('() => document.querySelector(".sesja-gora .ikonowy").click()');
    await spij(100);
    assert.match(await p.tekst('dialog'), /Przerwać/);
    await p.uczen('guzik', 'Przerwij');
    await spij(150);
    assert.ok(await p.tekst('.mapa'));
    await p.idz('#/lekcja/kin-1-1');
    assert.match(await p.tekst('.licznik'), /^3 z/);

    // Jutro: zadania z błędami są zaległe, a liczby inne niż wczoraj.
    await p.idz('#/');
    await p.dni(1);
    const opis = await p.tekst('.dzis .przyciski');
    assert.match(opis, /Powtórka: \d+ zada/);
    await p.idz('#/powtorka');
    const pow = await p.uczen('przejdz', p.s.adres, 'nic');
    assert.equal(pow.zadania.length, 10);
    assert.match(pow.tekst, /Powtórka ukończona/);
    assert.match(pow.tekst, /2 dni/);
    // Po dwóch dniach przerwy seria zaczyna się od nowa, ale XP zostaje.
    await p.idz('#/');
    const xp = /(\d+) XP/.exec(await p.tekst('.dzis-opis'))[1];
    await p.dni(4);
    assert.match(await p.tekst('.dzis-opis'), new RegExp(`^0 dni serii, ${xp} XP`));
    p.sprawdzCzysto();
    return `XP ${xp}`;
  } finally { await p.f.close(); p.s.stop(); }
};

CZESCI['kopia i scalanie'] = async () => {
  const p = await przegladarka('kopia', { szer: 1280, wys: 900 });
  try {
    await p.otworz();
    await p.idz('#/lekcja/kin-1-1');
    await p.uczen('przejdz', p.s.adres, 'nic');
    await p.idz('#/postepy');
    await p.f.eval('() => [...document.querySelectorAll(".postepy button")].find((b) => b.innerText.includes("Zapisz kopię")).click()');
    // Plik pojawia się w katalogu, zanim przeglądarka skończy go zapisywać.
    let kopia;
    for (let i = 0; i < 100 && !kopia; i++) {
      await spij(100);
      const plik = readdirSync(p.pobrane).find((x) => x.endsWith('.json'));
      try { kopia = plik && JSON.parse(readFileSync(`${p.pobrane}/${plik}`, 'utf8')); } catch { /* jeszcze niepełny */ }
    }
    assert.ok(kopia, 'plik kopii się nie pobrał');
    assert.equal(kopia.zdarzenia.length, 7);
    // „Drugie urządzenie”: te same wpisy i trzy nowe.
    const obce = { ...kopia, zdarzenia: [...kopia.zdarzenia, ...[1, 2, 3].map((i) => ({ id: `inne-${i}`, typ: 'cwiczenie', cw: `kin-1-2-p${i === 3 ? 1 : i}`, q: 3, bledy: ['znak'], dzien: kopia.zdarzenia[0].dzien, czas: 5 + i }))] };
    const wczytaj = async (nazwa, tresc) => {
      const sciezka = `${KAT}/${nazwa}`;
      writeFileSync(sciezka, tresc);
      const e = await p.f.node('#plik-kopii');
      await p.f.send('input.setFiles', { context: p.f.context, element: { sharedId: e.sharedId }, files: [sciezka] });
      await spij(400);
      return p.tekst('.wynik-importu');
    };
    assert.match(await wczytaj('zla.json', '{"aplikacja":"inna"}'), /nie jest kopią/);
    assert.match(await wczytaj('obca.json', JSON.stringify(obce)), /Dodano 3 wpisy/);
    assert.match(await wczytaj('obca2.json', JSON.stringify(obce)), /już tu są/);
    await p.f.reload();
    await p.czekaj(() => !!document.querySelector('.postepy'));
    assert.match(await p.tekst('.liczby'), /120/);
    assert.match(await p.tekst('.slupki'), /Znak/);
    await p.zdjecie('postepy-pc');
    p.sprawdzCzysto();
    return `${kopia.zdarzenia.length} + 3 wpisy`;
  } finally { await p.f.close(); p.s.stop(); }
};

CZESCI['klawiatura, przeciąganie, tryb ciemny'] = async () => {
  const p = await przegladarka('inne', { prefs: { 'layout.css.prefers-color-scheme.content-override': 0, 'ui.prefersReducedMotion': 1 } });
  const klawisze = (...k) => p.f.send('input.performActions', { context: p.f.context, actions: [{ type: 'key', id: 'k', actions: k.flatMap((x) => [{ type: 'keyDown', value: x }, { type: 'keyUp', value: x }]) }] });
  try {
    await p.otworz();
    await p.zdjecie('mapa-ciemna');
    // Pusta odpowiedź nie zużywa próby, a przecinek i jednostka z klawiatury wystarczą.
    await p.jedno('kin-2-2-g1');
    await p.uczen('guzik', 'Sprawdź');
    assert.match(await p.tekst('.odpowiedz'), /Wpisz liczbę/);
    const k = await p.uczen('klucz', p.s.adres);
    await p.f.eval('() => document.querySelector(".pole-liczba").focus()');
    await klawisze(...`${k.krok.klucz},0 m/s`, '\uE007');
    await spij(100);
    assert.equal(await p.f.eval('() => document.querySelectorAll(".krok").length'), 2, 'Enter wysyła odpowiedź');
    // Dobra liczba, brak jednostki: liczba zostaje, poprawia się tylko jednostkę.
    const k2 = await p.uczen('klucz', p.s.adres);
    await p.f.eval('(w) => { const x = [...document.querySelectorAll(".pole-liczba")].at(-1); x.value = w; }', String(k2.krok.klucz));
    await p.uczen('guzik', 'Sprawdź');
    assert.match(await p.tekst('.komunikat.blad'), /Jednostka/);
    assert.equal(await p.f.eval('() => [...document.querySelectorAll(".pole-liczba")].at(-1).readOnly'), true);
    await p.zdjecie('jednostka-ciemna');

    // Przeciąganie wektora palcem.
    await p.jedno('kin-2-5-v1');
    const ramka = await p.f.eval('() => { const r = document.querySelector(".rysunek-wektory").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }');
    const palec = (x0, y0, x1, y1) => p.f.send('input.performActions', { context: p.f.context, actions: [{ type: 'pointer', id: 'p', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', x: Math.round(x0), y: Math.round(y0) }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', x: Math.round(x1), y: Math.round(y1), duration: 60 }, { type: 'pointerUp', button: 0 }] }] });
    const [l, t, w, h] = ramka;
    await palec(l + w * 0.55, t + h * 0.5, l + w * 0.55, t + h * 0.95);
    assert.equal(await p.f.eval('() => document.querySelectorAll(".wiersz-wektora")[1].querySelector("[aria-pressed=true]")?.getAttribute("aria-label")'), 'w dół');
    await p.zdjecie('wektory-ciemne');

    // Przeciąganie poziomu na rysowanym wykresie.
    await p.jedno('kin-3-4-g2');
    const r = await p.f.eval('() => { const e = document.querySelector(".rysunek-dotyk"); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }');
    await palec(r[0] + r[2] * 0.25, r[1] + r[3] * 0.5, r[0] + r[2] * 0.25, r[1] + r[3] * 0.2);
    const ust = await p.tekst('.stopien output');
    assert.ok(Number(ust) >= 10, `poziom po przeciągnięciu: ${ust}`);
    await p.f.eval('() => document.querySelectorAll(".sesja-gora .ikonowy")[1].click()');
    assert.match(await p.tekst('dialog'), /Karta wzorów/);
    await p.zdjecie('karta-ciemna', 'viewport');
    p.sprawdzCzysto();
    return `przeciągnięto do ${ust}`;
  } finally { await p.f.close(); p.s.stop(); }
};

CZESCI['nowa wersja'] = async () => {
  const p = await przegladarka('wersja');
  try {
    await p.otworz();
    await p.czekaj(async () => !!(await navigator.serviceWorker.ready).active && !!navigator.serviceWorker.controller);
    const kat = JSON.parse(readFileSync(new URL('../../app/tresc/dzialy.json', import.meta.url), 'utf8'));
    kat.dzialy.find((d) => d.id === 'dynamika').nazwa = 'Dynamika po zmianie';
    p.s.podmien.set('tresc/dzialy.json', JSON.stringify(kat));
    await p.f.reload();
    await p.czekaj(() => !!document.querySelector('.mapa'));
    assert.doesNotMatch(await p.tekst('.dzialy'), /po zmianie/, 'bez zmiany wersji działa stary komplet');
    p.s.podmien.set('zasoby.js', readFileSync(new URL('../../app/zasoby.js', import.meta.url), 'utf8').replace(/"wersja": "\w+"/, '"wersja": "nowa"'));
    await p.f.reload();
    await p.czekaj(() => !!document.querySelector('.nowa-wersja'));
    assert.doesNotMatch(await p.tekst('.dzialy'), /po zmianie/, 'nowa wersja czeka na zgodę');
    await p.zdjecie('nowa-wersja', 'viewport');
    await p.f.eval('() => { setTimeout(() => document.querySelector(".nowa-wersja button").click(), 50); }');
    await spij(600);
    await p.czekaj(() => /po zmianie/.test(document.querySelector('.dzialy')?.innerText ?? ''));
    assert.deepEqual(await p.f.eval('async () => (await caches.keys())'), ['rozped-nowa'], 'stary komplet znika');
    p.sprawdzCzysto();
    return 'stara wersja działa do kliknięcia „Odśwież”';
  } finally { await p.f.close(); p.s.stop(); }
};

CZESCI['telefon'] = async () => {
  const p = await przegladarka('telefon', { szer: 360, wys: 640, prefs: DOTYK });
  const klik = (sel, t) => p.f.eval('(s, t) => { const b = [...document.querySelectorAll(s)].find((x) => (x.getAttribute("aria-label") ?? x.textContent).startsWith(t)); if (!b) throw new Error("brak: " + t); b.click(); }', sel, t);
  const ekran = (jaki) => p.f.eval('(j) => { Object.defineProperty(document, "visibilityState", { value: j, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }', jaki);
  try {
    await p.otworz();
    // Przycisk instalacji pojawia się dopiero, gdy przeglądarka na to pozwala.
    const widac = () => p.f.eval('() => { const e = document.querySelector(".instalacja"); return !!e && !e.hidden; }');
    assert.equal(await widac(), false);
    await p.f.eval('() => { const e = new Event("beforeinstallprompt"); e.prompt = async () => { window.pytano = true; }; dispatchEvent(e); }');
    assert.equal(await widac(), true);
    await p.zdjecie('tel-instalacja', 'viewport');
    await klik('.instalacja button', 'Zainstaluj');
    await spij(50);
    assert.equal(await p.f.eval('() => window.pytano'), true);
    assert.equal(await widac(), false);

    // Ekran nie gaśnie w lekcji, a po wyjściu może.
    await p.f.eval('() => { window.blokady = { wziete: 0, oddane: 0 }; Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => { blokady.wziete++; return { released: false, release: async () => { blokady.oddane++; } }; } } }); }');
    await p.jedno('kin-2-4-o1');
    assert.deepEqual(await p.f.eval('() => window.blokady'), { wziete: 1, oddane: 0 });

    // Otwarta klawiatura zostawia ok. 330 px: pole nie chowa się pod paskiem.
    await p.f.viewport(360, 330);
    for (const i of [0, 1]) {
      const o = await p.f.eval('(i) => { const x = document.querySelectorAll(".pole-liczba")[i]; x.focus(); x.scrollIntoView({ block: "nearest" }); const r = x.getBoundingClientRect(); const g = document.querySelector(".sesja-gora").getBoundingClientRect(); return { pole: [r.top, r.bottom], gora: g.bottom, dol: document.querySelector(".sesja-dol").getBoundingClientRect().top }; }', i);
      assert.ok(o.pole[1] <= o.dol && o.pole[0] >= Math.max(0, o.gora), `pole ${i} zasłonięte: ${JSON.stringify(o)}`);
    }
    await p.zdjecie('tel-klawiatura', 'viewport');
    await p.f.viewport(360, 640);

    // Enter prowadzi do następnego pustego pola, a ostatni wysyła.
    let k = await p.uczen('klucz', p.s.adres);
    const wpisane = (i, t) => p.f.eval('(i, t) => { const x = document.querySelectorAll(".pole-liczba")[i]; x.focus(); x.value = t; }', i, t);
    const enter = () => p.f.send('input.performActions', { context: p.f.context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value: '\uE007' }, { type: 'keyUp', value: '\uE007' }] }] });
    await wpisane(0, String(k.krok.pola[0].klucz));
    await enter();
    assert.equal(await p.f.eval('() => [...document.querySelectorAll(".pole-liczba")].indexOf(document.activeElement)'), 1);
    await wpisane(1, String(k.krok.pola[1].klucz));
    await enter();
    await spij(60);
    k = await p.uczen('klucz', p.s.adres);
    assert.equal(k.nr, 1);
    await p.uczen('wpisz', k.krok, false);
    await p.uczen('guzik', 'Sprawdź');
    await spij(60);

    // Wzór v0^2/(2*a) z własnej klawiatury, z jedną poprawką.
    assert.equal(await p.f.eval('() => document.querySelector(".pole-wzor").inputMode'), 'none');
    for (const t of ['Wstaw v0', 'do kwadratu', 'podzielić', 'nawias otwierający', '2', '9', 'usuń znak', 'razy', 'Wstaw a', 'nawias zamykający']) await klik('.wyrazenie button', t);
    assert.equal(await p.f.eval('() => document.querySelector(".pole-wzor").value'), 'v0^2/(2*a)');
    await spij(600); // płynne przewijanie do kroku trwa ok. 0,4 s
    const schowane = await p.f.eval('() => { const d = document.querySelector(".sesja-dol").getBoundingClientRect().top; const g = document.querySelector(".sesja-gora").getBoundingClientRect().bottom; return [".pole-wzor", ".podglad", ".klawiatura"].filter((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top < g || r.bottom > d; }); }');
    assert.deepEqual(schowane, [], 'pole, podgląd i klawiatura mieszczą się naraz na 360×640');
    await p.zdjecie('tel-wzor', 'viewport');
    await p.uczen('guzik', 'Sprawdź');
    await spij(60);
    k = await p.uczen('klucz', p.s.adres);
    assert.equal(k.nr, 3);

    // Błąd, potem niewysłana poprawka i system zamyka aplikację w tle.
    await p.uczen('wpisz', k.krok, true);
    await p.uczen('guzik', 'Sprawdź');
    await p.uczen('guzik', 'Ma sens');
    await spij(60);
    assert.ok(await p.tekst('.komunikat.blad'));
    await p.f.eval('() => { const x = document.querySelector(".liczba-krok .pole-liczba"); x.value = "36,4"; }');
    await ekran('hidden');
    await p.f.navigate('about:blank');
    await p.otworz();
    assert.match(await p.tekst('.dzis .przyciski'), /Dokończ lekcję 2\.4 \(zostały 2 zadania\)/);
    await p.zdjecie('tel-dokoncz', 'viewport');
    await klik('.dzis a', 'Dokończ');
    await spij(200);
    assert.equal(await p.f.eval('() => document.querySelectorAll(".krok").length'), 4);
    assert.equal(await p.f.eval('() => document.querySelector(".liczba-krok:not(.gotowe) .pole-liczba").value'), '36,4');
    assert.deepEqual(await p.uczen('guziki'), ['Sprawdź jeszcze raz']);
    await p.uczen('wpisz', k.krok, false);
    await p.uczen('guzik', 'Sprawdź');
    await p.uczen('guzik', 'Ma sens');
    await spij(150);
    assert.match(await p.tekst('.wynik'), /Dobrze po poprawce/, 'pierwszy błąd został zapamiętany');

    // Wyjście z lekcji cofa historię: „Wstecz” na mapie nie otwiera lekcji.
    await p.f.eval('() => document.querySelector(".sesja-gora .ikonowy").click()');
    await spij(100);
    await p.uczen('guzik', 'Przerwij');
    await spij(200);
    assert.ok(await p.tekst('.mapa'));
    await p.idz('#/postepy');
    await p.f.eval('() => history.back()');
    await spij(150);
    assert.ok(await p.tekst('.mapa'));
    assert.doesNotMatch(await p.f.eval('() => location.hash'), /lekcja/);

    // Wysłanie kopii przez systemowe „Udostępnij”.
    await p.f.eval('() => { navigator.canShare = () => true; navigator.share = async (d) => { window.wyslane = { nazwa: d.files[0].name, typ: d.files[0].type, tresc: await d.files[0].text() }; }; }');
    await p.idz('#/postepy');
    await p.zdjecie('tel-postepy');
    await klik('.postepy button', 'Wyślij kopię');
    await spij(100);
    const w = await p.f.eval('() => window.wyslane');
    assert.match(w.nazwa, /^rozped-\d{4}-\d\d-\d\d\.txt$/);
    assert.equal(JSON.parse(w.tresc).zdarzenia.length, 1);
    p.sprawdzCzysto();
    return 'wzór z własnej klawiatury, powrót po zamknięciu, wstecz, wysłanie kopii';
  } finally { await p.f.close(); p.s.stop(); }
};

const wybrane = Object.entries(CZESCI).filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
const wyniki = await Promise.all(wybrane.map(async ([nazwa, f]) => {
  const t = Date.now();
  try { return { nazwa, ok: true, info: await f(), t: Date.now() - t }; } catch (e) { return { nazwa, ok: false, info: e.stack, t: Date.now() - t }; }
}));
for (const w of wyniki) console.log(`${w.ok ? 'OK ' : 'ZLE'} ${w.nazwa} (${(w.t / 1000).toFixed(1)} s): ${w.info}`);
rmSync(KAT, { recursive: true, force: true });
process.exit(wyniki.every((w) => w.ok) ? 0 : 1);
