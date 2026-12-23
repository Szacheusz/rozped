import { linia } from '../tekst.js';
import { wykres } from '../rysunki/wykres.js';
import { lista } from './pomoc.js';

export default function wybor(k) {
  const zWykresem = k.opcje.some((o) => o.wykres);
  const l = lista(k.opcje.map((o) => (o.wykres ? wykres(o.wykres) : linia(o.t))), { klasa: zWykresem ? 'opcje-wykresy' : '' });
  return {
    el: l.el,
    odp: l.wybrana,
    ustaw: l.ustaw,
    popraw: () => l.zaznacz(l.wybrana(), 'zla'),
    koniec: () => l.zostaw(k.opcje.findIndex((o) => o.ok)),
  };
}
