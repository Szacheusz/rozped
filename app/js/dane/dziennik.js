// Stan aplikacji w pamięci: dziennik + to, co z niego wynika.

import { stanZ, nowe } from '../rdzen/dziennik.js';
import { dzienZ } from '../rdzen/dni.js';
import * as baza from './baza.js';

let zdarzenia = [];
let stan = stanZ([]);
let blad = null;

export const pobierzStan = () => stan;
export const pobierzZdarzenia = () => zdarzenia;
export const bladZapisu = () => blad;
export const dzis = () => dzienZ(new Date());

export async function wczytaj() {
  try { zdarzenia = await baza.wczytaj(); } catch (e) { blad = e.message || String(e); }
  stan = stanZ(zdarzenia);
}

const noweId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

async function dolacz(lista) {
  zdarzenia = [...zdarzenia, ...lista];
  stan = stanZ(zdarzenia);
  try { await baza.dopisz(lista); blad = null; } catch (e) { blad = e.message || String(e); }
}

export async function zapisz(z) {
  const pelne = { id: noweId(), czas: Date.now(), dzien: dzis(), ...z };
  await dolacz([pelne]);
  return pelne;
}

/** Import: dopisuje brakujące wpisy. Zwraca ich liczbę. */
export async function scal(obce) {
  const brak = nowe(zdarzenia, obce);
  if (brak.length) await dolacz(brak);
  return brak.length;
}
