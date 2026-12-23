// Serwer plików z app/ dla testów w przeglądarce. Podaje aplikację w podkatalogu, tak jak GitHub Pages.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const APP = new URL('../../app/', import.meta.url).pathname;
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/** `podmien`: ścieżka → treść zamiast pliku z dysku (test aktualizacji). */
const PODKATALOG = '/rozped';

export function serwer(port, podmien = new Map()) {
  const s = createServer(async (q, o) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
    try {
      if (!p.startsWith(`${PODKATALOG}/`)) throw new Error('poza aplikacją');
      const plik = join(APP, `${p}${p.endsWith('/') ? 'index.html' : ''}`.slice(PODKATALOG.length));
      if (!plik.startsWith(APP)) throw new Error('poza app/');
      const d = podmien.get(plik.slice(APP.length)) ?? await readFile(plik);
      o.writeHead(200, { 'content-type': TYPY[extname(plik)] ?? 'application/octet-stream' }).end(d);
    } catch { o.writeHead(404).end('404'); }
  });
  return new Promise((ok) => {
    s.listen(port, '127.0.0.1', () => ok({ adres: `http://127.0.0.1:${s.address().port}${PODKATALOG}`, port: s.address().port, podmien, stop: () => { s.closeAllConnections(); s.close(); } }));
  });
}
