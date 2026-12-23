// Minimalny klient WebDriver BiDi dla Firefoksa — bez Playwrighta i Selenium.
// Firefox ma ten protokół wbudowany (--remote-debugging-port), a Node 22
// ma wbudowany WebSocket, więc wystarczy ok. 100 linii.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launchFirefox({ profileDir, port = 9333, downloadDir, prefs = {} }) {
  mkdirSync(profileDir, { recursive: true });
  // Pobieranie bez okna dialogowego, do katalogu testu (nie do ~/Pobrane).
  writeFileSync(`${profileDir}/user.js`, [
    'user_pref("browser.download.folderList", 2);',
    `user_pref("browser.download.dir", "${downloadDir}");`,
    'user_pref("browser.download.useDownloadDir", true);',
    'user_pref("browser.download.always_ask_before_handling_new_types", false);',
    'user_pref("browser.shell.checkDefaultBrowser", false);',
    'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
    'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);',
    'user_pref("dom.disable_open_during_load", false);',
    'user_pref("media.autoplay.default", 0);',
    ...Object.entries(prefs).map(([k, v]) => `user_pref("${k}", ${JSON.stringify(v)});`),
  ].join('\n'));
  const proc = spawn('firefox', ['--headless', '--no-remote', '--new-instance', '--profile', profileDir, `--remote-debugging-port=${port}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (d) => { stderr += d; });
  let ws;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    try {
      ws = await new Promise((resolve, reject) => {
        const s = new WebSocket(`ws://127.0.0.1:${port}/session`);
        s.onopen = () => resolve(s);
        s.onerror = () => reject(new Error('ws'));
      });
      break;
    } catch { /* Firefox jeszcze startuje */ }
  }
  if (!ws) { proc.kill(); throw new Error(`Firefox nie wystartował z BiDi.\n${stderr.slice(-2000)}`); }
  return createClient(ws, proc);
}

function createClient(ws, proc) {
  let nextId = 1;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.type === 'error') reject(new Error(`${msg.error}: ${msg.message}`));
      else resolve(msg.result);
    } else if (msg.type === 'event') {
      for (const l of listeners) l(msg);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const client = {
    send,
    onEvent: (fn) => listeners.push(fn),
    context: null,
    async init() {
      await send('session.new', { capabilities: { alwaysMatch: { acceptInsecureCerts: true } } });
      const tree = await send('browsingContext.getTree', {});
      client.context = tree.contexts[0].context;
      return client;
    },
    async eval(fnSource, ...args) {
      // Funkcja wykonywana w stronie; wynik przez JSON, żeby nie
      // deserializować zdalnych wartości BiDi ręcznie.
      const expression = `(async () => JSON.stringify(await (${fnSource})(...${JSON.stringify(args)})))()`;
      const r = await send('script.evaluate', { expression, target: { context: client.context }, awaitPromise: true });
      if (r.type === 'exception') throw new Error(`W stronie: ${r.exceptionDetails.text}`);
      return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
    },
    async node(selector) {
      const r = await send('script.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})`, target: { context: client.context }, awaitPromise: false, resultOwnership: 'root' });
      if (r.result.type !== 'node') throw new Error(`Brak elementu ${selector}`);
      return r.result;
    },
    navigate: (url) => send('browsingContext.navigate', { context: client.context, url, wait: 'complete' }),
    reload: () => send('browsingContext.reload', { context: client.context, wait: 'complete' }),
    viewport: (width, height, devicePixelRatio = 1) => send('browsingContext.setViewport', { context: client.context, viewport: { width, height }, devicePixelRatio }),
    async screenshot(path, origin = 'document') {
      const r = await send('browsingContext.captureScreenshot', { context: client.context, origin });
      writeFileSync(path, Buffer.from(r.data, 'base64'));
    },
    preload: (fnSource) => send('script.addPreloadScript', { functionDeclaration: fnSource }),
    async close() {
      try { await send('browser.close', {}); } catch { /* już zamknięta */ }
      await new Promise((r) => { if (proc.exitCode !== null) r(); else proc.once('exit', r); setTimeout(r, 5000); });
      try { proc.kill('SIGKILL'); } catch { /* koniec */ }
    },
  };
  return client;
}
