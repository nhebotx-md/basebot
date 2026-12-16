# Uji Shonhe Baileys

Shonhe 0.1.0-beta.2 tersedia sebagai arsip npm lokal di vendor/ karena belum diterbitkan ke npm. `npm ci` memasangnya dari lockfile. SHA-256 arsip: `3f85a297a223bebc577bb0bb348e3399ae7b1f26e15e012f4c335843f9fcdb87`. Lisensi dan pemberitahuan asal kode WhiskeySockets 7.2.2 ada di dalam arsip.

Perintah chat pribadi: `.shonhe teks`, `.shonhe tombol`, `.shonhe list`, `.shonhe select`. Ketuk **Konfirmasi tes** untuk memastikan pilihan terbaca. Ganti titik jika menggunakan prefix yang lain.

Plugin memakai socket @itsliaaa/baileys 0.5.6 yang sudah aktif. Tidak membuka koneksi kedua, mengganti sesi, atau memigrasikan menu lama. Tampilan di WhatsApp tetap perlu diuji pada perangkat penerima.

Di Ubuntu Termux, dari salinan main yang bersih, hentikan bot sebelum memperbarui dependensi. Jalankan `git pull --ff-only origin main`, lalu `npm ci` dan `npm start`. Tidak perlu pairing ulang. Jika Git melaporkan perubahan lokal atau konflik, berhenti dan jangan reset.
