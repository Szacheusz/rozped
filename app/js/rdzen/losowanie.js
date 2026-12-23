// Losowanie z ziarna: to samo ziarno zawsze daje ten sam wariant zadania.
// Dzięki temu Python może sprawdzić dokładnie to, co zobaczy uczeń.

export function generator(ziarno) {
  let a = ziarno >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const noweZiarno = () => Math.floor(Math.random() * 2 ** 31);
export const wybierz = (lista, los) => lista[Math.floor(los() * lista.length)];

export function tasuj(lista, los) {
  const t = [...lista];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(los() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

/** { od, do, krok } albo { z: [...] } → jedna wartość. */
export function losujWartosc(opis, los) {
  if (opis.z) return wybierz(opis.z, los);
  const n = Math.round((opis.do - opis.od) / opis.krok);
  return Number((opis.od + Math.floor(los() * (n + 1)) * opis.krok).toFixed(10));
}
