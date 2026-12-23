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
for (const [i, szer] of [[1, 390], [2, 360], [3, 1280]]) {
  CZESCI[`temat ${i}, offline, ${szer} px`] = async () => {
    const p = await przegladarka(`temat${i}`, { szer });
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
      await p.zdjecie(`mapa-po-temacie-${i}`);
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
  const jedno = async (id) => {
    await p.f.eval(`(id) => { localStorage.setItem('rozped-sesja', JSON.stringify({ klucz: id.slice(0, 7), dzien: new Date().toLocaleDateString('sv'), plan: [0, 1, 2].map(() => ({ id, lekcja: id.slice(0, 7), obce: false, ziarno: 1 })), nr: 1, wyniki: [] })); location.hash = '#/'; }`, id);
    await spij(100);
    await p.idz(`#/lekcja/${id.slice(0, 7)}`);
  };
  try {
    await p.otworz();
    await p.zdjecie('mapa-ciemna');
    // Pusta odpowiedź nie zużywa próby, a przecinek i jednostka z klawiatury wystarczą.
    await jedno('kin-2-2-g1');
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
    await jedno('kin-2-5-v1');
    const ramka = await p.f.eval('() => { const r = document.querySelector(".rysunek-wektory").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }');
    const palec = (x0, y0, x1, y1) => p.f.send('input.performActions', { context: p.f.context, actions: [{ type: 'pointer', id: 'p', parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', x: Math.round(x0), y: Math.round(y0) }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', x: Math.round(x1), y: Math.round(y1), duration: 60 }, { type: 'pointerUp', button: 0 }] }] });
    const [l, t, w, h] = ramka;
    await palec(l + w * 0.55, t + h * 0.5, l + w * 0.55, t + h * 0.95);
    assert.equal(await p.f.eval('() => document.querySelectorAll(".wiersz-wektora")[1].querySelector("[aria-pressed=true]")?.getAttribute("aria-label")'), 'w dół');
    await p.zdjecie('wektory-ciemne');

    // Przeciąganie poziomu na rysowanym wykresie.
    await jedno('kin-3-4-g2');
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

const wybrane = Object.entries(CZESCI).filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
const wyniki = await Promise.all(wybrane.map(async ([nazwa, f]) => {
  const t = Date.now();
  try { return { nazwa, ok: true, info: await f(), t: Date.now() - t }; } catch (e) { return { nazwa, ok: false, info: e.stack, t: Date.now() - t }; }
}));
for (const w of wyniki) console.log(`${w.ok ? 'OK ' : 'ZLE'} ${w.nazwa} (${(w.t / 1000).toFixed(1)} s): ${w.info}`);
rmSync(KAT, { recursive: true, force: true });
process.exit(wyniki.every((w) => w.ok) ? 0 : 1);
