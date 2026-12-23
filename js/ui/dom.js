// h(): budowanie DOM bez innerHTML. Tekst zawsze trafia przez textContent.

const SVG_NS = 'http://www.w3.org/2000/svg';
const SVG = new Set(['svg', 'path', 'circle', 'line', 'rect', 'polyline', 'polygon', 'g', 'text', 'tspan', 'title', 'ellipse']);

export function h(tag, props, ...dzieci) {
  const svg = SVG.has(tag);
  const el = svg ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.setAttribute('class', Array.isArray(v) ? v.filter(Boolean).join(' ') : v);
    else if (k === 'style' && typeof v === 'object') for (const [n, w] of Object.entries(v)) el.style.setProperty(n, w);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  dodaj(el, dzieci);
  return el;
}

export function dodaj(el, dzieci) {
  for (const c of dzieci) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) dodaj(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

export const podmien = (el, ...dzieci) => { el.replaceChildren(); return dodaj(el, dzieci); };
export const spokojnie = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const liczebnik = (n, jeden, dwa, piec) => {
  const d = n % 10;
  const s = n % 100;
  return n === 1 ? jeden : d >= 2 && d <= 4 && (s < 12 || s > 14) ? dwa : piec;
};
