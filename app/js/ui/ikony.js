import { h } from './dom.js';

const KSZTALTY = {
  mapa: ['M4 19 9 13 14 15 20 5', 'M4 19h.01M9 13h.01M14 15h.01M20 5h.01'],
  powtorka: ['M4 12a8 8 0 0 1 14-5.3L20 9', 'M20 4v5h-5', 'M20 12a8 8 0 0 1-14 5.3L4 15', 'M4 20v-5h5'],
  postepy: ['M4 20V4', 'M4 20h16', 'M8 16v-4', 'M13 16V7', 'M18 16v-6'],
  zamknij: ['M6 6l12 12', 'M18 6 6 18'],
  klodka: ['M6 11h12v9H6z', 'M9 11V8a3 3 0 0 1 6 0v3'],
  ok: ['M5 12.5l4.5 4.5L19 7'],
  karta: ['M5 4h14v16H5z', 'M8 9h8', 'M8 13h8', 'M8 17h4'],
  uwaga: ['M12 7v6', 'M12 17h.01', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z'],
  plik: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'],
  wyslij: ['M4 12v7h16v-7', 'M12 15V4', 'M8 8l4-4 4 4'],
  wczytaj: ['M12 16V5', 'M7 10l5-5 5 5', 'M5 20h14'],
};

export const ikona = (n, klasa = '') => h('svg', { class: `ikona ${klasa}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, KSZTALTY[n].map((d) => h('path', { d })));
