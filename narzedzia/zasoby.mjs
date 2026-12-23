// Tworzy app/zasoby.js: listę plików do pracy offline i wersję z ich skrótu.
// Uruchom po każdej zmianie w app/ (npm run zasoby). Pilnuje tego test.
// Z opcją --sprawdz tylko porównuje i zwraca błąd, gdy lista jest nieaktualna.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const APP = new URL('../app/', import.meta.url);
const POMIN = /^(sw\.js|zasoby\.js)$|LICENSE|\.map$|(^|\/)\.|^ekrany\//;

const pliki = readdirSync(APP, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile())
  .map((d) => `${d.parentPath}/${d.name}`.slice(APP.pathname.length).replace(/^\/+/, ''))
  .filter((p) => !POMIN.test(p))
  .sort();

const skrot = createHash('sha256');
for (const p of pliki) skrot.update(p).update('\0').update(readFileSync(new URL(p, APP)));
const tresc = `// Plik tworzony przez narzedzia/zasoby.mjs. Nie edytuj ręcznie.
self.ZASOBY = ${JSON.stringify({ wersja: skrot.digest('hex').slice(0, 12), pliki }, null, 1)};
`;

const cel = new URL('zasoby.js', APP);
if (process.argv.includes('--sprawdz')) {
  let jest = '';
  try { jest = readFileSync(cel, 'utf8'); } catch { /* pliku jeszcze nie ma */ }
  if (jest !== tresc) { console.error('app/zasoby.js jest nieaktualny. Uruchom: npm run zasoby'); process.exit(1); }
} else {
  writeFileSync(cel, tresc);
  console.log(`app/zasoby.js: ${pliki.length} plików`);
}
