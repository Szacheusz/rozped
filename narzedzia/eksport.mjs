// Wypisuje warianty zadań (JSON, jeden na linię) policzone tym samym silnikiem,
// który działa w aplikacji. Czyta je sprawdz_zadania.py.
// Użycie: node narzedzia/eksport.mjs [liczba wariantów] [katalog lekcji]

import '../testy/wczytaj_math.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { przygotuj } from '../app/js/rdzen/cwiczenie.js';

const ILE = Number(process.argv[2] ?? 200);
const KATALOG = process.argv[3] ?? new URL('../app/tresc/kinematyka', import.meta.url).pathname;

for (const plik of readdirSync(KATALOG).filter((f) => f.endsWith('.json')).sort()) {
  const lekcja = JSON.parse(readFileSync(join(KATALOG, plik), 'utf8'));
  for (const cw of lekcja.cwiczenia) {
    for (let i = 0; i < ILE; i++) {
      let w;
      try { w = { lekcja: lekcja.id, ...przygotuj(cw, 1000 + i * 7) }; } catch (e) { w = { lekcja: lekcja.id, id: cw.id, blad: e.message }; }
      process.stdout.write(JSON.stringify(w) + '\n');
      if (w.blad) break;
    }
  }
}
