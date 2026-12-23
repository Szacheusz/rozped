import dane from './dane.js';
import liczba from './liczba.js';
import wyrazenie from './wyrazenie.js';
import wybor from './wybor.js';
import linia from './linia.js';
import odcinek from './odcinek.js';
import wektory from './wektory.js';
import rysuj from './rysuj.js';
import prosta from './prosta.js';

/**
 * Każdy krok zwraca:
 *   el      – element z polami odpowiedzi,
 *   odp()   – odpowiedź w postaci dla rdzen/ocena.js,
 *   ustaw(odp) – wpisanie odpowiedzi po powrocie do przerwanego zadania,
 *   popraw(ocena) – oznaczenie błędów przed drugą próbą,
 *   koniec(ocena) – poprawna odpowiedź i blokada pól,
 *   fokus() – opcjonalnie: pierwsze pole.
 */
export const KROKI = { dane, liczba, wyrazenie, wybor, linia, odcinek, wektory, rysuj, prosta };

export const PYTANIA = {
  dane: 'Zapisz dane w SI.', liczba: 'Podaj wynik z jednostką.', wyrazenie: 'Wpisz przekształcony wzór.',
  wektory: 'Przeciągnij wektory albo wybierz ich kierunki.',
};
