import '../wczytaj_math.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { nowaKarta, powtorz } from '../../app/js/rdzen/sm2.js';
import { dodajDni, roznicaDni, seria, poniedzialek, slownie } from '../../app/js/rdzen/dni.js';
import { stanZ, kopia, czytajKopie, nowe } from '../../app/js/rdzen/dziennik.js';
import { lekcja, powtorka, ileZaleglych } from '../../app/js/rdzen/sesja.js';

test('SM-2: odstępy 1, 6, potem mnożenie', () => {
  let k = powtorz(nowaKarta(), 5, '2026-12-01');
  assert.equal(k.termin, '2026-12-02');
  k = powtorz(k, 5, k.termin);
  assert.equal(k.termin, '2026-12-08');
  k = powtorz(k, 5, k.termin);
  assert.equal(k.odstep, Math.round(6 * k.ef));
});

test('SM-2: błąd wraca jutro, a współczynnik nie spada poniżej 1,3', () => {
  let k = nowaKarta();
  for (let i = 0; i < 20; i++) k = powtorz(k, 1, dodajDni('2026-01-01', i));
  assert.equal(k.ef, 1.3);
  assert.equal(k.odstep, 1);
});

test('SM-2: trening przed terminem nie wydłuża odstępu', () => {
  const k = powtorz(powtorz(nowaKarta(), 5, '2026-12-01'), 5, '2026-12-02');
  const w = powtorz(k, 5, '2026-12-04');
  assert.equal(w.termin, k.termin);
  assert.equal(powtorz(k, 1, '2026-12-04').termin, '2026-12-05');
});

test('dni: przejście roku i zmiana czasu', () => {
  assert.equal(dodajDni('2026-12-31', 1), '2027-01-01');
  assert.equal(dodajDni('2027-03-27', 2), '2027-03-29');
  assert.equal(roznicaDni('2026-10-24', '2026-10-26'), 2);
  assert.equal(poniedzialek('2026-12-27'), '2026-12-21');
  assert.equal(slownie('2026-12-22'), '22 grudnia');
});

const dni = (...d) => new Set(d.map((n) => `2026-12-${String(n).padStart(2, '0')}`));
test('seria: jeden dzień przerwy na tydzień jej nie zrywa', () => {
  assert.equal(seria(dni(), '2026-12-10'), 0);
  assert.equal(seria(dni(8, 9, 10), '2026-12-10'), 3);
  assert.equal(seria(dni(8, 9), '2026-12-10'), 2, 'dziś jeszcze bez nauki');
  assert.equal(seria(dni(7, 8, 10), '2026-12-10'), 3);
  assert.equal(seria(dni(7, 10), '2026-12-10'), 1, 'dwa dni przerwy');
  assert.equal(seria(dni(6, 8, 10), '2026-12-10'), 2, 'druga przerwa w tym samym tygodniu');
  assert.equal(seria(dni(1, 2, 4, 5, 6, 7, 8, 9, 10, 12), '2026-12-12'), 10);
});

const z = (id, cw, q, dzien, czas) => ({ id, typ: 'cwiczenie', cw, q, bledy: [], dzien, czas });
test('dziennik: stan nie zależy od kolejności wpisów', () => {
  const w = [z('a', 'x', 5, '2026-12-01', 1), z('b', 'x', 5, '2026-12-02', 2), { id: 'c', typ: 'sesja', lekcja: 'kin-1-1', dzien: '2026-12-02', czas: 3 }];
  const s = stanZ(w);
  assert.deepEqual(stanZ([...w].reverse()).karty.get('x'), s.karty.get('x'));
  assert.equal(s.karty.get('x').termin, '2026-12-08');
  assert.equal(s.xp, 30);
  assert.equal(s.lekcje.get('kin-1-1').razy, 1);
  assert.ok(s.dni.has('2026-12-02'));
});

test('kopia: scalanie dwóch urządzeń bez podwajania', () => {
  const telefon = [z('a', 'x', 5, '2026-12-01', 1), z('b', 'y', 3, '2026-12-02', 2)];
  const komputer = [z('a', 'x', 5, '2026-12-01', 1), z('c', 'z', 4, '2026-12-03', 3)];
  const k = czytajKopie(JSON.stringify(kopia(telefon)));
  assert.equal(k.ok, true);
  const dodane = nowe(komputer, k.zdarzenia);
  assert.deepEqual(dodane.map((x) => x.id), ['b']);
  assert.equal(nowe([...komputer, ...dodane], k.zdarzenia).length, 0);
});

test('kopia: uszkodzony plik jest odrzucany w całości', () => {
  const d = kopia([z('a', 'x', 5, '2026-12-01', 1)]);
  const zle = [
    'to nie json', '[]', 'null', JSON.stringify({ aplikacja: 'inna', zdarzenia: [] }), JSON.stringify({ ...d, wersja: 99 }),
    JSON.stringify({ ...d, zdarzenia: [...d.zdarzenia, { id: 'b' }] }),
    JSON.stringify({ ...d, zdarzenia: [{ ...d.zdarzenia[0], q: 9 }] }),
    JSON.stringify({ ...d, zdarzenia: [{ ...d.zdarzenia[0], dzien: 'wczoraj' }] }),
  ];
  for (const t of zle) { const r = czytajKopie(t); assert.equal(r.ok, false, t); assert.ok(r.blad.length > 10); }
});

const katalog = {
  lekcje: ['kin-1-1', 'kin-1-2', 'kin-2-1'].map((id) => ({ id, temat: id.slice(0, 5) })),
  cwiczenia: ['kin-1-1', 'kin-1-2', 'kin-2-1'].flatMap((l) => ['a', 'b', 'c', 'd', 'e', 'f'].map((n, i) => ({ id: `${l}-${n}`, lekcja: l, temat: l.slice(0, 5), typ: `t${i % 3}` }))),
};
const poNauce = (lekcje, dzien = '2026-12-01') => stanZ(lekcje.flatMap((l) => katalog.cwiczenia.filter((c) => c.lekcja === l).map((c, i) => z(`${c.id}`, c.id, 5, dzien, i))));

test('lekcja: 6 własnych zadań i najwyżej 2 z innych lekcji', () => {
  const pusta = lekcja(katalog, 'kin-1-1', stanZ([]), '2026-12-01', 5);
  assert.equal(pusta.length, 6);
  const s = lekcja(katalog, 'kin-2-1', poNauce(['kin-1-1', 'kin-1-2']), '2026-12-05', 5);
  assert.equal(s.length, 8);
  assert.deepEqual(s.map((x) => x.obce), [false, false, true, false, false, true, false, false]);
  const t = lekcja(katalog, 'kin-1-2', poNauce(['kin-1-1', 'kin-2-1']), '2026-12-05', 5);
  assert.equal(t[2].lekcja, 'kin-2-1', 'najpierw zadanie z innego tematu');
});

test('powtórka: miesza lekcje i mieści się w limicie', () => {
  const st = poNauce(['kin-1-1', 'kin-1-2', 'kin-2-1']);
  assert.equal(ileZaleglych(katalog, st, '2026-12-02'), 18);
  const p = powtorka(katalog, st, '2026-12-02', 9);
  assert.equal(p.length, 10);
  assert.equal(new Set(p.map((x) => x.id)).size, 10);
  const mieszane = poNauce(['kin-1-1', 'kin-2-1']);
  const q = powtorka(katalog, mieszane, '2026-12-01', 9);
  assert.equal(q.length, 8, 'bez zaległych też można ćwiczyć');
});
