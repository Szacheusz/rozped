import { h } from '../dom.js';
import { liczbaPL, stalePL } from '../../rdzen/zapis.js';
import { uklad, ramka, przeciaganie } from '../rysunki/uklad.js';
import { zablokuj } from './pomoc.js';

/** Prosta najlepszego dopasowania: dwa końce, które przesuwa się w pionie. */
export default function prosta(k) {
  const u = uklad({ osX: k.osX, osY: k.osY, opisX: k.osX.opis, opisY: k.osY.opis });
  const krok = k.osY.maly / 5;
  const srodek = Math.round((k.osY.min + k.osY.max) / 2 / k.osY.maly) * k.osY.maly;
  const y = [srodek, srodek];
  const xk = [k.osX.min, k.osX.max];
  const warstwa = h('g');
  const jedn = /\[(.*)\]/.exec(k.osY.opis)?.[1] ?? '';
  const punkty = k.punkty.map(([x, w]) => [
    h('path', { class: 'niepewnosc', d: `M${u.X(x)} ${u.Y(w - k.du)}V${u.Y(w + k.du)}M${u.X(x) - 4} ${u.Y(w - k.du)}h8M${u.X(x) - 4} ${u.Y(w + k.du)}h8` }),
    h('circle', { class: 'punkt', cx: u.X(x), cy: u.Y(w), r: 2.6 })]);
  const svg = ramka(`Punkty pomiarowe: ${k.punkty.map(([x, w]) => `(${liczbaPL(x)}; ${liczbaPL(w)})`).join(', ')}. Końce prostej ustawisz też przyciskami.`, u.g, warstwa, punkty);
  svg.classList.add('rysunek-dotyk');
  const napisy = [0, 1].map(() => h('output', { class: 'wartosc wartosc-szeroka' }));
  const cyfr = Math.max(0, -Math.floor(Math.log10(krok) + 1e-9));
  const pokaz = () => {
    warstwa.replaceChildren(
      h('path', { class: 'krzywa krzywa-b', d: `M${u.X(xk[0])} ${u.Y(y[0])}L${u.X(xk[1])} ${u.Y(y[1])}` }),
      ...[0, 1].map((i) => h('circle', { class: 'uchwyt', cx: u.X(xk[i]), cy: u.Y(y[i]), r: 8 })));
    napisy.forEach((n, i) => { n.textContent = `${stalePL(y[i], cyfr)} ${jedn}`; });
  };
  const ustaw = (i, w) => { y[i] = Number(Math.min(k.osY.max, Math.max(k.osY.min, Math.round(w / krok) * krok)).toFixed(6)); pokaz(); };
  let akt = 0;
  przeciaganie(svg, (px, py, start) => { if (start) akt = px < (u.x0 + u.x1) / 2 ? 0 : 1; ustaw(akt, u.naY(py)); });
  pokaz();
  const el = h('div', { class: 'rysuj' }, svg, h('div', { class: 'stopnie' }, [0, 1].map((i) => h('div', { class: 'stopien stopien-szeroki', role: 'group', 'aria-label': i ? 'Prawy koniec prostej' : 'Lewy koniec prostej' },
    h('span', { class: 'numer-stopnia' }, `t = ${liczbaPL(xk[i])} s`),
    h('button', { type: 'button', class: 'klawisz', 'aria-label': 'Niżej', onclick: () => ustaw(i, y[i] - krok) }, '−'),
    napisy[i],
    h('button', { type: 'button', class: 'klawisz', 'aria-label': 'Wyżej', onclick: () => ustaw(i, y[i] + krok) }, '+')))));
  return {
    el,
    odp: () => [...y],
    ustaw: (o) => o.forEach((x, i) => ustaw(i, x)),
    popraw: () => {},
    koniec: (oc) => {
      // Dobra prosta ucznia zostaje; po dwóch próbach pojawia się wyliczona.
      if (!oc.ok) {
        const n = k.punkty.length;
        const [sx, sy] = [0, 1].map((i) => k.punkty.reduce((s, p) => s + p[i], 0) / n);
        const a = k.punkty.reduce((s, [x, w]) => s + (x - sx) * (w - sy), 0) / k.punkty.reduce((s, [x]) => s + (x - sx) ** 2, 0);
        ustaw(0, sy + a * (xk[0] - sx));
        ustaw(1, sy + a * (xk[1] - sx));
      }
      svg.classList.add('gotowe');
      zablokuj(el);
    },
  };
}
