// To, co zależy od urządzenia: dotyk, instalacja, wygaszanie ekranu.

import { h, podmien } from './dom.js';

export const dotyk = () => matchMedia('(pointer: coarse)').matches;
export const zainstalowana = () => matchMedia('(display-mode: standalone)').matches;

// --- instalacja ---

let zacheta = null; // zdarzenie Chrome, które pozwala pokazać okno instalacji
const odswiezane = new Set();
const powiadom = () => { for (const f of odswiezane) if (f() === false) odswiezane.delete(f); };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); zacheta = e; powiadom(); });
addEventListener('appinstalled', () => { zacheta = null; powiadom(); });

async function zainstaluj() {
  const z = zacheta;
  zacheta = null; // tego samego zdarzenia nie da się użyć dwa razy
  await z.prompt();
  powiadom();
}

/** Zachęta do instalacji. Z `zInstrukcja` pokazuje też drogę przez menu, gdy przeglądarka nie daje przycisku. */
export function instalacja({ zInstrukcja = false } = {}) {
  const el = h('section', { class: 'instalacja' });
  let byl = false;
  const rysuj = () => {
    if (byl && !el.isConnected) return false;
    byl = el.isConnected;
    el.hidden = zainstalowana() || !(zacheta || zInstrukcja);
    podmien(el, h('h2', null, 'Rozpęd jako aplikacja'),
      h('p', null, 'Własna ikona, pełny ekran i praca bez sieci. Zajmuje ok. 2 MB.'),
      zacheta
        ? h('div', { class: 'przyciski' }, h('button', { type: 'button', class: 'guzik guzik-lekki', onclick: zainstaluj }, 'Zainstaluj'))
        : h('p', { class: 'cicho' }, 'W Chrome otwórz menu ⋮ i wybierz „Zainstaluj aplikację” albo „Dodaj do ekranu głównego”.'));
    return true;
  };
  rysuj();
  odswiezane.add(rysuj);
  return el;
}

// --- ekran nie gaśnie, gdy ktoś liczy na kartce ---

const BEZCZYNNOSC = 5 * 60 * 1000;
let chce = false;
let blokada = null;
let zegar = 0;

function pusc() { blokada?.release().catch(() => {}); blokada = null; }

async function trzymaj() {
  clearTimeout(zegar);
  if (!chce || document.visibilityState !== 'visible') return;
  zegar = setTimeout(pusc, BEZCZYNNOSC);
  if (blokada && !blokada.released) return;
  try {
    const b = await navigator.wakeLock?.request('screen');
    if (chce) blokada = b; else b?.release().catch(() => {});
  } catch { /* np. tryb oszczędzania baterii; ekran zgaśnie jak zwykle */ }
}

export function niePrzygaszaj(tak) {
  chce = tak;
  if (tak) trzymaj(); else { clearTimeout(zegar); pusc(); }
}
for (const z of ['pointerdown', 'keydown']) addEventListener(z, trzymaj, { passive: true });
document.addEventListener('visibilitychange', trzymaj);
