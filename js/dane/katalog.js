// Wczytuje spis działów i wszystkie lekcje. Z pamięci podręcznej działa to też offline.

async function json(adres) {
  const r = await fetch(adres);
  if (!r.ok) throw new Error(`Nie udało się wczytać pliku ${adres} (${r.status}).`);
  return r.json();
}

export async function wczytajKatalog() {
  const { dzialy } = await json('tresc/dzialy.json');
  const otwarte = dzialy.filter((d) => d.status === 'otwarty');
  const pliki = otwarte.flatMap((d) => d.tematy.flatMap((t) => t.lekcje.map((l) => `tresc/${d.id}/${l}.json`)));
  const lekcje = await Promise.all(pliki.map(json));
  const cwiczenia = lekcje.flatMap((l) => l.cwiczenia.map((c) => ({ ...c, lekcja: l.id, temat: l.temat })));
  const mapa = new Map(cwiczenia.map((c) => [c.id, c]));
  return {
    dzialy, lekcje, cwiczenia,
    tematy: otwarte.flatMap((d) => d.tematy),
    lekcja: (id) => lekcje.find((l) => l.id === id),
    cwiczenie: (id) => mapa.get(id),
  };
}
