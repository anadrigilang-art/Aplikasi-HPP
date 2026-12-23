// Semua rumus aplikasi ada di sini, terpisah dari tampilan, supaya bisa diuji sendiri.
var Hitung = (() => {
  const KALI = { g: 1, kg: 1000, ml: 1, liter: 1000, pcs: 1 };
  const DASAR = { g: 'g', kg: 'g', ml: 'ml', liter: 'ml', pcs: 'pcs' };

  // Harga per g, ml, atau pcs.
  const satuan = b => {
    const isi = b.isi * (KALI[b.sat] || 1);
    return isi > 0 ? b.harga / isi : 0;
  };

  // naik: fungsi id bahan -> pengali harga (1 = tetap), dipakai simulasi.
  const hpp = (p, bahan, naik = () => 1) => {
    const total = p.resep.reduce((s, r) => {
      const b = bahan.find(x => x.id === r.b);
      return s + (b ? satuan(b) * naik(b.id) * r.n : 0);
    }, 0);
    const jadi = p.hasil * (1 - p.susut / 100);
    const perPorsi = jadi > 0 ? total / jadi : 0;
    return { bahan: perPorsi, total: perPorsi + p.kemas + p.tenaga + p.lain, sah: jadi > 0 };
  };

  // Komisi dalam persen, sudah termasuk PPN yang dikenakan atas komisi itu.
  const komisiPenuh = k => k.komisi * (1 + (k.ppn || 0) / 100);

  // Komisi dan promo dihitung dari harga pasang (sebelum diskon).
  const jual = (harga, modal, k) => {
    const komisi = harga * komisiPenuh(k) / 100;
    const promo = harga * k.promo / 100;
    const biaya = k.biaya / Math.max(1, k.porsi) + k.kemas;
    return { komisi, promo, biaya, laba: harga - komisi - promo - biaya - modal };
  };

  // Harga pasang agar laba per porsi tetap: (HPP + laba + biaya) / (1 - komisi - promo).
  const hargaBalik = (modal, laba, k) => {
    const sisa = 1 - (komisiPenuh(k) + k.promo) / 100;
    if (sisa <= 0) return null;
    return (modal + laba + k.biaya / Math.max(1, k.porsi) + k.kemas) / sisa;
  };

  // Bahan yang diperlukan untuk membuat q porsi, dalam g, ml, atau pcs, dibandingkan dengan stok.
  const butuh = (p, bahan, q) => {
    const jadi = p.hasil * (1 - p.susut / 100);
    if (!(jadi > 0)) return null;
    const total = new Map();
    for (const r of p.resep) if (r.n > 0) total.set(r.b, (total.get(r.b) || 0) + r.n * q / jadi);
    return [...total].map(([id, perlu]) => {
      const b = bahan.find(x => x.id === id);
      const ada = b ? b.stok * (KALI[b.sat] || 1) : 0;
      return { b, perlu, ada, kurang: Math.max(0, perlu - ada - 1e-6) };
    });
  };

  // Berapa porsi yang bisa dibuat dari sisa bahan, dan bahan mana yang habis lebih dulu.
  // null kalau resepnya belum lengkap.
  const bisaDibuat = (p, bahan) => {
    const satu = butuh(p, bahan, 1);
    if (!satu || !satu.length || satu.some(x => !x.b)) return null;
    const batas = satu.reduce((a, x) => x.ada / x.perlu < a.ada / a.perlu ? x : a);
    return { porsi: Math.floor(batas.ada / batas.perlu + 1e-6), batas: batas.b };
  };

  // Menambah (d > 0) atau mengurangi (d < 0) penjualan pada catatan c.
  // Stok jadi dipakai lebih dulu, sisanya dianggap dibuat saat dipesan sehingga stok bahan yang berkurang.
  // c.stok dan c.bahan mencatat apa yang terpakai, supaya bisa dikembalikan persis saat catatan dikurangi.
  const catatJual = (c, p, bahan, d, per) => {
    const rapikan = x => +x.toFixed(6);
    if (d > 0) {
      const jadi = p ? Math.min(d, p.stok) : 0;
      if (p) p.stok -= jadi;
      c.stok += jadi;
      if (p && d > jadi) for (const x of butuh(p, bahan, d - jadi) || []) {
        if (!x.b) continue;
        const pakai = Math.min(x.ada, x.perlu);
        x.b.stok = rapikan(Math.max(0, x.b.stok - pakai / KALI[x.b.sat]));
        c.bahan[x.b.id] = (c.bahan[x.b.id] || 0) + pakai;
      }
      c.n += d; c.uang += d * per.harga; c.pot += d * per.pot; c.hpp += d * per.hpp;
      return;
    }
    d = Math.min(-d, c.n);
    if (!d) return;
    const dibuat = c.n - c.stok, batal = Math.min(d, dibuat), sisa = (c.n - d) / c.n;
    if (batal > 0) for (const id in c.bahan) {
      const kembali = c.bahan[id] * batal / dibuat, b = bahan.find(x => x.id === id);
      if (b) b.stok = rapikan(b.stok + kembali / KALI[b.sat]);
      c.bahan[id] -= kembali;
    }
    if (p) p.stok += d - batal;
    c.stok -= d - batal;
    c.n -= d; c.uang *= sisa; c.pot *= sisa; c.hpp *= sisa;
  };

  // Porsi yang harus terjual per hari agar biaya tetap sebulan tertutup. null kalau per porsi tidak untung.
  const porsiImpas = (tetap, hari, laba) => laba > 0 && hari > 0 ? Math.ceil(tetap / hari / laba - 1e-9) : null;

  const bulat = (x, ke = 500) => Math.ceil(x / ke - 1e-9) * ke;
  const hargaMargin = (modal, m) => m < 100 ? modal / (1 - m / 100) : null;

  // "1.500" = 1500, "0,5" = 0.5, "0.5" = 0.5
  const angka = s => {
    s = String(s).replace(/[^\d.,]/g, '');
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  };
  return { komisiPenuh, catatJual, porsiImpas, KALI, DASAR, butuh, bisaDibuat, satuan, hpp, jual, hargaBalik, bulat, hargaMargin, angka };
})();
if (typeof module !== 'undefined') module.exports = Hitung;
