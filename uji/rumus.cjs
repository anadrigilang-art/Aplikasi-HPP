const H=require('../web/hitung.js'),a=require('assert');
const k={komisi:20,promo:0,biaya:0,porsi:1,kemas:0};
a.equal(H.jual(10000,4000,k).laba,4000);
a.equal(H.bulat(H.hargaBalik(4000,6000,k)),12500);
a.equal(H.jual(20000,0,k).laba,16000);
a.equal(H.jual(18000,0,k).laba,14400);
const k2={komisi:20,promo:10,biaya:1000,porsi:2,kemas:300};
a.ok(Math.abs(H.jual(H.hargaBalik(4000,6000,k2),4000,k2).laba-6000)<1e-6);
a.equal(H.hargaBalik(1,1,{...k,komisi:80,promo:20}),null);
const b=[{id:'x',harga:20000,isi:1,sat:'kg'}],p={resep:[{b:'x',n:100}],hasil:2,susut:20,kemas:100,tenaga:0,lain:0};
a.equal(H.hpp(p,b).total,1350); a.ok(Math.abs(H.hpp(p,b,()=>1.1).total-1475)<1e-6);
a.equal(H.hpp({...p,hasil:0},b).sah,false);
for(const [s,n] of [['1.500',1500],['1.250.000',1250000],['0,5',.5],['0.5',.5],['0.500',.5],['12,5',12.5],['',0],['1500',1500]])a.equal(H.angka(s),n,s);

const bs=[{id:'s',nama:'Susu',stok:5,sat:'liter'},{id:'k',nama:'Kopi',stok:2,sat:'kg'},{id:'c',nama:'Botol',stok:60,sat:'pcs'}],pr={resep:[{b:'k',n:18},{b:'s',n:150},{b:'c',n:1}],hasil:1,susut:0};
let m=H.bisaDibuat(pr,bs);a.equal(m.porsi,33);a.equal(m.batas.id,'s');
a.ok(H.butuh(pr,bs,33).every(x=>!x.kurang));a.ok(H.butuh(pr,bs,34).find(x=>x.b.id==='s').kurang>99);
a.equal(H.bisaDibuat({...pr,hasil:10,susut:50},bs).porsi,166); // susu 5000/(150/5)
a.equal(H.bisaDibuat({...pr,resep:[{b:'s',n:75},{b:'s',n:75}]},bs).porsi,33);
a.equal(H.bisaDibuat({...pr,resep:[]},bs),null);a.equal(H.bisaDibuat({...pr,hasil:0},bs),null);a.equal(H.bisaDibuat({...pr,resep:[{b:'z',n:1}]},bs),null);
a.equal(H.bisaDibuat({...pr,resep:[{b:'s',n:.1}]},[{id:'s',stok:.3,sat:'ml'}]).porsi,3);
console.log('ok');

// PPN dikenakan atas komisi: 20% + 11% dari 20% = 22,2%.
const go={...k,ppn:11,biaya:1000};a.equal(Math.round(H.jual(20000,0,go).laba),14560);
a.ok(Math.abs(H.jual(H.hargaBalik(4000,6000,go),4000,go).laba-6000)<1e-6);

// Penjualan memakai stok jadi dulu, lalu bahan, dan bisa dikembalikan persis.
{const bb=[{id:'s',stok:1,sat:'liter'},{id:'c',stok:10,sat:'pcs'}],q={stok:2,hasil:1,susut:0,resep:[{b:'s',n:100},{b:'c',n:1}]},c={n:0,stok:0,uang:0,pot:0,hpp:0,bahan:{}},per={harga:10000,pot:2000,hpp:3000};
H.catatJual(c,q,bb,5,per);a.deepEqual([q.stok,bb[0].stok,bb[1].stok,c.stok,c.uang],[0,.7,7,2,50000]);
H.catatJual(c,q,bb,-1,per);a.deepEqual([q.stok,bb[0].stok,bb[1].stok,c.n,c.uang],[0,.8,8,4,40000]);
H.catatJual(c,q,bb,-3,per);a.deepEqual([q.stok,bb[0].stok,bb[1].stok,c.n,c.hpp],[1,1,10,1,3000]);
H.catatJual(c,q,bb,-1,per);a.deepEqual([q.stok,bb[0].stok,c.n,c.uang],[2,1,0,0]);
// Bahan yang kurang tidak menjadi minus, dan yang kembali hanya yang benar-benar terpakai.
H.catatJual(c,q,bb,14,per);a.deepEqual([bb[0].stok,bb[1].stok],[0,0]);H.catatJual(c,q,bb,-14,per);a.deepEqual([q.stok,bb[0].stok,bb[1].stok],[2,1,10]);}
a.equal(H.porsiImpas(2600000,26,5000),20);a.equal(H.porsiImpas(1,26,0),null);

// Contoh resep hanya memakai bahan yang terdaftar.
const R=require('../web/contoh.js');for(const m of R.menu)for(const n in m.resep)a.ok(R.bahan[n],n);
console.log('ok');
