import { linia as tekst } from '../tekst.js';
import { lista } from './pomoc.js';

export default function linia(k) {
  const l = lista(k.linie.map((t) => tekst(t)), { klasa: 'zeszyt' });
  return {
    el: l.el,
    odp: l.wybrana,
    ustaw: l.ustaw,
    popraw: () => l.zaznacz(l.wybrana(), 'zla'),
    koniec: () => { l.ustaw(k.bledna); l.zaznacz(k.bledna, 'skreslona'); for (const x of l.el.querySelectorAll('input')) x.disabled = true; l.el.classList.add('gotowe'); },
  };
}
