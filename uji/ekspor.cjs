// Menulis contoh Excel dan PDF ke folder yang diberikan, untuk dibuka dan diperiksa.
const E = require('../web/ekspor.js'), fs = require('fs'), path = require('path'), a = require('assert');
const tabel = [
  { judul: 'HPP & harga', kolom: [{ n: 'Menu', l: 4 }, { n: 'HPP', l: 2, r: 1 }], baris: [['Kopi <susu> "gula" & (aren) \\ −', 9250.5], ['Teh é 茶', 1000000], ...Array.from({ length: 90 }, (_, i) => ['Menu ' + i, i * 1000])] },
  { judul: 'Kosong', kolom: [{ n: 'Tanggal', l: 1 }], baris: [] },
];
const x = E.excel(tabel), p = E.pdf('Laporan', 'Desember 2026', tabel);
a.equal(String.fromCharCode(...x.slice(0, 2)), 'PK');
a.equal(String.fromCharCode(...p.slice(0, 5)), '%PDF-');
const ke = process.argv[2];
if (ke) { fs.writeFileSync(path.join(ke, 'uji.xlsx'), x); fs.writeFileSync(path.join(ke, 'uji.pdf'), p); }
console.log('ok');
