# Shonhe Baileys 0.1.0 di Basebot

Shonhe kini membuka koneksi WhatsApp Basebot melalui `makeWASocket` miliknya. Fork ini berasal dari WhiskeySockets/Baileys 7.2.2. Basebot tidak lagi memasang `@itsliaaa/baileys`; bentuk payload lamanya hanya menjadi referensi kompatibilitas. Logger startup dan kartu/teks `.ping` mengambil identitas paket dari socket yang benar-benar dibuat.

## Pemasangan di Ubuntu/Termux

1. Hentikan bot lama dengan Ctrl+C. Cek `git status -sb` dan buat cadangan privat atas folder sesi yang diatur di konfigurasi, serta database dan konfigurasi. Jangan membagikan cadangan atau pairing code.
2. Di folder `~/basebot`, jalankan `git pull --ff-only origin main && npm ci && npm start`. Lockfile mengarahkan `npm ci` ke [Shonhe Baileys 0.1.0 di npm](https://www.npmjs.com/package/shonhe-baileys/v/0.1.0). Tidak perlu mengunduh TGZ terpisah.
3. Cek `.ping`: seharusnya tertulis **Shonhe Baileys 0.1.0**. Uji `.shonhe teks`, `.shonhe tombol`, `.shonhe list`, dan `.shonhe select` di chat pribadi.
4. Direktori sesi dan cara simpan kredensial tidak diubah. Jika muncul permintaan pairing padahal sesi sebelumnya aktif, hentikan bot dulu dan periksa konfigurasi serta cadangan. Jangan menghapus folder sesi atau menjalankan dua bot dengan sesi yang sama.

## Kompatibilitas plugin

Input legacy buttons, list, native flow, template, carousel, album, audio footer dan beberapa wrapper dipetakan ke format fork baru. Tabel/kode/link khusus dapat tampil sebagai teks biasa. Tampilan di perangkat penerima tetap perlu diuji. Versi final paket bukan jaminan bahwa setiap format eksperimental WhatsApp tampil.

Plugin uji yang dipasang manual sebelumnya tidak ditimpa oleh update repository. Mode pembayaran offline pada `.ujikhusus` versi lama masih mengimpor itsliaaa, jadi perlu plugin yang diperbarui bila ingin menjalankan ulang simulasi itu. Badge AI/Meta, paket stiker, dan invoice tidak dijanjikan kompatibel. Mengganti library tidak mengesahkan transaksi dan bukan integrasi resmi WhatsApp.

## Rollback

Sebelum berpindah fork, catat commit aktif dan cadangkan sesi. Bila butuh rollback, gunakan checkout terpisah pada commit Basebot sebelumnya; hentikan proses baru, pulihkan **salinan** sesi sebelum migrasi ke lokasi yang dipakai checkout pemulihan, lalu jalankan `npm ci`. Jangan `git reset --hard` atau menimpa folder kerja untuk mundur.
