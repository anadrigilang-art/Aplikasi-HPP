// Menguji www/ di Chrome dengan SQLite tiruan: simpan, buka lagi, gagal simpan, dan tanpa internet.
// Pakai: npm run www && CHROME=/usr/bin/google-chrome node uji/android-tiruan.cjs [folder-gambar]
const { chromium } = require('playwright-core');
const { build } = require('esbuild');
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { isDeepStrictEqual } = require('util');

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
// File dan menu Bagikan ditiru, supaya cadangan otomatis dan ekspor bisa diperiksa.
const TIRUAN_FILE = `
const f = (window.file ??= {});
export const Directory = { Documents: 'DOCUMENTS', Cache: 'CACHE' }, Encoding = { UTF8: 'utf8' };
export const Filesystem = {
  async checkPermissions() { return { publicStorage: window.izin ?? 'granted' } },
  async requestPermissions() { window.izin = 'granted' },
  async writeFile({ path, data, directory }) { f[directory + '/' + path] = data; return { uri: 'file:///' + path } },
  async readdir() { return { files: Object.keys(f).filter((n) => n.startsWith('DOCUMENTS/HPP/')).map((n) => ({ name: n.slice(14) })) } },
  async deleteFile({ path }) { delete f['DOCUMENTS/' + path] },
};
export const Share = { async share(o) { (window.dibagikan ??= []).push(o.files[0]) } };`;
const JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

(async () => {
  const hasil = await build({
    entryPoints: ['src/native.js'], bundle: true, write: false, outdir: 'x', format: 'iife', loader: { '.woff2': 'empty', '.woff': 'empty' },
    plugins: [{ name: 'tiruan', setup(b) {
      b.onResolve({ filter: /capacitor-community\/sqlite/ }, () => ({ path: 'sqlite', namespace: 'tiruan' }));
      b.onLoad({ filter: /sqlite/, namespace: 'tiruan' }, () => ({ contents: TIRUAN }));
      b.onResolve({ filter: /@capacitor\/(filesystem|share)/ }, () => ({ path: 'file', namespace: 'tiruan' }));
      b.onLoad({ filter: /file/, namespace: 'tiruan' }, () => ({ contents: TIRUAN_FILE }));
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
  const S = (f) => p.evaluate(f);
  const ke = async (h) => { await p.evaluate((h) => { location.hash = h }, h); await p.waitForTimeout(700) };

  // Penjualan: stok jadi dipakai dulu, lalu bahan; laba dan potongan ikut terhitung.
  await S(() => { const x = S.produk[0]; x.stok = 1; x.pasang = {}; simpan() });
  await ke('jualan');
  const id = await S(() => S.produk[0].id), tambah = `[data-a=jualGeser][data-i=${id}][data-v="1"]`;
  const awal = await S(() => S.bahan.find((b) => b.id === 'anzsusu').stok);
  await p.click(tambah); await p.click(tambah); await p.waitForTimeout(500);
  assert.deepEqual(await S(() => [S.jual.length, S.jual[0].n, S.jual[0].stok, S.produk[0].stok, S.jual[0].uang]), [1, 2, 1, 0, 32000]);
  assert(await S(() => S.bahan.find((b) => b.id === 'anzsusu').stok) < awal, 'bahan berkurang');
  await p.click('#jk-gofood'); await p.fill(`#jn-${id}`, '3'); await p.locator(`#jn-${id}`).blur(); await p.waitForTimeout(500);
  const go = await S(() => S.jual.find((x) => x.k === 'gofood'));
  assert.equal(go.n, 3); assert.equal(Math.round(go.pot), Math.round(3 * (16000 * .222 + 1000)), 'komisi, PPN, dan biaya per pesanan');
  await gambar('3-jualan');
  await p.fill(`#jn-${id}`, '0'); await p.locator(`#jn-${id}`).blur(); await p.click('#jk-toko');
  await p.click(`[data-a=jualGeser][data-i=${id}][data-v="-1"]`); await p.click(`[data-a=jualGeser][data-i=${id}][data-v="-1"]`);
  assert.deepEqual(await S(() => [S.jual.length, S.produk[0].stok, S.bahan.find((b) => b.id === 'anzsusu').stok]), [0, 1, awal], 'stok kembali persis');
  for (let i = 0; i < 4; i++) await p.click(tambah);

  // Harga bahan naik memberi tahu menu yang labanya turun, lalu harga jual bisa disesuaikan.
  await ke('belanja'); await S(() => { S.bahan.find((b) => b.id === 'anzsusu').contoh = false });
  await gambar('5-belanja');
  await p.click('#bp-anzsusu'); await p.fill('#bh-anzsusu', '24000'); await p.click('#bp-anzkopi'); await p.click('#bp-anzkopi');
  await p.fill('#cari', 'Gula aren'); await p.click('#b-baru'); await gambar('5-bahan-baru'); await p.fill('#i-harga', '30000'); await p.click('#i-ok'); await p.waitForTimeout(500); await gambar('5-keranjang');
  assert.match(await p.textContent('#o-total'), /414\.000/); await p.click('#simpan-beli'); await p.waitForTimeout(500); await gambar('5-riwayat');
  assert.deepEqual(await S(() => [S.beli.length, S.bahan.find((b) => b.nama === 'Gula aren').stok, S.bahan.find((b) => b.id === 'anzkopi').stok, S.bahan.find((b) => b.id === 'anzsusu').harga]), [3, 1, 2, 24000]);
  // "Beli lagi" mengisi keranjang dari belanja lama; mengurangi sampai nol mengeluarkan bahan.
  await p.click('[data-a=ulangi]'); await p.waitForTimeout(400); assert.match(await p.textContent('#o-total'), /414\.000/);
  for (const n of ['anzkopi', 'anzkopi', 'anzsusu']) await p.click(`[data-a=beliGeser][data-i=${n}][data-v="-1"]`);
  await p.locator('.brg[data-on] [data-v="-1"]').click(); assert(await p.isHidden('#keranjang'), 'keranjang kosong'); await p.waitForTimeout(300);
  await ke('menu'); assert.match(await p.textContent('main'), /Laba 24 menu turun/); await gambar('3-menu-naik');
  await ke('kabar'); await gambar('3-kabar');
  const sebelumNaik = await S(() => S.produk[0].harga);
  await p.click(`[data-a=naikkanSatu][data-i=${id}]`); await p.waitForTimeout(300);
  assert(await S(() => S.produk[0].harga) > sebelumNaik); assert.match(await p.textContent('main'), /Laba 23 menu turun/);
  await p.click('[data-a=naikkanSemua]'); await p.waitForTimeout(900);
  assert.doesNotMatch(await p.textContent('main'), /menu turun/);

  // Contoh resep memakai bahan yang sudah ada dan menambah yang belum.
  const nBahan = await S(() => S.bahan.length);
  await p.click('[data-go=tambah]'); await p.waitForTimeout(700); await gambar('3-tambah');
  await p.click('[data-a=pakaiContoh][data-i="0"]'); await p.waitForTimeout(900); await gambar('3-contoh');
  assert.deepEqual(await S(() => [S.produk[0].nama, S.produk[0].harga > 0, S.produk[0].resep.length]), ['Es kopi susu', true, 5]);
  assert.equal(await S(() => S.bahan.length), nBahan + 2, 'kopi, susu, dan sirup dipakai lagi');

  await ke('impas'); await p.fill('#i-sewa', '3000000'); await p.waitForTimeout(200);
  assert.match(await p.textContent('#i-hasil'), /porsi per hari/); await gambar('3-impas');
  await ke('laporan'); await gambar('3-laporan');
  await p.click('[data-a=eksporExcel]'); await p.click('[data-a=eksporPdf]'); await p.waitForTimeout(300);
  const berkas = await S(() => file);
  if (process.argv[2]) for (const [n, d] of Object.entries(berkas)) if (n.startsWith('CACHE/')) fs.writeFileSync(path.join(process.argv[2], n.slice(6)), Buffer.from(d, 'base64'));
  assert.equal((await S(() => dibagikan)).length, 2);
  for (const h of ['lainnya', 'belanja', 'stok', 'simulasi', 'kanal', 'jualan']) { await ke(h); await gambar('4-' + h);
    assert(await S(() => document.querySelector('main').scrollWidth <= document.querySelector('main').clientWidth + 1), 'tidak melebar: ' + h) }

  // Cadangan otomatis ditulis saat aplikasi ditutup, lalu bisa dipulihkan dari file setelah data dihapus.
  await S(() => { S.margin = 43; simpan(); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) });
  await p.waitForTimeout(500);
  const cad = await S(() => Object.entries(file).find(([n]) => n.startsWith('DOCUMENTS/HPP/cadangan-hpp-')));
  assert.equal(JSON.parse(cad[1]).margin, 43);
  await ke('lainnya'); await p.click('details[data-d=data] summary'); await p.waitForTimeout(500); await gambar('4-cadangan');
  assert.match(await p.textContent('#o-cad'), /Cadangan otomatis terakhir/);
  const utuh = await S(() => S), sama = async () => isDeepStrictEqual(await S(() => S), utuh);
  await p.click('[data-a=kosong]'); assert.equal(await S(() => S.produk.length), 0);
  await p.setInputFiles('#f-cad', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(cad[1]) }); await p.waitForTimeout(400);
  assert(await sama(), 'cadangan kembali utuh');
  await p.setInputFiles('#f-cad', { name: 'c.json', mimeType: 'application/json', buffer: Buffer.from('{rusak') }); await p.waitForTimeout(300);
  assert(await sama(), 'file rusak tidak mengubah data');

  const isi = await p.evaluate(() => { localStorage.setItem('rusak', 1); return localStorage.getItem('tiruan') });
  await p.reload(); await p.waitForTimeout(700);
  assert.match(await p.textContent('main'), /Data tidak bisa disimpan/);
  await p.evaluate(() => simpan()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => localStorage.getItem('tiruan')), isi, 'data lama tidak tertimpa');
  assert.deepEqual(luar, [], 'tidak ada permintaan ke internet');
  assert.deepEqual(galat, []);
  await b.close(); server.close(); console.log('ok');
})().catch((e) => { console.error(e); process.exit(1) });
