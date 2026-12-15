# Kartu ping

Ketik `.ping` di chat pribadi atau grup. Perintah ini muncul di kategori `main` dan mengikuti izin perintah biasa. Bot mengirim kartu SVG yang dirender menjadi PNG 1200 × 1328 serta rincian dalam caption. Jika gambar gagal dikirim, bot mencoba mengirim ringkasan teks.

## Cara membaca hasil

- Ping WhatsApp mengukur satu perjalanan bolak-balik dari proses bot ke server WhatsApp melalui kueri IQ Baileys. Batas waktu kueri empat detik. Jika tidak ada jawaban yang valid, angka diganti tanda pisah. Waktu render dan unggah gambar tidak dihitung. Skala indikator berhenti di 500 ms, angka tetap menampilkan hasil ukur.
- Jaringan keluar menampilkan organisasi dan ASN berdasarkan IP publik bot. VPN, proxy atau hosting dapat menyebabkan nama yang muncul berbeda dari operator SIM. Bot meminta `https://ipinfo.io/json` lewat HTTPS. Layanan tersebut melihat IP keluar bot. Permintaan tidak berisi isi chat atau identitas anggota. Bot hanya menyimpan nama organisasi, ASN dan waktu pemeriksaan di memori selama satu menit. Jika gagal, kartu tetap terkirim tanpa data jaringan. Untuk mematikan permintaan, beri nilai `pingIsp: false` di `settings.js` lalu mulai ulang bot.
- Provider unduhan berasal dari aktivitas yang tercatat di Provider Manager sejak proses dimulai. Kartu membedakan layanan yang sedang bekerja dari layanan yang terakhir dipakai. Caption merangkum jumlah percobaan sukses dan gagal, waktu rata-rata percobaan yang selesai serta sisa jeda setelah gagal. Perintah ini tidak menjalankan unduhan percobaan.
- CPU proses dihitung selama sekitar 150 ms dengan acuan satu inti. Proses multithread bisa melebihi 100%. Uptime dihitung sejak proses Node.js berjalan. Event loop p95 menunjukkan keterlambatan pada persentil ke-95.
- RAM bot (RSS) adalah memori fisik yang ditempati proses Node.js. Heap terpakai dan kapasitas heap merupakan statistik V8. Jangan menjumlahkannya kembali dengan RSS. RAM sistem memakai MemAvailable di Linux atau memori bebas dari Node.js bila pembacaan data Linux dibatasi.
- Disk sistem menunjukkan partisi tempat proyek berjalan. Ruang tersedia untuk pengguna bisa berbeda dari ruang kosong karena ada blok cadangan. Ukuran folder bot mencakup file proyek, dependensi, database dan sesi di dalamnya. Bot menjumlahkan ukuran logis file tanpa membaca isinya, melewati symlink dan mount lain, serta menghitung hardlink sekali. Hasil disimpan selama lima menit. `Menghitung…` berarti pemindaian belum selesai dan `≥` berarti sebagian folder belum terbaca.
- Pengukuran di Ubuntu Termux mengikuti data yang dapat diakses proses. Jika statistik tidak tersedia, kartu memakai tanda pisah atau keterangan yang sesuai.

Jalankan `node --test tests/unit/features/ping.test.js` untuk menguji tanpa sesi WhatsApp.
