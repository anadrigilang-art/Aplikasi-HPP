# Aplikasi HPP

Aplikasi Android untuk menghitung HPP, stok, dan harga jual usaha makanan dan minuman. Berjalan tanpa internet dan menyimpan data di HP.

## Isi folder

| Folder | Isi |
| --- | --- |
| `web/` | Tampilan (`index.html`), semua rumus (`hitung.js`), dan gambar kota (`kota.svg`). Bisa dibuka langsung di browser. |
| `src/` | Bagian khusus Android: SQLite, tombol Kembali, bilah status, dan huruf. |
| `skrip/` | Menyusun `web/` dan `src/` menjadi `www/`, yang dimasukkan ke aplikasi. |
| `android/` | Proyek Android dari Capacitor. |
| `uji/` | Uji rumus dan uji aplikasi di Chrome dengan SQLite tiruan. |

## Membuat APK

Butuh Node 24, JDK 21, dan Android SDK (`ANDROID_HOME`) dengan `platforms;android-37.0`.

```sh
npm ci
CHROME=/usr/bin/google-chrome npm test
npm run apk
```

Hasilnya ada di `android/app/build/outputs/apk/debug/app-debug.apk`.

## Mengganti nama

- Nama di layar pembuka: `MEREK` di `web/index.html`.
- Nama di bawah ikon: `appName` di `capacitor.config.json` dan `android/app/src/main/res/values/strings.xml`.
- ID aplikasi (`com.dwaradigital.hpp.uji`) masih sementara. Tentukan yang tetap sebelum rilis, karena setelah masuk Play Store tidak bisa diganti. Letaknya di `capacitor.config.json`, `android/app/build.gradle`, `strings.xml`, dan nama paket `MainActivity`.

Kunci tanda tangan rilis tidak boleh disimpan di repositori ini.
