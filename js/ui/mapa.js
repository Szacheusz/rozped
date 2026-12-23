// Mapa: odstępy lekcji na torze pokazują ruch, którego temat uczy.
// Oś czasu biegnie w dół. Temat 1: równe odstępy. Temat 2: coraz większe.
// Temat 3: odchylenie w prawo to prędkość z wykresu v(t).

import { h, liczebnik } from './dom.js';
import { ikona } from './ikony.js';
import { mach } from './mach.js';
import { slad } from './slad.js';
import { slad as danySlad } from '../rdzen/statystyka.js';
import { seria } from '../rdzen/dni.js';
import { ileZaleglych } from '../rdzen/sesja.js';
import { xpZa } from '../rdzen/przebieg.js';
import * as dziennik from '../dane/dziennik.js';
import { przerwana } from '../dane/przerwana.js';
import { instalacja } from './telefon.js';

const TORY = {
  jednostajny: { y: [0, 74, 148, 222, 296], x: [0, 0, 0, 0, 0] },
  przyspieszony: { y: [0, 56, 122, 202, 296], x: [0, 0, 0, 0, 0] },
  wykres: { y: [0, 74, 148, 222, 296], x: [0, 34, 68, 68, 12] },
};

/** Sześć kratek: ostatnia ocena każdego zadania z lekcji. */
function kratki(l, oceny) {
  const st = l.cwiczenia.map((c) => { const q = oceny.get(c.id); return !q ? '' : q >= 4 ? 'pelna' : q === 3 ? 'pol' : 'slaba'; });
  const pelne = st.filter((x) => x === 'pelna').length;
  return h('span', { class: 'kratki', role: 'img', 'aria-label': `opanowane ${pelne} z ${st.length} zadań` }, st.map((x) => h('span', { class: x })));
}

function tor(temat, katalog, { stan, oceny, polecana }) {
  const t = TORY[temat.tor];
  const lekcje = temat.lekcje.map((id) => katalog.lekcja(id));
  const cx = (i) => 26 + t.x[i];
  const cy = (i) => 30 + t.y[i];
  return h('section', { class: 'temat' },
    h('h3', null, temat.nazwa),
    h('div', { class: 'tor', style: { height: `${cy(4) + 34}px` } },
      h('svg', { class: 'tor-linia', width: 120, height: cy(4) + 34, 'aria-hidden': 'true' },
        lekcje.slice(1).map((l, i) => h('path', { class: stan.lekcje.has(lekcje[i].id) ? 'przebyta' : '', d: `M${cx(i)} ${cy(i)}L${cx(i + 1)} ${cy(i + 1)}` }))),
      h('ol', null, lekcje.map((l, i) => {
        const zrobiona = stan.lekcje.has(l.id);
        const tu = l.id === polecana?.id;
        return h('li', { style: { top: `${cy(i) - 26}px`, left: `${cx(i) - 26}px` } },
          h('a', { class: ['stacja', zrobiona && 'zrobiona', tu && 'polecana'], href: `#/lekcja/${l.id}` },
            h('span', { class: 'wezel' }, tu ? mach('zwykly') : zrobiona ? ikona('ok') : l.nr),
            h('span', { class: 'stacja-opis' }, h('span', { class: 'stacja-tytul' }, l.tytul), kratki(l, oceny), zrobiona && h('span', { class: 'ukryty' }, 'ukończona'))));
      }))));
}

export function ekranMapy({ katalog }) {
  const stan = dziennik.pobierzStan();
  const dzis = dziennik.dzis();
  const oceny = new Map(stan.wyniki.map((w) => [w.cw, w.q]));
  const polecana = katalog.lekcje.find((l) => !stan.lekcje.has(l.id));
  const zalegle = ileZaleglych(katalog, stan, dzis);
  const s = seria(stan.dni, dzis);
  const kin = katalog.dzialy.find((d) => d.status === 'otwarty');
  const nazwa = (id) => katalog.dzialy.find((d) => d.id === id).nazwa;
  const trwa = przerwana(katalog);
  const zostalo = trwa && trwa.plan.length - trwa.nr;
  const dokoncz = trwa && h('a', { class: 'guzik', href: trwa.klucz === 'powtorka' ? '#/powtorka' : `#/lekcja/${trwa.klucz}` },
    `Dokończ ${trwa.klucz === 'powtorka' ? 'powtórkę' : `lekcję ${katalog.lekcja(trwa.klucz).nr}`} (${liczebnik(zostalo, 'zostało', 'zostały', 'zostało')} ${zostalo} ${liczebnik(zostalo, 'zadanie', 'zadania', 'zadań')})`);
  const powtorka = stan.karty.size > 0 && trwa?.klucz !== 'powtorka' && h('a', { class: ['guzik', (trwa || (polecana && zalegle < 8)) && 'guzik-lekki'], href: '#/powtorka' }, zalegle ? `Powtórka: ${zalegle} ${liczebnik(zalegle, 'zadanie', 'zadania', 'zadań')}` : 'Powtórka na zapas');
  return h('main', { class: 'mapa' },
    h('section', { class: 'dzis' },
      h('h1', null, stan.xp ? 'Twój ruch w ostatnich 14 dniach' : 'Mach czeka na start'),
      slad(danySlad(stan, dzis, 14, xpZa)),
      h('p', { class: 'dzis-opis' }, stan.xp
        ? [h('strong', null, `${s} ${liczebnik(s, 'dzień', 'dni', 'dni')}`), ' serii, ', h('strong', null, `${stan.xp} XP`), '. Im więcej nauki danego dnia, tym dłuższy odstęp między śladami.']
        : 'Każdy dzień nauki zostawi ślad na osi, jak klatka na zdjęciu stroboskopowym. Lekcja trwa 5–10 minut.'),
      h('div', { class: 'przyciski' },
        dokoncz,
        polecana && trwa?.klucz !== polecana.id && h('a', { class: ['guzik', (trwa || zalegle >= 8) && 'guzik-lekki'], href: `#/lekcja/${polecana.id}` }, `Lekcja ${polecana.nr}: ${polecana.tytul}`),
        powtorka)),
    instalacja(),
    h('section', { class: 'dzial' },
      h('h2', null, kin.nazwa),
      h('p', { class: 'cicho' }, 'Kolejność jest zalecana, ale każdą lekcję można otworzyć od razu. Kratki pokazują opanowane zadania.'),
      h('div', { class: 'tematy' }, kin.tematy.map((t) => tor(t, katalog, { stan, oceny, polecana }))),
      h('p', { class: 'zamkniete-tematy' }, ikona('klodka'), `Następne tematy w tym dziale: ${kin.wkrotce.join(', ')}.`)),
    h('section', { class: 'dzialy' },
      h('h2', null, 'Pozostałe działy'),
      h('p', { class: 'cicho' }, 'Zablokowane w tej wersji. Pod nazwą jest to, co trzeba umieć wcześniej.'),
      h('ul', null, katalog.dzialy.filter((d) => d !== kin).map((d) => h('li', null, ikona('klodka'),
        h('div', null, h('span', { class: 'dzial-nazwa' }, d.nazwa), h('span', { class: 'cicho' }, [...d.najpierw.map(nazwa), ...d.matematyka].join(', '))))))));
}
