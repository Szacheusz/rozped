// Tworzy DO-RECENZJI.md: teksty, których skrypt w Pythonie nie potrafi sprawdzić.
// Użycie: node narzedzia/recenzja.mjs

import '../testy/wczytaj_math.mjs';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { przygotuj } from '../app/js/rdzen/cwiczenie.js';

const KAT = new URL('../app/tresc/kinematyka/', import.meta.url);
const out = [
  '# Teksty do recenzji',
  '',
  'Plik tworzony przez `node narzedzia/recenzja.mjs`. **Zawiera odpowiedzi**, więc najlepiej, żeby przeczytał go ktoś inny',
  'niż osoba, która uczy się z aplikacji, np. nauczyciel fizyki.',
  '',
  'Liczby, wzory, przekształcenia, wektory i wykresy sprawdza `npm run zadania`. Tutaj są wprowadzenia, pytania pojęciowe',
  'i uzasadnienia. Znak **[+]** to odpowiedź uznawana za poprawną. Po strzałce jest wskazówka po błędnym wyborze.',
];

function opcja(o) {
  const t = o.t || '(wykres)';
  if (o.ok) return `  - **[+]** ${t}`;
  return o.wsk ? `  - ${t} → ${o.wsk}` : `  - ${t}`;
}

for (const plik of readdirSync(KAT).sort()) {
  const l = JSON.parse(readFileSync(new URL(plik, KAT)));
  out.push('', `## ${l.nr} ${l.tytul}`, '');
  for (const w of l.wprowadzenie) {
    const czesci = [w.tytul, w.wzor ? `$${w.wzor}$` : '', w.tekst].flat().filter(Boolean);
    out.push(`- *Wprowadzenie:* ${czesci.join(' | ')}`);
  }
  for (const c of l.cwiczenia) {
    const widziane = new Set();
    for (let ziarno = 1; ziarno <= 60; ziarno++) {
      const z = przygotuj(c, ziarno);
      const wariant = z.wariant ?? 0;
      if (widziane.has(wariant)) continue;
      widziane.add(wariant);
      const kroki = z.kroki.filter((k) => k.rodzaj === 'wybor' && k.opcje.some((o) => o.t || o.wsk));
      const slowne = ['pojeciowe', 'wektory', 'wykres'].includes(z.typ);
      if (!kroki.length && !slowne) continue;
      out.push(`- \`${c.id}\` ${z.tresc}`);
      for (const k of kroki) {
        if (k.pytanie) out.push(`  - *${k.pytanie}*`);
        for (const o of k.opcje) out.push(opcja(o));
      }
      if (slowne) out.push(`  - Rozwiązanie: ${z.rozwiazanie.join(' ')}`);
    }
  }
}

writeFileSync(new URL('../DO-RECENZJI.md', import.meta.url), `${out.join('\n')}\n`);
console.log(`DO-RECENZJI.md: ${out.length} wierszy`);
