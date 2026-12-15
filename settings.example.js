'use strict';

/**
 * Pengaturan bot MUSE-MD.
 * Salin ke settings.js untuk mengubah pengaturan. Simpan kunci API di .env.
 * Jalankan ulang bot setelah mengubah pengaturan.
 */
module.exports = {
  botName: 'MUSE-MD',
  ownerName: 'Owner',
  owners: [], // Contoh ['6281234567890']. Gunakan nomor sendiri dengan kode negara.
  prefix: '.',
  publicMode: true,
  pairing: { phone: '', code: '' },
  welcomeEnabled: true,
  pingIsp: true, // IPinfo untuk nama jaringan keluar pada .ping
  newsletter: { name: '', id: '', url: '' },
  timezone: 'Asia/Jakarta',

  sticker: {
    packname: 'MUSE-MD',
    author: '',
    apis: { asepharyanaEnabled: false }
  },
  tts: { voiceId: '' },
  downloaders: {
    fallbackEnabled: true,
    ytDlpEnabled: true,
    ytDlpPath: 'yt-dlp',
    tempDir: './storage/temp',
    providerTimeoutMs: 30000,
    providerRetries: 0,
    providerFailureThreshold: 2,
    providerCooldownMs: 30000
  },

  logging: {
    level: 'info',
    format: 'pretty',
    color: 'auto',
    baileysLevel: 'warn',
    fileEnabled: true,
    fileName: 'muse-md.jsonl',
    fileMaxBytes: 5242880,
    fileMaxFiles: 5
  },
  commandLimits: {
    rateLimit: 8,
    rateWindowMs: 10000,
    maxConcurrent: 20,
    maxQueued: 100
  },
  paths: {
    session: './session',
    temp: './storage/temp',
    logs: './logs',
    database: './data/database'
  },
  backups: {
    retention: 14,
    intervalHours: 6
  },
  profile: { expPerMessage: 5, expCooldownMs: 60000 },
  plugins: {
    directory: './plugins',
    reload: false,
    autoReload: true,
    watchDebounceMs: 700
  }
};
