// Menyusun www/ untuk Android dari web/: huruf dibawa di dalam aplikasi dan src/native.js dipasang.
import { build } from 'esbuild';
import { cp, readFile, rm, writeFile } from 'node:fs/promises';

await rm('www', { recursive: true, force: true });
await cp('web', 'www', { recursive: true });
await build({
  entryPoints: ['src/native.js'], outdir: 'www', bundle: true, format: 'iife', target: 'chrome89',
  loader: { '.woff2': 'file', '.woff': 'file' }, assetNames: 'huruf/[name]', logLevel: 'warning',
});

let html = await readFile('www/index.html', 'utf8');
const ganti = (lama, baru) => {
  if (html.split(lama).length !== 2) throw new Error(`Harus ada tepat satu: ${lama}`);
  html = html.replace(lama, () => baru);
};
const huruf = html.match(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/)?.[0];
if (!huruf) throw new Error('Tautan huruf tidak ditemukan');
ganti(huruf, '<link rel="stylesheet" href="native.css">');
ganti('initial-scale=1"', 'initial-scale=1,viewport-fit=cover"');
ganti('<script src="hitung.js"></script>', '<script src="hitung.js"></script>\n<script src="native.js"></script>');
if (/(src|href)="https?:\/\/(?!wa\.me)/.test(html)) throw new Error('Masih ada berkas yang dimuat dari internet');
await writeFile('www/index.html', html);
