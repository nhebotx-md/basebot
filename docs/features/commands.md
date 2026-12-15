# Referensi perintah

## Finance Manager (lokal)

Kategori `finance` menyediakan manajemen keuangan pribadi untuk setiap JID WhatsApp. Tidak membutuhkan API key, akun eksternal, atau koneksi PocketSmith. Data disimpan sebagai namespace `finance` di profil masing-masing dalam `users.json`, sehingga tetap tercakup dalam backup dan disaster recovery JSON yang sudah ada.

Perintah utamanya meliputi `.finance` / `.balance` untuk dashboard, `.income nominal kategori`, `.expense nominal kategori`, `.transfer nominal kategori`, `.history [jumlah]`, `.searchtrx kata`, `.deletetrx ID`, `.setbudget kategori nominal`, `.budget`, `.debt nama nominal`, `.paydebt ID nominal`, `.debtreport`, `.saving nama nominal`, `.paygoal ID nominal`, `.recurring income|expense nominal kategori [daily|weekly|monthly|yearly]`, `.runrecurring ID`, `.monthly [YYYY-MM]`, `.yearly [YYYY]`, dan `.exportfinance` untuk CSV.

Setiap transaksi, anggaran, utang, dan target tabungan hanya dapat dibaca atau diubah oleh pemilik JID tersebut. Transaksi rutin tidak dijalankan otomatis di background: pengguna memprosesnya secara eksplisit dengan `.runrecurring ID`, agar bot tidak mencatat pengeluaran tanpa konfirmasi. Nominal disimpan sebagai integer Rupiah; gunakan angka tanpa simbol mata uang. Penghapusan transaksi bersifat permanen dan harus menyebut ID transaksi.

## Pemeriksaan ID WhatsApp Channel dan Group

- `.idch <link_channel|kode_invite|channelJid>` atau `.cekidch ...`: memeriksa metadata Channel melalui API `newsletterMetadata`. Jika dijalankan tanpa argumen dari chat Channel, plugin menggunakan metadata Channel aktif yang tersedia pada context.
- `.idgc` atau `.cekidgc`: dari dalam grup, menampilkan ID dan metadata grup aktif. Untuk pemeriksaan dari chat pribadi, gunakan `.idgc <link_grup|kode_invite|groupJid>`; tautan undangan diperiksa melalui `groupGetInviteInfo`, sedangkan JID diperiksa melalui `groupMetadata`.
- Informasi yang ditampilkan meliputi nama, ID/JID, deskripsi, jumlah subscriber/anggota bila disediakan, status/verifikasi Channel, owner grup bila tersedia, waktu pembuatan, pengaturan grup, dan kode invite yang diperiksa. Field yang tidak dikirim WhatsApp ditandai tidak tersedia, tidak ditebak sebagai nilai nol.
- Pemeriksaan hanya membaca metadata. Plugin tidak otomatis follow Channel, join grup, mengubah pengaturan, atau membagikan ulang tautan undangan.

## Laporan error plugin

Saat `plugin.execute(ctx)` gagal, dispatcher menjalankan empat langkah berikut.

1. Membuat ID referensi unik.
2. Mencatat plugin, command, tahap, ID referensi, dan exception ke log server.
3. Mengirim balasan WhatsApp yang berisi status, jenis error, detail yang sudah disamarkan, dugaan penyebab, dan langkah pemeriksaan.
4. Mengembalikan hasil dispatcher yang menyertakan ID referensi untuk observabilitas internal.

Diagnostik mengenali gangguan jaringan/timeout, respons HTTP (termasuk autentikasi, endpoint, dan rate limit), masalah file/permission, dependency FFmpeg yang hilang, serta error pemrograman umum. Pesan pengguna tidak menampilkan stack trace, URL, path lokal, atau kredensial. Kegagalan plugin event dicatat di log dengan ID referensi; event tidak selalu memiliki konteks balasan chat.

ID referensi pada pesan pengguna dapat dicocokkan dengan record error di log server. Simpan log secara privat dan jangan mengirim file log mentah ke ruang publik.

## Sticker API

Kategori sticker menyediakan plugin command terpisah untuk `.brat <teks>` (statis), `.bratvid <teks>` / `.bratvideo <teks>` (animasi), serta `.stickerapi brat|animated <teks>` / `.stapi` untuk format alternatif.

Siputzx menjadi satu-satunya provider. MUSE-MD membatasi teks hingga 300 karakter, timeout 15 detik, respons 8 MiB, memvalidasi signature PNG/GIF, lalu mengonversi media ke format sticker WhatsApp dengan metadata pack lokal. Jika API gagal atau format respons tidak valid, bot melaporkan kegagalan tanpa mengirim file yang belum tervalidasi. Jangan kirim teks rahasia karena teks diproses oleh provider pihak ketiga.
