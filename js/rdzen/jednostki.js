// Liczby i jednostki wpisywane przez ucznia.
// Lista dozwolonych nazw jest własna, bo math.js zna też „at”, „mil” czy „rod”,
// a nie rozumie „m/s2”, „m/s²”, „kg·m/s²” ani „godz”.

import { M } from './math.js';

const NAZWY = {
  m: 'm', km: 'km', cm: 'cm', mm: 'mm', dm: 'dm',
  s: 's', ms: 'ms', min: 'minute', h: 'h', godz: 'h', sek: 's', minut: 'minute', minuty: 'minute',
  kg: 'kg', g: 'g', t: 'tonne', N: 'N', kN: 'kN', J: 'J', kJ: 'kJ', W: 'W', kW: 'kW', Pa: 'Pa', kPa: 'kPa', hPa: 'hPa', Hz: 'Hz',
};
const WYKLADNIKI = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁻': '-' };

/** Zwraca { ok, jedn } albo { ok:false, blad }. */
export function czytajJednostke(tekst) {
  let s = String(tekst ?? '').trim().replace(/\.$/, '');
  if (!s) return { ok: false, brak: true, blad: 'Brakuje jednostki.' };
  if (s.length > 40) return { ok: false, blad: 'Nie rozpoznaję tej jednostki.' };
  s = s.replace(/[⁰¹²³⁴⁻]+/g, (m) => `^${[...m].map((c) => WYKLADNIKI[c]).join('')}`);
  s = s.replace(/[·⋅×∙•]/g, '*').replace(/[−–]/g, '-').replace(/[[\]]/g, '').replace(/\*\*/g, '^');
  const cz = s.match(/[A-Za-z]+|\d+|[*/^()-]|\S/g) || [];
  const out = [];
  for (let i = 0; i < cz.length; i++) {
    const c = cz[i];
    const pop = out[out.length - 1];
    if (/^[A-Za-z]+$/.test(c)) {
      if (!Object.hasOwn(NAZWY, c)) {
        const mala = c.toLowerCase();
        if (Object.hasOwn(NAZWY, mala)) return { ok: false, blad: `Wielkość liter ma znaczenie: napisz ${mala}, nie ${c}.` };
        return { ok: false, blad: `Nie rozpoznaję jednostki „${c}”.` };
      }
      if (pop && /^[A-Za-z]+$/.test(pop)) out.push('*');
      out.push(NAZWY[c]);
    } else if (/^\d+$/.test(c)) {
      // „m/s2” to m/s², liczba na początku („1/s”) zostaje.
      if (pop && /^[A-Za-z]+$/.test(pop)) out.push('^');
      out.push(c);
    } else if ('*/^()-'.includes(c)) out.push(c);
    else return { ok: false, blad: `Nie rozumiem znaku „${c}” w jednostce.` };
  }
  try {
    // „1 * (…)” nadaje jednostce wartość; sama nazwa jest w math.js bez wartości.
    const j = M().evaluate(`1 * (${out.join(' ')})`);
    if (!j || !j.isUnit) return { ok: false, blad: 'Nie rozpoznaję tej jednostki.' };
    return { ok: true, jedn: j };
  } catch {
    return { ok: false, blad: 'Nie rozpoznaję tej jednostki.' };
  }
}

const pamiec = new Map();
/** Jednostka z pliku lekcji, np. „m/s^2”. */
export function jednostka(tekst) {
  if (!pamiec.has(tekst)) {
    const r = czytajJednostke(tekst);
    if (!r.ok) throw new Error(`Jednostka „${tekst}”: ${r.blad}`);
    pamiec.set(tekst, r.jedn);
  }
  return pamiec.get(tekst);
}

export const tenSamWymiar = (a, b) => a.equalBase(b);
/** Ile jednostek SI mieści się w tej jednostce, np. km/h → 0,2777… */
export const mnoznikSI = (j) => j.toSI().toNumeric();
export const przelicz = (w, z, na) => (w * mnoznikSI(z)) / mnoznikSI(na);

/** Zwraca { ok, w, jednostka? }. Przecinek i kropka znaczą to samo. */
export function czytajLiczbe(tekst) {
  let s = String(tekst ?? '').trim();
  if (!s) return { ok: false, blad: 'Wpisz liczbę.' };
  s = s.replace(/[−–—]/g, '-').replace(/^\+/, '').replace(/(\d)[\s\u00a0\u202f](?=\d{3}(\D|$))/g, '$1');
  const m = /^(-?\s*\d+(?:[.,]\d+)?)(?:\s*(?:[*·⋅×x]\s*10\s*\^?\s*\(?\s*(-?\d+|[⁻⁰¹²³⁴]+)\)?|[eE]\s*(-?\d+)))?\s*(.*)$/.exec(s);
  if (!m) return { ok: false, blad: 'To nie wygląda na liczbę. Wpisz np. 12,5.' };
  let w = Number(m[1].replace(/\s/g, '').replace(',', '.'));
  const wyk = m[2] !== undefined ? [...m[2]].map((c) => WYKLADNIKI[c] ?? c).join('') : m[3];
  if (wyk !== undefined) w *= 10 ** Number(wyk);
  const reszta = m[4].trim();
  if (reszta) {
    if (/^[A-Za-z]/.test(reszta)) return { ok: true, w, jednostka: reszta };
    return { ok: false, blad: 'To nie wygląda na liczbę. Wpisz np. 12,5.' };
  }
  return { ok: true, w };
}
