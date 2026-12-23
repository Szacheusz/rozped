// Wypisywanie liczb i jednostek po polsku: zwykły tekst i KaTeX.

const NBSP = '\u00a0';
const POTEGI = { 1: '¹', 2: '²', 3: '³', '-': '⁻' };

/** Dokładna liczba zostaje dokładna, długa jest skracana do 3 cyfr znaczących. */
export function zaokraglij(x) {
  if (x === 0) return { t: '0', dokladna: true };
  const w = Number(x.toPrecision(9));
  const cyfry = String(Math.abs(w)).replace('.', '').replace(/^0+/, '');
  if (!String(w).includes('e') && (Number.isInteger(w) ? Math.abs(w) < 1e7 : cyfry.length <= 4)) return { t: String(w), dokladna: true };
  let r = Number(x.toPrecision(3));
  if (Math.abs(r) >= 1000) r = Math.round(x);
  return { t: String(r), dokladna: false };
}

function ubierz(t, tex) {
  let [c, u] = t.replace('-', '').split('.');
  if (c.length > 4) c = c.replace(/\B(?=(\d{3})+(?!\d))/g, tex ? '\\,' : NBSP);
  const minus = t.startsWith('-') ? (tex ? '-' : '−') : '';
  return `${minus}${c}${u ? (tex ? '{,}' : ',') + u : ''}`;
}

export const liczbaPL = (x, tex = false) => ubierz(zaokraglij(x).t, tex);
export const stalePL = (x, n, tex = false) => ubierz(x.toFixed(n), tex);

export function jednostkaPL(j, tex = false) {
  if (!j) return '';
  if (j === '%') return tex ? '\\,\\%' : '%';
  if (tex) return `\\,\\mathrm{${j.replace(/\*/g, '\\cdot ')}}`;
  return NBSP + j.replace(/\*/g, '·').replace(/\^(-?\d)/g, (_, p) => [...p].map((c) => POTEGI[c]).join(''));
}

/** Podstawia {{nazwa}} i {{nazwa:sposób}}; wewnątrz $…$ wypisuje KaTeX. */
export function podstaw(tekst, wartosci) {
  return String(tekst).split('$').map((cz, i) => cz.replace(/\{\{([A-Za-z0-9_]+)(?::([a-z0-9]+))?\}\}/g, (_, n, sposob) => {
    const v = Object.hasOwn(wartosci, n) ? wartosci[n] : null;
    if (!v) throw new Error(`Nieznany znacznik {{${n}}}`);
    if (typeof v.w === 'string') return v.w;
    const tex = i % 2 === 1;
    const j = jednostkaPL(v.j, tex);
    const rel = zaokraglij(v.w).dokladna ? '=' : tex ? '\\approx' : '≈';
    switch (sposob) {
      case undefined: return liczbaPL(v.w, tex) + j;
      case 'n': return liczbaPL(v.w, tex);
      case 'm': return liczbaPL(Math.abs(v.w), tex) + j;
      case 'z': return v.w < 0 ? `(${liczbaPL(v.w, tex)})` : liczbaPL(v.w, tex);
      case 'r': return `${rel} ${liczbaPL(v.w, tex)}${j}`;
      case 'rn': return `${rel} ${liczbaPL(v.w, tex)}`;
      default: {
        const f = /^f(\d)$/.exec(sposob);
        if (!f) throw new Error(`Nieznany sposób zapisu {{${n}:${sposob}}}`);
        return stalePL(v.w, Number(f[1]), tex);
      }
    }
  })).join('$');
}
