// Wzory wpisywane przez ucznia i wzory z plików lekcji.
//
// Dlaczego własny podział na symbole przed math.js: math.js czyta „at” jako
// atmosferę techniczną, a „a(t-2)” jako wywołanie funkcji. Tu „at” to a·t,
// bo w zadaniu dozwolone są symbole a i t.
//
// Dlaczego porównanie na liczbach: math.simplify nie rozpoznaje części wzorów
// równoważnych, np. (v²−v0²)/(2a) i (v−v0)(v+v0)/(2a).

import { M } from './math.js';
import { generator } from './losowanie.js';

const INDEKSY = '₀₁₂₃₄₅₆₇₈₉';
const LITERA = /[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/;
const FUNKCJE_UCZNIA = ['sqrt'];
const FUNKCJE_TRESCI = ['sqrt', 'abs', 'round', 'min', 'max'];
const MAKS_DLUGOSC = 200;

export class BladWzoru extends Error {}

function uprosc(tekst) {
  let s = tekst;
  s = s.replace(/[₀-₉]/g, (c) => String(INDEKSY.indexOf(c)));
  s = s.replace(/[−–—]/g, '-').replace(/[·⋅×∙•]/g, '*').replace(/[÷:]/g, '/');
  s = s.replace(/²/g, '^2').replace(/³/g, '^3').replace(/½/g, '(1/2)');
  s = s.replace(/√|pierwiastek/gi, ' sqrt ').replace(/Δ/g, 'd');
  s = s.replace(/[[{]/g, '(').replace(/[\]}]/g, ')');
  s = s.replace(/_\(?([A-Za-z0-9]+)\)?/g, '$1');
  s = s.replace(/(\d),(\d)/g, '$1.$2').replace(/\*\*/g, '^');
  return s;
}

function podzielSlowo(slowo, symbole, funkcje) {
  if (funkcje.includes(slowo)) return [{ typ: 'fun', t: slowo }];
  const wg = [...symbole].sort((a, b) => b.length - a.length);
  const wynik = [];
  let i = 0;
  while (i < slowo.length) {
    const reszta = slowo.slice(i);
    const f = funkcje.find((x) => reszta.startsWith(x));
    if (f && !wg.some((x) => reszta.startsWith(x) && x.length >= f.length)) { wynik.push({ typ: 'fun', t: f }); i += f.length; continue; }
    // Klawiatura telefonu lubi zaczynać od wielkiej litery, stąd druga próba małymi.
    const s = wg.find((x) => reszta.startsWith(x)) || wg.find((x) => reszta.toLowerCase().startsWith(x));
    if (!s) return { reszta };
    wynik.push({ typ: 'sym', t: s });
    i += s.length;
  }
  return wynik;
}

function tokeny(tekst, symbole, tresc) {
  const funkcje = tresc ? FUNKCJE_TRESCI : FUNKCJE_UCZNIA;
  const s = tresc ? tekst : uprosc(tekst);
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const liczba = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (liczba) { out.push({ typ: 'lic', t: liczba[0] }); i += liczba[0].length; continue; }
    if (LITERA.test(c)) {
      let j = i;
      while (j < s.length && (LITERA.test(s[j]) || /\d/.test(s[j]))) j++;
      const slowo = s.slice(i, j);
      const cz = podzielSlowo(slowo, symbole, funkcje);
      if (!Array.isArray(cz)) {
        if (/^\d/.test(cz.reszta)) throw new BladWzoru(`Nie rozumiem zapisu „${slowo}”. Potęgę zapisz jako t^2.`);
        throw new BladWzoru(`Nie znam symbolu „${cz.reszta[0]}”. W tym zadaniu używasz: ${[...symbole].join(', ')}.`);
      }
      out.push(...cz);
      i = j;
      continue;
    }
    const dwa = s.slice(i, i + 2);
    if (tresc && ['<=', '>=', '==', '!='].includes(dwa)) { out.push({ typ: 'op', t: dwa }); i += 2; continue; }
    if ('+-*/^()'.includes(c) || (tresc && '<>,'.includes(c))) { out.push({ typ: 'op', t: c }); i++; continue; }
    if (c === '=') throw new BladWzoru('Wpisz tylko prawą stronę wzoru, bez drugiego znaku „=”.');
    throw new BladWzoru(`Nie rozumiem znaku „${c}”.`);
  }
  return out;
}

function wezel(tekst, symbole, tresc) {
  if (tekst.length > MAKS_DLUGOSC) throw new BladWzoru('Wzór jest za długi.');
  const tk = tokeny(tekst, symbole, tresc);
  if (!tk.length) throw new BladWzoru('Wpisz wzór.');
  const cz = tk.map((x, i) => {
    const nast = tk[i + 1];
    if (x.typ === 'fun' && !(nast && nast.t === '(')) throw new BladWzoru('Po znaku pierwiastka dodaj nawias, np. √(2*s/a).');
    // „(a) (t - 2)” to mnożenie; „a (t - 2)” math.js uznałby za wywołanie funkcji.
    if (x.typ === 'sym' && nast && nast.t === '(') return `(${x.t})`;
    return x.t;
  });
  let n;
  try { n = M().parse(cz.join(' ')); } catch { throw new BladWzoru('Wzór jest niedokończony. Sprawdź nawiasy i znaki działań.'); }
  return n;
}

/** Czyta wzór ucznia. Zwraca { ok, wezel, tex } albo { ok:false, blad }. */
export function czytajWzor(tekst, symbole, szukana = null) {
  try {
    let t = String(tekst ?? '').trim();
    const i = t.indexOf('=');
    if (i >= 0) {
      const lewa = uprosc(t.slice(0, i)).trim();
      if (szukana && lewa.toLowerCase() !== szukana.toLowerCase()) {
        throw new BladWzoru(`Po lewej stronie powinno stać samo ${szukana}.`);
      }
      t = t.slice(i + 1);
    }
    const n = wezel(t, symbole, false);
    return { ok: true, wezel: n, kod: n.compile(), tex: wezelTex(n) };
  } catch (e) {
    if (e instanceof BladWzoru) return { ok: false, blad: e.message };
    throw e;
  }
}

function wartosc(kod, zakres) {
  const w = kod.evaluate({ ...zakres });
  return typeof w === 'number' && Number.isFinite(w) ? w : null;
}

/** Czy dwa wzory dają to samo dla losowych dodatnich wartości symboli. */
export function rownowazne(a, b, symbole) {
  const los = generator(20301);
  let zgodne = 0;
  for (let i = 0; i < 120 && zgodne < 14; i++) {
    const z = {};
    for (const s of symbole) z[s] = 0.4 + 5 * los();
    const x = wartosc(a.kod, z);
    const y = wartosc(b.kod, z);
    if (x === null && y === null) continue;
    if (x === null || y === null) return false;
    if (Math.abs(x - y) > 1e-9 * Math.max(Math.abs(x), Math.abs(y), 1e-6)) return false;
    zgodne++;
  }
  return zgodne >= 5;
}

/** Liczy wyrażenie z pliku lekcji. Nieznana nazwa to błąd, a nie jednostka z math.js. */
export function licz(wyr, zakres) {
  if (typeof wyr === 'number') return wyr;
  const w = wezel(String(wyr), Object.keys(zakres), true).compile().evaluate({ ...zakres });
  return typeof w === 'object' ? NaN : w; // liczba zespolona = wynik niefizyczny
}

const SPECJALNE = { vsr: 'v_{\\text{śr}}', tsr: 't_{\\text{śr}}', sh: 's_{\\text{h}}', sz: 's_{\\text{z}}', tr: 't_{\\text{r}}', xk: 'x_{\\text{k}}', vk: 'v_{\\text{k}}' };
export function symbolTex(n) {
  if (Object.hasOwn(SPECJALNE, n)) return SPECJALNE[n];
  const m = /^(d?)([A-Za-z])(\d*)$/.exec(n);
  if (!m) return `\\text{${n}}`;
  return `${m[1] ? '\\Delta ' : ''}${m[2]}${m[3] ? `_{${m[3]}}` : ''}`;
}

export function wezelTex(n) {
  const obsluga = (w, o) => {
    if (w.isSymbolNode) return symbolTex(w.name);
    if (w.isConstantNode) return String(w.value).replace('.', '{,}');
    if (w.isOperatorNode && w.fn === 'multiply') {
      const [a, b] = w.args;
      const naw = (x) => {
        const suma = x.isOperatorNode && ['add', 'subtract', 'unaryMinus'].includes(x.fn);
        return suma ? `\\left(${x.toTex(o)}\\right)` : x.toTex(o);
      };
      const bn = b.isParenthesisNode ? b.content : b;
      const kropka = bn.isConstantNode || (bn.isOperatorNode && bn.args[0]?.isConstantNode) ? ' \\cdot ' : ' ';
      return `${naw(a.isParenthesisNode ? a.content : a)}${kropka}${naw(bn)}`;
    }
    return undefined;
  };
  return n.toTex({ parenthesis: 'auto', handler: obsluga });
}
