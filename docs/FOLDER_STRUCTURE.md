# Peta folder basebot

Mulai dari `plugins/` untuk mengubah perintah, `src/features/` untuk mengubah perilaku fitur dan `settings.js` untuk mengganti pengaturan bot. [Panduan update](UPDATE.md) mencantumkan perpindahan dari versi sebelumnya.

## Perintah dan fitur

| Lokasi | Isi dan contoh |
| --- | --- |
| [plugins/](../plugins/) | Satu berkas `.js` per perintah. Contohnya [welcome.js](../plugins/group/welcome.js) dan [leave.js](../plugins/group/leave.js). |
| `plugins/<kategori>/handlers/` | Kode bersama berbentuk `.cjs`. [tt.js](../plugins/downloader/tt.js) dan [tiktok.js](../plugins/downloader/tiktok.js) menggunakan [download-tiktok.cjs](../plugins/downloader/handlers/download-tiktok.cjs). |
| [src/features/](../src/features/) | Kode untuk `menu`, `leveling`, `greetings`, `ping`, `finance`, `downloader` dan `sticker`. File kartu mengatur tampilan SVG. |
| [assets/images/](../assets/images/) | Gambar bawaan menu. Audio opsional dibaca dari `assets/audio/ShooNhee.mp3` bila tersedia. |
| [scripts/](../scripts/) | Pencarian, pembuat plugin, validasi sintaks dan pratinjau logger. |
| [tests/unit/](../tests/unit/) | Pengujian per bidang. Simpan tes fitur dalam `features/` dan tes pemuatan plugin dalam `plugins/`. |
| [docs/](README.md) | Panduan penggunaan, pengembangan, operasi dan arsip lama. |

Kategori mengikuti nama di menu. Gunakan `main` untuk menu dan ping, `account` untuk profil, `group` untuk administrasi grup, `owner` untuk pemilik bot, serta `tools` untuk utilitas. Fitur lain memakai `ai`, `downloader`, `finance`, `image`, `media`, `message` dan `sticker`.

## Cara melacak sebuah fitur

1. Jalankan `npm run cari -- ping` untuk melihat titik masuk [ping.js](../plugins/main/ping.js).
2. Jika angka tidak sesuai, periksa [ping.service.js](../src/features/ping/ping.service.js) dan [ping-storage.js](../src/features/ping/ping-storage.js). Jika yang perlu diubah adalah tampilan, buka [ping-card.js](../src/features/ping/ping-card.js).
3. Jalankan `node --test tests/unit/features/ping.test.js`. Uji juga `npm test` sebelum mengajukan perubahan.

## Bagian inti

| Lokasi | Tanggung jawab |
| --- | --- |
| [index.js](../index.js) dan [src/bootstrap/](../src/bootstrap/) | Memulai aplikasi, merakit layanan dan mengelola penghentian bot. |
| [src/config/](../src/config/) | Membaca dan memvalidasi konfigurasi lokal. |
| [src/core/connection/](../src/core/connection/) dan [events/](../src/core/events/) | Pairing, koneksi ulang dan penerimaan event. |
| [src/core/messaging/](../src/core/messaging/) | Parser, konteks pesan, dispatcher, identitas, media dan balasan. |
| [src/core/plugins/](../src/core/plugins/) | Penemuan plugin, validasi, daftar aktif, pemuatan ulang dan indikator proses. |
| [src/core/security/](../src/core/security/) | Hak akses dan pemeriksaan URL. |
| [src/core/database/](../src/core/database/) | Penyimpanan, pengguna, grup, status plugin dan backup. |
| [src/core/logging/](../src/core/logging/) | Tampilan terminal, rotasi log dan referensi error. |
| [src/core/runtime/](../src/core/runtime/) | Antrean pekerjaan, status kesehatan dan pemeriksaan sistem. |
| [src/integrations/](../src/integrations/) | Penghubung WhatsApp dan provider eksternal. |
| `src/app.js`, `src/core/client/`, `src/core/services/` dan `start/lib/` | Jalur kompatibilitas. Untuk kode baru gunakan lokasi utama di tabel ini. |

## Aturan kontribusi

- Pertahankan `index.js` sebagai titik masuk. Simpan logika perintah di plugin dan layanan yang sesuai. Core tidak boleh mengimpor plugin pengguna.
- Akses layanan lewat `ctx`. Hindari saling mengimpor perintah. Pisahkan kode bersama dari file registrasi. Validasi input, batasi ukuran dan waktu tunggu, lalu bersihkan file sementara dalam `finally`.
- Saat memindahkan modul, perbarui import, dokumentasi, skrip dan tes dalam perubahan yang sama. Pertahankan jalur kompatibilitas untuk layanan lama serta nama, izin dan keluaran perintah.
- Jaga sesi, data, log, file sementara dan rahasia di luar Git. Batasi aksesnya ke pengguna yang menjalankan bot.
- Jalankan `npm ci`, `npm run check`, `npm run format:check`, `npm test` dan `npm audit --omit=dev`. Tes aplikasi membuat bot tanpa login. Uji pairing dengan akun uji secara terpisah.
- Ajukan perubahan struktur melalui branch dan pull request. Jangan melakukan force push atau menulis langsung ke `main`.
