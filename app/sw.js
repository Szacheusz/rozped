// Praca offline. Przy instalacji wszystkie pliki z zasoby.js trafiają do
// pamięci podręcznej i odtąd stamtąd są podawane. Zmiana dowolnego pliku
// zmienia wersję w zasoby.js, więc przeglądarka instaluje nowy komplet,
// a aplikacja proponuje odświeżenie. Nowa wersja nie wchodzi w trakcie lekcji.

importScripts('zasoby.js');

const { wersja, pliki } = self.ZASOBY;
const PREFIKS = 'rozped-';
const PAMIEC = PREFIKS + wersja;

self.addEventListener('install', (e) => {
  // „reload” omija pamięć HTTP, żeby nie zapisać starych plików pod nową wersją.
  e.waitUntil(caches.open(PAMIEC).then((c) => c.addAll(['./', ...pliki].map((p) => new Request(p, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const n of await caches.keys()) if (n.startsWith(PREFIKS) && n !== PAMIEC) await caches.delete(n);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => { if (e.data === 'zamien') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(PAMIEC);
    return (await c.match(r, { ignoreSearch: true })) ?? (r.mode === 'navigate' ? (await c.match('./')) ?? fetch(r) : fetch(r));
  })());
});
