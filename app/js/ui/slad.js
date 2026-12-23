// Ślad nauki jak na zdjęciu stroboskopowym: jedna klatka dziennie,
// a odstęp między klatkami jest tym większy, im więcej XP przybyło.

import { h } from './dom.js';
import { machG } from './mach.js';
import { slownie } from '../rdzen/dni.js';

export function slad(dni) {
  const W = 640;
  const maks = Math.max(200, ...dni.map((d) => d.xp));
  const start = 16;
  const koniec = W - 74;
  const krok = (koniec - start) / dni.length;
  let x = start;
  const klatki = dni.map((d) => { x += d.xp ? krok * (0.35 + 0.65 * Math.min(1, d.xp / maks)) : 0; return { ...d, x }; });
  const aktywne = klatki.filter((d) => d.xp > 0);
  const opis = aktywne.length ? `Nauka w ostatnich 14 dniach: ${aktywne.map((d) => `${slownie(d.dzien)} ${d.xp} XP`).join(', ')}.` : 'W ostatnich 14 dniach nie było nauki.';
  return h('svg', { class: 'slad', viewBox: `0 0 ${W} 64`, role: 'img', 'aria-label': opis },
    h('path', { class: 'os', d: `M4 52H${W - 6}M${W - 13} 48l7 4-7 4` }),
    aktywne.map((d, i) => h('circle', { class: 'klatka', cx: d.x, cy: 52, r: 5, style: { opacity: 0.3 + (0.7 * (i + 1)) / aktywne.length } }, h('title', null, `${slownie(d.dzien)}: ${d.xp} XP`))),
    h('g', { transform: `translate(${Math.min(x + (aktywne.length ? 4 : 0), W - 78)} 1) scale(0.93)` }, machG('zwykly')));
}
