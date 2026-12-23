import { h } from '../dom.js';
import { linia } from '../tekst.js';
import { wykres } from './wykres.js';
import { tor, strobo, tabela } from './inne.js';

const RYSUJ = { wykres, tor, strobo, tabela };

export function rysunekEl(r, opcje) {
  return h('figure', { class: 'figura' }, RYSUJ[r.typ](r, opcje), r.podpis && h('figcaption', null, linia(r.podpis)));
}
