import { h, podmien } from './ui/dom.js';
import { ikona } from './ui/ikony.js';
import { mach } from './ui/mach.js';
import { ekranMapy } from './ui/mapa.js';
import { ekranSesji } from './ui/sesja.js';
import { ekranPostepow } from './ui/postepy.js';
import { wczytajKatalog } from './dane/katalog.js';
import * as dziennik from './dane/dziennik.js';
import { niePrzygaszaj } from './ui/telefon.js';

const korzen = document.getElementById('aplikacja');
let katalog;

// Wyjście z lekcji cofa historię, żeby systemowe „Wstecz” na mapie zamykało aplikację,
// a nie otwierało lekcji od nowa.
let poprzedni = null; // adres, z którego weszliśmy na obecny ekran
let zamiana = false;
function idz(cel) {
  if (location.hash === cel) { pokaz(); return; }
  if (cel === '#/' && (poprzedni === '' || poprzedni === '#/')) { history.back(); return; }
  zamiana = true;
  location.replace(cel);
}
addEventListener('hashchange', (e) => { if (!zamiana) poprzedni = new URL(e.oldURL).hash; zamiana = false; });

function nawigacja(tu) {
  return h('nav', { class: 'nawigacja', 'aria-label': 'Główne' },
    h('a', { class: 'marka', href: '#/' }, mach('zwykly'), 'Rozpęd'),
    h('div', { class: 'zakladki' }, [['#/', 'mapa', 'Mapa'], ['#/powtorka', 'powtorka', 'Powtórka'], ['#/postepy', 'postepy', 'Postępy']].map(([a, i, n]) => h('a', { href: a, 'aria-current': tu === a ? 'page' : null }, ikona(i), n))));
}

function pokaz(komunikat) {
  const [, trasa = '', id] = location.hash.split('/');
  const wSesji = trasa === 'lekcja' || trasa === 'powtorka';
  document.documentElement.classList.toggle('w-sesji', wSesji);
  document.body.classList.toggle('w-sesji', wSesji);
  niePrzygaszaj(wSesji);
  if (trasa === 'lekcja' && katalog.lekcja(id)) { document.title = `${katalog.lekcja(id).tytul} – Rozpęd`; podmien(korzen, ekranSesji({ katalog, lekcjaId: id, idz })); return; }
  if (trasa === 'powtorka') { document.title = 'Powtórka – Rozpęd'; podmien(korzen, ekranSesji({ katalog, idz })); return; }
  const postepy = trasa === 'postepy';
  document.title = postepy ? 'Postępy – Rozpęd' : 'Rozpęd';
  const tresc = postepy ? ekranPostepow({ katalog, odswiez: (t) => pokaz(t) }) : ekranMapy({ katalog });
  podmien(korzen, nawigacja(postepy ? '#/postepy' : '#/'),
    dziennik.bladZapisu() && h('p', { class: 'komunikat uwaga pasek-bledu' }, `Baza przeglądarki nie działa, więc postęp zniknie po zamknięciu: ${dziennik.bladZapisu()}`), tresc);
  if (typeof komunikat === 'string') { const w = korzen.querySelector('.wynik-importu'); w.textContent = komunikat; w.scrollIntoView({ block: 'center' }); } else scrollTo(0, 0);
}

async function pracaOffline() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const rej = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => null);
    if (!rej) return;
    const nowa = (sw) => {
      const bylaStara = navigator.serviceWorker.controller;
      if (!sw || !bylaStara) return;
      const pasek = h('div', { class: 'nowa-wersja', role: 'status' }, 'Jest nowa wersja Rozpędu.', h('button', { type: 'button', class: 'guzik', onclick: () => sw.postMessage('zamien') }, 'Odśwież'));
      document.body.append(pasek);
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    };
    // Zainstalowana aplikacja bywa otwarta przez wiele dni, więc pyta o nową wersję po powrocie na ekran.
    let ostatnio = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - ostatnio < 3600e3) return;
      ostatnio = Date.now();
      rej.update().catch(() => {});
    });
    if (rej.waiting) nowa(rej.waiting);
    rej.addEventListener('updatefound', () => { const sw = rej.installing; sw.addEventListener('statechange', () => { if (sw.state === 'installed') nowa(sw); }); });
  } catch { /* bez pracy offline reszta działa normalnie */ }
}

try {
  [katalog] = await Promise.all([wczytajKatalog(), dziennik.wczytaj()]);
  addEventListener('hashchange', () => pokaz());
  pokaz();
  pracaOffline();
} catch (e) {
  podmien(korzen, h('main', { class: 'awaria' }, mach('schowany', 'mach-duzy'), h('h1', null, 'Rozpęd się nie uruchomił'), h('p', null, e.message), h('button', { type: 'button', class: 'guzik', onclick: () => location.reload() }, 'Spróbuj ponownie')));
}
