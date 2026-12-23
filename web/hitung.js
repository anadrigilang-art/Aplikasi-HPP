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

  // Komisi dan promo dihitung dari harga pasang (sebelum diskon).
  const jual = (harga, modal, k) => {
    const komisi = harga * k.komisi / 100;
    const promo = harga * k.promo / 100;
    const biaya = k.biaya / Math.max(1, k.porsi) + k.kemas;
    return { komisi, promo, biaya, laba: harga - komisi - promo - biaya - modal };
  };

  // Harga pasang agar laba per porsi tetap: (HPP + laba + biaya) / (1 - komisi - promo).
  const hargaBalik = (modal, laba, k) => {
    const sisa = 1 - (k.komisi + k.promo) / 100;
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

  const bulat = (x, ke = 500) => Math.ceil(x / ke - 1e-9) * ke;
  const hargaMargin = (modal, m) => m < 100 ? modal / (1 - m / 100) : null;

  // "1.500" = 1500, "0,5" = 0.5, "0.5" = 0.5
  const angka = s => {
    s = String(s).replace(/[^\d.,]/g, '');
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(s)) s = s.replace(/\./g, '');
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  };
  return { KALI, DASAR, butuh, bisaDibuat, satuan, hpp, jual, hargaBalik, bulat, hargaMargin, angka };
})();
if (typeof module !== 'undefined') module.exports = Hitung;
