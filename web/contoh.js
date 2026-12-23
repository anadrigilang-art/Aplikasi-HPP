// Contoh resep siap pakai. Harga dan takaran di sini perkiraan, jadi selalu ditandai "contoh" di aplikasi.
var ContohResep = {
  // nama: [harga per kemasan, isi, satuan]
  bahan: {
    'Biji kopi': [180000, 1, 'kg'], 'Susu cair': [20000, 1, 'liter'], 'Sirup atau gula cair': [60000, 1, 'liter'],
    'Teh celup': [8000, 25, 'pcs'], 'Gula pasir': [18000, 1, 'kg'], 'Es batu': [2000, 1, 'kg'],
    'Bubuk matcha': [150000, 500, 'g'], 'Bubuk cokelat': [90000, 1, 'kg'], 'Jeruk peras': [20000, 1, 'kg'],
    'Gelas plastik dan tutup': [35000, 50, 'pcs'], 'Beras': [15000, 1, 'kg'], 'Telur': [30000, 16, 'pcs'],
    'Daging ayam': [40000, 1, 'kg'], 'Bumbu dan kecap': [30000, 500, 'g'], 'Minyak goreng': [20000, 1, 'liter'],
    'Mi telur': [20000, 1, 'kg'], 'Sayur': [15000, 1, 'kg'], 'Tepung terigu': [13000, 1, 'kg'], 'Cabai': [50000, 1, 'kg'],
    'Pisang': [20000, 10, 'pcs'], 'Roti tawar': [16000, 10, 'pcs'], 'Mentega': [25000, 500, 'g'], 'Keju': [25000, 250, 'g'],
    'Kotak makan': [40000, 50, 'pcs'],
  },
  // hasil: jadi berapa porsi. Tenaga dan lain dalam rupiah per porsi.
  menu: [
    { nama: 'Es kopi susu', resep: { 'Biji kopi': 18, 'Susu cair': 120, 'Sirup atau gula cair': 20, 'Es batu': 100, 'Gelas plastik dan tutup': 1 }, hasil: 1, tenaga: 1000, lain: 500 },
    { nama: 'Es teh manis', resep: { 'Teh celup': 1, 'Gula pasir': 25, 'Es batu': 150, 'Gelas plastik dan tutup': 1 }, hasil: 1, tenaga: 500, lain: 300 },
    { nama: 'Matcha latte', resep: { 'Bubuk matcha': 8, 'Susu cair': 150, 'Sirup atau gula cair': 20, 'Es batu': 100, 'Gelas plastik dan tutup': 1 }, hasil: 1, tenaga: 1000, lain: 500 },
    { nama: 'Es cokelat', resep: { 'Bubuk cokelat': 25, 'Susu cair': 150, 'Gula pasir': 15, 'Es batu': 100, 'Gelas plastik dan tutup': 1 }, hasil: 1, tenaga: 1000, lain: 500 },
    { nama: 'Es jeruk', resep: { 'Jeruk peras': 200, 'Gula pasir': 25, 'Es batu': 150, 'Gelas plastik dan tutup': 1 }, hasil: 1, tenaga: 700, lain: 300 },
    { nama: 'Nasi goreng', makan: true, resep: { 'Beras': 100, 'Telur': 1, 'Daging ayam': 40, 'Bumbu dan kecap': 20, 'Minyak goreng': 20, 'Kotak makan': 1 }, hasil: 1, tenaga: 2000, lain: 1000 },
    { nama: 'Mi goreng', makan: true, resep: { 'Mi telur': 100, 'Telur': 1, 'Sayur': 50, 'Bumbu dan kecap': 20, 'Minyak goreng': 20, 'Kotak makan': 1 }, hasil: 1, tenaga: 2000, lain: 1000 },
    { nama: 'Ayam geprek', makan: true, resep: { 'Daging ayam': 150, 'Tepung terigu': 50, 'Cabai': 20, 'Minyak goreng': 50, 'Beras': 100, 'Kotak makan': 1 }, hasil: 1, tenaga: 2000, lain: 1000 },
    { nama: 'Pisang goreng (isi 5)', makan: true, resep: { 'Pisang': 10, 'Tepung terigu': 250, 'Gula pasir': 50, 'Minyak goreng': 200, 'Kotak makan': 2 }, hasil: 2, tenaga: 1500, lain: 800 },
    { nama: 'Roti bakar keju', makan: true, resep: { 'Roti tawar': 2, 'Mentega': 15, 'Keju': 30, 'Kotak makan': 1 }, hasil: 1, tenaga: 1500, lain: 700 },
  ],
};
if (typeof module !== 'undefined') module.exports = ContohResep;
