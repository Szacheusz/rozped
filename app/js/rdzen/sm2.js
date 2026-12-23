// SM-2 (Woźniak 1987). Karta = szablon ćwiczenia, a nie konkretne liczby.

import { dodajDni } from './dni.js';

export const nowaKarta = () => ({ n: 0, ef: 2.5, odstep: 0, termin: null, ostatni: null });

export function powtorz(k, q, dzis) {
  // Trening przed terminem nie wydłuża odstępu, ale błąd i tak przywraca kartę na jutro.
  const zaWczesnie = k.termin !== null && dzis < k.termin;
  if (zaWczesnie && q >= 3) return { ...k, ostatni: dzis };
  const ef = Math.max(1.3, k.ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (q < 3) return { n: 0, ef, odstep: 1, termin: dodajDni(dzis, 1), ostatni: dzis };
  const odstep = k.n === 0 ? 1 : k.n === 1 ? 6 : Math.round(k.odstep * ef);
  return { n: k.n + 1, ef, odstep, termin: dodajDni(dzis, odstep), ostatni: dzis };
}
