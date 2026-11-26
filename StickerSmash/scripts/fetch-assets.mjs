import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src', 'assets', 'images');
const base = 'https://docs.expo.dev/static/images/tutorial/';
const files = [
  'background-image.png', 'sticker-smash.png',
  'emoji1.png', 'emoji2.png', 'emoji3.png', 'emoji4.png', 'emoji5.png', 'emoji6.png',
];

await mkdir(outDir, { recursive: true });
let ok = 0;
for (const name of files) {
  try {
    const res = await fetch(base + name);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(join(outDir, name), Buffer.from(await res.arrayBuffer()));
    console.log(`OK  ${name}`);
    ok++;
  } catch (e) {
    console.warn(`FAIL ${name}: ${e.message} — скачай вручную со страницы туториала`);
  }
}
console.log(`\nГотово: ${ok}/${files.length} ассетов в src/assets/images`);