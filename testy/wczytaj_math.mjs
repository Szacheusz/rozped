// math.js z app/vendor w Node: ten sam plik, którego używa przeglądarka.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

if (!globalThis.math) {
  vm.runInThisContext(readFileSync(new URL('../app/vendor/mathjs/math.js', import.meta.url), 'utf8'));
}
