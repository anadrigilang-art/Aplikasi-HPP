// Jembatan ke Android: menyimpan data ke SQLite, tombol Kembali, dan warna ikon bilah status.
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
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
    jadwalkanCadangan();
  }).catch((e) => {
    console.error('Gagal menyimpan', e);
    window.Aplikasi.saatGagal?.();
  });
  return menulis;
};

// Cadangan otomatis: satu file per hari di folder Dokumen/HPP, tujuh file terakhir disimpan.
// Folder itu tidak ikut terhapus saat aplikasi dicopot.
const FOLDER = 'HPP';
const KUNCI_INFO = 'hpp-cadangan';
let info = {};
try { info = JSON.parse(localStorage.getItem(KUNCI_INFO)) || {}; } catch { /* mulai dari kosong */ }
let perluCadangan = false;
let jedaCadangan = 0;
const catatInfo = (baru) => {
  info = { ...info, ...baru };
  localStorage.setItem(KUNCI_INFO, JSON.stringify(info));
};
const dua = (n) => String(n).padStart(2, '0');

const cadangkan = async () => {
  clearTimeout(jedaCadangan);
  jedaCadangan = 0;
  if (!perluCadangan) return;
  perluCadangan = false;
  try {
    // Android 10 ke bawah butuh izin. Izin hanya diminta saat pengguna mengetuk tombolnya.
    if ((await Filesystem.checkPermissions()).publicStorage !== 'granted') {
      catatInfo({ izin: true });
      return;
    }
    const d = new Date();
    const nama = `cadangan-hpp-${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
    const data = `{${Object.entries(terakhir).map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(',')}}`;
    const tulisFile = (n) => Filesystem.writeFile({
      path: `${FOLDER}/${n}`, data, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true,
    });
    // File bernama sama dari pemasangan sebelumnya tidak boleh ditimpa oleh Android, jadi dibuat nama lain.
    await tulisFile(`${nama}.json`).catch(() => tulisFile(`${nama}-${dua(d.getHours())}${dua(d.getMinutes())}.json`));
    catatInfo({ w: Date.now(), izin: false, gagal: false });
    const { files } = await Filesystem.readdir({ path: FOLDER, directory: Directory.Documents });
    const lama = files.map((f) => f.name).filter((n) => /^cadangan-hpp-.*\.json$/.test(n)).sort().reverse().slice(7);
    for (const n of lama) await Filesystem.deleteFile({ path: `${FOLDER}/${n}`, directory: Directory.Documents }).catch(() => {});
  } catch (e) {
    console.error('Cadangan otomatis gagal', e);
    catatInfo({ gagal: true });
  }
};
const jadwalkanCadangan = () => {
  perluCadangan = true;
  if (!jedaCadangan) jedaCadangan = setTimeout(cadangkan, 60000);
};
const saatDitutup = () => tulis().then(cadangkan);

const keBase64 = (b) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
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

  infoCadangan: () => info,

  async izinCadangan() {
    await Filesystem.requestPermissions();
    catatInfo({ izin: false });
    perluCadangan = true;
    await cadangkan();
  },

  // Membuka menu Bagikan Android, tempat pengguna memilih Google Drive, WhatsApp, dan lainnya.
  async bagikan(nama, isi) {
    const { uri } = await Filesystem.writeFile({ path: nama, data: keBase64(isi), directory: Directory.Cache });
    try {
      await Share.share({ title: nama, files: [uri] });
    } catch (e) {
      if (!/cancel/i.test(e?.message)) throw e;
    }
  },

  bilah(gelap) {
    const malam = gelap || matchMedia('(prefers-color-scheme: dark)').matches;
    SystemBars.setStyle({ style: malam ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  },
};

document.addEventListener('visibilitychange', () => { if (document.hidden) saatDitutup(); });
App.addListener('pause', saatDitutup);
App.addListener('backButton', async ({ canGoBack }) => {
  if (canGoBack && location.hash && location.hash !== '#menu') return history.back();
  await saatDitutup();
  App.minimizeApp();
});
