# Memperbarui basebot di Ubuntu dan Termux

Hentikan bot dengan Ctrl+C. Dari `~/basebot`, periksa `git status --short` dan `git branch --show-current`. Simpan perubahan plugin pribadi dan buat salinan privat dari `settings.js`, `.env`, `session/` dan `data/database/` sebelum memperbarui. Jangan unggah salinan tersebut ke GitHub.

Jika perubahan sudah digabung ke `main` dan instalasi lokal juga memakai `main`, jalankan langkah berikut.

```bash
cd ~/basebot
git pull --ff-only origin main
npm ci
npm run check
npm test
npm start
```

Jika Git melaporkan konflik, hentikan update dan bandingkan perubahan lokal dengan daftar perpindahan di bawah. Gunakan `git diff` untuk memeriksa file yang diedit. Jangan menghapus sesi untuk mengatasi konflik kode.

## Apa yang tetap sama?

`npm start`, `index.js`, konfigurasi lokal, kredensial dan format data tidak berubah. Bot tetap membaca lokasi dari `settings.js`. Jika kamu memakai nilai bawaan, sesi ada di `session/` dan database di `data/database/`. Tidak ada migrasi data atau kewajiban pairing ulang akibat perubahan folder.

## Perpindahan kode

| Sebelumnya | Sekarang |
| --- | --- |
| `plugins/<kategori>/<nama>.handler.cjs` | `plugins/<kategori>/handlers/<nama>.cjs` untuk logika bersama |
| Handler khusus `welcome`, `plugin-install`, `logref` dan `getplugin` | Langsung di `group/welcome.js`, `owner/addplugin.js`, `owner/logref.js` dan `owner/getplugin.js` di bawah `plugins/` |
| `src/features/menu/menu.service.js` dan `shoonhee-menu.js` | `src/features/menu/` |
| `src/core/services/` | [Lokasi utama per layanan](FOLDER_STRUCTURE.md#bagian-inti) dan `src/features/`. Import lama tetap diteruskan. |
| `tests/unit/<nama>.test.js` | `tests/unit/<bidang>/<nama>.test.js` |
| Panduan fitur dan operasi di `docs/` | `docs/features/` dan `docs/operations/` |

Sepuluh file plugin kini mengikuti nama perintah. Jika ada kode lokal yang mengimpor langsung file lama, perbarui jalurnya. Nama perintah, nama internal dan izin tetap sama.

| Kategori | File lama | File baru |
| --- | --- | --- |
| `account` | `register.js` | `daftar.js` |
| `group` | `community-manager.js` | `community.js` |
| `group` | `group-admin-manager.js` | `groupadmin.js` |
| `group` | `quoted-tagall.js` | `totag.js` |
| `message` | `rich-message.js` | `richmsg.js` |
| `owner` | `database-backup.js` | `backup.js` |
| `owner` | `newsletter-manager.js` | `newsletter.js` |
| `owner` | `react-channel.js` | `reactch.js` |
| `sticker` | `brat-foto.js` | `bratfoto.js` |
| `tools` | `interactive-menu.js` | `menui.js` |
