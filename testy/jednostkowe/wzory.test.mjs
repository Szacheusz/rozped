import '../wczytaj_math.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { czytajWzor, rownowazne, licz } from '../../app/js/rdzen/wyrazenia.js';

const S = ['v0', 'v', 'a', 't', 's'];
const w = (t, sz) => czytajWzor(t, S, sz);
const rowne = (a, b) => { const x = w(a), y = w(b); assert.ok(x.ok, x.blad); assert.ok(y.ok, y.blad); return rownowazne(x, y, S); };

test('wzory równoważne', () => {
  for (const [a, b] of [
    ['a*t^2/2', '1/2 a t^2'], ['at^2/2', '0,5*a*t²'], ['½at²', 'a*t*t/2'], ['(v^2-v0^2)/(2*a)', '(v-v0)(v+v0)/(2a)'],
    ['sqrt(2*s/a)', '√(2s)/√a'.replace('√a', '√(a)')], ['v0t+at^2/2', 't(v0+a t/2)'], ['v_0^2/2a', 'v0^2/(2*a)'], ['v₀·t', 't*v0'],
    ['(v-v0)/a', 'v/a-v0/a'], ['s:t', 's/t'], ['a(t-2)', 'a*t-2a'], ['V0*T', 'v0*t'],
  ]) assert.ok(rowne(a, b), `${a} ~ ${b}`);
});
test('wzory różne', () => {
  for (const [a, b] of [['a*t^2', 'a*t^2/2'], ['(v0-v)/a', '(v-v0)/a'], ['sqrt(2*s/a)', '2*s/a'], ['sqrt(v^2-2*a*s)', 'sqrt(v^2+2*a*s)'], ['s/t', 't/s']]) assert.ok(!rowne(a, b), `${a} != ${b}`);
});
test('lewa strona i komunikaty', () => {
  assert.ok(w('s = v0*t', 's').ok);
  assert.match(w('t = v0*t', 's').blad, /samo s/);
  assert.match(w('m*a').blad, /Nie znam symbolu „m”/);
  assert.match(w('a*t2').blad, /Potęgę/);
  assert.match(w('a*(t').blad, /niedokończony/);
  assert.match(w('√2').blad, /nawias/);
  assert.match(w('').blad, /Wpisz wzór/);
  assert.match(w('constructor').blad, /Nie znam/);
});
test('podgląd wzoru w KaTeX', () => {
  assert.equal(w('v0^2/(2*a)').tex.replace(/\s+/g, ''), '\\frac{{v_{0}}^{2}}{2a}');
  assert.match(w('1,5*a').tex, /1\{,\}5/);
});
test('wyrażenia z lekcji', () => {
  assert.equal(licz('round(vk/3.6)', { vk: 72 }), 20);
  assert.equal(licz('a*t > 5', { a: 2, t: 3 }), true);
  assert.ok(Number.isNaN(licz('sqrt(a)', { a: -1 })));
  assert.throws(() => licz('at*2', { x: 1 }));
});
