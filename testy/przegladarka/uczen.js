// Wykonywane w stronie: odpowiada na bieżący krok tak, jak zrobiłby to uczeń,
// czyli przez pola i przyciski. Klucz bierze z tego samego silnika co aplikacja.

export async function klucz(adres) {
  const { przygotuj } = await import(`${adres}/js/rdzen/cwiczenie.js`);
  const a = document.querySelector('.zadanie');
  if (!a) return null;
  const nr = document.querySelectorAll('.krok').length - 1;
  const l = await (await fetch(`tresc/kinematyka/${a.dataset.id.slice(0, 7)}.json`)).json();
  const z = przygotuj(l.cwiczenia.find((c) => c.id === a.dataset.id), Number(a.dataset.ziarno));
  return { id: z.id, typ: z.typ, nr, ile: z.kroki.length, krok: z.kroki[nr] };
}

export function wpisz(k, zle) {
  const sek = [...document.querySelectorAll('.krok')].at(-1);
  const pole = (el, t) => { el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); };
  const pl = (x) => String(Number(x.toPrecision(5))).replace('.', ',');
  const wybierz = (i) => sek.querySelectorAll('input[type=radio]')[i].click();
  const kroki = (g, ile) => { const b = g.querySelectorAll('button')[ile < 0 ? 0 : 1]; for (let i = 0; i < Math.abs(ile); i++) b.click(); };
  switch (k.rodzaj) {
    case 'dane': sek.querySelectorAll('.pole-liczba').forEach((x, i) => pole(x, pl(k.pola[i].klucz + (zle ? 7 : 0)))); break;
    case 'liczba':
      if (!sek.querySelector('.pole-liczba').readOnly) pole(sek.querySelector('.pole-liczba'), pl(k.klucz * (zle ? 1.31 : 1)));
      if (sek.querySelector('.pole-jednostka')) pole(sek.querySelector('.pole-jednostka'), k.j.replace('^', ''));
      break;
    case 'wyrazenie': pole(sek.querySelector('.pole-wzor'), zle ? k.bledy[0].w : k.wzor); break;
    case 'wybor': wybierz(k.opcje.findIndex((o) => o.ok !== zle)); break;
    case 'linia': wybierz(zle ? (k.bledna + 1) % k.linie.length : k.bledna); break;
    case 'odcinek': wybierz(zle ? (k.dobry + 1) % 4 : k.dobry); break;
    case 'wektory': sek.querySelectorAll('.wiersz-wektora').forEach((w, i) => w.querySelectorAll('button')[(k.kierunki.indexOf(k.wektory[i].dobry) + (zle ? 1 : 0)) % 3].click()); break;
    case 'rysuj': sek.querySelectorAll('.stopien').forEach((g, i) => { const teraz = Number(g.querySelector('output').textContent.replace('−', '-').replace(',', '.')); kroki(g, Math.round((k.klucz[i] + (zle ? k.krok : 0) - teraz) / k.krok)); }); break;
    case 'prosta': {
      const n = k.punkty.length;
      const s = [0, 1].map((i) => k.punkty.reduce((q, p) => q + p[i], 0) / n);
      const a = k.punkty.reduce((q, [x, y]) => q + (x - s[0]) * (y - s[1]), 0) / k.punkty.reduce((q, [x]) => q + (x - s[0]) ** 2, 0);
      sek.querySelectorAll('.stopien').forEach((g, i) => {
        const cel = s[1] + a * ((i ? k.osX.max : k.osX.min) - s[0]) + (zle ? 4 : 0);
        kroki(g, Math.round((cel - Number(/-?[\d,]+/.exec(g.querySelector('output').textContent.replace('−', '-'))[0].replace(',', '.'))) / (k.osY.maly / 5)));
      });
      break;
    }
    default: throw new Error(k.rodzaj);
  }
}

export const guzik = (t) => { const b = [...document.querySelectorAll('.sesja-dol button, .okno button')].find((x) => x.textContent.startsWith(t)); if (!b) throw new Error(`brak przycisku „${t}”, są: ${[...document.querySelectorAll('.sesja-dol button')].map((x) => x.textContent)}`); b.click(); };
export const guziki = () => [...document.querySelectorAll('.sesja-dol button')].map((x) => x.textContent);

/**
 * Przechodzi całą sesję aż do podsumowania. `bledy(k, proba)` z planu:
 * 'nic' – zawsze dobrze, 'raz' – pierwszy krok źle za pierwszym razem, 'dwa' – źle dwa razy.
 */
export async function przejdz(adres, plan = 'nic', ileZadan = 99) {
  const spij = (ms) => new Promise((r) => setTimeout(r, ms));
  const raport = { zadania: [], uklad: [], kontrola: 0, podpowiedzi: 0 };
  const proby = {};
  const sprawdzUklad = (gdzie) => {
    const d = document.documentElement;
    if (d.scrollWidth > d.clientWidth) raport.uklad.push(`${gdzie}: strona szersza niż ekran (${d.scrollWidth} > ${d.clientWidth})`);
    for (const e of document.querySelectorAll('button:not([disabled]), .opcja, input[type=text]')) {
      const r = e.getBoundingClientRect();
      if (r.width && !e.classList.contains('ukryty') && (r.height < 43.5 || r.width < 43.5)) raport.uklad.push(`${gdzie}: za mały cel dotyku ${e.className} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    if (document.querySelector('.katex-error')) raport.uklad.push(`${gdzie}: błąd składu wzoru`);
  };
  for (let i = 0; i < 600; i++) {
    if (document.querySelector('.podsumowanie')) return { ...raport, koniec: true, tekst: document.querySelector('.podsumowanie').innerText };
    const g = guziki();
    const klik = ['Zaczynam ćwiczenia', 'Następne zadanie', 'Zakończ', 'Ma sens', 'Dalej'].find((t) => g.includes(t));
    if (klik) {
      if (klik === 'Ma sens') raport.kontrola++;
      if (klik === 'Następne zadanie' && raport.zadania.length >= ileZadan) return raport;
      guzik(klik);
    } else if (g.some((t) => t.startsWith('Sprawdź'))) {
      const k = await klucz(adres);
      const n = `${k.id}|${k.nr}`;
      proby[n] = (proby[n] ?? 0) + 1;
      if (k.nr === 0 && proby[n] === 1) raport.zadania.push(k.id);
      sprawdzUklad(`${k.id}, krok ${k.nr + 1}`);
      const zle = k.nr === 0 && proby[n] <= (plan === 'dwa' ? 2 : plan === 'raz' ? 1 : 0);
      if (proby[n] > 4) throw new Error(`${n}: krok nie przechodzi, komunikat: ${document.querySelector('.odpowiedz:not(:empty)')?.innerText}`);
      wpisz(k.krok, zle);
      sprawdzUklad(`${k.id}, krok ${k.nr + 1} po wpisaniu`);
      guzik('Sprawdź');
      if (zle && document.querySelector('.komunikat.blad')) raport.podpowiedzi++;
    }
    await spij(4);
  }
  throw new Error('sesja się nie kończy');
}
