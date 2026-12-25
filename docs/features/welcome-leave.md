# Kartu anggota grup

Admin grup yang sudah terdaftar dan pemilik bot dapat memakai perintah ini di dalam grup. Gunakan awalan yang berlaku pada bot. Satu grup bisa menggunakan tema sambutan dan perpisahan yang berbeda.

| Perintah | Hasil |
| --- | --- |
| `.welcome` atau `.welcome-status` | Lihat status dan tema sambutan. |
| `.leave` atau `.leave-status` | Lihat status dan tema perpisahan. |
| `.welcome-model orbit` atau `.leave-model senja` | Atur satu tema tanpa mengubah sakelar aktif. |
| `.welcome-preview tiket` atau `.leave-preview orbit` | Coba kartu tanpa mengubah pengaturan. |
| `.welcome model` | Lihat menu pilihan desain baru dan ID klasik. |
| `.welcome preview orbit` | Tampilkan contoh untuk pengirim di grup tanpa menyimpan perubahan. |
| `.leave preview senja` | Tampilkan contoh perpisahan di grup. Tanpa nama tema, gunakan tema tersimpan. |
| `.welcome on orbit` | Aktifkan kartu sambutan bertema luar angkasa. |
| `.leave on senja` | Aktifkan kartu perpisahan dengan latar pegunungan. |
| `.welcome model tiket` | Ubah tema menjadi tiket pesawat tanpa mengubah status aktif. |
| `.leave off` | Matikan pesan perpisahan di grup ini. |

Semua perintah di atas berada di kategori `group`. Perintah utama `.welcome` dan `.leave` mendukung argumen yang sama. `on` tanpa model memakai pilihan terakhir. Di grup baru, kedua fitur nonaktif sampai diaktifkan. Tema awal untuk sambutan adalah Orbit dan untuk perpisahan adalah Senja. Grup lama yang hanya memiliki pengaturan `welcome` mewarisi status itu untuk perpisahan sampai ditetapkan secara terpisah. Pengumuman pengangkatan dan pencabutan admin tetap berbentuk teks dan mengikuti sakelar welcome. `welcomeEnabled: false` di `settings.js` menghentikan notifikasi otomatis secara global. Pratinjau manual tetap tersedia.

## Identitas dan pengiriman

Bot memakai nama profil pengguna yang tersedia dan menyebut anggota pada caption. Jika anggota belum dikenal, kartu memakai sapaan umum. Foto mengikuti izin pengguna `.level foto on` untuk semua grup. Gunakan `.level foto off` untuk menonaktifkannya. Tanpa izin atau jika pengambilan foto gagal, kartu memakai inisial atau ikon. Foto tidak disimpan dalam pengaturan grup.

Render menggunakan `@napi-rs/image` dengan font sistem seperti DejaVu Sans. Kartu SVG dikirim sebagai PNG 1200 × 480. Jika render atau pengiriman media gagal, bot mencoba mengirim caption dan mention sebagai teks.

Setelah memperbarui kode bot, mulai ulang proses Node.js agar plugin dan modul pendukung dimuat kembali. Jalankan `node --test tests/unit/features/member-greeting.test.js` untuk pengujian lokal.

## 9 desain baru: Astra, Fable, Carbon

Ketik `.welcome-model` atau `.leave-model` di grup untuk membuka daftar interaktif 9 desain. Jika daftar tidak tampil, semua ID tersedia di teks. Pilihan hanya berlaku pada grup tersebut. Model klasik tetap tersedia melalui command.

| ID | Konsep |
| --- | --- |
| astra1 | Velocity Press |
| astra2 | Quiet Archipelago |
| astra3 | Petal Club Letterpress |
| fable1 | Citrus Bloom |
| fable2 | Lavender Halo |
| fable3 | Ticket Grid |
| carbon1 | Swiss Editorial Pass |
| carbon2 | Botanical Solarpunk |
| carbon3 | Modular Synth Console |

Contoh: `.welcome-preview astra1` untuk melihat, `.welcome-model astra1` untuk mengganti, dan `.welcome on` untuk mengaktifkan. `.leave on carbon3` memilih dan mengaktifkan sekaligus.

Jumlah anggota berasal dari metadata grup. Urutan tercatat adalah nomor bergabung pertama yang benar-benar diamati bot sejak sistem pencatatan berjalan, bukan urutan historis yang tidak tersedia. Anggota lama atau yang tidak pernah tercatat ditampilkan sebagai “Urutan belum tercatat”; bergabung ulang mempertahankan nomor pertama. Data urutan terpisah untuk setiap grup dan disimpan dalam database grup (identitas di-hash). Jika bot tidak aktif, kedatangan yang terlewat tidak dapat direkonstruksi.
