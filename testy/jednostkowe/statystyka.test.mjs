import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { bledy, tydzien, najslabsze, slad } from '../../app/js/rdzen/statystyka.js';

const lekcja = (id, temat) => ({ id, nr: id, tytul: id, cwiczenia: [1, 2, 3].map((n) => ({ id: `${id}-${n}`, temat })) });
const lekcje = [lekcja('A', 't1'), lekcja('B', 't2')];
const wszystkie = new Map(lekcje.flatMap((l) => l.cwiczenia.map((c) => [c.id, c])));
const katalog = { lekcje, cwiczenie: (id) => wszystkie.get(id) };
const w = (cw, q, b = [], dzien = '2026-12-23') => ({ cw, q, bledy: b, dzien });

test('błędy: liczba, udział, kolejność i filtr tematu', () => {
  const stan = { wyniki: [w('A-1', 3, ['znak']), w('B-1', 1, ['wzor', 'wzor', 'jednostka']), w('B-2', 5)] };
  const r = bledy(stan, katalog);
  assert.equal(r.suma, 4);
  assert.equal(r.cwiczenia, 3);
  assert.deepEqual([r.lista[0].rodzaj, r.lista[0].n, r.lista[0].udzial], ['wzor', 2, 0.5]);
  assert.equal(bledy(stan, katalog, 't1').suma, 1);
  assert.equal(bledy({ wyniki: [] }, katalog).lista.every((x) => x.udzial === 0), true);
});

test('tydzień: od poniedziałku, a przy małej liczbie ćwiczeń bez porównania', () => {
  const pon = Array.from({ length: 5 }, (_, i) => w('A-1', 3, i < 2 ? ['znak'] : [], '2026-12-21'));
  const niedz = Array.from({ length: 4 }, () => w('A-1', 1, ['wzor'], '2026-12-20'));
  const r = tydzien({ wyniki: [...niedz, ...pon] }, '2026-12-23');
  assert.deepEqual(r, { teraz: 4, przed: null, cwTeraz: 5, cwPrzed: 4 });
});

test('najsłabsze: liczy się ostatnie podejście, bezbłędne lekcje znikają', () => {
  const stan = { wyniki: [w('A-1', 1), w('A-2', 1), w('A-3', 1), w('B-1', 3), w('B-2', 5), w('B-3', 5), w('A-1', 5), w('A-2', 5), w('A-3', 5)] };
  assert.deepEqual(najslabsze(stan, katalog).map((x) => [x.id, x.zaPierwszym, x.razem]), [['B', 2, 3]]);
  assert.deepEqual(najslabsze({ wyniki: [w('A-1', 1), w('A-2', 1)] }, katalog), [], 'dwa ćwiczenia to za mało');
});

test('ślad: tyle dni, ile trzeba, z dzisiejszym na końcu', () => {
  const s = slad({ wyniki: [w('A-1', 5), w('A-2', 3)] }, '2026-12-23', 14, (q) => (q === 5 ? 15 : 10));
  assert.equal(s.length, 14);
  assert.deepEqual(s.at(-1), { dzien: '2026-12-23', xp: 25 });
  assert.equal(s[0].dzien, '2026-12-10');
});

test('lista plików do pracy offline jest aktualna', () => {
  execFileSync('node', [new URL('../../narzedzia/zasoby.mjs', import.meta.url).pathname, '--sprawdz'], { stdio: 'pipe' });
});
