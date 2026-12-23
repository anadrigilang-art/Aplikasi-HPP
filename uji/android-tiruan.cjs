// Menguji www/ di Chrome dengan SQLite tiruan: simpan, buka lagi, gagal simpan, dan tanpa internet.
// Pakai: npm run www && CHROME=/usr/bin/google-chrome node uji/android-tiruan.cjs [folder-gambar]
const { chromium } = require('playwright-core');
const { build } = require('esbuild');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');

const TIRUAN = `
export const CapacitorSQLite = {};
export class SQLiteConnection {
  async checkConnectionsConsistency() { return { result: false } }
  async isConnection() { return { result: false } }
  async createConnection() {
    const baca = () => JSON.parse(localStorage.getItem('tiruan') || '{}');
    return {
      async open() { if (localStorage.getItem('rusak')) throw new Error('rusak') },
      async execute() {},
      async query() { return { values: Object.entries(baca()).map(([kunci, isi]) => ({ kunci, isi })) } },
      async executeSet(set) { const d = baca(); for (const s of set) d[s.values[0]] = s.values[1];
        localStorage.setItem('tiruan', JSON.stringify(d)); (window.tulisan ??= []).push(set.map((s) => s.values[0])) },
    };
  }
}`;
const JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

(async () => {
  const hasil = await build({
    entryPoints: ['src/native.js'], bundle: true, write: false, outdir: 'x', format: 'iife', loader: { '.woff2': 'empty', '.woff': 'empty' },
    plugins: [{ name: 'tiruan', setup(b) {
      b.onResolve({ filter: /capacitor-community\/sqlite/ }, () => ({ path: 'sqlite', namespace: 'tiruan' }));
      b.onLoad({ filter: /.*/, namespace: 'tiruan' }, () => ({ contents: TIRUAN }));
    } }],
  });
  const native = hasil.outputFiles.find((f) => f.path.endsWith('.js')).text;
  const server = http.createServer((q, r) => {
    const f = q.url.split('?')[0].replace(/^\/$/, '/index.html');
    if (f === '/native.js') return r.setHeader('content-type', 'text/javascript').end(native);
    // Isi aplikasi tidak global, jadi dibuka khusus untuk uji.
    if (f === '/index.html') return r.setHeader('content-type', 'text/html').end(fs.readFileSync('www/index.html', 'utf8')
      .replace('hot?.ready?', "Object.defineProperty(window,'S',{get:()=>S});window.simpan=simpan;hot?.ready?"));
    fs.readFile(path.join('www', f), (e, isi) => e ? r.writeHead(404).end() : r.setHeader('content-type', JENIS[path.extname(f)] ?? '').end(isi));
  }).listen(0);
  const asal = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const luar = [], galat = [];
  p.on('request', (q) => { if (!/^(data|blob):/.test(q.url()) && !q.url().startsWith(asal)) luar.push(q.url()) });
  p.on('pageerror', (e) => galat.push(e.message));
  const gambar = (n) => process.argv[2] && p.screenshot({ path: path.join(process.argv[2], n + '.png') });
  const masuk = async () => { await p.click('[data-a=masuk]'); await p.waitForSelector('nav a', { state: 'visible' }); await p.waitForTimeout(1500) };

  await p.goto(asal); await p.waitForTimeout(2200); await gambar('1-pembuka'); await masuk(); await gambar('2-menu');
  assert(await p.evaluate(() => [...document.fonts].some((f) => f.status === 'loaded')), 'huruf lokal termuat');
  assert.equal(await p.evaluate(() => localStorage.getItem('hpp-app-v1')), null, 'tidak memakai localStorage');
  const sebelum = await p.evaluate(() => { S.bahan[0].stok = 4321; simpan(); return S.bahan[0].nama });
  await p.waitForTimeout(500);
  await p.evaluate(() => { S.margin = 41; simpan() }); await p.waitForTimeout(500);
  assert.deepEqual(await p.evaluate(() => tulisan.at(-1)), ['margin'], 'hanya bagian yang berubah ditulis');
  // Perubahan yang belum sempat ditulis harus selamat saat aplikasi ditutup ke latar.
  await p.evaluate(() => { S.margin = 42; simpan(); Object.defineProperty(document, 'hidden', { value: true }); document.dispatchEvent(new Event('visibilitychange')) });
  await p.reload(); await p.waitForTimeout(500);
  assert.deepEqual(await p.evaluate(() => [S.bahan[0].nama, S.bahan[0].stok, S.margin]), [sebelum, 4321, 42], 'data kembali setelah dibuka lagi');
  for (const h of ['belanja', 'stok', 'simulasi', 'kanal']) { await p.goto(asal + '#' + h); await p.waitForTimeout(700); await gambar('3-' + h) }

  const isi = await p.evaluate(() => { localStorage.setItem('rusak', 1); return localStorage.getItem('tiruan') });
  await p.reload(); await p.waitForTimeout(700);
  assert.match(await p.textContent('main'), /Data tidak bisa disimpan/);
  await p.evaluate(() => simpan()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => localStorage.getItem('tiruan')), isi, 'data lama tidak tertimpa');
  assert.deepEqual(luar, [], 'tidak ada permintaan ke internet');
  assert.deepEqual(galat, []);
  await b.close(); server.close(); console.log('ok');
})().catch((e) => { console.error(e); process.exit(1) });
