// „Czy rząd wielkości ma sens?” – wpisany wynik zestawiony z czymś znanym.
// Liczy się wynik ucznia, nie klucz, więc podpowiedź niczego nie zdradza.

import { jednostka, tenSamWymiar, mnoznikSI, czytajJednostke, czytajLiczbe } from './jednostki.js';
import { liczbaPL } from './zapis.js';

const WZORCE = [
  ['m', [[0.0008, 'grubość karty płatniczej'], [0.15, 'długość długopisu'], [1.7, 'wzrost człowieka'], [4.5, 'długość samochodu'], [12, 'długość autobusu'], [105, 'długość boiska piłkarskiego'], [1000, 'kwadrans spaceru (1 km)'], [350000, 'droga z Wrocławia do Warszawy'], [40000000, 'obwód Ziemi']]],
  ['m/s', [[0.01, 'prędkość ślimaka'], [1.4, 'prędkość pieszego'], [5.5, 'prędkość roweru'], [10, 'prędkość sprintera'], [13.9, 'prędkość auta w mieście (50 km/h)'], [38.9, 'prędkość auta na autostradzie (140 km/h)'], [250, 'prędkość samolotu pasażerskiego'], [340, 'prędkość dźwięku'], [7900, 'prędkość satelity']]],
  ['m/s^2', [[1, 'przyspieszenie windy'], [3, 'przyspieszenie auta ruszającego dynamicznie'], [8, 'opóźnienie auta przy hamowaniu awaryjnym'], [9.81, 'przyspieszenie ziemskie'], [50, 'przeciążenie w myśliwcu']]],
  ['s', [[0.2, 'mrugnięcie okiem'], [1, 'jedna sekunda'], [10, 'bieg na 100 m'], [180, 'piosenka'], [2700, 'lekcja w szkole'], [86400, 'doba']]],
];

export function porownaj(odp) {
  const l = czytajLiczbe(odp.liczba);
  if (!l.ok || l.w === 0) return null;
  const j = czytajJednostke(String(odp.jednostka ?? '').trim() || l.jednostka || '');
  if (!j.ok) return null;
  const w = WZORCE.find(([u]) => tenSamWymiar(jednostka(u), j.jedn));
  if (!w) return null;
  const x = Math.abs(l.w) * mnoznikSI(j.jedn);
  const [ile, co] = w[1].reduce((a, b) => (Math.abs(Math.log(x / b[0])) < Math.abs(Math.log(x / a[0])) ? b : a));
  const q = x / ile;
  if (q > 0.8 && q < 1.25) return `To mniej więcej tyle, co ${co}.`;
  const razy = (n) => (n < 10 ? liczbaPL(Math.round(n * 2) / 2) : liczbaPL(Number(n.toPrecision(2))));
  return q > 1 ? `To ok. ${razy(q)} razy więcej niż ${co}.` : `To ok. ${razy(1 / q)} razy mniej niż ${co}.`;
}
