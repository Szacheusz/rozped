// Rysuje ikony aplikacji z tej samej maskotki co interfejs (potrzebny Firefox).
// Użycie: node narzedzia/ikony.mjs

import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { launchFirefox } from '../testy/przegladarka/bidi.mjs';
import { serwer } from '../testy/przegladarka/serwer.mjs';

const IKONY = new URL('../app/ikony/', import.meta.url).pathname;
const kat = mkdtempSync(`${process.env.CLAUDE_JOB_DIR ? `${process.env.CLAUDE_JOB_DIR}/tmp` : tmpdir()}/rozped-ikony-`);
const s = await serwer(0);
const f = await (await launchFirefox({ profileDir: `${kat}/profil`, port: 9361, downloadDir: kat })).init();
try {
  await f.navigate(`${s.adres}/`);
  const svg = await f.eval(`async (adres) => {
    const { mach } = await import(adres + '/js/ui/mach.js');
    const m = mach('zwykly');
    const K = { 'mach-cialo': 'fill:#f3cf9a', 'mach-skorupa': 'fill:#ef7a3c', 'mach-spirala': 'fill:none;stroke:#7e2c08;stroke-width:2.6;stroke-linecap:round', 'mach-czulek': 'fill:none;stroke:#f3cf9a;stroke-width:3;stroke-linecap:round', 'mach-galka': 'fill:#fff', 'mach-oko': 'fill:#14213d', 'mach-usta': 'fill:none;stroke:#14213d;stroke-width:1.6;stroke-linecap:round' };
    for (const e of m.querySelectorAll('[class]')) { const k = e.getAttribute('class'); if (K[k]) e.setAttribute('style', K[k]); e.removeAttribute('class'); }
    return new XMLSerializer().serializeToString(m.querySelector('g')).replace(/ xmlns="[^"]*"/, '');
  }`, s.adres);
  const ikona = (skala, r) => {
    const linie = Array.from({ length: 7 }, (_, i) => 64 * (i + 1)).map((x) => `M${x} 0V512M0 ${x}H512`).join('');
    const w = 76 * skala;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${r}" fill="#14213d"/><path d="${linie}" stroke="#263a66" stroke-width="3"/><g transform="translate(${(512 - w) / 2} ${256 - 33 * skala}) scale(${skala})">${svg}</g></svg>`;
  };
  const rysuj = async (nazwa, kod, bok) => {
    await f.viewport(bok, bok);
    await f.navigate(`data:text/html,${encodeURIComponent(`<body style="margin:0;background:transparent"><img style="display:block;width:100vw" src="data:image/svg+xml,${encodeURIComponent(kod)}">`)}`);
    await f.screenshot(IKONY + nazwa);
  };
  writeFileSync(`${IKONY}ikona.svg`, ikona(5.6, 96));
  await rysuj('ikona-192.png', ikona(5.6, 0), 192);
  await rysuj('ikona-512.png', ikona(5.6, 0), 512);
  await rysuj('ikona-maska-512.png', ikona(4.3, 0), 512);
} finally { await f.close(); s.stop(); }
