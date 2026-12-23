// Jembatan ke Android: menyimpan data ke SQLite, tombol Kembali, dan warna ikon bilah status.
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import './huruf.css';

const NAMA_DB = 'hpp';
const sqlite = new SQLiteConnection(CapacitorSQLite);
let db = null;
let terakhir = {}; // teks JSON tiap bagian yang sudah ada di SQLite
let antre = null; // data terbaru yang belum ditulis
let jeda = 0;
let menulis = Promise.resolve();

const tulis = () => {
  clearTimeout(jeda);
  jeda = 0;
  menulis = menulis.then(async () => {
    if (!antre || !db) return;
    const data = antre;
    antre = null;
    // Hanya bagian yang berubah yang ditulis, supaya foto tidak ikut ditulis ulang setiap kali.
    const baru = Object.entries(data)
      .map(([kunci, isi]) => [kunci, JSON.stringify(isi)])
      .filter(([kunci, isi]) => terakhir[kunci] !== isi);
    if (!baru.length) return;
    await db.executeSet(
      baru.map(([kunci, isi]) => ({
        statement: 'INSERT OR REPLACE INTO bagian (kunci, isi, diubah) VALUES (?, ?, ?)',
        values: [kunci, isi, Date.now()],
      })),
      true,
    );
    for (const [kunci, isi] of baru) terakhir[kunci] = isi;
  }).catch((e) => {
    console.error('Gagal menyimpan', e);
    window.Aplikasi.saatGagal?.();
  });
  return menulis;
};

window.Aplikasi = {
  saatGagal: null,

  // Kalau gagal dibuka, db tetap null sehingga data lama tidak pernah tertimpa.
  async muat() {
    const ada = (await sqlite.checkConnectionsConsistency()).result
      && (await sqlite.isConnection(NAMA_DB, false)).result;
    const d = ada
      ? await sqlite.retrieveConnection(NAMA_DB, false)
      : await sqlite.createConnection(NAMA_DB, false, 'no-encryption', 1, false);
    await d.open();
    await d.execute('CREATE TABLE IF NOT EXISTS bagian (kunci TEXT PRIMARY KEY NOT NULL, isi TEXT NOT NULL, diubah INTEGER NOT NULL)');
    const baris = (await d.query('SELECT kunci, isi FROM bagian')).values ?? [];
    terakhir = Object.fromEntries(baris.map((b) => [b.kunci, b.isi]));
    db = d;
    if (!baris.length) return null;
    return Object.fromEntries(baris.map((b) => [b.kunci, JSON.parse(b.isi)]));
  },

  simpan(data) {
    if (!db) return window.Aplikasi.saatGagal?.();
    antre = data;
    if (!jeda) jeda = setTimeout(tulis, 250);
  },

  bilah(gelap) {
    const malam = gelap || matchMedia('(prefers-color-scheme: dark)').matches;
    SystemBars.setStyle({ style: malam ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  },
};

document.addEventListener('visibilitychange', () => { if (document.hidden) tulis(); });
App.addListener('pause', tulis);
App.addListener('backButton', async ({ canGoBack }) => {
  if (canGoBack && location.hash && location.hash !== '#menu') return history.back();
  await tulis();
  App.minimizeApp();
});
