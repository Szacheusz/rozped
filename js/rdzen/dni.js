// Dni jako napisy „RRRR-MM-DD” czasu lokalnego. Porównują się alfabetycznie.

const dwie = (n) => String(n).padStart(2, '0');
export const dzienZ = (d) => `${d.getFullYear()}-${dwie(d.getMonth() + 1)}-${dwie(d.getDate())}`;
const naDate = (s) => { const [r, m, d] = s.split('-').map(Number); return new Date(r, m - 1, d, 12); };
export function dodajDni(s, n) { const d = naDate(s); d.setDate(d.getDate() + n); return dzienZ(d); }
export const roznicaDni = (a, b) => Math.round((naDate(b) - naDate(a)) / 86400000);

const MIES = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
export const slownie = (s) => { const d = naDate(s); return `${d.getDate()} ${MIES[d.getMonth()]}`; };
export function poniedzialek(s) { const d = naDate(s); return dodajDni(s, -((d.getDay() + 6) % 7)); }

/** Seria: jeden dzień przerwy na 7 dni jej nie zrywa. */
export function seria(dni, dzis) {
  let d = dni.has(dzis) ? dzis : dodajDni(dzis, -1);
  let ile = 0;
  let odPrzerwy = 7;
  while (true) {
    if (dni.has(d)) { ile++; odPrzerwy++; } else if (odPrzerwy >= 7 && dni.has(dodajDni(d, -1))) odPrzerwy = 1; else return ile;
    d = dodajDni(d, -1);
  }
}
