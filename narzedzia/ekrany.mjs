// Zrzuty do okna instalacji na Androidzie (pole „screenshots” w manifeście). Potrzebny Firefox.
// Użycie: node narzedzia/ekrany.mjs

import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { launchFirefox } from '../testy/przegladarka/bidi.mjs';
import { serwer } from '../testy/przegladarka/serwer.mjs';

const CEL = new URL('../app/ekrany/', import.meta.url).pathname;
mkdirSync(CEL, { recursive: true });
const kat = mkdtempSync(`${process.env.CLAUDE_JOB_DIR ? `${process.env.CLAUDE_JOB_DIR}/tmp` : tmpdir()}/rozped-ekrany-`);
const s = await serwer(0);
const f = await (await launchFirefox({ profileDir: `${kat}/profil`, port: 9363, downloadDir: kat, prefs: { 'ui.primaryPointerCapabilities': 1, 'ui.allPointerCapabilities': 1 } })).init();
const spij = (ms) => new Promise((r) => setTimeout(r, ms));
const zdjecie = async (n) => { await f.eval('async () => { await document.fonts.ready; }'); await f.screenshot(`${CEL}${n}.png`, 'viewport'); };
try {
  await f.viewport(390, 800, 2);
  await f.navigate(`${s.adres}/`);
  await spij(1200);
  await zdjecie('mapa');
  for (const [n, id, wzor] of [['zadanie', 'kin-3-1-g1'], ['wzor', 'kin-2-3-x1', '√(2*s/a)']]) {
    await f.eval(`(id) => { localStorage.setItem('rozped-sesja', JSON.stringify({ klucz: id.slice(0, 7), dzien: new Date().toLocaleDateString('sv'), plan: [0, 1, 2, 3, 4, 5].map(() => ({ id, lekcja: id.slice(0, 7), obce: false, ziarno: 1 })), nr: 2, wyniki: [] })); location.hash = '#/'; }`, id);
    await spij(150);
    await f.eval('(id) => { location.hash = `#/lekcja/${id.slice(0, 7)}`; }', id);
    await spij(300);
    if (wzor) await f.eval('(t) => { const x = document.querySelector(".pole-wzor"); x.value = t; x.dispatchEvent(new Event("input")); }', wzor);
    await zdjecie(n);
  }
} finally { await f.close(); s.stop(); }
