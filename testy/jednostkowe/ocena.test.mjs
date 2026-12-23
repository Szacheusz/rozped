import '../wczytaj_math.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ocen } from '../../app/js/rdzen/ocena.js';
import { przygotuj } from '../../app/js/rdzen/cwiczenie.js';
import { nowyPrzebieg, zglos, dalej, ocenaSM2, bledyDoStatystyki, xpZa } from '../../app/js/rdzen/przebieg.js';
import { porownaj } from '../../app/js/rdzen/porownania.js';

const lekcja = (id) => JSON.parse(readFileSync(new URL(`../../app/tresc/kinematyka/${id}.json`, import.meta.url)));
const zadanie = (id, ziarno = 1) => przygotuj(lekcja(id.slice(0, 7)).cwiczenia.find((c) => c.id === id), ziarno);
const rodzaje = (o) => o.bledy.map((b) => b.blad);

// 72 km/h i 5 m/s² → 40 m
function hamowanie() {
  for (let z = 1; z < 5000; z++) {
    const c = zadanie('kin-2-4-o1', z);
    if (c.wartosci.vk.w === 72 && c.wartosci.a.w === 5) return c;
  }
  throw new Error('brak wariantu');
}
const H = hamowanie();
const wynik = H.kroki.at(-1);
const licz = (liczba, jednostka = 'm') => ocen(wynik, { liczba, jednostka });

test('wynik: tolerancja 2%, przecinek i kropka', () => {
  for (const t of ['40', '40,0', '40.7', '39,3', '4*10^1']) assert.equal(licz(t).ok, true, t);
  for (const t of ['40,9', '39,1']) assert.equal(licz(t).ok, false, t);
});

test('jednostka jest obowiązkowa i oceniana osobno', () => {
  const bez = licz('40', '');
  assert.deepEqual([bez.ok, bez.liczbaOk, bez.jednostkaOk, rodzaje(bez)], [false, true, false, ['jednostka']]);
  const zla = licz('40', 'm/s');
  assert.deepEqual([zla.liczbaOk, zla.jednostkaOk], [true, false]);
  assert.equal(licz('0,04', 'km').ok, true);
  assert.equal(licz('4000', 'cm').ok, true);
  assert.deepEqual(rodzaje(licz('40', 'km')), ['jednostka']);
  assert.equal(licz('40 m', '').ok, true, 'jednostka wpisana przy liczbie');
});

test('rozpoznanie rodzaju błędu', () => {
  assert.deepEqual(rodzaje(licz('80')), ['wzor']);
  assert.deepEqual(rodzaje(licz('518,4')), ['jednostka']);
  assert.deepEqual(rodzaje(licz('120')), ['znak']);
  assert.deepEqual(rodzaje(licz('-40')), ['znak']);
  assert.deepEqual(rodzaje(licz('43')), ['rachunek']);
  assert.ok(licz('43').bledy[0].wsk.length > 10);
});

test('nieczytelna odpowiedź nie zużywa próby', () => {
  assert.ok(licz('').uwaga);
  assert.ok(licz('abc').uwaga);
  assert.ok(licz('40', 'xyz').uwaga);
  const p = nowyPrzebieg(H);
  assert.equal(zglos(p, ['', '']).stan, 'uwaga');
  assert.equal(p.proba, 1);
});

test('dane: zamiana jednostek i odczyt', () => {
  const k = H.kroki[0];
  assert.equal(ocen(k, ['20', '5']).ok, true);
  assert.deepEqual(rodzaje(ocen(k, ['72', '5'])), ['jednostka']);
  assert.deepEqual(rodzaje(ocen(k, ['20', '6'])), ['odczyt']);
  assert.deepEqual(ocen(k, ['72', '5']).pola, [false, true]);
});

test('przekształcenie wzoru', () => {
  const k = H.kroki[2];
  for (const w of ['v0^2/(2*a)', 's = v0²/(2a)', '0,5*v0*v0/a', '(v0/2)*(v0/a)']) assert.equal(ocen(k, w).ok, true, w);
  assert.deepEqual(rodzaje(ocen(k, 'v0^2/a')), ['wzor']);
  assert.deepEqual(rodzaje(ocen(k, '-v0^2/(2a)')), ['znak']);
  assert.ok(ocen(k, 'v0^2/(2*').uwaga);
});

test('wektory, odcinek, rysowanie, linia', () => {
  const w = zadanie('kin-2-5-v1').kroki[0];
  const dobre = Object.fromEntries(w.wektory.map((x) => [x.s, x.dobry]));
  assert.equal(ocen(w, dobre).ok, true);
  assert.ok(ocen(w, { v: 'gora' }).uwaga);
  assert.equal(ocen(w, { ...dobre, a: 'gora' }).ok, false);

  const o = zadanie('kin-3-1-g1').kroki[0];
  assert.equal(ocen(o, o.dobry).ok, true);
  assert.equal(ocen(o, (o.dobry + 1) % 4).ok, false);
  assert.ok(ocen(o, null).uwaga);

  const r = zadanie('kin-3-4-g2').kroki[0];
  assert.equal(ocen(r, r.klucz).ok, true);
  assert.deepEqual(rodzaje(ocen(r, r.klucz.map((x) => -x || 0))), ['znak']);
  assert.deepEqual(rodzaje(ocen(r, [20, 20, 20])), ['odczyt']);

  const l = zadanie('kin-2-2-b1').kroki[0];
  assert.equal(ocen(l, l.bledna).ok, true);
  assert.match(ocen(l, l.bledna + 1).bledy[0].wsk, /wyżej/);
});

test('prosta dopasowania: liczą się odcinki niepewności', () => {
  const c = zadanie('kin-3-5-n1');
  const k = c.kroki[0];
  const [a, b] = [c.wartosci.a.w, c.wartosci.b.w];
  assert.equal(ocen(k, [b, b + a * k.osX.max]).ok, true);
  assert.equal(ocen(k, [0, b + a * k.osX.max]).ok, false);
});

test('dwie próby, potem odsłonięcie', () => {
  const p = nowyPrzebieg(H);
  assert.equal(zglos(p, ['72', '5']).stan, 'sprobuj');
  assert.equal(zglos(p, ['72', '5']).stan, 'odsloniete');
  dalej(p);
  assert.equal(p.krok, 1);
  assert.equal(p.proba, 1);
  assert.deepEqual(bledyDoStatystyki(p), ['jednostka'], 'ta sama pomyłka w dwóch próbach liczy się raz');
  assert.equal(ocenaSM2(p), 2);
});

test('ocena do SM-2 i XP', () => {
  const zWpisami = (...w) => ocenaSM2({ wpisy: w });
  assert.equal(zWpisami(), 5);
  assert.equal(zWpisami({ blad: 'jednostka' }), 4);
  assert.equal(zWpisami({ blad: 'wzor' }), 3);
  assert.equal(zWpisami({ blad: 'rachunek', odsloniete: true }), 2);
  assert.equal(zWpisami({ blad: 'wzor', odsloniete: true }), 1);
  assert.deepEqual([5, 4, 3, 2, 1].map(xpZa), [15, 10, 10, 10, 10]);
});

test('rząd wielkości: porównanie dotyczy wpisanej liczby', () => {
  assert.match(porownaj({ liczba: '518', jednostka: 'm' }), /ok\. 2 razy mniej niż kwadrans spaceru/);
  assert.match(porownaj({ liczba: '9,8', jednostka: 'm/s^2' }), /przyspieszenie ziemskie/);
  assert.equal(porownaj({ liczba: '5', jednostka: '' }), null);
});

test('to samo ziarno daje to samo zadanie', () => {
  assert.deepEqual(zadanie('kin-2-3-o1', 77), zadanie('kin-2-3-o1', 77));
  const wersje = new Set(Array.from({ length: 40 }, (_, i) => zadanie('kin-2-3-o1', i * 13).tresc));
  assert.ok(wersje.size > 10);
});
