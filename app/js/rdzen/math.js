// Dostęp do math.js. W przeglądarce biblioteka ładuje się znacznikiem <script>,
// w testach i eksporcie wczytuje ją testy/wczytaj_math.mjs. Rdzeń widzi to samo.
export function M() {
  if (!globalThis.math) throw new Error('Nie wczytano math.js.');
  return globalThis.math;
}
