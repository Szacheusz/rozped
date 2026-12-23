import '../wczytaj_math.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { czytajJednostke, czytajLiczbe, jednostka, tenSamWymiar, mnoznikSI, przelicz } from '../../app/js/rdzen/jednostki.js';
import { podstaw, liczbaPL } from '../../app/js/rdzen/zapis.js';

test('N i kg·m/s² to ta sama jednostka', () => {
  const n = jednostka('N');
  for (const t of ['kg*m/s^2', 'kg·m/s²', 'kg m/s2', 'kg*m*s^-2', 'kg·m·s⁻²']) {
    const r = czytajJednostke(t);
    assert.ok(r.ok, `${t}: ${r.blad}`);
    assert.ok(tenSamWymiar(r.jedn, n), t);
    assert.equal(mnoznikSI(r.jedn), 1, t);
  }
});
test('zapisy m/s² i czasu', () => {
  for (const t of ['m/s^2', 'm/s2', 'm/s²', 'm*s^-2', 'm/(s*s)', 'm/s/s']) { const r = czytajJednostke(t); assert.ok(r.ok, t + r.blad); assert.ok(tenSamWymiar(r.jedn, jednostka('m/s^2')), t); }
  assert.equal(przelicz(1, jednostka('godz'), jednostka('min')), 60);
  assert.ok(Math.abs(przelicz(72, jednostka('km/h'), jednostka('m/s')) - 20) < 1e-9);
});
test('jednostki odrzucone', () => {
  assert.ok(czytajJednostke('').brak);
  assert.match(czytajJednostke('M/S').blad, /Wielkość liter/);
  for (const t of ['at', 'xyz', 'm/', '5', 'm+s', 'constructor']) assert.ok(!czytajJednostke(t).ok, t);
});
test('liczby', () => {
  for (const [t, w] of [['12,5', 12.5], ['12.5', 12.5], ['-3', -3], ['−3,2', -3.2], ['1 200', 1200], ['97 200', 97200], ['4*10^3', 4000], ['4·10⁻²', 0.04], ['1,5e2', 150], ['+7', 7]]) {
    const r = czytajLiczbe(t); assert.ok(r.ok, t); assert.ok(Math.abs(r.w - w) < 1e-9, `${t} → ${r.w}`);
  }
  assert.deepEqual(czytajLiczbe('40 m/s'), { ok: true, w: 40, jednostka: 'm/s' });
  for (const t of ['', 'abc', '1,2,3', '5/2']) assert.ok(!czytajLiczbe(t).ok, t);
});
test('zapis po polsku', () => {
  assert.equal(liczbaPL(40), '40'); assert.equal(liczbaPL(0.1 + 0.2), '0,3'); assert.equal(liczbaPL(8.3333333), '8,33');
  assert.equal(liczbaPL(97200), '97\u00a0200'); assert.equal(liczbaPL(-2.5), '−2,5'); assert.equal(liczbaPL(1234.567), '1235');
  const w = { s: { w: 44.444444, j: 'm' }, a: { w: -2, j: 'm/s^2' } };
  assert.equal(podstaw('s {{s:r}}, $s {{s:r}}$, {{a}}, $5\\cdot{{a:z}}$', w), 's ≈ 44,4\u00a0m, $s \\approx 44{,}4\\,\\mathrm{m}$, −2\u00a0m/s², $5\\cdot(-2)$');
});
