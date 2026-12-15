# Kartu level MUSE-MD

Progres mengikuti akun pengguna di seluruh chat. XP, level dan koin lama tetap ada. Poin aktivitas baru mulai dari nol dan tidak bisa dibelanjakan sebagai koin.

| Perintah | Fungsi |
| --- | --- |
| `.level` | Menampilkan kartu dengan progres XP di level saat ini. Caption memuat XP total. |
| `.level orbit`, `.level senja`, `.level arcade` | Menyimpan tema untuk profil dan notifikasi. Tema awal Orbit. |
| `.level tingkat` | Menampilkan enam tingkat beserta batas levelnya. |
| `.level foto on` atau `.level foto off` | Mengizinkan atau menghentikan pemakaian foto profil pada kartu di semua grup. Default grup memakai inisial. |
| `.leveling`, `.leveling on`, `.leveling off` | Admin grup atau pemilik bot dapat memeriksa dan mengubah notifikasi otomatis grup itu. Default nonaktif. |
| `.profile` | Menampilkan poin bersama data akun lainnya. |

## Perolehan

Pesan teks, foto, video, audio, stiker dan dokumen yang memenuhi syarat memberi 5 XP dan 1 poin, maksimal sekali per 60 detik secara global. Pengaturan `profile.expPerMessage` dan `profile.expCooldownMs` tetap berlaku. Riwayat append, pesan bot sendiri, newsletter, dan pesan yang diblokir anti-link tidak menghasilkan poin. Saat pesan menaikkan level, setiap level yang dilewati memberi 25 poin tambahan. Perubahan XP manual tidak memberi bonus pesan.

Level L dimulai pada `100 × (L − 1)²` XP total. Level 2 dimulai pada 100 XP dan level 3 pada 400 XP. Pangkat berubah pada level 1 (Pemula), 5 (Penjelajah), 10 (Ahli), 20 (Elite), 30 (Master), dan 50 (Legenda). Level terus bertambah setelah 50.

## Tampilan

Chat pribadi menampilkan kartu otomatis saat naik level. Di grup, sakelar notifikasi tidak mengubah perolehan XP. Pengguna yang mengaktifkan foto grup perlu menyadari bahwa anggota grup dapat melihat foto yang bisa diakses bot. Bot memakai inisial jika foto tidak tersedia dan tidak menyimpan foto ke database.

Kartu dibuat dari SVG dan dikirim sebagai PNG 1200 × 460 menggunakan `@napi-rs/image` yang sudah terpasang di proyek. Sediakan font sistem seperti DejaVu Sans untuk teks. Jika proses render atau pengiriman gambar gagal, bot mencoba mengirim ringkasan teks.

Jalankan `node --test tests/unit/database/database.test.js tests/unit/features/level.test.js` setelah memasang dependensi.
