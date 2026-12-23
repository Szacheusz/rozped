// Dziennik zdarzeń: wpisów się nie zmienia, a stan jest z nich wyliczany.
// Dlatego dwa urządzenia można scalić, łącząc wpisy po identyfikatorach.

import { nowaKarta, powtorz } from './sm2.js';
import { xpZa } from './przebieg.js';

export const WERSJA = 1;

export function stanZ(zdarzenia) {
  const s = { karty: new Map(), xp: 0, dni: new Set(), lekcje: new Map(), wyniki: [] };
  for (const z of [...zdarzenia].sort((a, b) => a.czas - b.czas || (a.id < b.id ? -1 : 1))) {
    if (z.typ === 'cwiczenie') {
      s.karty.set(z.cw, powtorz(s.karty.get(z.cw) ?? nowaKarta(), z.q, z.dzien));
      s.xp += xpZa(z.q);
      s.wyniki.push(z);
    } else if (z.typ === 'sesja') {
      s.dni.add(z.dzien);
      if (z.lekcja) s.lekcje.set(z.lekcja, { razy: (s.lekcje.get(z.lekcja)?.razy ?? 0) + 1, dzien: z.dzien });
    }
  }
  return s;
}

const DZIEN = /^\d{4}-\d{2}-\d{2}$/;
const napis = (x, n = 80) => typeof x === 'string' && x.length > 0 && x.length <= n;
function poprawne(z) {
  if (!z || typeof z !== 'object' || !napis(z.id) || !Number.isFinite(z.czas) || !DZIEN.test(z.dzien)) return false;
  if (z.typ === 'sesja') return z.lekcja === null || napis(z.lekcja);
  return z.typ === 'cwiczenie' && napis(z.cw) && Number.isInteger(z.q) && z.q >= 1 && z.q <= 5 && Array.isArray(z.bledy) && z.bledy.length <= 50 && z.bledy.every((b) => napis(b, 20));
}

export function kopia(zdarzenia) {
  return { aplikacja: 'rozped', wersja: WERSJA, zapisano: new Date().toISOString(), zdarzenia };
}

/** Czyta plik kopii. Zwraca { ok, zdarzenia } albo { ok:false, blad }. */
export function czytajKopie(tekst) {
  let d;
  try { d = JSON.parse(tekst); } catch { return { ok: false, blad: 'Ten plik nie jest kopią Rozpędu (nieprawidłowy JSON).' }; }
  if (!d || d.aplikacja !== 'rozped' || !Array.isArray(d.zdarzenia)) return { ok: false, blad: 'Ten plik nie jest kopią Rozpędu.' };
  if (d.wersja > WERSJA) return { ok: false, blad: 'Kopia pochodzi z nowszej wersji aplikacji. Najpierw zaktualizuj tę.' };
  const zle = d.zdarzenia.findIndex((z) => !poprawne(z));
  if (zle >= 0) return { ok: false, blad: `Kopia jest uszkodzona (wpis ${zle + 1}). Nic nie zostało zmienione.` };
  return { ok: true, zdarzenia: d.zdarzenia };
}

export const nowe = (moje, obce) => { const id = new Set(moje.map((z) => z.id)); return obce.filter((z) => !id.has(z.id) && id.add(z.id)); };
