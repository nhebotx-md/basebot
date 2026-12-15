# Membuat perintah pertama

Di folder proyek, jalankan `npm run cari -- welcome` untuk melihat lokasi contoh perintah. Jalankan `npm run cari` tanpa argumen untuk melihat daftar per kategori. Daftar ini berasal dari file di disk dan mencakup plugin yang dinonaktifkan oleh owner. Kedua alat pengembangan memuat kode plugin lokal, jadi periksa sumbernya dahulu.

## Contoh sapaan

1. Jalankan `npm run buat -- tools halo`. File baru dibuat di `plugins/tools/halo.js`. Bila memakai direktori plugin khusus, alat mengikuti `plugins.directory` dari `settings.js`.
2. Buka file tersebut dan ganti `description`, `usage` dan isi `execute`. Contohnya, ubah `await ctx.reply('Halo! Perintah halo sudah aktif.');` menjadi `await ctx.reply('Selamat datang!');`.
3. Tambahkan tes di `tests/unit/plugins/halo.test.js`. Contoh ini memeriksa balasan tanpa membuka WhatsApp.

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const halo = require('../../../plugins/tools/halo');

test('halo menyapa pengguna', async () => {
  const replies = [];
  await halo.execute({ reply: text => replies.push(text) });
  assert.deepEqual(replies, ['Selamat datang!']);
});
```

4. Jalankan `npm run check` dan `npm test`. Sebelum mengirim pull request, periksa `npm run format:check`. Gunakan `npm run format` untuk merapikan semua kode atau `npx prettier --write plugins/tools/halo.js` untuk satu file.
5. Ketik `.halo` dan `.catmenu tools` di WhatsApp setelah bot berjalan. Sesuaikan titik dengan prefix yang kamu pakai.

## Memilih lokasi

- Satu perintah memiliki satu berkas `.js` di `plugins/<kategori>/<perintah>.js`. Metadata `category` harus sesuai nama folder. Lihat [kontrak API](PLUGIN_API.md).
- Untuk alias plugin, buat file `.js` terpisah dengan `name` dan `commands` sendiri. Simpan implementasi bersama dalam `handlers/<nama>.cjs`. Contoh nyata ada di [tt.js](../plugins/downloader/tt.js) dan [tiktok.js](../plugins/downloader/tiktok.js).
- Loader mendaftarkan file `.js`. Modul `.cjs` hanya dijalankan saat diimpor. Jangan meletakkan tes atau contoh lepas di dalam `plugins/`.
- Layanan lintas kategori, seperti kartu level, disimpan di `src/features/`. Perubahan di luar direktori plugin memerlukan restart.
- Menu dibangun dari registry aktif dan izin pengguna. `.catmenu tools` menampilkan perintah, sedangkan `.help halo` menampilkan deskripsi dan cara pakai.

Gunakan `ctx.reply`, `ctx.sendMessage`, `ctx.react`, `ctx.progress`, dan `ctx.services` daripada implementasi transport sendiri. Untuk operasi yang memerlukan waktu, tampilkan tahapan proses lewat `ctx.progress.start()` dan `ctx.progress.update()`; dispatcher mengedit satu pesan status dan otomatis menandai selesai/gagal. Lihat [Plugin Process Feedback](./PLUGIN_PROCESS_FEEDBACK.md). Validasi input dan ukuran media, pasang timeout untuk jaringan, batasi concurrency untuk operasi berat, serta gunakan `try/finally` untuk cleanup. Jangan log credential, token, pairing code, isi media, atau konten pribadi.

## Registrasi, role, dan akses pengguna

Pengguna biasa yang menjalankan command di grup wajib mendaftar dengan `.daftar nama`. Profil yang otomatis dibuat dari aktivitas pesan belum dianggap terdaftar. Registrasi mengubah status akun menjadi aktif dan memberi role awal `user`; status ini disimpan di `users.json`. Command registrasi adalah pengecualian agar pengguna yang belum terdaftar tetap dapat mendaftar. Owner bot dan command owner-only tetap mengikuti identitas `owners`.

Role aplikasi yang tersedia adalah `user`, `premium`, dan `moderator`. Role `owner` tidak dapat diberikan lewat database karena hak owner hanya berasal dari konfigurasi identitas. Owner dapat mengelola akun dengan `.setrole 628xxxx premium`, memberi akses khusus dengan `.grantakses 628xxxx command:namacommand` atau `.grantakses 628xxxx kategori:slug`, dan mencabutnya dengan `.cabutakses` menggunakan format target yang sama. Target harus sudah terdaftar.

Untuk membatasi plugin berdasarkan role, gunakan `permissions: { roles: ['premium', 'moderator'] }` atau `permissions: { minRole: 'premium' }`. Untuk akses yang harus diberikan secara eksplisit oleh owner, gunakan `permissions: { accessRequired: true }`; grant command/kategori pada profil pengguna akan membuka fitur tersebut. Grant tidak pernah melewati pembatas owner-only, group-only, admin grup, atau bot-admin. Menu dan eksekusi command menggunakan pemeriksaan yang sama.

## Hak akses dan identitas

`isOwner` hanya diberikan jika identitas pengirim yang sudah dinormalisasi cocok dengan salah satu nomor pada `owners` di `settings.js` (termasuk identitas PN yang berhasil dipetakan dari LID). Status admin grup, pesan `fromMe`, nama profil, dan jabatan grup tidak pernah menjadi pengganti identitas owner. Pastikan `owners` berisi nomor WhatsApp pemilik bot dalam format kode negara + nomor, tanpa `+` atau spasi, dalam bentuk array.

Gunakan permission berdasarkan ruang dan peran secara terpisah:

- `ownerOnly: true`: hanya nomor owner bot yang terdaftar. Admin grup tetap ditolak, baik di grup maupun chat pribadi. Kategori plugin bernama `owner` otomatis diperlakukan sebagai owner-only meskipun flag terlupa.
- `groupOnly: true`: command hanya dapat dijalankan di grup. Anggota grup dapat menggunakannya kecuali ditambah pembatas peran. Kategori plugin bernama `group` otomatis dibatasi ke grup dan hanya dapat dipakai admin grup atau owner bot. Owner bot selalu dapat melewati syarat admin untuk kategori ini; `ownerAdminBypass: false` tidak menurunkan hak owner pada kategori `group`. Pengecualian: plugin yang secara eksplisit memakai `ownerOnly: true` hanya dapat dipakai owner bot, termasuk dari chat pribadi.
- `groupOnly: true, adminOnly: true`: hanya admin grup dan owner bot yang dapat menjalankannya di grup. Owner dapat melewati syarat admin grup secara default.
- `privateOnly: true`: hanya dapat dijalankan di chat pribadi.
- `botAdminOnly: true`: bot harus terdeteksi sebagai admin grup.

`adminOnly` juga mensyaratkan konteks grup. Untuk command yang benar-benar khusus owner, gunakan `ownerOnly`, jangan mengandalkan `adminOnly`. Jika metadata grup gagal diambil, status admin dan bot-admin dianggap tidak valid (fail-closed). Menu memakai aturan permission yang sama, sehingga plugin owner-only hanya muncul untuk owner terverifikasi dan plugin group-only hanya muncul di konteks grup. Jangan menggunakan `eval`, `exec`, atau interpolasi input ke shell. Operasi file harus memakai service storage atau membatasi `path.resolve` ke root yang diizinkan.

Reload plugin runtime tersedia melalui Plugin Manager dan auto reload staged; registry aktif dipertahankan jika kandidat tidak lolos validasi.


## Penanganan error plugin

Dispatcher membungkus pemanggilan `plugin.execute(ctx)`. Jika plugin melempar exception, bot membuat ID referensi unik, mencatat detail exception ke logger, lalu mengirim laporan terformat melalui `ctx.reply()`. Laporan mencakup nama plugin, command, tahap, tipe error, detail singkat yang telah disamarkan, dugaan penyebab, dan langkah pemeriksaan. Stack trace lengkap tetap berada di log server, bukan di chat.

Diagnostik mengenali error koneksi/timeout, HTTP 401/403, 404, 429, 5xx, file/permission, dependency FFmpeg yang hilang, serta error JavaScript umum. Jangan menambahkan token, cookie, pairing code, atau data pengguna ke pesan error secara manual. ID referensi dari chat digunakan untuk menemukan record terkait di log.

Plugin event yang gagal tidak memiliki jaminan konteks balasan chat. Kegagalannya dicatat dengan nama plugin, event, tahap, ID referensi, exception, dan hasil diagnosis di log; dispatcher melanjutkan pemrosesan plugin event lain.


## Finance Manager

Fitur keuangan lokal memakai `ctx.services.finance`. Service menyimpan data pada namespace `finance` di record pengguna dalam collection `users`; gunakan hanya `ctx.sender` yang sudah dinormalisasi sebagai key. Jangan menerima JID target dari argumen command, jangan pernah membaca data finance pengguna lain, dan jangan menulis file JSON secara langsung. Nominal harus berupa integer Rupiah positif. Transaksi rutin hanya diproses melalui command eksplisit pengguna, bukan timer tersembunyi.
