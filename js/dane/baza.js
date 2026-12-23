// Dziennik zdarzeń w IndexedDB. Wpisy tylko się dodaje.

const BAZA = 'rozped';
const SKLEP = 'zdarzenia';

function otworz() {
  return new Promise((ok, zle) => {
    const r = indexedDB.open(BAZA, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(SKLEP, { keyPath: 'id' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => zle(r.error ?? new Error('Nie udało się otworzyć bazy danych przeglądarki.'));
    r.onblocked = () => zle(new Error('Baza jest zajęta przez inną kartę z Rozpędem. Zamknij ją i odśwież stronę.'));
  });
}

let polaczenie;
const baza = () => (polaczenie ??= otworz());

export async function wczytaj() {
  const b = await baza();
  return new Promise((ok, zle) => {
    const r = b.transaction(SKLEP).objectStore(SKLEP).getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => zle(r.error);
  });
}

/** Zapis całej listy w jednej transakcji: albo wszystko, albo nic. */
export async function dopisz(lista) {
  const b = await baza();
  return new Promise((ok, zle) => {
    const t = b.transaction(SKLEP, 'readwrite');
    for (const z of lista) t.objectStore(SKLEP).put(z);
    t.oncomplete = () => ok();
    t.onerror = () => zle(t.error);
    t.onabort = () => zle(t.error ?? new Error('Zapis przerwany. Możliwe, że brakuje miejsca.'));
  });
}
