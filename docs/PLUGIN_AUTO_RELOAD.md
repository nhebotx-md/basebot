# Muat ulang plugin

Atur `plugins.autoReload` di `settings.js`. Nilai bawaan `true` membuat bot memantau file perintah `.js` dan modul bersama `.cjs` di dalam folder plugin. `plugins.watchDebounceMs` mengatur jeda setelah perubahan terakhir, dengan nilai bawaan 700 milidetik dan rentang 150 sampai 5000 milidetik.

Bot mencoba memuat semua plugin ke daftar sementara. Jika ada kesalahan sintaks, nama ganda, metadata tidak valid atau folder kosong, bot mempertahankan daftar aktif sebelumnya. Setelah berhasil, plugin yang dinonaktifkan tetap nonaktif. Untuk perubahan pada file `src/`, pengaturan dan dependensi, mulai ulang bot.

| Perintah owner | Kegunaan |
| --- | --- |
| `.plugin watch` | Melihat status pemantauan |
| `.plugin reload all` | Meminta pemuatan ulang secara manual |
| `.plugin stats` | Melihat ringkasan plugin |
