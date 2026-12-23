// Membuat file Excel (.xlsx) dan PDF langsung di HP, tanpa internet dan tanpa pustaka luar.
// tabel: [{judul, kolom: [{n: nama, l: lebar relatif, r: rata kanan}], baris: [[teks atau angka]]}]
var Ekspor = (() => {
  const teksKe = s => new TextEncoder().encode(s);

  // ---------- ZIP tanpa kompresi, wadah file xlsx ----------
  const TABEL_CRC = Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc = b => {
    let c = ~0;
    for (const x of b) c = TABEL_CRC[(c ^ x) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  };
  const gabung = bagian => {
    const hasil = new Uint8Array(bagian.reduce((s, b) => s + b.length, 0));
    let i = 0;
    for (const b of bagian) { hasil.set(b, i); i += b.length; }
    return hasil;
  };
  const kepala = (panjang, isi) => {
    const v = new DataView(new ArrayBuffer(panjang));
    for (const [posisi, ukuran, nilai] of isi) ukuran === 4 ? v.setUint32(posisi, nilai, true) : v.setUint16(posisi, nilai, true);
    return new Uint8Array(v.buffer);
  };
  const zip = berkas => {
    const isi = [], pusat = [];
    let posisi = 0;
    for (const [nama, teks] of berkas) {
      const n = teksKe(nama), d = teksKe(teks), c = crc(d);
      const lokal = kepala(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x800], [12, 2, 33], [14, 4, c], [18, 4, d.length], [22, 4, d.length], [26, 2, n.length]]);
      pusat.push(kepala(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x800], [14, 2, 33], [16, 4, c], [20, 4, d.length], [24, 4, d.length], [28, 2, n.length], [42, 4, posisi]]), n);
      isi.push(lokal, n, d);
      posisi += lokal.length + n.length + d.length;
    }
    const p = gabung(pusat);
    return gabung([...isi, p, kepala(22, [[0, 4, 0x06054b50], [8, 2, berkas.length], [10, 2, berkas.length], [12, 4, p.length], [16, 4, posisi]])]);
  };

  // ---------- Excel ----------
  const xml = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const huruf = i => (i > 25 ? huruf(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);
  const AWAL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const excel = tabel => {
    const sel = (v, x, y, gaya) => typeof v === 'number' && Number.isFinite(v)
      ? `<c r="${huruf(x)}${y}" s="2"><v>${+v.toFixed(4)}</v></c>`
      : `<c r="${huruf(x)}${y}" t="inlineStr"${gaya ? ` s="${gaya}"` : ''}><is><t xml:space="preserve">${xml(v ?? '')}</t></is></c>`;
    const lembar = t => `${AWAL}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${t.kolom.map((k, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(12, k.l * 11)}" customWidth="1"/>`).join('')}</cols><sheetData>${[t.kolom.map(k => k.n), ...t.baris].map((b, y) => `<row r="${y + 1}">${b.map((v, x) => sel(v, x, y + 1, y ? 0 : 1)).join('')}</row>`).join('')}</sheetData></worksheet>`;
    const TIPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    const HUB = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const PAKET = 'http://schemas.openxmlformats.org/package/2006';
    return zip([
      ['[Content_Types].xml', `${AWAL}<Types xmlns="${PAKET}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TIPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TIPE}.styles+xml"/>${tabel.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TIPE}.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${AWAL}<Relationships xmlns="${PAKET}/relationships"><Relationship Id="rId1" Type="${HUB}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${AWAL}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${HUB}"><sheets>${tabel.map((t, i) => `<sheet name="${xml(t.judul).slice(0, 31)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${AWAL}<Relationships xmlns="${PAKET}/relationships">${tabel.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${HUB}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${tabel.length + 1}" Type="${HUB}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${AWAL}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="3" applyNumberFormat="1"/></cellXfs></styleSheet>`],
      ...tabel.map((t, i) => [`xl/worksheets/sheet${i + 1}.xml`, lembar(t)]),
    ]);
  };

  // ---------- PDF A4 dengan huruf Helvetica bawaan ----------
  // Lebar huruf Helvetica per 1000 satuan, untuk kode 32 sampai 126.
  const LEBAR = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
  const polos = s => String(s ?? '').replace(/[−–—]/g, '-').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
  const ukur = (s, sz) => [...s].reduce((a, c) => a + (LEBAR[c.charCodeAt(0) - 32] || 556), 0) * sz / 1000;
  const potong = (s, lebar, sz) => {
    if (ukur(s, sz) <= lebar) return s;
    while (s && ukur(s + '..', sz) > lebar) s = s.slice(0, -1);
    return s + '..';
  };
  const angkaId = n => (Math.round(n) || 0).toLocaleString('id-ID');
  const pdf = (judul, sub, tabel) => {
    const L = 595, T = 842, M = 40, halaman = [];
    let isi, y;
    const tulis = (s, x, sz, tebal, warna = '0.09 0.1 0.14') => isi.push(`BT /F${tebal ? 2 : 1} ${sz} Tf ${warna} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${s.replace(/[\\()]/g, '\\$&')}) Tj ET`);
    const baru = () => { isi = []; halaman.push(isi); y = T - 50; };
    baru();
    tulis(polos(judul), M, 18, true);
    y -= 18;
    tulis(polos(sub), M, 10, false, '0.36 0.38 0.45');
    y -= 14;
    for (const t of tabel) {
      const total = t.kolom.reduce((a, k) => a + k.l, 0), w = t.kolom.map(k => k.l / total * (L - 2 * M));
      const baris = (b, tebal) => {
        let x = M;
        b.forEach((v, i) => {
          const s = potong(typeof v === 'number' ? angkaId(v) : polos(v), w[i] - 6, 9);
          tulis(s, t.kolom[i].r ? x + w[i] - 3 - ukur(s, 9) * (tebal ? 1.06 : 1) : x + 1, 9, tebal);
          x += w[i];
        });
        isi.push(`0.89 0.9 0.93 RG 0.6 w ${M} ${(y - 5).toFixed(1)} m ${L - M} ${(y - 5).toFixed(1)} l S`);
        y -= 17;
      };
      const kepalaTabel = lanjut => {
        tulis(polos(t.judul) + (lanjut ? ' (lanjutan)' : ''), M, 13, true);
        y -= 20;
        baris(t.kolom.map(k => k.n), true);
      };
      y -= 18;
      if (y < 120) baru();
      kepalaTabel(false);
      for (const b of t.baris) {
        if (y < 50) { baru(); kepalaTabel(true); }
        baris(b, false);
      }
      if (!t.baris.length) { tulis('Belum ada data.', M + 1, 9); y -= 17; }
    }
    const objek = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${halaman.length}/Kids[${halaman.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}]>>`,
      '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>'];
    halaman.forEach((h, i) => {
      y = 26; isi = h;
      tulis(`Halaman ${i + 1} dari ${halaman.length}`, M, 8, false, '0.36 0.38 0.45');
      const s = h.join('\n');
      objek.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${L} ${T}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`);
    });
    let out = '%PDF-1.4\n';
    const letak = objek.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
    const x = out.length;
    out += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n${letak.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objek.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
    return teksKe(out);
  };
  return { excel, pdf };
})();
if (typeof module !== 'undefined') module.exports = Ekspor;
