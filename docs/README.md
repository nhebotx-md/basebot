# Panduan basebot

| Tujuan | Bacaan |
| --- | --- |
| Memasang atau memperbarui bot | [Instalasi](../README.md) · [Update dan perpindahan file](UPDATE.md) |
| Mencari dan mengubah kode | [Peta folder](FOLDER_STRUCTURE.md) · [Alur aplikasi](ARCHITECTURE.md) |
| Mencoba fitur | [Level](features/leveling.md) · [Welcome dan leave](features/welcome-leave.md) · [Ping](features/ping.md) · [Unduhan](features/DOWNLOADER_SUITE.md) · [Keuangan, ID dan stiker](features/commands.md) |
| Membuat plugin | [Tutorial](PLUGIN_DEVELOPMENT.md) · [API plugin](PLUGIN_API.md) · [Indikator proses](PLUGIN_PROCESS_FEEDBACK.md) |
| Mengelola plugin | [Perintah owner](PLUGIN_MANAGEMENT.md) · [Muat ulang otomatis](PLUGIN_AUTO_RELOAD.md) |
| Mengelola data | [Database JSON](operations/JSON_DATABASE.md) · [Pemantauan](operations/HEALTH_MONITOR.md) · [Metrik lanjutan](operations/ADVANCED_RUNTIME_MONITORING.md) |
| Mencari penyebab masalah | [Koneksi](operations/CONNECTION_DIAGNOSIS.md) · [Kompatibilitas](COMPATIBILITY.md) · [Laporan error](features/commands.md#laporan-error-plugin) |
| Membaca riwayat | [Catatan perubahan](CHANGELOG.md) · [Arsip migrasi dan audit lama](archive/) |

Pengaturan aktif ada di `settings.js`. Bila laporan lama menyebut variabel lingkungan untuk pengaturan bot, ikuti [contoh pengaturan terbaru](../settings.example.js). File `.env` dipakai untuk kredensial provider.
