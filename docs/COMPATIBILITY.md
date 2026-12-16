# Kompatibilitas

- Runtime ditetapkan Node.js `>=22.13.0` dan aplikasi tetap menggunakan CommonJS. Package Baileys bertipe ESM; core memuatnya dengan `await import()` dari CommonJS agar tidak mengandalkan dukungan `require(ESM)` eksperimental antarversi Node.
- Shonhe Baileys dipin pada [rilis npm `0.1.0`](https://www.npmjs.com/package/shonhe-baileys/v/0.1.0), fork dari WhiskeySockets 7.2.2. Perubahan versi harus ditinjau ulang terhadap API dan diikuti lockfile serta tes.
- Auth memakai `useMultiFileAuthState`; event `creds.update` disimpan serial dan di-flush sebelum reconnect/shutdown. Pairing code generated diminta setelah sinyal socket siap dan tidak memakai kode kustom.
- Disconnect `515` (`restartRequired`) bukan logout: setelah write auth selesai, MUSE-MD segera membuat socket baru. Koneksi yang berhasil tetap harus berakhir di event `open`; kode pairing tercetak atau 515 saja tidak membuktikan pairing telah diterima.
- Versi protokol WhatsApp tidak diambil dinamis dari URL `master` pada setiap startup.
- Shonhe memakai Jimp sebagai backend thumbnail/profil yang tersedia di Linux ARM64. QR terminal tidak digunakan.
- CI memverifikasi Node.js 22 dan 24. Tes transport lokal tidak masuk ke WhatsApp. Uji pairing penuh memerlukan akun uji operator.

Konfirmasi ulang kompatibilitas Baileys sebelum upgrade dan hindari menampilkan credential, pairing code, atau data private saat debugging.

## Referensi API Baileys

Lihat [migrasi Shonhe](SHONHE-BAILEYS.md) dan [sumber WhiskeySockets](https://github.com/WhiskeySockets/Baileys).
