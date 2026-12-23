import { linia } from '../tekst.js';
import { RZYMSKIE } from '../rysunki/wykres.js';
import { lista } from './pomoc.js';

/** Odcinek można wskazać na wykresie albo przyciskiem. */
export default function odcinek(k, { rysunek, zadanie }) {
  const krzywe = () => [...rysunek().querySelectorAll('.krzywa')];
  const zaznacz = (i) => krzywe().forEach((x, n) => x.classList.toggle('wybrana', n === i));
  const l = lista(zadanie.rysunek.ruchy[0].odcinki.map((_, i) => linia(RZYMSKIE[i])), { klasa: 'opcje-rzad', zmiana: zaznacz });
  let gotowe = false;
  const ustaw = (i) => { if (gotowe || i === null) return; l.ustaw(i); zaznacz(i); for (const x of l.el.children) x.classList.remove('zla'); };
  return {
    el: l.el,
    odp: l.wybrana,
    ustaw,
    naWykresie: ustaw,
    popraw: () => l.zaznacz(l.wybrana(), 'zla'),
    koniec: () => { gotowe = true; zaznacz(k.dobry); l.zostaw(k.dobry); },
  };
}
