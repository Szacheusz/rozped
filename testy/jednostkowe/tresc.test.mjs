import '../wczytaj_math.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { przygotuj, rysunek } from '../../app/js/rdzen/cwiczenie.js';
import { licz } from '../../app/js/rdzen/wyrazenia.js';

// package.json ma „type: module”, więc skrypt KaTeX-a trzeba wczytać ręcznie.
const modul = { exports: {} };
new Function('module', 'exports', readFileSync(new URL('../../app/vendor/katex/katex.min.js', import.meta.url), 'utf8'))(modul, modul.exports);
const katex = modul.exports;
const APP = new URL('../../app/tresc/', import.meta.url);
const czytaj = (p) => JSON.parse(readFileSync(new URL(p, APP)));
const { dzialy } = czytaj('dzialy.json');
const pliki = readdirSync(new URL('kinematyka/', APP)).sort();
const lekcje = pliki.map((p) => czytaj(`kinematyka/${p}`));

test('spis działów zgadza się z plikami lekcji', () => {
  const kin = dzialy.find((d) => d.status === 'otwarty');
  assert.equal(dzialy.filter((d) => d.status === 'otwarty').length, 1);
  assert.deepEqual(kin.tematy.flatMap((t) => t.lekcje).sort(), lekcje.map((l) => l.id));
  for (const l of lekcje) assert.ok(kin.tematy.find((t) => t.id === l.temat).lekcje.includes(l.id));
  const id = new Set(dzialy.map((d) => d.id));
  for (const d of dzialy) for (const n of d.najpierw) assert.ok(id.has(n), n);
});

test('15 lekcji po 6 ćwiczeń, identyfikatory bez powtórzeń', () => {
  assert.equal(lekcje.length, 15);
  const id = lekcje.flatMap((l) => l.cwiczenia.map((c) => c.id));
  assert.equal(new Set(id).size, 90);
  for (const l of lekcje) {
    assert.equal(l.cwiczenia.length, 6, l.id);
    for (const c of l.cwiczenia) assert.ok(c.id.startsWith(`${l.id}-`));
    for (const n of l.najpierw) assert.ok(lekcje.some((x) => x.id === n), n);
    assert.ok(l.wymagania.length > 0);
  }
});

function* teksty(x) {
  if (typeof x === 'string') yield x;
  else if (Array.isArray(x)) for (const y of x) yield* teksty(y);
  else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) if (!['z', 'wzor', 'id'].includes(k)) yield* teksty(y);
}

test('każdy wzór TeX daje się złożyć', () => {
  let ile = 0;
  const sprawdz = (t, gdzie) => t.split(/\$\$?/).forEach((cz, i) => {
    if (i % 2 === 0) return;
    ile++;
    assert.doesNotThrow(() => katex.renderToString(cz, { throwOnError: true, strict: 'error' }), `${gdzie}: ${cz}`);
  });
  for (const l of lekcje) {
    for (const t of teksty(l.wprowadzenie)) sprawdz(t, l.id);
    for (const c of l.cwiczenia) for (let z = 0; z < 25; z++) for (const t of teksty(przygotuj(c, z * 31))) sprawdz(t, c.id);
  }
  assert.ok(ile > 1000);
});

test('rysunki we wprowadzeniach dają się policzyć', () => {
  for (const l of lekcje) for (const k of l.wprowadzenie) if (k.rysunek) assert.ok(rysunek(k.rysunek, (x) => licz(x, {}), (t) => t).typ);
});

test('teksty nie zakładają płci ucznia', () => {
  const zle = /\b(zrobił[ea]ś|wybrał[ea]ś|policzył[ea]ś|odczytał[ea]ś|pomylił[ea]ś|powinieneś|powinnaś|musiał[ea]ś|mógłbyś|mogłabyś|jesteś pewien|jesteś pewna)\b/i;
  for (const l of lekcje) for (const t of teksty(l)) assert.doesNotMatch(t, zle);
});
