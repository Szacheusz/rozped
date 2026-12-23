// Ruch prostoliniowy złożony z odcinków o stałym przyspieszeniu.
// Opis z lekcji: { x0, v0, odcinki: [{ t, a, v }] }; „v” ustawia prędkość na początku odcinka.

export function zbudujRuch(opis, ile) {
  let x = ile(opis.x0 ?? 0);
  let v = ile(opis.v0 ?? 0);
  let t = 0;
  const odcinki = opis.odcinki.map((o) => {
    if (o.v !== undefined) v = ile(o.v);
    const dt = ile(o.t);
    const a = ile(o.a ?? 0);
    const s = { t0: t, t1: t + dt, x0: x, v0: v, a };
    x += v * dt + (a * dt * dt) / 2;
    v += a * dt;
    t += dt;
    return s;
  });
  return { nazwa: opis.nazwa ?? '', odcinki };
}

/** Wartość x, v albo a na danym odcinku. */
export function naOdcinku(o, os, t) {
  const d = t - o.t0;
  if (os === 'x') return o.x0 + o.v0 * d + (o.a * d * d) / 2;
  return os === 'v' ? o.v0 + o.a * d : o.a;
}

export function wartoscRuchu(ruch, os, t) {
  const o = ruch.odcinki.find((s) => t <= s.t1 + 1e-9) ?? ruch.odcinki.at(-1);
  return naOdcinku(o, os, t);
}

/** Podziałka 1-2-5: duży krok z podpisem, mały do odczytu. */
export function podzialka(min, max, maksEtykiet) {
  const zakres = Math.max(max - min, 1e-9);
  for (let p = 10 ** Math.floor(Math.log10(zakres) - 2); ; p *= 10) {
    for (const [m, dziel] of [[1, 5], [2, 4], [5, 5]]) {
      const krok = Number((m * p).toPrecision(3));
      if (zakres / krok <= maksEtykiet + 1e-9) {
        return {
          min: Number((Math.floor(min / krok + 1e-9) * krok).toFixed(9)),
          max: Number((Math.ceil(max / krok - 1e-9) * krok).toFixed(9)),
          krok, maly: Number((krok / dziel).toFixed(9)),
        };
      }
    }
  }
}

export const naSiatce = (w, krok) => Math.abs(w / krok - Math.round(w / krok)) < 1e-6;
