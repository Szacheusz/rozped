import { h } from '../dom.js';
import { linia } from '../tekst.js';

const osX = (y, x1 = 344) => [
  h('path', { class: 'os', d: `M12 ${y}H${x1}M${x1 - 7} ${y - 4}l7 4-7 4` }),
  h('text', { class: 'opis-osi', x: x1 + 3, y: y + 17, 'text-anchor': 'end' }, 'x'),
];

/** Tor z punktami na osi i strzałkami przemieszczeń. */
export function tor(r) {
  const x = [...r.punkty.map((p) => p.x), ...r.strzalki.flatMap((s) => [s.z, s.do])];
  const [a, b] = [Math.min(...x), Math.max(...x)];
  const X = (w) => 34 + ((w - a) / (b - a || 1)) * 278;
  const wys = 62 + 24 * r.strzalki.length;
  const y = wys - 32;
  return h('svg', { class: 'rysunek', viewBox: `0 0 360 ${wys}`, role: 'img', 'aria-label': `Oś x, punkty kolejno od lewej: ${[...r.punkty].sort((p, q) => p.x - q.x).map((p) => p.n).join(', ')}` },
    osX(y),
    r.strzalki.map((s, i) => {
      const [p, k] = [X(s.z), X(s.do)];
      const z = Math.sign(k - p) || 1;
      const ys = 18 + 24 * i;
      return [
        h('path', { class: 'przemieszczenie', d: `M${p} ${ys}H${k - 2 * z}M${k - 8 * z} ${ys - 5}l${8 * z} 5 ${-8 * z} 5` }),
        s.n && h('text', { class: 'liczba', x: (p + k) / 2, y: ys - 5, 'text-anchor': 'middle' }, s.n),
      ];
    }),
    r.punkty.map((p) => [h('circle', { class: 'punkt', cx: X(p.x), cy: y, r: 5 }), h('text', { class: 'nazwa', x: X(p.x), y: y + 21, 'text-anchor': 'middle' }, p.n)]));
}

/** Zdjęcie stroboskopowe: położenia w równych odstępach czasu. */
export function strobo(r) {
  const [a, b] = [Math.min(...r.x), Math.max(...r.x)];
  const X = (w) => 26 + ((w - a) / (b - a || 1)) * 294;
  return h('svg', { class: 'rysunek', viewBox: '0 0 360 78', role: 'img', 'aria-label': `Zdjęcie stroboskopowe. Położenia kolejnych klatek na osi x: ${r.x.map((w) => Math.round(w * 10) / 10).join('; ')}.` },
    osX(40),
    r.x.map((w, i) => [
      h('circle', { class: 'klatka', cx: X(w), cy: 40, r: 7, style: { opacity: 0.35 + (0.65 * i) / (r.x.length - 1) } }),
      h('text', { class: 'liczba', x: X(w), y: 65, 'text-anchor': 'middle' }, i + 1),
    ]),
    h('text', { class: 'liczba', x: 12, y: 17 }, 'numery klatek rosną z czasem'));
}

export const tabela = (r) => h('div', { class: 'tabela' }, h('table', null, r.wiersze.map((w) => h('tr', null, w.map((k, i) => h(i ? 'td' : 'th', i ? null : { scope: 'row' }, linia(k)))))));

// --- wektory ---

const CIALA = {
  auto: [['path', { d: 'M-34 12v-12q0-4 5-5l9-2 7-11h26l7 11 9 2q5 1 5 5v12z' }], ['circle', { cx: -19, cy: 13, r: 6 }], ['circle', { cx: 19, cy: 13, r: 6 }]],
  wozek: [['rect', { x: -30, y: -14, width: 60, height: 24, rx: 2 }], ['circle', { cx: -17, cy: 14, r: 5 }], ['circle', { cx: 17, cy: 14, r: 5 }]],
  pilka: [['circle', { cx: 0, cy: 0, r: 17 }]],
  winda: [['rect', { x: -20, y: -26, width: 40, height: 52, rx: 1 }], ['path', { d: 'M0-26v52' }]],
};
const KIER = { lewo: [-1, 0], prawo: [1, 0], gora: [0, -1], dol: [0, 1] };
export const NAPISY = { v: 'v', a: 'a', dx: 'Δx' };

/** Rysuje ciało i ustawione wektory; zwraca svg i funkcję odświeżającą. */
export function wektory(cialo, lista, pion) {
  const [w, wys] = pion ? [360, 190] : [360, 118];
  const [cx, cy] = [w / 2, pion ? wys / 2 : 52];
  const strzalki = h('g');
  const svg = h('svg', { class: 'rysunek rysunek-wektory', viewBox: `0 0 ${w} ${wys}`, role: 'img', 'aria-label': 'Ciało z wektorami. Kierunki ustawisz też przyciskami pod rysunkiem.' },
    !pion && osX(98),
    h('g', { class: 'cialo', transform: `translate(${cx} ${cy})` }, (CIALA[cialo] ?? CIALA.pilka).map(([t, a]) => h(t, a))),
    strzalki);
  const odswiez = (ust) => {
    strzalki.replaceChildren(...lista.map((s, i) => {
      const k = ust[s];
      const bok = (i - (lista.length - 1) / 2) * 24;
      const [x, y] = pion ? [cx + bok, cy] : [cx, cy + bok];
      const kl = `wektor wektor-${i}`;
      if (!k) return h('g', { class: `${kl} nieustawiony` }, h('circle', { cx: x, cy: y, r: 7 }));
      if (k === 'zero') return h('g', { class: kl }, h('circle', { class: 'zero', cx: x, cy: y, r: 5 }), h('text', { x: pion ? x + (i ? 12 : -12) : x + 12, y: pion ? y + 5 : y + (i ? 14 : -6), 'text-anchor': pion && !i ? 'end' : 'start' }, `${NAPISY[s] ?? s} = 0`));
      const [dx, dy] = KIER[k];
      const L = pion ? 72 : 112;
      const [kx, ky] = [x + dx * L, y + dy * L];
      return h('g', { class: kl },
        h('path', { d: `M${x} ${y}L${kx - dx * 4} ${ky - dy * 4}` }),
        h('path', { class: 'grot', d: `M${kx} ${ky}L${kx - dx * 13 - dy * 6} ${ky - dy * 13 - dx * 6}L${kx - dx * 13 + dy * 6} ${ky - dy * 13 + dx * 6}z` }),
        h('text', { x: kx + dx * 9 + (pion ? (i ? 11 : -11) : 0), y: ky + (pion ? 5 - dy * 6 : 5), 'text-anchor': dx < 0 || (pion && !i) ? 'end' : 'start' }, NAPISY[s] ?? s));
    }));
  };
  return { svg, odswiez, srodek: [cx, cy] };
}
