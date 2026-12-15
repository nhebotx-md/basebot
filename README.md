# MUSE-MD · basebot

Bot WhatsApp modular berbasis Node.js dan Baileys. Mulai dari nama perintah yang ingin kamu ubah. Misalnya, ketik `npm run cari -- welcome` di terminal untuk menemukan file sambutan grup.

[Peta folder](docs/FOLDER_STRUCTURE.md) · [Buat perintah](docs/PLUGIN_DEVELOPMENT.md) · [Panduan fitur](docs/README.md) · [Pindah dari versi lama](docs/UPDATE.md)

## Mulai di Ubuntu, termasuk Ubuntu dalam Termux

Gunakan Node.js **22.13.0 atau lebih baru**, npm, dan Git. Di Termux, jalankan perintah ini di dalam Ubuntu. Jika sudah punya folder `~/basebot`, ikuti [panduan update](docs/UPDATE.md) agar pengaturan lokal tetap terjaga.

```bash
node -v
git clone https://github.com/nhebotx-md/basebot.git
cd basebot
npm ci
cp -n settings.example.js settings.js
cp -n .env.example .env
nano settings.js
```

Isi `owners` dengan nomor pemilik bot dalam format `['6281234567890']`. Ganti contoh itu dengan nomor sendiri. Atur `botName`, `prefix` dan `pairing.phone` bila perlu. Simpan kunci API di `.env`. Untuk menjalankan bot, ketik `npm start`.

Saat pertama kali masuk, ikuti petunjuk pairing di terminal. Simpan folder `session/` agar sesi bisa dipakai kembali. Jangan membagikan kode pairing, isi sesi, `settings.js` atau `.env`.

## Mau mengubah apa?

| Kebutuhan | Buka di sini |
| --- | --- |
| Nama bot, owner, prefix, zona waktu dan batas pemakaian | `settings.js` lokal dari [settings.example.js](settings.example.js) |
| Kunci API TTS dan Soclip | `.env` lokal dari [.env.example](.env.example) |
| Isi perintah atau alias | [plugins/](plugins/) lalu pilih kategori dan nama perintah |
| Teks dan bingkai menu, catmenu dan allmenu | [shoonhee-menu.js](src/features/menu/shoonhee-menu.js) |
| Urutan pengiriman menu, izin dan alias menu | [menu.service.js](src/features/menu/menu.service.js) |
| Gambar serta thumbnail menu | [assets/images/](assets/images/) |
| Kartu level, XP dan poin | [leveling/](src/features/leveling/) dan [panduan level](docs/features/leveling.md) |
| Welcome dan leave | [group/](plugins/group/) dan [kartu anggota](src/features/greetings/) |
| Ping, provider, RAM dan disk | [ping/](src/features/ping/) |
| Logger dan tampilan startup | [logging/](src/core/logging/) |
| Database dan pencadangan | [Kode penyimpanan](src/core/database/) dan [panduan data](docs/operations/JSON_DATABASE.md) |

## Mengembangkan bot

Jalankan dari folder proyek setelah `npm ci`. Dua alat pertama memuat modul plugin lokal tanpa membuka koneksi WhatsApp. Gunakan hanya plugin yang kamu percaya.

```bash
npm run cari
npm run cari -- tt
npm run buat -- tools halo
```

`cari` menampilkan daftar perintah berdasarkan kategori atau lokasi file untuk satu perintah. `buat` membuat plugin baru di `plugins/tools/halo.js`. Edit bagian `execute(ctx)` untuk mengganti balasan. Menu mengikuti plugin yang aktif dan izin pengguna. Pengguna biasa di grup perlu mendaftar dengan `.daftar nama`.

| Perintah terminal | Fungsi |
| --- | --- |
| `npm run check` | Memeriksa sintaks file `.js` dan `.cjs` |
| `npm test` | Menjalankan pengujian lokal tanpa login WhatsApp |
| `npm run format:check` | Memeriksa gaya penulisan tanpa mengubah file |
| `npm run format` | Merapikan kode proyek dengan Prettier, termasuk plugin lokal |
| `npm start` | Memulai bot dengan konfigurasi lokal |

Baca [panduan kontribusi](docs/PLUGIN_DEVELOPMENT.md) sebelum mengirim perubahan. Folder `session/`, `data/database/`, `logs/` dan `storage/temp/` berisi data saat bot berjalan. Biarkan folder tersebut di luar Git.
