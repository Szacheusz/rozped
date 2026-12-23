// Mach, ślimak z Rozpędu. Skorupa to spirala z łuków; nastrój zmienia
// tylko głowę i oczy, więc wszystkie pozy pasują do siebie.

import { h } from './dom.js';

const SPIRALA = 'M37 41.5a4.5 4.5 0 1 1 5-4.5c0 5.5-4 9.5-9.5 9.5S22 42 22 36s5-12 12.5-12S49 30 49 38.5';

const OPISY = { zwykly: 'Ślimak Mach', radosny: 'Ślimak Mach się cieszy', schowany: 'Ślimak Mach schował się w skorupie', mysli: 'Ślimak Mach się zastanawia' };

function glowa(nastroj) {
  if (nastroj === 'schowany') {
    return [
      h('path', { class: 'mach-cialo', d: 'M9 54c0-3 3-5 7-5h36c4 0 7 2 7 5z' }),
      h('circle', { class: 'mach-oko', cx: 57, cy: 47.5, r: 1.7 }),
      h('circle', { class: 'mach-oko', cx: 62, cy: 47.5, r: 1.7 }),
    ];
  }
  const y = nastroj === 'radosny' ? 13 : 17;
  const dx = nastroj === 'mysli' ? 3 : 0;
  return [
    h('path', { class: 'mach-cialo', d: 'M6 54c5-1 7-6 14-6h26c6 0 9-3 10-9l1-6c1-5 13-5 13 2 0 11-5 19-14 19z' }),
    h('path', { class: 'mach-czulek', d: `M61 31 ${58 + dx} ${y + 2}M66 31 ${69 + dx} ${y + 2}` }),
    h('circle', { class: 'mach-galka', cx: 58 + dx, cy: y, r: 3.4 }),
    h('circle', { class: 'mach-galka', cx: 69 + dx, cy: y, r: 3.4 }),
    nastroj === 'radosny'
      ? h('path', { class: 'mach-usta', d: `M56.2 ${y + 0.6}q1.8-2.4 3.6 0M67.2 ${y + 0.6}q1.8-2.4 3.6 0` })
      : [h('circle', { class: 'mach-oko', cx: 59 + dx, cy: y, r: 1.5 }), h('circle', { class: 'mach-oko', cx: 70 + dx, cy: y, r: 1.5 })],
    h('path', { class: 'mach-usta', d: nastroj === 'radosny' ? 'M61 40q3.5 4 7-.5' : nastroj === 'mysli' ? 'M63 41.5h4' : 'M62 41q2.5 2 5 0' }),
  ];
}

/** Sam rysunek w układzie 76×58; do wstawienia w większy SVG. */
export function machG(nastroj = 'zwykly') {
  return h('g', { class: `mach mach-${nastroj}` },
    glowa(nastroj),
    h('circle', { class: 'mach-skorupa', cx: 34, cy: 34, r: 17 }),
    h('path', { class: 'mach-spirala', d: SPIRALA }));
}

export const mach = (nastroj = 'zwykly', klasa = '') => h('svg', { class: `mach-svg ${klasa}`, viewBox: '0 6 76 50', role: 'img', 'aria-label': OPISY[nastroj] }, machG(nastroj));
